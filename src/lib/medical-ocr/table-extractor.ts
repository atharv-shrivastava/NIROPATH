import { z } from "zod";
import type { MedicalExtractedField } from "./ocr-types";

const fieldSchema = z.object({
  fieldKey: z.string().min(1),
  fieldName: z.string().min(1),
  rawValue: z.string().min(1),
  numericValue: z.number().finite().optional(),
  unit: z.string().optional(),
  referenceRange: z.string().optional(),
  sourceReportedStatus: z.enum(["normal", "high", "low", "abnormal", "unspecified"]).optional(),
  sourcePage: z.number().int().positive(),
  sourceText: z.string(),
  extractionConfidence: z.number().min(0).max(1),
});

const CANONICAL_NAMES: Array<[RegExp, string, string]> = [
  [/^h[ae]emoglobin|haemoglobin|hemoglobin/i, "haemoglobin", "Hemoglobin"],
  [/wbc|white blood/i, "wbc", "WBC count"],
  [/rbc|red blood/i, "rbc", "RBC count"],
  [/platelet/i, "platelets", "Platelet count"],
  [/hba1c|glycated|a1c/i, "hba1c", "HbA1c"],
  [/fasting.*(glucose|sugar)|glucose.*fasting/i, "fasting_glucose", "Fasting blood glucose"],
  [/post.*(prandial|meal).*glucose/i, "postprandial_glucose", "Postprandial blood glucose"],
  [/random.*glucose/i, "random_glucose", "Random blood glucose"],
  [/total.*cholesterol/i, "total_cholesterol", "Total cholesterol"],
  [/hdl.*cholesterol|hdl/i, "hdl_cholesterol", "HDL cholesterol"],
  [/ldl.*cholesterol|ldl/i, "ldl_cholesterol", "LDL cholesterol"],
  [/triglycer/i, "triglycerides", "Triglycerides"],
  [/alt|sgpt/i, "alt_sgpt", "ALT / SGPT"],
  [/ast|sgot/i, "ast_sgot", "AST / SGOT"],
  [/alkaline.*phosph|^alp$/i, "alp", "ALP"],
  [/gamma.*gt|ggt/i, "ggt", "GGT"],
  [/bilirubin.*direct|direct.*bilirubin/i, "direct_bilirubin", "Direct bilirubin"],
  [/bilirubin.*total|total.*bilirubin/i, "total_bilirubin", "Total bilirubin"],
  [/creatinine/i, "creatinine", "Creatinine"],
  [/blood.*urea|urea/i, "blood_urea", "Blood urea"],
  [/bun/i, "bun", "BUN"],
  [/uric.*acid/i, "uric_acid", "Uric acid"],
  [/egfr/i, "egfr", "eGFR"],
  [/^tsh|thyroid stimulating/i, "tsh", "TSH"],
  [/free.*t3/i, "free_t3", "Free T3"],
  [/free.*t4/i, "free_t4", "Free T4"],
  [/^t3$/i, "t3", "T3"],
  [/^t4$/i, "t4", "T4"],
];

function canonicalize(name: string) {
  for (const [pattern, key, label] of CANONICAL_NAMES) {
    if (pattern.test(name)) return { key, label };
  }
  const key = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "unknown_parameter";
  return { key, label: name };
}

function parseNumeric(raw: string) {
  const cleaned = raw.trim().replace(/,/g, "");
  if (/^[<>≤≥]?\s*-?\d+(?:\.\d+(?:e[+-]?\d+)?)?$/.test(cleaned)) {
    const numberText = cleaned.replace(/[<>≤≥]/g, "").trim();
    const value = Number(numberText);
    return Number.isFinite(value) ? value : undefined;
  }
  return undefined;
}

function parseRange(rawRange?: string) {
  if (!rawRange) return {};
  const range = rawRange.trim();
  const between = range.match(/(-?\d+(?:\.\d+)?)\s*(?:[-–]|to)\s*(-?\d+(?:\.\d+)?)/i);
  if (between) return { lowerReferenceBound: Number(between[1]), upperReferenceBound: Number(between[2]) };
  const less = range.match(/(?:less\s+than|<)\s*(-?\d+(?:\.\d+)?)/i);
  if (less) return { upperReferenceBound: Number(less[1]), comparisonOperator: "<" };
  const greater = range.match(/(?:greater\s+than|>)\s*(-?\d+(?:\.\d+)?)/i);
  if (greater) return { lowerReferenceBound: Number(greater[1]), comparisonOperator: ">" };
  return {};
}

export function extractMedicalFields(params: {
  documentId: string;
  text: string;
  pageNumber: number;
  ocrConfidence?: number;
  providerName: string;
  modelVersion?: string;
  method: MedicalExtractedField["extractionMethod"];
}) {
  const fields: MedicalExtractedField[] = [];
  const lines = params.text.split(/\n+/);
  for (const line of lines) {
    const match = line.match(/^([^:|\t]{2,60})\s*(?:[:|]|\t)\s*(<<?|>>?|≤|≥)?\s*(\d[\d,]*(?:\.\d+)?(?:e[+-]?\d+)?)\s*([A-Za-zµμ%\/^0-9²³.()-]*)\s*(?:([0-9.– -]+(?:g\/dL|mg\/dL|%|U\/L|mIU\/L|uIU\/mL|cells\/µL|\/uL)?)?)$/i);
    if (!match) continue;
    const [, printedName, operator, valueText, unitText, rangeText] = match;
    const rawValue = `${operator ?? ""}${valueText}`.replace(/\s+/g, "");
    const numericValue = parseNumeric(rawValue);
    const referenceRange = rangeText?.trim() || undefined;
    const canonical = canonicalize(printedName.trim());
    const range = parseRange(referenceRange);
    let status: MedicalExtractedField["sourceReportedStatus"] = "unspecified";
    if (numericValue !== undefined && range.lowerReferenceBound !== undefined && range.upperReferenceBound !== undefined) {
      status = numericValue < range.lowerReferenceBound
        ? "low"
        : numericValue > range.upperReferenceBound
          ? "high"
          : "normal";
    }
    const extractionConfidence = typeof params.ocrConfidence === "number"
      ? Math.min(0.95, params.ocrConfidence)
      : 0.78;
    const confidenceCategory = extractionConfidence >= 0.85 ? "HIGH" : extractionConfidence >= 0.65 ? "MEDIUM" : "LOW";
    const suspicious = /[OIl]/.test(valueText) || (!numericValue && !/positive|negative|reactive|detected|trace/i.test(rawValue));
    const field: MedicalExtractedField = {
      fieldKey: canonical.key,
      fieldName: canonical.label,
      originalFieldName: printedName.trim(),
      canonicalFieldName: canonical.label,
      rawValue,
      numericValue,
      unit: unitText || undefined,
      referenceRange,
      ...range,
      sourceReportedStatus: status,
      sourceDocumentId: params.documentId,
      sourcePage: params.pageNumber,
      sourceText: line.trim(),
      ocrConfidence: params.ocrConfidence,
      extractionConfidence,
      confidenceCategory: suspicious ? "UNVERIFIED" : confidenceCategory,
      extractionMethod: params.method,
      providerName: params.providerName,
      modelVersion: params.modelVersion,
      validationStatus: suspicious ? "pending" : "valid",
      manualReviewStatus: "pending",
      flaggedUncertain: suspicious || extractionConfidence < 0.75,
      uncertaintyReason: suspicious
        ? "The extracted value or alignment requires manual verification."
        : extractionConfidence < 0.75
          ? "OCR confidence is below the review threshold."
          : undefined,
    };
    const parsed = fieldSchema.safeParse({
      fieldKey: field.fieldKey,
      fieldName: field.fieldName,
      rawValue: field.rawValue,
      numericValue: field.numericValue,
      unit: field.unit,
      referenceRange: field.referenceRange,
      sourceReportedStatus: field.sourceReportedStatus,
      sourcePage: field.sourcePage,
      sourceText: field.sourceText,
      extractionConfidence: field.extractionConfidence,
    });
    if (parsed.success) fields.push(field);
  }

  const unique = new Map<string, MedicalExtractedField>();
  for (const field of fields) {
    const key = `${field.fieldKey}:${field.sourcePage}:${field.rawValue}:${field.unit ?? ""}`;
    if (!unique.has(key)) unique.set(key, field);
  }
  return Array.from(unique.values());
}
