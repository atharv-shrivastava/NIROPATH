-- NIROPATH Medical Document Management
-- Extends the existing document tables from 001 without recreating them.

ALTER TABLE medical_documents
  ADD COLUMN IF NOT EXISTS document_name TEXT,
  ADD COLUMN IF NOT EXISTS original_file_name TEXT,
  ADD COLUMN IF NOT EXISTS content_hash TEXT,
  ADD COLUMN IF NOT EXISTS category TEXT,
  ADD COLUMN IF NOT EXISTS report_date DATE,
  ADD COLUMN IF NOT EXISTS healthcare_provider TEXT,
  ADD COLUMN IF NOT EXISTS doctor_name TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS processing_status TEXT,
  ADD COLUMN IF NOT EXISTS processing_error TEXT,
  ADD COLUMN IF NOT EXISTS stored_at TIMESTAMPTZ;

UPDATE medical_documents
SET
  document_name = COALESCE(document_name, file_name),
  original_file_name = COALESCE(original_file_name, file_name),
  category = COALESCE(category, document_type),
  processing_status = COALESCE(processing_status, status, 'UPLOADED')
WHERE document_name IS NULL
   OR original_file_name IS NULL
   OR category IS NULL
   OR processing_status IS NULL;

ALTER TABLE document_processing_jobs
  ADD COLUMN IF NOT EXISTS processing_status TEXT,
  ADD COLUMN IF NOT EXISTS attempt_count INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS error_message TEXT,
  ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE UNIQUE INDEX IF NOT EXISTS idx_med_docs_owner_hash
  ON medical_documents(owner_user_id, content_hash)
  WHERE content_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_med_docs_category ON medical_documents(category);
CREATE INDEX IF NOT EXISTS idx_med_docs_report_date ON medical_documents(report_date);
CREATE INDEX IF NOT EXISTS idx_med_docs_processing_status ON medical_documents(processing_status);
CREATE INDEX IF NOT EXISTS idx_document_jobs_document ON document_processing_jobs(document_id);
