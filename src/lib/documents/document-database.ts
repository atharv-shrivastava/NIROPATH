import { neon } from "@neondatabase/serverless";
import type { DocumentProcessingJob, MedicalDocumentRecord } from "./document-types";

export function isDocumentDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

function db() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured");
  return neon(process.env.DATABASE_URL);
}

export async function insertDocument(row: MedicalDocumentRecord) {
  const sql = db();
  await sql.query(
    `INSERT INTO medical_documents
      (document_id, owner_user_id, file_name, document_name, original_file_name,
       mime_type, file_size_bytes, document_type, category, report_date,
       healthcare_provider, doctor_name, storage_object_key, content_hash,
       notes, verification_status, processing_status, status, stored_at, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)`,
    [row.id, row.ownerUserId, row.originalFileName, row.documentName, row.originalFileName,
     row.mimeType, row.fileSizeBytes, row.category, row.category, row.reportDate,
     row.healthcareProvider, row.doctorName, row.storageObjectKey, row.contentHash,
     row.notes, row.verificationStatus, row.status, row.status, row.storedAt,
     row.uploadedAt, row.updatedAt]
  );
}

export async function findDocumentByHash(ownerUserId: string, contentHash: string) {
  const sql = db();
  const rows = await sql.query(
    `SELECT document_id FROM medical_documents
     WHERE owner_user_id = $1 AND content_hash = $2 LIMIT 1`,
    [ownerUserId, contentHash]
  );
  return rows[0]?.document_id as string | undefined;
}

export async function listDatabaseDocuments(ownerUserId: string) {
  const sql = db();
  return sql.query(
    `SELECT * FROM medical_documents WHERE owner_user_id = $1 ORDER BY created_at DESC`,
    [ownerUserId]
  );
}

export async function getDatabaseDocument(ownerUserId: string, id: string) {
  const sql = db();
  const rows = await sql.query(
    `SELECT * FROM medical_documents WHERE owner_user_id = $1 AND document_id = $2 LIMIT 1`,
    [ownerUserId, id]
  );
  return rows[0] as Record<string, unknown> | undefined;
}

export async function updateDatabaseDocument(ownerUserId: string, id: string, patch: Record<string, unknown>) {
  const sql = db();
  const fields: string[] = [];
  const values: unknown[] = [];
  const allowed: Record<string, string> = {
    documentName: "document_name",
    category: "category",
    reportDate: "report_date",
    healthcareProvider: "healthcare_provider",
    doctorName: "doctor_name",
    notes: "notes",
    verificationStatus: "verification_status",
    status: "processing_status",
  };
  for (const [key, value] of Object.entries(patch)) {
    if (allowed[key] !== undefined) {
      values.push(value);
      fields.push(`${allowed[key]} = $${values.length}`);
    }
  }
  if (fields.length === 0) return getDatabaseDocument(ownerUserId, id);
  values.push(ownerUserId, id);
  const rows = await sql.query(
    `UPDATE medical_documents SET ${fields.join(", ")}, updated_at = NOW()
     WHERE owner_user_id = $${values.length - 1} AND document_id = $${values.length}
     RETURNING *`,
    values
  );
  return rows[0] as Record<string, unknown> | undefined;
}

export async function deleteDatabaseDocument(ownerUserId: string, id: string) {
  const sql = db();
  const rows = await sql.query(
    `DELETE FROM medical_documents WHERE owner_user_id = $1 AND document_id = $2 RETURNING storage_object_key`,
    [ownerUserId, id]
  );
  return rows[0]?.storage_object_key as string | undefined;
}

export async function getDatabaseStorageKey(ownerUserId: string, id: string) {
  const sql = db();
  const rows = await sql.query(
    `SELECT storage_object_key FROM medical_documents
     WHERE owner_user_id = $1 AND document_id = $2 LIMIT 1`,
    [ownerUserId, id]
  );
  return rows[0]?.storage_object_key as string | undefined;
}

export async function insertProcessingJob(row: DocumentProcessingJob) {
  const sql = db();
  await sql.query(
    `INSERT INTO document_processing_jobs
      (job_id, document_id, engine_mode, status, processing_status, attempt_count,
       error_message, started_at, completed_at, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [row.id, row.documentId, "document_management", row.status, row.status,
     row.attemptCount, row.errorMessage, row.startedAt, row.completedAt,
     row.createdAt, row.updatedAt]
  );
}

export async function listProcessingJobs(ownerUserId: string, documentId: string) {
  const sql = db();
  return sql.query(
    `SELECT j.* FROM document_processing_jobs j
     JOIN medical_documents d ON d.document_id = j.document_id
     WHERE d.owner_user_id = $1 AND j.document_id = $2
     ORDER BY j.created_at DESC`,
    [ownerUserId, documentId]
  );
}
