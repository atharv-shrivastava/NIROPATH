-- NIROPATH Migration 002: Real Location-Based Healthcare Data & Provenance
-- Extends 001_niropath_complete_schema.sql without duplicating tables.

CREATE TABLE IF NOT EXISTS healthcare_facilities (
  facility_id TEXT PRIMARY KEY,
  external_ref TEXT,
  name TEXT NOT NULL,
  facility_type TEXT NOT NULL,
  source_id TEXT NOT NULL,
  source_attribution TEXT NOT NULL,
  provenance_label TEXT NOT NULL,
  approval_status TEXT NOT NULL DEFAULT 'pending_review',
  owner_org_id TEXT,
  is_stale BOOLEAN NOT NULL DEFAULT FALSE,
  retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS facility_locations (
  facility_id TEXT PRIMARY KEY REFERENCES healthcare_facilities(facility_id) ON DELETE CASCADE,
  geom GEOGRAPHY(POINT, 4326) NOT NULL,
  address TEXT,
  city TEXT,
  state TEXT,
  postcode TEXT
);
CREATE INDEX IF NOT EXISTS idx_fac_loc_geom ON facility_locations USING GIST(geom);

CREATE TABLE IF NOT EXISTS facility_services (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  facility_id TEXT NOT NULL REFERENCES healthcare_facilities(facility_id) ON DELETE CASCADE,
  service_name TEXT NOT NULL,
  source_label TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS facility_specialities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  facility_id TEXT NOT NULL REFERENCES healthcare_facilities(facility_id) ON DELETE CASCADE,
  speciality_name TEXT NOT NULL,
  source_label TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS facility_contacts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  facility_id TEXT NOT NULL REFERENCES healthcare_facilities(facility_id) ON DELETE CASCADE,
  phone TEXT,
  website TEXT,
  email TEXT
);

CREATE TABLE IF NOT EXISTS facility_operating_hours (
  facility_id TEXT PRIMARY KEY REFERENCES healthcare_facilities(facility_id) ON DELETE CASCADE,
  opening_hours_raw TEXT,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata'
);

CREATE TABLE IF NOT EXISTS provider_pricing (
  price_id TEXT PRIMARY KEY,
  facility_id TEXT NOT NULL REFERENCES healthcare_facilities(facility_id) ON DELETE CASCADE,
  org_id TEXT NOT NULL,
  service_or_product TEXT NOT NULL,
  category TEXT NOT NULL,
  price_paise BIGINT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  conditions TEXT,
  effective_date DATE NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'pending_review',
  last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pricing_reference_schedules (
  schedule_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  publisher TEXT NOT NULL,
  official_url TEXT NOT NULL,
  effective_date DATE,
  beneficiary_limitations TEXT,
  last_imported_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS pmjay_empanelment_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  facility_id TEXT REFERENCES healthcare_facilities(facility_id) ON DELETE SET NULL,
  hospital_name TEXT NOT NULL,
  hem_hospital_id TEXT,
  state TEXT NOT NULL,
  district TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending_official_check', 'verified_by_admin', 'not_verified')),
  official_source_url TEXT NOT NULL,
  verified_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS healthcare_data_sync_jobs (
  job_id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL,
  status TEXT NOT NULL,
  records_imported INT NOT NULL DEFAULT 0,
  message TEXT,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS facility_verification_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  facility_id TEXT NOT NULL REFERENCES healthcare_facilities(facility_id) ON DELETE CASCADE,
  reviewed_by TEXT NOT NULL,
  decision TEXT NOT NULL,
  note TEXT,
  reviewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS facility_data_provenance (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  facility_id TEXT NOT NULL REFERENCES healthcare_facilities(facility_id) ON DELETE CASCADE,
  source_id TEXT NOT NULL,
  source_url TEXT,
  retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_cached BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS facility_change_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  facility_id TEXT NOT NULL REFERENCES healthcare_facilities(facility_id) ON DELETE CASCADE,
  actor_id TEXT NOT NULL,
  field_changed TEXT NOT NULL,
  previous_value TEXT,
  new_value TEXT,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS emergency_facility_information (
  facility_id TEXT PRIMARY KEY REFERENCES healthcare_facilities(facility_id) ON DELETE CASCADE,
  emergency_tagged BOOLEAN NOT NULL DEFAULT FALSE,
  source_note TEXT,
  last_verified_at TIMESTAMPTZ
);
