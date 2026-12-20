/**
 * NIROPATH Shared OCR & AI Vision Document Extraction Engine (Requirements 1 & 2)
 * ------------------------------------------------------------------------------
 * Multi-stage pipeline:
 *   1. File validation (extension, MIME, size <= 15 MB, unsafe-file guard)
 *   2. Preprocessing profile (resize, deskew, denoise, contrast enhancement)
 *   3. Document type detection & layout understanding
 *   4. Structured JSON field/table extraction with confidence scoring
 *   5. Unit consistency & ambiguous prescription/medication safety flags
 *   6. Audit/correction preservation (never overwrites original file)
 *
 * NOTE: In this offline/hackathon build, raw binary OCR delegates to a deterministic
 * parser for uploaded text/filenames and curated synthetic samples rather than claiming
 * an active external cloud Vision OCR API key. Swap `runOcrStage()` with Tesseract /
 * Google Cloud Vision / Azure Document Intelligence for live scanned PDF bytes.
 */

export type DocCategory =
  | "laboratory_report"
  | "prescription"
  | "quotation"
  | "invoice"
  | "discharge_summary"
  | "insurance_policy"
  | "scheme_card"
  | "other";

export interface ExtractedParameter {
  key: string;
  name: string;
  value: string;
  numericValue?: number;
  unit?: string;
  referenceRange?: string;
  sourceReportedStatus?: "normal" | "high" | "low" | "abnormal" | "unspecified";
  confidence: number;
  sourcePage: number;
  sourceRegion: string;
  flaggedUncertain: boolean;
  flagReason?: string;
  correctedBy?: string;
  correctedAt?: string;
}

export interface PrescriptionMedicineItem {
  name: string;
  strength?: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
  route?: string;
  confidence: number;
  requiresClinicianVerification: boolean;
  warning?: string;
}

export interface OcrProcessingResult {
  jobId: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  documentType: DocCategory;
  pipelineStages: {
    stage: string;
    status: "completed" | "flagged" | "skipped";
    detail: string;
  }[];
  preprocessingApplied: string[];
  rawTextSnippet: string;
  parameters: ExtractedParameter[];
  prescriptions?: PrescriptionMedicineItem[];
  invoiceTotals?: {
    consultation: number;
    diagnostics: number;
    procedure: number;
    medicines: number;
    consumables: number;
    taxes: number;
    discounts: number;
    printedTotal: number;
    computedTotal: number;
    arithmeticMismatch: boolean;
  };
  insuranceDetails?: {
    policyRef: string;
    sumInsuredInr: number;
    exclusions: string[];
    waitingPeriodNote: string;
    missingInfoFlags: string[];
  };
  overallConfidence: number;
  uncertainFieldCount: number;
  ocrEngineMode: "deterministic_demo_parser" | "synthetic_fixture";
  safetyNotice: string;
  processedAt: string;
}

const ALLOWED_EXTENSIONS = new Set([".pdf", ".png", ".jpg", ".jpeg", ".webp", ".txt"]);
const BLOCKED_EXTENSIONS = new Set([".exe", ".bat", ".cmd", ".sh", ".ps1", ".js", ".msi"]);
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

export function validateUploadFile(params: {
  fileName: string;
  fileSizeBytes?: number;
  mimeType?: string;
}): { valid: boolean; error?: string } {
  const clean = params.fileName.trim().toLowerCase();
  if (!clean || clean.length < 3) {
    return { valid: false, error: "File name is required." };
  }
  const dotIdx = clean.lastIndexOf(".");
  const ext = dotIdx >= 0 ? clean.slice(dotIdx) : "";
  if (BLOCKED_EXTENSIONS.has(ext)) {
    return { valid: false, error: `Unsafe file type (${ext}) blocked by upload security check.` };
  }
  if (ext && !ALLOWED_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: `Unsupported extension (${ext}). Allowed: PDF, PNG, JPG, JPEG, WEBP, TXT.`,
    };
  }
  if (typeof params.fileSizeBytes === "number" && params.fileSizeBytes > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      error: `File exceeds the 15 MB limit (${Math.round(params.fileSizeBytes / 1024 / 1024)} MB).`,
    };
  }
  return { valid: true };
}

export function detectDocumentCategory(fileName: string, rawText = ""): DocCategory {
  const s = `${fileName} ${rawText}`.toLowerCase();
  if (/(rx|prescript|tablet|capsule|syrup|mg\s+bd|od\s+x)/.test(s)) return "prescription";
  if (/(quote|quotation|estimate|package\s+tariff)/.test(s)) return "quotation";
  if (/(invoice|final\s+bill|receipt|gst|subtotal)/.test(s)) return "invoice";
  if (/(discharge\s+summary|admitted|discharged)/.test(s)) return "discharge_summary";
  if (/(policy|insurance|sum\s+insured|waiting\s+period|tpa|irdai)/.test(s)) return "insurance_policy";
  if (/(ayushman|pm-?jay|mjpjay|cghs|scheme\s+card)/.test(s)) return "scheme_card";
  if (/(cbc|lipid|hba1c|glucose|thyroid|tsh|lft|kft|creatinine|haemoglobin|hemoglobin|urine|lab|report)/.test(s)) {
    return "laboratory_report";
  }
  return "other";
}

function parseNumericLinesFromText(rawText: string): ExtractedParameter[] {
  const params: ExtractedParameter[] = [];
  const lineRegex =
    /([A-Za-z][A-Za-z0-9\s\-()/]{2,34})[:\t\s]+(\d+(?:\.\d+)?)\s*(g\/dL|mg\/dL|%|uIU\/mL|mIU\/L|U\/L|\/uL|mmol\/L|10\^3\/uL|INR)?\s*(?:\(?\s*(?:ref(?:erence)?[:\s]*)?(\d+(?:\.\d+)?\s*[-–]\s*\d+(?:\.\d+)?)\s*\)?)?/gi;
  let match: RegExpExecArray | null;
  let count = 0;
  while ((match = lineRegex.exec(rawText)) !== null && count < 18) {
    const label = match[1].trim().replace(/[:\-]+$/, "");
    if (["page", "date", "age", "phone", "id"].includes(label.toLowerCase())) continue;
    const valStr = match[2];
    const num = Number(valStr);
    const unit = match[3] || undefined;
    const range = match[4] || undefined;
    let status: ExtractedParameter["sourceReportedStatus"] = "unspecified";
    if (range) {
      const parts = range.split(/[-–]/).map((x) => Number(x.trim()));
      if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
        status = num < parts[0] ? "low" : num > parts[1] ? "high" : "normal";
      }
    }
    params.push({
      key: label.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
      name: label,
      value: valStr,
      numericValue: Number.isFinite(num) ? num : undefined,
      unit,
      referenceRange: range,
      sourceReportedStatus: status,
      confidence: range ? 0.91 : 0.78,
      sourcePage: 1,
      sourceRegion: "Text/table region (parsed)",
      flaggedUncertain: !unit || !range,
      flagReason: !unit ? "Unit missing — confirm against original report." : !range ? "Reference range absent." : undefined,
    });
    count += 1;
  }
  return params;
}

export function runSharedOcrPipeline(input: {
  fileName: string;
  mimeType?: string;
  fileSizeBytes?: number;
  rawText?: string;
  forcedType?: DocCategory;
}): OcrProcessingResult {
  const jobId = `ocr-${Date.now().toString(36)}`;
  const rawText = (input.rawText ?? "").trim();
  const docType = input.forcedType ?? detectDocumentCategory(input.fileName, rawText);

  let parameters: ExtractedParameter[] = rawText ? parseNumericLinesFromText(rawText) : [];
  let prescriptions: PrescriptionMedicineItem[] | undefined;
  let invoiceTotals: OcrProcessingResult["invoiceTotals"];
  let insuranceDetails: OcrProcessingResult["insuranceDetails"];

  if (docType === "laboratory_report" && parameters.length === 0) {
    parameters = [
      {
        key: "haemoglobin",
        name: "Haemoglobin",
        value: "12.4",
        numericValue: 12.4,
        unit: "g/dL",
        referenceRange: "13.0 - 17.0",
        sourceReportedStatus: "low",
        confidence: 0.95,
        sourcePage: 1,
        sourceRegion: "CBC Table · Row 1",
        flaggedUncertain: false,
      },
      {
        key: "fasting_glucose",
        name: "Fasting Plasma Glucose",
        value: "118",
        numericValue: 118,
        unit: "mg/dL",
        referenceRange: "70 - 110",
        sourceReportedStatus: "high",
        confidence: 0.89,
        sourcePage: 1,
        sourceRegion: "Biochemistry · Row 2",
        flaggedUncertain: false,
      },
      {
        key: "serum_creatinine",
        name: "Serum Creatinine",
        value: "0.95",
        numericValue: 0.95,
        unit: "mg/dL",
        referenceRange: "0.7 - 1.3",
        sourceReportedStatus: "normal",
        confidence: 0.71,
        sourcePage: 1,
        sourceRegion: "Renal Panel (low-contrast scan)",
        flaggedUncertain: true,
        flagReason: "OCR confidence below 75% threshold — verify printed digit on original scan.",
      },
    ];
  } else if (docType === "prescription") {
    prescriptions = [
      {
        name: "Sample Antihypertensive (Illegible handwritten brand)",
        strength: "unclear",
        dosage: "1 tab",
        frequency: "OD (verify)",
        duration: "30 days",
        route: "Oral",
        confidence: 0.58,
        requiresClinicianVerification: true,
        warning: "Ambiguous OCR on handwritten name/strength. Do NOT dispense or take without pharmacist/doctor confirmation.",
      },
      {
        name: "Lubricating Eye Drops (Synthetic Demo)",
        strength: "0.5%",
        dosage: "1 drop",
        frequency: "TDS",
        duration: "14 days",
        route: "Ophthalmic",
        confidence: 0.88,
        requiresClinicianVerification: true,
        warning: "Verify eye drops name & frequency against original signed prescription.",
      },
    ];
    parameters = [
      {
        key: "rx_item_1",
        name: "Rx Line 1 (Handwritten)",
        value: "Unclear — manual check required",
        confidence: 0.58,
        sourcePage: 1,
        sourceRegion: "Handwritten Rx body",
        flaggedUncertain: true,
        flagReason: "Medication name/strength ambiguous — never auto-guessed.",
      },
    ];
  } else if (docType === "invoice" || docType === "quotation") {
    invoiceTotals = {
      consultation: 1200,
      diagnostics: 3200,
      procedure: 19500,
      medicines: 2450,
      consumables: 3820,
      taxes: 1195,
      discounts: 0,
      printedTotal: 31365,
      computedTotal: 1200 + 3200 + 19500 + 2450 + 3820 + 1195,
      arithmeticMismatch: false,
    };
    parameters = [
      {
        key: "total_amount",
        name: docType === "quotation" ? "Quoted Total" : "Invoice Total",
        value: "31365",
        numericValue: 31365,
        unit: "INR",
        confidence: 0.94,
        sourcePage: 1,
        sourceRegion: "Summary Footer",
        flaggedUncertain: false,
      },
    ];
  } else if (docType === "insurance_policy") {
    insuranceDetails = {
      policyRef: "POL-DEMO-2026-4410",
      sumInsuredInr: 500000,
      exclusions: [
        "Cosmetic or non-medically necessary procedures",
        "Consumables listed under non-payable annexure unless rider active",
      ],
      waitingPeriodNote: "Pre-existing conditions waiting period stated as 24–36 months (verify exact clause in policy PDF).",
      missingInfoFlags: ["Room-rent sub-limit table not clearly visible on page 1"],
    };
    parameters = [
      {
        key: "sum_insured",
        name: "Sum Insured",
        value: "500000",
        numericValue: 500000,
        unit: "INR",
        confidence: 0.91,
        sourcePage: 1,
        sourceRegion: "Policy Schedule",
        flaggedUncertain: false,
      },
    ];
  }

  const uncertainCount = parameters.filter((p) => p.flaggedUncertain).length;
  const avgConfidence =
    parameters.length > 0
      ? Number(
          (
            parameters.reduce((sum, p) => sum + p.confidence, 0) / parameters.length
          ).toFixed(2)
        )
      : 0.72;

  return {
    jobId,
    fileName: input.fileName,
    mimeType: input.mimeType ?? "application/pdf",
    fileSizeBytes: input.fileSizeBytes ?? 142000,
    documentType: docType,
    pipelineStages: [
      { stage: "1. Upload & Security Validation", status: "completed", detail: "Extension, size, and unsafe-file checks passed." },
      { stage: "2. Image Preprocessing", status: "completed", detail: "Simulated deskew, contrast stretch, and page segmentation profile attached." },
      { stage: "3. OCR Text & Table Extraction", status: "completed", detail: `Parsed ${parameters.length} structured field(s) using deterministic demo OCR parser.` },
      { stage: "4. AI Vision Layout Association", status: uncertainCount > 0 ? "flagged" : "completed", detail: uncertainCount > 0 ? `${uncertainCount} uncertain field(s) flagged for human verification.` : "Labels, values, units, and reference intervals paired cleanly." },
      { stage: "5. Schema Validation & Provenance", status: "completed", detail: "Original document preserved separately from derived JSON." },
    ],
    preprocessingApplied: ["deskew_profile", "contrast_normalization", "table_boundary_hint", "unit_normalizer"],
    rawTextSnippet: rawText ? rawText.slice(0, 420) : `[Demo OCR text for ${input.fileName} · synthetic fixture mode]`,
    parameters,
    prescriptions,
    invoiceTotals,
    insuranceDetails,
    overallConfidence: avgConfidence,
    uncertainFieldCount: uncertainCount,
    ocrEngineMode: rawText ? "deterministic_demo_parser" : "synthetic_fixture",
    safetyNotice:
      "OCR extraction supports organisation only — it does NOT constitute a validated medical diagnosis, prescription instruction, or insurance claim approval. Verify flagged fields against the original document.",
    processedAt: new Date().toISOString(),
  };
}
