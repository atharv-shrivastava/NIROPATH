import {
  SEED_ANALYTICS,
  SEED_BOOKINGS,
  SEED_CARE_PLAN,
  SEED_DOCUMENTS,
  SEED_ESTIMATES,
  SEED_FEATURE_FLAGS,
  SEED_INVOICE_ITEMS,
  SEED_PROVIDERS,
  SEED_QUOTE_ITEMS,
  SEED_RECONCILIATION,
  SEED_SCHEMES,
  SEED_SESSION,
} from "./seed-data";
import { computeDeterministicReconciliation } from "./reconcile";
import type {
  AnalyticsEvent,
  BookingRecord,
  CarePlan,
  CostEstimateCard,
  DocumentJob,
  LineItemRecord,
  ProviderCard,
  ReconciliationReport,
  SchemeStatusCard,
  SessionState,
} from "./types";

export interface ProviderQuotationDraft {
  quoteId: string;
  version: number;
  patientLabel: string;
  procedure: string;
  roomCategory: string;
  validityDate: string;
  assumptions: string[];
  exclusions: string[];
  approver: string;
  status: "draft" | "accepted" | "superseded";
  items: LineItemRecord[];
  updatedAt: string;
}

export interface AdminAuditEntry {
  auditId: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  reason: string;
}

interface GlobalStoreState {
  session: SessionState;
  providers: ProviderCard[];
  estimates: CostEstimateCard[];
  schemes: SchemeStatusCard[];
  documents: DocumentJob[];
  quoteItems: LineItemRecord[];
  invoiceItems: LineItemRecord[];
  reconciliation: ReconciliationReport;
  carePlan: CarePlan;
  bookings: BookingRecord[];
  analytics: AnalyticsEvent[];
  featureFlags: typeof SEED_FEATURE_FLAGS;
  providerQuotes: ProviderQuotationDraft[];
  auditLog: AdminAuditEntry[];
}

function createInitialState(): GlobalStoreState {
  return {
    session: structuredClone(SEED_SESSION),
    providers: structuredClone(SEED_PROVIDERS),
    estimates: structuredClone(SEED_ESTIMATES),
    schemes: structuredClone(SEED_SCHEMES),
    documents: structuredClone(SEED_DOCUMENTS),
    quoteItems: structuredClone(SEED_QUOTE_ITEMS),
    invoiceItems: structuredClone(SEED_INVOICE_ITEMS),
    reconciliation: structuredClone(SEED_RECONCILIATION),
    carePlan: structuredClone(SEED_CARE_PLAN),
    bookings: structuredClone(SEED_BOOKINGS),
    analytics: structuredClone(SEED_ANALYTICS),
    featureFlags: structuredClone(SEED_FEATURE_FLAGS),
    providerQuotes: [
      {
        quoteId: "QT-NJ-2026-419",
        version: 1,
        patientLabel: "Ramesh Sharma (ID Masked: PAT-***01)",
        procedure: "Cataract Phacoemulsification (Single Eye)",
        roomCategory: "Daycare Twin-Sharing",
        validityDate: "2026-12-31",
        assumptions: ["Uncomplicated phaco", "Standard monofocal IOL"],
        exclusions: ["Toric/Multifocal upgrade", "Overnight stay"],
        approver: "Dr. Kulkarni (Medical Admin)",
        status: "accepted",
        items: structuredClone(SEED_QUOTE_ITEMS),
        updatedAt: "2026-12-16T11:00:00Z",
      },
    ],
    auditLog: [
      {
        auditId: "aud-101",
        timestamp: "2026-12-18T10:30:00Z",
        actor: "reviewer_ananya",
        action: "PROVIDER_VERIFICATION_CHECK",
        target: "prov-sahyadri-cardio",
        reason: "Verified synthetic demo contact & ABDM date.",
      },
      {
        auditId: "aud-102",
        timestamp: "2026-12-19T08:15:00Z",
        actor: "provider_admin_netra",
        action: "TARIFF_SHEET_PUBLISHED",
        target: "prov-netra-vision",
        reason: "Uploaded synthetic tariff sheet v2.4.",
      },
    ],
  };
}

declare global {
  var __niropathStore: GlobalStoreState | undefined;
}

export function getStore(): GlobalStoreState {
  if (!globalThis.__niropathStore) {
    globalThis.__niropathStore = createInitialState();
  }
  return globalThis.__niropathStore;
}

export function recomputeStoreReconciliation(): ReconciliationReport {
  const store = getStore();
  const existingExplanations: Record<
    string,
    ReconciliationReport["lineMatches"][number]["providerExplanation"]
  > = {};
  for (const m of store.reconciliation.lineMatches) {
    if (m.providerExplanation) {
      const key = m.quoteItem?.id ?? m.invoiceItem?.id;
      if (key) existingExplanations[key] = m.providerExplanation;
    }
  }
  store.reconciliation = computeDeterministicReconciliation({
    reportId: store.reconciliation.reportId,
    quoteId: store.reconciliation.quoteId,
    quoteVersion: store.reconciliation.quoteVersion,
    quoteDate: store.reconciliation.quoteDate,
    providerName: store.reconciliation.providerName,
    episodeTitle: store.reconciliation.episodeTitle,
    invoiceId: store.reconciliation.invoiceId,
    invoiceFileName: store.reconciliation.invoiceFileName,
    invoiceDate: store.reconciliation.invoiceDate,
    quoteItems: store.quoteItems,
    invoiceItems: store.invoiceItems,
    existingExplanations,
    existingClarifications: store.reconciliation.clarifications,
    existingTimeline: store.reconciliation.timeline,
    existingReviewState: store.reconciliation.reviewState,
  });
  return store.reconciliation;
}
