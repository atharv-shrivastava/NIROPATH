-- NIROPATH Complete Platform Schema (PostgreSQL 16 + PostGIS)
-- Covers all 9 Hackathon Requirements + 3-Dashboard Multi-Role Architecture
-- Note: Production deployment must enable RLS policies, KMS encryption at rest,
-- and managed object storage signed URLs for medical document binaries.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- ===== 1. MEDICAL DOCUMENTS & REPORT SUMMARISATION =====
CREATE TABLE IF NOT EXISTS medical_documents (
  document_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_user_id TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes <= 15728640),
  document_type TEXT NOT NULL,
  storage_object_key TEXT NOT NULL,
  is_synthetic BOOLEAN NOT NULL DEFAULT FALSE,
  redaction_status TEXT NOT NULL DEFAULT 'pii_masked',
  status TEXT NOT NULL DEFAULT 'queued',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_med_docs_owner ON medical_documents(owner_user_id);

CREATE TABLE IF NOT EXISTS document_pages (
  page_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  document_id UUID NOT NULL REFERENCES medical_documents(document_id) ON DELETE CASCADE,
  page_number INT NOT NULL,
  preprocessing_profile JSONB NOT NULL DEFAULT '{}'::jsonb,
  raw_ocr_text TEXT
);

CREATE TABLE IF NOT EXISTS document_processing_jobs (
  job_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  document_id UUID NOT NULL REFERENCES medical_documents(document_id) ON DELETE CASCADE,
  engine_mode TEXT NOT NULL,
  overall_confidence NUMERIC(4,3),
  uncertain_field_count INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS extracted_fields (
  field_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  document_id UUID NOT NULL REFERENCES medical_documents(document_id) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  field_name TEXT NOT NULL,
  raw_value TEXT NOT NULL,
  numeric_value NUMERIC,
  unit TEXT,
  reference_range TEXT,
  source_reported_status TEXT,
  confidence NUMERIC(4,3) NOT NULL,
  source_page INT NOT NULL DEFAULT 1,
  source_region TEXT,
  flagged_uncertain BOOLEAN NOT NULL DEFAULT FALSE,
  corrected_by TEXT,
  corrected_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS medical_report_summaries (
  summary_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  document_id UUID NOT NULL REFERENCES medical_documents(document_id) ON DELETE CASCADE,
  summary_json JSONB NOT NULL,
  model_version TEXT NOT NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS report_comparisons (
  comparison_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_user_id TEXT NOT NULL,
  base_document_id UUID NOT NULL REFERENCES medical_documents(document_id),
  new_document_id UUID NOT NULL REFERENCES medical_documents(document_id),
  comparison_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ===== 2. MACHINE LEARNING COST PREDICTION =====
CREATE TABLE IF NOT EXISTS cost_datasets (
  dataset_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  data_origin TEXT NOT NULL CHECK (data_origin IN ('synthetic_only', 'public_reference', 'verified_tariff')),
  row_count INT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cost_dataset_records (
  record_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  dataset_id TEXT NOT NULL REFERENCES cost_datasets(dataset_id) ON DELETE CASCADE,
  procedure_category TEXT NOT NULL,
  city TEXT NOT NULL,
  hospital_tier TEXT NOT NULL,
  room_category TEXT NOT NULL,
  length_of_stay_days INT NOT NULL,
  complexity_score INT NOT NULL,
  total_cost_paise BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS model_versions (
  model_id TEXT PRIMARY KEY,
  algorithm TEXT NOT NULL,
  version TEXT NOT NULL,
  is_synthetic_only BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS model_evaluations (
  evaluation_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  model_id TEXT NOT NULL REFERENCES model_versions(model_id),
  mae_inr INT NOT NULL,
  rmse_inr INT NOT NULL,
  r_squared NUMERIC(6,4) NOT NULL,
  interval_80_coverage_pct NUMERIC(5,2) NOT NULL,
  train_size INT NOT NULL,
  test_size INT NOT NULL,
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cost_predictions (
  prediction_id TEXT PRIMARY KEY,
  model_id TEXT NOT NULL REFERENCES model_versions(model_id),
  input_json JSONB NOT NULL,
  lower_paise BIGINT NOT NULL,
  expected_paise BIGINT NOT NULL,
  upper_paise BIGINT NOT NULL,
  is_synthetic_only BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS prediction_explanations (
  prediction_id TEXT PRIMARY KEY REFERENCES cost_predictions(prediction_id) ON DELETE CASCADE,
  attributions_json JSONB NOT NULL
);

-- ===== 3. RECOMMENDATIONS =====
CREATE TABLE IF NOT EXISTS healthcare_recommendations (
  recommendation_id TEXT PRIMARY KEY,
  user_id TEXT,
  weights_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recommendation_candidates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recommendation_id TEXT NOT NULL REFERENCES healthcare_recommendations(recommendation_id) ON DELETE CASCADE,
  provider_id TEXT NOT NULL,
  organic_rank INT NOT NULL,
  score NUMERIC(5,2) NOT NULL,
  family_expense_json JSONB NOT NULL,
  sponsored_excluded BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS recommendation_feedback (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recommendation_id TEXT NOT NULL REFERENCES healthcare_recommendations(recommendation_id) ON DELETE CASCADE,
  provider_id TEXT NOT NULL,
  helpful BOOLEAN NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ===== 4. CARE JOURNEYS =====
CREATE TABLE IF NOT EXISTS care_journeys (
  journey_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  indicative_budget_paise BIGINT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS journey_stages (
  stage_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  journey_id UUID NOT NULL REFERENCES care_journeys(journey_id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  stage_type TEXT NOT NULL,
  target_date DATE,
  status TEXT NOT NULL DEFAULT 'pending',
  estimated_cost_paise BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS journey_dependencies (
  stage_id UUID NOT NULL REFERENCES journey_stages(stage_id) ON DELETE CASCADE,
  prerequisite_stage_id UUID NOT NULL REFERENCES journey_stages(stage_id) ON DELETE CASCADE,
  PRIMARY KEY (stage_id, prerequisite_stage_id)
);

CREATE TABLE IF NOT EXISTS journey_tasks (
  task_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stage_id UUID NOT NULL REFERENCES journey_stages(stage_id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS journey_reminders (
  reminder_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  journey_id UUID NOT NULL REFERENCES care_journeys(journey_id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  remind_at TIMESTAMPTZ NOT NULL,
  channel TEXT NOT NULL
);

-- ===== 5. EXTERNAL INTEGRATIONS & POSTGIS FACILITIES =====
CREATE TABLE IF NOT EXISTS healthcare_data_sources (
  source_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  publisher TEXT NOT NULL,
  official_url TEXT NOT NULL,
  licence_terms TEXT NOT NULL,
  integration_status TEXT NOT NULL,
  last_sync_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS healthcare_data_syncs (
  sync_id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES healthcare_data_sources(source_id),
  status TEXT NOT NULL,
  detail TEXT NOT NULL,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS external_facility_records (
  provider_id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES healthcare_data_sources(source_id),
  name TEXT NOT NULL,
  provider_type TEXT NOT NULL,
  city TEXT NOT NULL,
  geom GEOGRAPHY(POINT, 4326) NOT NULL,
  emergency_capable BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status TEXT NOT NULL,
  is_sponsored BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ext_fac_geom ON external_facility_records USING GIST(geom);

CREATE TABLE IF NOT EXISTS pricing_records (
  price_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_id TEXT NOT NULL REFERENCES external_facility_records(provider_id) ON DELETE CASCADE,
  procedure_name TEXT NOT NULL,
  low_paise BIGINT NOT NULL,
  high_paise BIGINT NOT NULL,
  amount_type TEXT NOT NULL,
  retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS data_provenance (
  provenance_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  source_id TEXT NOT NULL,
  retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_synthetic BOOLEAN NOT NULL DEFAULT FALSE
);

-- ===== 6. EMERGENCY DISCOVERY =====
CREATE TABLE IF NOT EXISTS emergency_facilities (
  provider_id TEXT PRIMARY KEY REFERENCES external_facility_records(provider_id) ON DELETE CASCADE,
  has_24x7_er BOOLEAN NOT NULL DEFAULT FALSE,
  verified_phone TEXT NOT NULL,
  freshness_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS facility_service_information (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_id TEXT NOT NULL REFERENCES external_facility_records(provider_id) ON DELETE CASCADE,
  service_name TEXT NOT NULL,
  verified BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS emergency_contact_records (
  contact_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  region TEXT NOT NULL,
  label TEXT NOT NULL,
  phone TEXT NOT NULL
);

-- ===== 7. INFORMATION CREDIBILITY =====
CREATE TABLE IF NOT EXISTS healthcare_claims (
  report_id TEXT PRIMARY KEY,
  input_type TEXT NOT NULL,
  submitted_input TEXT NOT NULL,
  extracted_claims JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS claim_evidence (
  evidence_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  report_id TEXT NOT NULL REFERENCES healthcare_claims(report_id) ON DELETE CASCADE,
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  publication_date DATE,
  stance TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS credibility_assessments (
  report_id TEXT PRIMARY KEY REFERENCES healthcare_claims(report_id) ON DELETE CASCADE,
  classification TEXT NOT NULL,
  confidence_label TEXT NOT NULL,
  explanation TEXT NOT NULL,
  requires_human_review BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS source_reliability_records (
  domain TEXT PRIMARY KEY,
  organisation TEXT NOT NULL,
  reliability_tier TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS human_review_records (
  review_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  report_id TEXT NOT NULL REFERENCES healthcare_claims(report_id) ON DELETE CASCADE,
  reviewer_id TEXT NOT NULL,
  decision TEXT NOT NULL,
  note TEXT,
  reviewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ===== 8. PRIVACY & AUDIT =====
CREATE TABLE IF NOT EXISTS user_consents (
  consent_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  purpose TEXT NOT NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS document_access_permissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  document_id UUID NOT NULL REFERENCES medical_documents(document_id) ON DELETE CASCADE,
  grantee_org_id TEXT NOT NULL,
  scope TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS data_access_logs (
  log_id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  resource TEXT NOT NULL,
  action TEXT NOT NULL,
  outcome TEXT NOT NULL,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS data_retention_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  retain_until TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS privacy_requests (
  request_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id TEXT NOT NULL,
  request_type TEXT NOT NULL CHECK (request_type IN ('export', 'delete', 'rectify')),
  status TEXT NOT NULL DEFAULT 'received',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sharing_permissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_user_id TEXT NOT NULL,
  delegate_user_id TEXT NOT NULL,
  permitted_tasks JSONB NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE
);
