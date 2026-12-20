/**
 * NIROPATH Privacy-Preserving Data Management & Compliance Module (Requirement 9)
 * ------------------------------------------------------------------------------
 * Enforces PII redaction before external AI prompts, data-usage prohibitions
 * (no PHI-based ad targeting, no cross-org access), audit logging without raw
 * secrets/PHI, and an honest India DPDP / ABDM compliance checklist.
 */

export interface PrivacyAccessLog {
  logId: string;
  timestamp: string;
  actorId: string;
  actorRole: string;
  resource: string;
  action: "read" | "write" | "share" | "export" | "delete" | "denied";
  outcome: "allowed" | "blocked";
  note: string;
}

export interface PrivacyComplianceItem {
  id: string;
  framework: "DPDP Act 2023 (India)" | "ABDM Security & Consent" | "Indian Pharma Ad Rules";
  control: string;
  status: "implemented_demo" | "requires_production_infra" | "requires_legal_review";
  detail: string;
}

export function redactSensitiveText(input: string): {
  redacted: string;
  redactionCount: number;
} {
  let count = 0;
  let out = input;

  // Phone numbers (India 10-digit)
  out = out.replace(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g, () => {
    count += 1;
    return "[REDACTED_PHONE]";
  });
  // Aadhaar-like 12-digit patterns
  out = out.replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, () => {
    count += 1;
    return "[REDACTED_ID]";
  });
  // Email addresses
  out = out.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, () => {
    count += 1;
    return "[REDACTED_EMAIL]";
  });
  return { redacted: out, redactionCount: count };
}

export const INDIA_COMPLIANCE_CHECKLIST: PrivacyComplianceItem[] = [
  {
    id: "cmp-dpdp-1",
    framework: "DPDP Act 2023 (India)",
    control: "Purpose-specific consent & withdrawal controls",
    status: "implemented_demo",
    detail: "Per-purpose consent toggles in Settings & /api/v1/consents/receipts; withdrawal blocks AI report summarization.",
  },
  {
    id: "cmp-dpdp-2",
    framework: "DPDP Act 2023 (India)",
    control: "Prohibition on PHI-based ad targeting",
    status: "implemented_demo",
    detail: "Sponsored feed (/api/platform?scope=patient_ads) serves only Admin-approved contextual ads with zero medical-record input.",
  },
  {
    id: "cmp-dpdp-3",
    framework: "DPDP Act 2023 (India)",
    control: "Production encryption-at-rest (KMS) & DPA contracts",
    status: "requires_production_infra",
    detail: "Demo runs in-memory; production requires KMS-encrypted PostgreSQL + object storage and signed vendor DPAs.",
  },
  {
    id: "cmp-abdm-1",
    framework: "ABDM Security & Consent",
    control: "Consent artefacts & HIP/HIU sandbox readiness",
    status: "requires_legal_review",
    detail: "Consent receipts modelled after ABDM principles; live HFR/HIU certification requires official onboarding & audit.",
  },
  {
    id: "cmp-pharma-1",
    framework: "Indian Pharma Ad Rules",
    control: "Block Rx direct-to-patient advertisements",
    status: "implemented_demo",
    detail: "/api/platform blocks rxPrescriptionDirectedAtPatients=true campaigns targeting general_public (HTTP 400 PHARMA_RX_AD_BLOCKED).",
  },
];

const privGlobal = globalThis as unknown as {
  __niropathPrivacyLogs?: PrivacyAccessLog[];
};

export function getPrivacyLogs(): PrivacyAccessLog[] {
  if (!privGlobal.__niropathPrivacyLogs) {
    privGlobal.__niropathPrivacyLogs = [
      {
        logId: "plog-001",
        timestamp: "2026-12-20T10:15:00Z",
        actorId: "patient",
        actorRole: "patient",
        resource: "rpt-lipid-dec-2026",
        action: "read",
        outcome: "allowed",
        note: "Owner viewed synthetic lab summary (zero raw PHI logged).",
      },
      {
        logId: "plog-002",
        timestamp: "2026-12-20T11:02:00Z",
        actorId: "org-vedalife-pharma",
        actorRole: "pharma",
        resource: "patient_medical_records",
        action: "read",
        outcome: "blocked",
        note: "Blocked automatically: pharmaceutical companies have zero access to identifiable patient documents.",
      },
    ];
  }
  return privGlobal.__niropathPrivacyLogs;
}

export function logPrivacyEvent(entry: Omit<PrivacyAccessLog, "logId" | "timestamp">) {
  getPrivacyLogs().unshift({
    ...entry,
    logId: `plog-${Date.now().toString(36)}`,
    timestamp: new Date().toISOString(),
  });
}
