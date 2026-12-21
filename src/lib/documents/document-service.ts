import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { documentStorage, createDocumentObjectKey } from "./document-storage";
import { validateDocumentFile, validatePdfSignature } from "./document-validation";
import {
  deleteDatabaseDocument,
  findDocumentByHash,
  getDatabaseStorageKey,
  getDatabaseDocument,
  insertDocument,
  insertProcessingJob,
  isDocumentDatabaseConfigured,
  listDatabaseDocuments,
  listProcessingJobs,
  updateDatabaseDocument,
} from "./document-database";
import type {
  DocumentProcessingJob,
  MedicalDocumentRecord,
  ProcessingStatus,
} from "./document-types";

const localRoot = path.join(process.cwd(), ".niropath-data");
const localIndex = path.join(localRoot, "medical-documents.json");

async function readLocalIndex(): Promise<MedicalDocumentRecord[]> {
  try {
    return JSON.parse(await readFile(localIndex, "utf8")) as MedicalDocumentRecord[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function writeLocalIndex(records: MedicalDocumentRecord[]) {
  await mkdir(localRoot, { recursive: true });
  await writeFile(localIndex, JSON.stringify(records, null, 2), { mode: 0o600 });
}

function mapDatabaseDocument(row: Record<string, unknown>): MedicalDocumentRecord {
  return {
    id: String(row.document_id),
    ownerUserId: String(row.owner_user_id),
    documentName: String(row.document_name ?? row.file_name ?? "Medical document"),
    originalFileName: String(row.original_file_name ?? row.file_name ?? ""),
    category: String(row.category ?? row.document_type ?? "Other Medical Documents"),
    reportDate: row.report_date ? String(row.report_date).slice(0, 10) : null,
    healthcareProvider: row.healthcare_provider ? String(row.healthcare_provider) : null,
    doctorName: row.doctor_name ? String(row.doctor_name) : null,
    mimeType: String(row.mime_type),
    format: String(row.mime_type).includes("pdf") ? "PDF" : String(row.mime_type).split("/")[1]?.toUpperCase() ?? "UNKNOWN",
    fileSizeBytes: Number(row.file_size_bytes),
    contentHash: String(row.content_hash ?? ""),
    storageObjectKey: String(row.storage_object_key),
    status: String(row.processing_status ?? row.status ?? "UPLOADED") as ProcessingStatus,
    processingError: row.processing_error ? String(row.processing_error) : null,
    notes: row.notes ? String(row.notes) : null,
    verificationStatus: String(row.verification_status ?? "unverified") as MedicalDocumentRecord["verificationStatus"],
    uploadedAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    storedAt: row.stored_at ? String(row.stored_at) : null,
  };
}

export async function findDuplicate(ownerUserId: string, contentHash: string) {
  if (isDocumentDatabaseConfigured()) return await findDocumentByHash(ownerUserId, contentHash);
  const records = await readLocalIndex();
  return records.find((record) => record.ownerUserId === ownerUserId && record.contentHash === contentHash)?.id;
}

export async function uploadDocument(params: {
  ownerUserId: string;
  file: File;
  documentName?: string;
  category?: string;
  reportDate?: string;
  healthcareProvider?: string;
  doctorName?: string;
  notes?: string;
  allowDuplicate: boolean;
}) {
  const validation = validateDocumentFile(params.file);
  if (!validation.valid) throw new Error(validation.error);

  const bytes = new Uint8Array(await params.file.arrayBuffer());
  if (params.file.type === "application/pdf" && !validatePdfSignature(bytes)) {
    throw new Error("The uploaded PDF is corrupt or does not contain a valid PDF header.");
  }

  const contentHash = createHash("sha256").update(bytes).digest("hex");
  const duplicateId = await findDuplicate(params.ownerUserId, contentHash);
  if (duplicateId && !params.allowDuplicate) {
    return { duplicateId, document: null, contentHash };
  }

  const now = new Date().toISOString();
  const id = randomUUID();
  const storageObjectKey = createDocumentObjectKey(params.ownerUserId, validation.ext);
  await documentStorage.put(storageObjectKey, bytes, params.file.type);

  const record: MedicalDocumentRecord = {
    id,
    ownerUserId: params.ownerUserId,
    documentName: params.documentName?.trim() || params.file.name,
    originalFileName: params.file.name,
    category: params.category?.trim() || "Other Medical Documents",
    reportDate: params.reportDate?.trim() || null,
    healthcareProvider: params.healthcareProvider?.trim() || null,
    doctorName: params.doctorName?.trim() || null,
    mimeType: params.file.type,
    format: validation.ext.slice(1).toUpperCase(),
    fileSizeBytes: params.file.size,
    contentHash,
    storageObjectKey,
    status: "QUEUED",
    processingError: null,
    notes: params.notes?.trim() || null,
    verificationStatus: "unverified",
    uploadedAt: now,
    updatedAt: now,
    storedAt: now,
  };

  const job: DocumentProcessingJob = {
    id: randomUUID(),
    documentId: id,
    status: "QUEUED",
    attemptCount: 1,
    errorMessage: null,
    createdAt: now,
    updatedAt: now,
    startedAt: null,
    completedAt: null,
  };

  if (isDocumentDatabaseConfigured()) {
    await insertDocument(record);
    await insertProcessingJob(job);
  } else {
    const records = await readLocalIndex();
    await writeLocalIndex([record, ...records]);
  }

  return { duplicateId: null, document: record, contentHash };
}

export async function listDocuments(ownerUserId: string) {
  if (isDocumentDatabaseConfigured()) {
    const rows = await listDatabaseDocuments(ownerUserId);
    return rows.map((row) => mapDatabaseDocument(row as Record<string, unknown>));
  }
  return (await readLocalIndex()).filter((record) => record.ownerUserId === ownerUserId);
}

export async function getDocument(ownerUserId: string, id: string) {
  if (isDocumentDatabaseConfigured()) {
    const row = await getDatabaseDocument(ownerUserId, id);
    return row ? mapDatabaseDocument(row) : null;
  }
  return (await readLocalIndex()).find((record) => record.ownerUserId === ownerUserId && record.id === id) ?? null;
}

export async function updateDocument(ownerUserId: string, id: string, patch: Record<string, unknown>) {
  if (isDocumentDatabaseConfigured()) {
    const row = await updateDatabaseDocument(ownerUserId, id, patch);
    return row ? mapDatabaseDocument(row) : null;
  }
  const records = await readLocalIndex();
  const index = records.findIndex((record) => record.ownerUserId === ownerUserId && record.id === id);
  if (index < 0) return null;
  const current = records[index];
  const updated = {
    ...current,
    ...(typeof patch.documentName === "string" ? { documentName: patch.documentName } : {}),
    ...(typeof patch.category === "string" ? { category: patch.category } : {}),
    ...(typeof patch.reportDate === "string" ? { reportDate: patch.reportDate || null } : {}),
    ...(typeof patch.healthcareProvider === "string" ? { healthcareProvider: patch.healthcareProvider || null } : {}),
    ...(typeof patch.doctorName === "string" ? { doctorName: patch.doctorName || null } : {}),
    ...(typeof patch.notes === "string" ? { notes: patch.notes } : {}),
    ...(typeof patch.verificationStatus === "string"
      ? { verificationStatus: patch.verificationStatus as MedicalDocumentRecord["verificationStatus"] }
      : {}),
    ...(typeof (patch as Record<string, unknown>).status === "string"
      ? { status: (patch as Record<string, unknown>).status as ProcessingStatus }
      : {}),
    updatedAt: new Date().toISOString(),
  };
  records[index] = updated;
  await writeLocalIndex(records);
  return updated;
}

export async function deleteDocument(ownerUserId: string, id: string) {
  if (isDocumentDatabaseConfigured()) {
    const objectKey = await getDatabaseStorageKey(ownerUserId, id);
    if (!objectKey) return false;
    await documentStorage.delete(objectKey);
    return Boolean(await deleteDatabaseDocument(ownerUserId, id));
  }
  const records = await readLocalIndex();
  const record = records.find((item) => item.ownerUserId === ownerUserId && item.id === id);
  if (!record) return false;
  await documentStorage.delete(record.storageObjectKey);
  await writeLocalIndex(records.filter((item) => item.id !== id));
  return true;
}

export async function retryDocument(ownerUserId: string, id: string) {
  const record = await getDocument(ownerUserId, id);
  if (!record) return null;
  if (isDocumentDatabaseConfigured()) {
    await insertProcessingJob({
      id: randomUUID(),
      documentId: id,
      status: "QUEUED",
      attemptCount: 1,
      errorMessage: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      startedAt: null,
      completedAt: null,
    });
  }
  return await updateDocument(ownerUserId, id, { status: "QUEUED" } as unknown as Record<string, unknown>);
}

export async function getProcessingJobs(ownerUserId: string, id: string) {
  if (isDocumentDatabaseConfigured()) {
    const rows = await listProcessingJobs(ownerUserId, id);
    return rows.map((row) => ({
      id: String(row.job_id),
      documentId: String(row.document_id),
      status: String(row.processing_status ?? row.status),
      attemptCount: Number(row.attempt_count ?? 1),
      errorMessage: row.error_message ? String(row.error_message) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      startedAt: row.started_at ? String(row.started_at) : null,
      completedAt: row.completed_at ? String(row.completed_at) : null,
    }));
  }
  const record = await getDocument(ownerUserId, id);
  if (!record) return null;
  return [{
    id: `local-${record.id}`,
    documentId: record.id,
    status: record.status,
    attemptCount: 1,
    errorMessage: record.processingError,
    createdAt: record.uploadedAt,
    updatedAt: record.updatedAt,
    startedAt: record.status === "PROCESSING" ? record.updatedAt : null,
    completedAt: record.status === "PROCESSED" ? record.updatedAt : null,
  }];
}

export function getDocumentFile(record: MedicalDocumentRecord) {
  return documentStorage.get(record.storageObjectKey);
}
