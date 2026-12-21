import { createHash } from "node:crypto";
import { extractPdfText } from "./pdf-extractor";
import { TesseractOcrProvider } from "./tesseract-provider";
import { assessOcrQuality } from "./ocr-quality";
import { normalizeOcrText } from "./text-normalizer";
import { extractMedicalFields } from "./table-extractor";
import { getDocumentFile, getDocument } from "@/lib/documents/document-service";
import { createGeminiClient, getGeminiServerConfig } from "@/lib/gemini/client";
import type { MedicalExtractionResult, OcrPageResult } from "./ocr-types";

export async function processMedicalDocument(params: {
  ownerUserId: string;
  documentId: string;
  allowExternalAi: boolean;
}) {
  const document = await getDocument(params.ownerUserId, params.documentId);
  if (!document) return null;
  const bytes = await getDocumentFile(document);
  if (!bytes) throw new Error("The original document file is unavailable.");

  const pages: OcrPageResult[] = [];
  let providerName = "tesseract";
  let modelVersion = "5";
  let externalAiUsed = false;
  let fields: import("./ocr-types").MedicalExtractedField[] = [];
  let geminiMetadata: Record<string, string> = {};

  if (document.mimeType === "application/pdf") {
    const pdfPages = await extractPdfText(bytes);
    for (const pdfPage of pdfPages) {
      const text = normalizeOcrText(pdfPage.text);
      if (text.length >= 30) {
        const quality = assessOcrQuality(text);
        pages.push({
          pageNumber: pdfPage.pageNumber,
          text,
          blocks: pdfPage.blocks,
          engineName: "pdf_text_extraction",
          engineVersion: "pdfjs-dist",
          qualityStatus: quality.status,
          qualityDetails: quality.details,
          processedAt: new Date().toISOString(),
        });
      } else {
        const provider = new TesseractOcrProvider();
        providerName = provider.name;
        modelVersion = provider.version;
        const result = await provider.recognize({ bytes, mimeType: document.mimeType, pageNumber: pdfPage.pageNumber });
        pages.push(result);
      }
    }
  } else {
    const provider = new TesseractOcrProvider();
    const result = await provider.recognize({ bytes, mimeType: document.mimeType, pageNumber: 1 });
    pages.push(result);

    if (params.allowExternalAi) {
      const config = getGeminiServerConfig();
      if (config.configured) {
        try {
          const client = createGeminiClient(config.apiKey);
          const interaction = await client.interactions.create({
            model: config.chatModel,
            store: false,
            system_instruction: "Extract only explicitly printed medical report fields. Never invent values or medical diagnoses. Return JSON only.",
            input: [{
              type: "user_input",
              content: [
                { type: "text", text: "Extract report metadata and parameters. Preserve rawValue exactly. Use parameter objects with fieldName, rawValue, unit, referenceRange, sourceReportedStatus, sourceText." },
                { type: "image", data: Buffer.from(bytes).toString("base64"), mime_type: document.mimeType },
              ],
            }],
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: {
                type: "object",
                properties: {
                  metadata: { type: "object" },
                  parameters: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        fieldName: { type: "string" },
                        rawValue: { type: "string" },
                        unit: { type: "string" },
                        referenceRange: { type: "string" },
                        sourceReportedStatus: { type: "string" },
                        sourceText: { type: "string" },
                      },
                      required: ["fieldName", "rawValue"],
                    },
                  },
                },
              },
            },
            generation_config: { thinking_level: "low", max_output_tokens: 4096 },
          });
          const raw = interaction.output_text?.trim();
          if (raw) {
            const parsed = JSON.parse(raw) as {
              metadata?: Record<string, string>;
              parameters?: Array<{ fieldName: string; rawValue: string; unit?: string; referenceRange?: string; sourceReportedStatus?: string; sourceText?: string }>;
            };
            geminiMetadata = parsed.metadata ?? {};
            if (Array.isArray(parsed.parameters)) {
              const geminiFields = parsed.parameters.map((parameter): import("./ocr-types").MedicalExtractedField => {
                const numericValue = /^[<>≤≥]?\s*-?\d+(?:\.\d+)?$/.test(parameter.rawValue)
                  ? Number(parameter.rawValue.replace(/[<>≤≥]/g, "").trim())
                  : undefined;
                const key = parameter.fieldName.toLowerCase();
                const status = ["normal", "high", "low", "abnormal"].includes(parameter.sourceReportedStatus ?? "")
                  ? parameter.sourceReportedStatus as "normal" | "high" | "low" | "abnormal"
                  : "unspecified";
                return {
                  fieldKey: key.replace(/[^a-z0-9]+/g, "_"),
                  fieldName: parameter.fieldName,
                  originalFieldName: parameter.fieldName,
                  canonicalFieldName: parameter.fieldName,
                  rawValue: parameter.rawValue,
                  numericValue: Number.isFinite(numericValue) ? numericValue : undefined,
                  unit: parameter.unit,
                  referenceRange: parameter.referenceRange,
                  sourceReportedStatus: status,
                  sourceDocumentId: document.id,
                  sourcePage: 1,
                  sourceText: parameter.sourceText ?? parameter.fieldName,
                  extractionConfidence: 0.75,
                  confidenceCategory: "MEDIUM",
                  extractionMethod: "gemini_vision",
                  providerName: "gemini",
                  modelVersion: config.chatModel,
                  validationStatus: "pending",
                  manualReviewStatus: "pending",
                  flaggedUncertain: true,
                  uncertaintyReason: "External AI extraction requires source review.",
                };
              });
              if (geminiFields.length > 0) {
                fields.length = 0;
                fields.push(...geminiFields);
                    externalAiUsed = true;
              }
            }
          }
          providerName = "gemini";
          modelVersion = config.chatModel;
          (result as OcrPageResult).qualityDetails.externalAiRequested = true;
        } catch {
          result.qualityDetails.externalAiError = "Gemini Vision was unavailable; local OCR was retained.";
        }
      }
    }
  }

  if (fields.length === 0) {
    fields = pages.flatMap((page) =>
      extractMedicalFields({
        documentId: document.id,
        text: page.text,
        pageNumber: page.pageNumber,
        ocrConfidence: page.ocrConfidence,
        providerName: page.engineName,
        modelVersion: page.engineVersion,
        method: page.engineName === "pdf_text_extraction" ? "direct_pdf_text" : "tesseract",
      })
    );
  }

  const needsReview = pages.some((page) =>
    page.qualityStatus === "LOW" ||
    page.qualityStatus === "UNREADABLE" ||
    page.qualityStatus === "NEEDS_MANUAL_REVIEW"
  ) || fields.some((field) => field.flaggedUncertain);

  const firstText = pages.map((page) => page.text).join("\n");
  const reportDateMatch = firstText.match(/(?:report|result)\s*date\s*[:\-]?\s*(\d{4}-\d{2}-\d{2}|\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})/i);
  const labMatch = firstText.match(/(?:laboratory|lab|hospital|diagnostics)\s*[:\-]\s*(.{3,80})/i);

  const result: MedicalExtractionResult = {
    documentId: document.id,
    status: needsReview ? "NEEDS_REVIEW" : "PROCESSED",
    providerName,
    modelVersion,
    externalAiUsed,
    pages,
    fields,
    metadata: {
      reportDate: reportDateMatch?.[1],
      laboratoryName: labMatch?.[1]?.trim(),
      patientName: geminiMetadata.patientName,
      patientAge: geminiMetadata.patientAge,
      patientSex: geminiMetadata.patientSex,
      patientIdentifier: geminiMetadata.patientIdentifier,
      hospitalName: geminiMetadata.hospitalName,
      referringDoctor: geminiMetadata.referringDoctor,
      collectionDate: geminiMetadata.collectionDate,
      sampleType: geminiMetadata.sampleType,
      reportIdentifier: geminiMetadata.reportIdentifier,
      pageCount: pages.length,
      ownershipReviewRequired: false,
    },
    errors: [],
    processedAt: new Date().toISOString(),
  };

  void createHash("sha256").update(bytes).digest("hex");
  return result;
}
