import type { OcrQualityStatus } from "./ocr-types";

export function assessOcrQuality(text: string, options?: { confidence?: number }) {
  const normalized = text.trim();
  const alphanumeric = (normalized.match(/[A-Za-z0-9]/g) ?? []).length;
  const suspicious = (normalized.match(/[\uFFFD�]/g) ?? []).length;
  const digits = (normalized.match(/\d/g) ?? []).length;
  const confidence = options?.confidence;
  let status: OcrQualityStatus = "HIGH";
  if (normalized.length < 20) status = "UNREADABLE";
  else if (alphanumeric < 30 || suspicious > 3) status = "LOW";
  else if (typeof confidence === "number" && confidence < 0.55) status = "LOW";
  else if (typeof confidence === "number" && confidence < 0.75) status = "ACCEPTABLE";
  else if (digits === 0) status = "NEEDS_MANUAL_REVIEW";

  return {
    status,
    details: {
      characterCount: normalized.length,
      alphanumericCount: alphanumeric,
      numericCharacterCount: digits,
      suspiciousCharacterCount: suspicious,
      engineConfidence: confidence ?? null,
    },
  };
}
