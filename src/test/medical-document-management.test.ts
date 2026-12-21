import { describe, expect, it } from "vitest";
import { validateDocumentFile, validatePdfSignature } from "@/lib/documents/document-validation";
import { MEDICAL_DOCUMENT_CATEGORIES } from "@/lib/documents/document-types";

describe("medical document validation", () => {
  it("accepts a PDF file with a matching MIME type", () => {
    const file = new File([new Uint8Array([37, 80, 68, 70, 45])], "report.pdf", { type: "application/pdf" });
    expect(validateDocumentFile(file).valid).toBe(true);
  });

  it("rejects unsupported formats and MIME mismatches", () => {
    expect(validateDocumentFile(new File(["data"], "report.txt", { type: "text/plain" })).valid).toBe(false);
    expect(validateDocumentFile(new File(["data"], "report.pdf", { type: "text/plain" })).valid).toBe(false);
  });

  it("rejects empty and oversized files", () => {
    expect(validateDocumentFile(new File([], "empty.pdf", { type: "application/pdf" })).valid).toBe(false);
    const large = new Uint8Array(15 * 1024 * 1024 + 1);
    expect(validateDocumentFile(new File([large], "large.pdf", { type: "application/pdf" })).valid).toBe(false);
  });

  it("validates a PDF header and exposes the category set", () => {
    expect(validatePdfSignature(new Uint8Array([37, 80, 68, 70, 45]))).toBe(true);
    expect(validatePdfSignature(new Uint8Array([0, 1, 2, 3]))).toBe(false);
    expect(MEDICAL_DOCUMENT_CATEGORIES).toContain("Complete Blood Count");
  });
});
