-- NIROPATH Medical Document OCR and Extraction
-- Extends the existing document tables from migrations 001 and 003.

ALTER TABLE document_pages
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'queued',
  ADD COLUMN IF NOT EXISTS quality_status TEXT,
  ADD COLUMN IF NOT EXISTS engine_name TEXT,
  ADD COLUMN IF NOT EXISTS engine_version TEXT,
  ADD COLUMN IF NOT EXISTS blocks_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS processed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS quality_json JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE document_processing_jobs
  ADD COLUMN IF NOT EXISTS pipeline_stage TEXT,
  ADD COLUMN IF NOT EXISTS provider_name TEXT,
  ADD COLUMN IF NOT EXISTS model_version TEXT,
  ADD COLUMN IF NOT EXISTS external_ai_used BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS retry_count INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE extracted_fields
  ADD COLUMN IF NOT EXISTS original_field_name TEXT,
  ADD COLUMN IF NOT EXISTS canonical_field_name TEXT,
  ADD COLUMN IF NOT EXISTS raw_value_original TEXT,
  ADD COLUMN IF NOT EXISTS qualitative_value TEXT,
  ADD COLUMN IF NOT EXISTS normalized_unit TEXT,
  ADD COLUMN IF NOT EXISTS lower_reference_bound NUMERIC,
  ADD COLUMN IF NOT EXISTS upper_reference_bound NUMERIC,
  ADD COLUMN IF NOT EXISTS comparison_operator TEXT,
  ADD COLUMN IF NOT EXISTS specimen_type TEXT,
  ADD COLUMN IF NOT EXISTS collection_date DATE,
  ADD COLUMN IF NOT EXISTS report_date DATE,
  ADD COLUMN IF NOT EXISTS source_text TEXT,
  ADD COLUMN IF NOT EXISTS bounding_box JSONB,
  ADD COLUMN IF NOT EXISTS ocr_confidence NUMERIC(4,3),
  ADD COLUMN IF NOT EXISTS extraction_confidence NUMERIC(4,3),
  ADD COLUMN IF NOT EXISTS confidence_category TEXT,
  ADD COLUMN IF NOT EXISTS extraction_method TEXT,
  ADD COLUMN IF NOT EXISTS provider_name TEXT,
  ADD COLUMN IF NOT EXISTS model_version TEXT,
  ADD COLUMN IF NOT EXISTS validation_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS manual_review_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS corrected_raw_value TEXT,
  ADD COLUMN IF NOT EXISTS corrected_unit TEXT,
  ADD COLUMN IF NOT EXISTS corrected_reference_range TEXT,
  ADD COLUMN IF NOT EXISTS review_timestamp TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reviewed_by TEXT,
  ADD COLUMN IF NOT EXISTS uncertainty_reason TEXT;

CREATE TABLE IF NOT EXISTS document_extraction_metadata (
  document_id UUID PRIMARY KEY REFERENCES medical_documents(document_id) ON DELETE CASCADE,
  patient_name TEXT,
  patient_age TEXT,
  patient_sex TEXT,
  patient_identifier TEXT,
  laboratory_name TEXT,
  hospital_name TEXT,
  referring_doctor TEXT,
  collection_date DATE,
  sample_type TEXT,
  report_identifier TEXT,
  page_count INT NOT NULL DEFAULT 1,
  report_status TEXT,
  ownership_review_required BOOLEAN NOT NULL DEFAULT FALSE,
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_doc_pages_document_page ON document_pages(document_id, page_number);
CREATE INDEX IF NOT EXISTS idx_extracted_fields_document ON extracted_fields(document_id);
CREATE INDEX IF NOT EXISTS idx_extracted_fields_review ON extracted_fields(document_id, manual_review_status);
