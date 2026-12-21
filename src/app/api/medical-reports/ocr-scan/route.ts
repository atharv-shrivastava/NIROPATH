import { NextResponse } from "next/server";
import { createGeminiClient, getGeminiServerConfig } from "@/lib/gemini/client";
import {
  getMedicalReportsStore,
  summariseMedicalReport,
  SYNTHETIC_REPORT_BANNER,
  type SyntheticMedicalReport,
} from "@/lib/intelligence/medical-reports";
import {
  MAX_UPLOAD_BYTES,
  runSharedOcrPipeline,
  validateUploadFile,
  type ExtractedParameter,
} from "@/lib/intelligence/ocr-engine";
import { getStore } from "@/lib/store";
import { resolveAuthContextFromSession } from "@/lib/agent/tool-permissions";
import { logPrivacyEvent } from "@/lib/intelligence/privacy";

export async function POST(request: Request) {
  try {
    const store = getStore();
    const ctx = resolveAuthContextFromSession(store.session);

    const contentType = request.headers.get("content-type") || "";
    let fileName = "uploaded_report.pdf";
    let mimeType = "application/pdf";
    let fileSizeBytes = 0;
    let rawText = "";
    let imageBase64 = "";
    let useGeminiVision = false;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      useGeminiVision = form.get("useGeminiVision") === "true";
      const pasted = form.get("rawText");
      if (typeof pasted === "string") rawText = pasted;

      if (file instanceof File) {
        fileName = file.name;
        mimeType = file.type || "application/octet-stream";
        fileSizeBytes = file.size;

        const check = validateUploadFile({ fileName, fileSizeBytes, mimeType });
        if (!check.valid) {
          return NextResponse.json({ code: "INVALID_FILE", message: check.error }, { status: 400 });
        }

        const bytes = Buffer.from(await file.arrayBuffer());
        if (mimeType.startsWith("text/") || fileName.toLowerCase().endsWith(".txt")) {
          rawText = bytes.toString("utf8");
        } else if (
          mimeType.startsWith("image/") &&
          bytes.length <= Math.min(MAX_UPLOAD_BYTES, 6 * 1024 * 1024)
        ) {
          imageBase64 = bytes.toString("base64");
        }
      }
    } else {
      const body = (await request.json()) as {
        fileName?: string;
        rawText?: string;
        mimeType?: string;
        fileSizeBytes?: number;
        useGeminiVision?: boolean;
      };
      fileName = body.fileName?.trim() || fileName;
      rawText = body.rawText ?? "";
      mimeType = body.mimeType || mimeType;
      fileSizeBytes = body.fileSizeBytes ?? rawText.length;
      useGeminiVision = Boolean(body.useGeminiVision);

      const check = validateUploadFile({ fileName, fileSizeBytes, mimeType });
      if (!check.valid) {
        return NextResponse.json({ code: "INVALID_FILE", message: check.error }, { status: 400 });
      }
    }

    // 1. Run deterministic OCR/layout stage first (single pass)
    const ocr = runSharedOcrPipeline({
      fileName,
      mimeType,
      fileSizeBytes,
      rawText,
    });

    let extractedParams: ExtractedParameter[] = ocr.parameters;
    let engineUsed: "gemini_vision" | "deterministic_demo_parser" | "synthetic_fixture" =
      ocr.ocrEngineMode;
    let facilityName = "Uploaded Document (NIROPATH OCR Scan)";
    let reportDate = new Date().toISOString().slice(0, 10);

    // 2. Optional targeted Gemini Vision extraction for scanned/photographed images
    const cfg = getGeminiServerConfig();
    if (useGeminiVision && imageBase64 && cfg.configured) {
      try {
        const client = createGeminiClient(cfg.apiKey);
        const interaction = await client.interactions.create({
          model: cfg.chatModel,
          store: false,
          system_instruction: [
            "You extract structured medical report data from images accurately.",
            "NEVER invent missing values, units, or diagnoses. Return JSON only.",
          ].join("\n"),
          input: [
            {
              type: "user_input",
              content: [
                {
                  type: "text",
                  text: "Extract facilityName, reportDate (YYYY-MM-DD if printed), and parameters array with {name, value, unit, referenceRange, sourceReportedStatus, confidence (0..1)}.",
                },
                {
                  type: "image",
                  data: imageBase64,
                  mime_type: mimeType,
                },
              ],
            },
          ],
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                facilityName: { type: "string" },
                reportDate: { type: "string" },
                parameters: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      name: { type: "string" },
                      value: { type: "string" },
                      unit: { type: "string" },
                      referenceRange: { type: "string" },
                      sourceReportedStatus: { type: "string" },
                      confidence: { type: "number" },
                    },
                    required: ["name", "value"],
                  },
                },
              },
            },
          },
          generation_config: {
            thinking_level: "low",
            max_output_tokens: 2048,
          },
        });

        const raw = interaction.output_text?.trim();
        if (raw) {
          const parsed = JSON.parse(raw) as {
            facilityName?: string;
            reportDate?: string;
            parameters?: Array<{
              name: string;
              value: string;
              unit?: string;
              referenceRange?: string;
              sourceReportedStatus?: string;
              confidence?: number;
            }>;
          };
          if (parsed.facilityName) facilityName = parsed.facilityName;
          if (parsed.reportDate && /^\d{4}-\d{2}-\d{2}$/.test(parsed.reportDate)) {
            reportDate = parsed.reportDate;
          }
          if (Array.isArray(parsed.parameters) && parsed.parameters.length > 0) {
            extractedParams = parsed.parameters.map((p) => {
              const num = Number.parseFloat(String(p.value));
              const conf = typeof p.confidence === "number" ? Math.max(0, Math.min(1, p.confidence)) : 0.85;
              const statusRaw = (p.sourceReportedStatus ?? "unspecified").toLowerCase();
              const status =
                statusRaw === "high" || statusRaw === "low" || statusRaw === "normal" || statusRaw === "abnormal"
                  ? statusRaw
                  : "unspecified";
              return {
                key: p.name.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
                name: p.name,
                value: String(p.value),
                numericValue: Number.isFinite(num) ? num : undefined,
                unit: p.unit,
                referenceRange: p.referenceRange,
                sourceReportedStatus: status,
                confidence: conf,
                sourcePage: 1,
                sourceRegion: "Gemini Vision image extraction",
                flaggedUncertain: conf < 0.75,
                flagReason: conf < 0.75 ? "Low OCR confidence — confirm against original image." : undefined,
              };
            });
            engineUsed = "gemini_vision";
          }
        }
      } catch {
        // Gracefully retain deterministic OCR extraction
      }
    }

    const report: SyntheticMedicalReport = {
      reportId: `rpt-scan-${Date.now().toString(36)}`,
      ownerUserId: ctx.userId,
      title: fileName,
      reportType:
        ocr.documentType === "prescription"
          ? "Prescription"
          : ocr.documentType === "discharge_summary"
          ? "Discharge Summary"
          : "Lipid Profile",
      facilityName,
      reportDate,
      patientDisplayName: ctx.userName,
      qualityNote: `Engine: ${engineUsed} · ${extractedParams.length} field(s) extracted`,
      isSynthetic: true,
      syntheticStamp: SYNTHETIC_REPORT_BANNER,
      parameters: extractedParams,
      missingFields: extractedParams.some((p) => p.flaggedUncertain)
        ? ["Verify uncertain OCR fields against original scan."]
        : [],
      rawText: ocr.rawTextSnippet,
    };

    getMedicalReportsStore().unshift(report);
    const summary = summariseMedicalReport(report);

    logPrivacyEvent({
      actorId: ctx.userId,
      actorRole: ctx.role,
      resource: report.reportId,
      action: "write",
      outcome: "allowed",
      note: `Scanned & ingested medical report (${engineUsed}; zero raw PHI logged).`,
    });

    return NextResponse.json(
      {
        report,
        ocr: { ...ocr, ocrEngineMode: engineUsed },
        summary,
        geminiVisionConfigured: cfg.configured,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { code: "OCR_SCAN_ERROR", message: "Unable to scan and process document right now." },
      { status: 500 }
    );
  }
}
