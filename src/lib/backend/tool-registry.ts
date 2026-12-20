import type { RiskTier } from "./policy";

/**
 * Governed AI Tool Registry (PRD Section 7.1).
 * All 16 mandatory tools share the exact same domain services used by the UI.
 * Unknown tools are rejected deterministically.
 */

export interface ToolDefinition {
  name: string;
  version: "1.0";
  purpose: string;
  risk_tier: RiskTier;
  required_consent_id?: string;
  requires_confirmation: boolean;
  contract_rule: string;
  api_endpoint: string;
}

export const GOVERNED_TOOL_REGISTRY: ToolDefinition[] = [
  {
    name: "provider.search",
    version: "1.0",
    purpose: "Search hospitals, clinics, labs, doctors, pharmacies and emergency facilities.",
    risk_tier: "R0",
    requires_confirmation: false,
    contract_rule: "Return provider cards with source/freshness and filters.",
    api_endpoint: "/api/providers",
  },
  {
    name: "provider.get_details",
    version: "1.0",
    purpose: "Retrieve a selected provider profile, services and verification state.",
    risk_tier: "R0",
    requires_confirmation: false,
    contract_rule: "Return only available/verified fields and unknowns.",
    api_endpoint: "/api/providers",
  },
  {
    name: "cost.estimate",
    version: "1.0",
    purpose: "Build itemized estimate with range, confidence, source and additional costs.",
    risk_tier: "R0",
    requires_confirmation: false,
    contract_rule: "Never invent prices; deterministic integer-paise money calculations.",
    api_endpoint: "/api/v1/cost-estimates",
  },
  {
    name: "provider.compare",
    version: "1.0",
    purpose: "Compare selected facilities and explain the ranking.",
    risk_tier: "R0",
    requires_confirmation: false,
    contract_rule: "Ranking snapshot and neutrality criteria disclosure; ads excluded.",
    api_endpoint: "/api/v1/comparisons",
  },
  {
    name: "scheme.check",
    version: "1.0",
    purpose: "Check package mapping, empanelment record and possible eligibility path.",
    risk_tier: "R1",
    requires_confirmation: false,
    contract_rule: "Separate member eligibility, package availability and facility empanelment.",
    api_endpoint: "/api/schemes",
  },
  {
    name: "document.upload",
    version: "1.0",
    purpose: "Create secure document ingestion job.",
    risk_tier: "R2",
    required_consent_id: "con-records-01",
    requires_confirmation: true,
    contract_rule: "Return upload and processing job status.",
    api_endpoint: "/api/records",
  },
  {
    name: "document.summarize",
    version: "1.0",
    purpose: "Summarize extracted medical document fields.",
    risk_tier: "R1",
    required_consent_id: "con-records-01",
    requires_confirmation: false,
    contract_rule: "Only evidence-linked extraction; no diagnosis.",
    api_endpoint: "/api/records",
  },
  {
    name: "careplan.create_or_update",
    version: "1.0",
    purpose: "Create or modify care plan.",
    risk_tier: "R2",
    requires_confirmation: true,
    contract_rule: "User confirmation before final save; return plan ID and audit event.",
    api_endpoint: "/api/care-plan",
  },
  {
    name: "reminder.create",
    version: "1.0",
    purpose: "Create appointment/follow-up reminder.",
    risk_tier: "R2",
    requires_confirmation: true,
    contract_rule: "Respect timezone and notification consent.",
    api_endpoint: "/api/care-plan",
  },
  {
    name: "guardian.reconcile",
    version: "1.0",
    purpose: "Compare quote and invoice deterministically.",
    risk_tier: "R1",
    required_consent_id: "con-guardian-02",
    requires_confirmation: false,
    contract_rule: "Return structured discrepancy classification, never fraud verdict.",
    api_endpoint: "/api/v1/guardian/reconcile",
  },
  {
    name: "guardian.request_clarification",
    version: "1.0",
    purpose: "Send or draft a provider clarification request.",
    risk_tier: "R3",
    required_consent_id: "con-guardian-02",
    requires_confirmation: true,
    contract_rule: "Explicit step-up confirmation required with exact line references.",
    api_endpoint: "/api/guardian",
  },
  {
    name: "booking.create",
    version: "1.0",
    purpose: "Initiate booking or appointment request.",
    risk_tier: "R3",
    requires_confirmation: true,
    contract_rule: "Explicit confirmation token & idempotency required.",
    api_endpoint: "/api/bookings",
  },
  {
    name: "records.search",
    version: "1.0",
    purpose: "Search user-authorized health records.",
    risk_tier: "R1",
    required_consent_id: "con-records-01",
    requires_confirmation: false,
    contract_rule: "Strict patient ownership/consent; return refs and dates.",
    api_endpoint: "/api/records",
  },
  {
    name: "emergency.find",
    version: "1.0",
    purpose: "Find nearby emergency services.",
    risk_tier: "R0",
    requires_confirmation: false,
    contract_rule: "Emergency-first; never ask for cost comparison first.",
    api_endpoint: "/api/v1/emergency/search",
  },
  {
    name: "payment.initiate",
    version: "1.0",
    purpose: "Start a payment session.",
    risk_tier: "R3",
    requires_confirmation: true,
    contract_rule: "Never accept raw card/UPI credentials in chat logs.",
    api_endpoint: "/api/v1/assistant/actions/confirm",
  },
  {
    name: "consent.manage",
    version: "1.0",
    purpose: "Show, grant or revoke data-sharing consent.",
    risk_tier: "R1",
    requires_confirmation: false,
    contract_rule: "Authenticated user only; return immutable consent receipt.",
    api_endpoint: "/api/v1/consents/receipts",
  },
];

export function findToolDefinition(name: string): ToolDefinition | undefined {
  return (
    GOVERNED_TOOL_REGISTRY.find((t) => t.name === name) ??
    EXTENDED_INTELLIGENCE_TOOLS.find((t) => t.name === name)
  );
}

/**
 * Extended Hackathon Intelligence Tool Registry (19 unified capabilities)
 * mapped cleanly to the real backend endpoints without breaking the 16-tool PRD v2.0 contract.
 */
export const EXTENDED_INTELLIGENCE_TOOLS: ToolDefinition[] = [
  { name: "medical_report_upload", version: "1.0", purpose: "Upload & validate medical report", risk_tier: "R2", required_consent_id: "con-records-01", requires_confirmation: true, contract_rule: "Validate extension/size; preserve original", api_endpoint: "/api/medical-reports/upload" },
  { name: "medical_report_summarise", version: "1.0", purpose: "Plain-language report summary", risk_tier: "R1", required_consent_id: "con-records-01", requires_confirmation: false, contract_rule: "No diagnosis; distinguish source vs AI", api_endpoint: "/api/medical-reports/[id]/summary" },
  { name: "medical_report_compare", version: "1.0", purpose: "Longitudinal two-report comparison", risk_tier: "R1", required_consent_id: "con-records-01", requires_confirmation: false, contract_rule: "Show delta & units; trend ≠ progression", api_endpoint: "/api/medical-reports/compare" },
  { name: "extract_document_data", version: "1.0", purpose: "Shared OCR/Vision extraction", risk_tier: "R1", required_consent_id: "con-records-01", requires_confirmation: false, contract_rule: "Flag uncertain fields (<75%)", api_endpoint: "/api/medical-reports/process" },
  { name: "extract_prescription_information", version: "1.0", purpose: "Structured Rx extraction", risk_tier: "R1", required_consent_id: "con-records-01", requires_confirmation: false, contract_rule: "Never auto-guess unclear meds", api_endpoint: "/api/medical-reports/process" },
  { name: "predict_healthcare_cost", version: "1.0", purpose: "ML Ridge/GBM cost range", risk_tier: "R0", requires_confirmation: false, contract_rule: "Show synthetic warning & interval", api_endpoint: "/api/cost-prediction/predict" },
  { name: "explain_cost_prediction", version: "1.0", purpose: "SHAP-style cost attributions", risk_tier: "R0", requires_confirmation: false, contract_rule: "Baseline marginal attribution", api_endpoint: "/api/cost-prediction/[id]/explanation" },
  { name: "recommend_healthcare_facilities", version: "1.0", purpose: "Explainable weighted ranking", risk_tier: "R0", requires_confirmation: false, contract_rule: "Exclude sponsored ads from score", api_endpoint: "/api/recommendations/healthcare" },
  { name: "calculate_total_family_expense", version: "1.0", purpose: "True out-of-pocket burden", risk_tier: "R0", requires_confirmation: false, contract_rule: "Include travel/stay/income loss", api_endpoint: "/api/recommendations/compare" },
  { name: "create_healthcare_journey", version: "1.0", purpose: "Create journey preview", risk_tier: "R2", requires_confirmation: true, contract_rule: "Confirm before saving", api_endpoint: "/api/care-plan" },
  { name: "update_healthcare_journey", version: "1.0", purpose: "Update stage progress", risk_tier: "R2", requires_confirmation: true, contract_rule: "Preserve clinician decisions", api_endpoint: "/api/care-plan" },
  { name: "search_public_healthcare_data", version: "1.0", purpose: "Public source & pricing registry", risk_tier: "R0", requires_confirmation: false, contract_rule: "Show freshness & auth status", api_endpoint: "/api/integrations/sources" },
  { name: "find_nearby_emergency_facilities", version: "1.0", purpose: "Emergency facility discovery", risk_tier: "R0", requires_confirmation: false, contract_rule: "No cost shopping; never fabricate beds", api_endpoint: "/api/healthcare/facilities/nearby" },
  { name: "analyse_healthcare_claim", version: "1.0", purpose: "8-class misinformation check", risk_tier: "R0", requires_confirmation: false, contract_rule: "Evidence-backed; anti-defamation", api_endpoint: "/api/trust/check-claim" },
  { name: "verify_healthcare_source", version: "1.0", purpose: "Verify URL/document claims", risk_tier: "R0", requires_confirmation: false, contract_rule: "Escalate ambiguous cases", api_endpoint: "/api/trust/analyse-url" },
  { name: "manage_patient_consent", version: "1.0", purpose: "DPDP consent & withdrawal", risk_tier: "R1", requires_confirmation: false, contract_rule: "Audit logged", api_endpoint: "/api/privacy" },
  { name: "retrieve_authorised_patient_documents", version: "1.0", purpose: "Owner-scoped document lookup", risk_tier: "R1", required_consent_id: "con-records-01", requires_confirmation: false, contract_rule: "Strict ownership check", api_endpoint: "/api/medical-reports/history" },
  { name: "search_healthmap", version: "1.0", purpose: "Interactive MapLibre search", risk_tier: "R0", requires_confirmation: false, contract_rule: "Synced with /api/providers", api_endpoint: "/api/providers" },
  { name: "compare_healthcare_providers", version: "1.0", purpose: "Side-by-side comparison", risk_tier: "R0", requires_confirmation: false, contract_rule: "Neutral organic weights", api_endpoint: "/api/recommendations/compare" },
];
