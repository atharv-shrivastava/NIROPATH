import { createHash } from "crypto";

/**
 * Source Trust Registry & Unreliable-Info / Anomaly Signals (PRD Sections 15.2, 22.1).
 * Tracks URL, owner, licence/terms, version, retrieval timestamp, checksum and freshness.
 */

export interface TrustSourceRecord {
  source_id: string;
  name: string;
  owner: string;
  source_url: string;
  licence_terms: string;
  version: string;
  retrieved_at: string;
  effective_from: string;
  checksum_sha256: string;
  freshness_state: "current" | "outdated" | "synthetic_demo" | "needs_review";
  mapped_fields: string[];
}

export interface AnomalySignalRecord {
  signal_id: string;
  target: string;
  classification: "sourced" | "unverified" | "outdated" | "conflicting" | "requires_review";
  signal_type: "tariff_outlier" | "stale_source" | "document_check";
  detail: string;
  sample_count?: number;
  automated_fraud_accusation: false;
}

function checksum(label: string): string {
  return createHash("sha256").update(label).digest("hex").slice(0, 16);
}

export const TRUST_SOURCES: TrustSourceRecord[] = [
  {
    source_id: "src_nha_hbp_2_2",
    name: "NHA PM-JAY Health Benefit Package (HBP) 2.2 Manual",
    owner: "National Health Authority (India)",
    source_url: "https://nha.gov.in/img/resources/HBP-2.2-manual.pdf",
    licence_terms: "Official public reference — verify redistribution & currentness before production",
    version: "HBP 2.2 (Demo Reference Snapshot)",
    retrieved_at: "2026-12-20T08:00:00Z",
    effective_from: "2026-04-01",
    checksum_sha256: checksum("HBP-2.2-manual-snapshot-2026"),
    freshness_state: "current",
    mapped_fields: ["package_code", "package_name", "official_rate", "exclusions", "preauth_required"],
  },
  {
    source_id: "src_abdm_sandbox",
    name: "ABDM HIP/HIU Sandbox Guidelines",
    owner: "Ayushman Bharat Digital Mission",
    source_url: "https://sandbox.abdm.gov.in/docs/building_blocks",
    licence_terms: "Official sandbox documentation; production requires authorized onboarding",
    version: "ABDM Sandbox v3 Reference",
    retrieved_at: "2026-12-20T08:05:00Z",
    effective_from: "2026-01-01",
    checksum_sha256: checksum("ABDM-sandbox-docs-2026"),
    freshness_state: "current",
    mapped_fields: ["abdm_status", "consent_manager_flow", "hfr_link"],
  },
  {
    source_id: "src_synthetic_demo_pack",
    name: "NIROPATH Synthetic Provider, Cost & Invoice Demo Pack",
    owner: "NIROPATH Hackathon Team",
    source_url: "local://src/lib/seed-data.ts",
    licence_terms: "Synthetic demonstration dataset — zero real patient data",
    version: "demo-pack-v2.0",
    retrieved_at: "2026-12-20T09:00:00Z",
    effective_from: "2026-12-01",
    checksum_sha256: checksum("niropath-synthetic-pack-v2"),
    freshness_state: "synthetic_demo",
    mapped_fields: ["providers", "estimates", "quote_items", "invoice_items", "documents"],
  },
];

export const ANOMALY_SIGNALS: AnomalySignalRecord[] = [
  {
    signal_id: "anom_01",
    target: "prov-lokmanya-clinic",
    classification: "outdated",
    signal_type: "stale_source",
    detail: "Directory record last retrieved >150 days ago (July 2026). Marked stale pending refresh.",
    automated_fraud_accusation: false,
  },
  {
    signal_id: "anom_02",
    target: "inv-5 (Post-Op Eye Drops Kit)",
    classification: "requires_review",
    signal_type: "tariff_outlier",
    detail: "Arithmetic mismatch between printed line total (₹1,095) and calculated 2×₹450+₹45 tax (₹945).",
    sample_count: 1,
    automated_fraud_accusation: false,
  },
];
