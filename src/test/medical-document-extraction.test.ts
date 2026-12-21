import { describe, expect, it } from "vitest";
import { assessOcrQuality } from "@/lib/medical-ocr/ocr-quality";
import { extractMedicalFields } from "@/lib/medical-ocr/table-extractor";
import { normalizeOcrText } from "@/lib/medical-ocr/text-normalizer";

describe("medical OCR extraction", () => {
  it("normalizes OCR text without changing report values", () => {
    expect(normalizeOcrText("Hemoglobin\r\n13.2 g/dL\r\n\r\n\r\n")).toBe("Hemoglobin\n13.2 g/dL");
  });

  it("assesses low-density OCR output as unreadable", () => {
    expect(assessOcrQuality("report").status).toBe("UNREADABLE");
  });

  it("extracts a laboratory parameter with source evidence", () => {
    const fields = extractMedicalFields({
      documentId: "document-1",
      text: "Hemoglobin: 13.8 g/dL 12.0 - 15.5",
      pageNumber: 2,
      ocrConfidence: 0.91,
      providerName: "pdf_text_extraction",
      modelVersion: "pdfjs-dist",
      method: "direct_pdf_text",
    });
    expect(fields).toHaveLength(1);
    expect(fields[0].rawValue).toBe("13.8");
    expect(fields[0].unit).toBe("g/dL");
    expect(fields[0].sourcePage).toBe(2);
    expect(fields[0].referenceRange).toBe("12.0 - 15.5");
  });

  it("flags textual suspicious values for manual review", () => {
    const fields = extractMedicalFields({
      documentId: "document-1",
      text: "TSH: 5.4 uIU/mL 0.4 - 4.0",
      pageNumber: 1,
      ocrConfidence: 0.68,
      providerName: "tesseract",
      method: "tesseract",
    });
    expect(fields).toHaveLength(1);
    expect(fields[0].fieldName).toContain("TSH");
    expect(fields[0].flaggedUncertain).toBe(true);
  });
});
