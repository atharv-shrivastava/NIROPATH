export type OcrQualityStatus = "HIGH" | "ACCEPTABLE" | "LOW" | "UNREADABLE" | "NEEDS_MANUAL_REVIEW";

export interface OcrTextBlock {
  text: string;
  confidence?: number;
  boundingBox?: { x: number; y: number; width: number; height: number };
  lineIndex?: number;
}

export interface OcrPageResult {
  pageNumber: number;
  text: string;
  blocks: OcrTextBlock[];
  engineName: string;
  engineVersion: string;
  ocrConfidence?: number;
  qualityStatus: OcrQualityStatus;
  qualityDetails: Record<string, unknown>;
  processedAt: string;
}

export interface MedicalExtractedField {
  fieldKey: string;
  fieldName: string;
  originalFieldName: string;
  canonicalFieldName?: string;
  rawValue: string;
  qualitativeValue?: string;
  numericValue?: number;
  unit?: string;
  referenceRange?: string;
  lowerReferenceBound?: number;
  upperReferenceBound?: number;
  comparisonOperator?: string;
  sourceReportedStatus?: "normal" | "high" | "low" | "abnormal" | "unspecified";
  specimenType?: string;
  collectionDate?: string;
  reportDate?: string;
  sourceDocumentId: string;
  sourcePage: number;
  sourceText: string;
  boundingBox?: { x: number; y: number; width: number; height: number };
  ocrConfidence?: number;
  extractionConfidence: number;
  confidenceCategory: "HIGH" | "MEDIUM" | "LOW" | "UNVERIFIED";
  extractionMethod: "direct_pdf_text" | "tesseract" | "gemini_vision" | "deterministic_table_parser";
  providerName: string;
  modelVersion?: string;
  validationStatus: "valid" | "pending" | "rejected";
  manualReviewStatus: "pending" | "confirmed" | "rejected";
  uncertaintyReason?: string;
  flaggedUncertain: boolean;
}

export interface MedicalDocumentMetadata {
  patientName?: string;
  patientAge?: string;
  patientSex?: string;
  patientIdentifier?: string;
  laboratoryName?: string;
  hospitalName?: string;
  referringDoctor?: string;
  reportDate?: string;
  collectionDate?: string;
  sampleType?: string;
  reportIdentifier?: string;
  pageCount: number;
  reportStatus?: string;
  ownershipReviewRequired: boolean;
}

export interface MedicalExtractionResult {
  documentId: string;
  status: "PROCESSED" | "NEEDS_REVIEW" | "FAILED";
  providerName: string;
  modelVersion?: string;
  externalAiUsed: boolean;
  pages: OcrPageResult[];
  fields: MedicalExtractedField[];
  metadata: MedicalDocumentMetadata;
  errors: string[];
  processedAt: string;
}
