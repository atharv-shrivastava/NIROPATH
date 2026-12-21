export const MEDICAL_DOCUMENT_CATEGORIES = [
  "Blood Test",
  "Complete Blood Count",
  "Lipid Profile",
  "Liver Function Test",
  "Kidney Function Test",
  "Thyroid Function Test",
  "Diabetes Report",
  "Urine Test",
  "Radiology",
  "X-Ray",
  "MRI",
  "CT Scan",
  "Ultrasound",
  "ECG",
  "Prescription",
  "Discharge Summary",
  "Doctor Consultation",
  "Vaccination Record",
  "Other Medical Documents",
] as const;

export type MedicalDocumentCategory = (typeof MEDICAL_DOCUMENT_CATEGORIES)[number];
export type ProcessingStatus =
  | "UPLOADED"
  | "VALIDATING"
  | "STORED"
  | "QUEUED"
  | "PROCESSING"
  | "PROCESSED"
  | "FAILED"
  | "NEEDS_REVIEW"
  | "CANCELLED";

export interface MedicalDocumentRecord {
  id: string;
  ownerUserId: string;
  documentName: string;
  originalFileName: string;
  category: string;
  reportDate: string | null;
  healthcareProvider: string | null;
  doctorName: string | null;
  mimeType: string;
  format: string;
  fileSizeBytes: number;
  contentHash: string;
  storageObjectKey: string;
  status: ProcessingStatus;
  processingError: string | null;
  notes: string | null;
  verificationStatus: "unverified" | "verified" | "rejected";
  uploadedAt: string;
  updatedAt: string;
  storedAt: string | null;
}

export interface DocumentProcessingJob {
  id: string;
  documentId: string;
  status: ProcessingStatus;
  attemptCount: number;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  completedAt: string | null;
}
