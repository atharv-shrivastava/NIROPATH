/**
 * NIROPATH Shared Multi-Role Platform Store (Clean Real-Data Baseline)
 * ------------------------------------------------------------------------
 * ZERO fabricated user counts, fake MRR/revenue, fake ad impressions, fake
 * hospitals, fake doctors, fake diagnostic tests, or fake pharmacy stocks.
 * Accounts reflect only the 7 fictional demo login identities + live submissions
 * created via Control Centre, Partner Hub, and Care Portal.
 */

import { DEMO_ACCOUNTS, type OrgSubtype } from "@/lib/auth/demo-auth";

export type AdCategory =
  | "Medical Devices"
  | "General Healthcare Products"
  | "Preventive Wellness"
  | "Eligible Insurance Products"
  | "Healthcare Technology"
  | "Approved Healthcare Awareness";

export type AdPlacement =
  | "patient_home_banner"
  | "healthmap_sponsored_card"
  | "cost_intelligence_edu"
  | "partner_hub_notice";

export type AdStatus =
  | "pending_review"
  | "approved"
  | "rejected"
  | "paused"
  | "removed";

export interface PlatformAdCampaign {
  campaignId: string;
  title: string;
  advertiserName: string;
  advertiserOrgId: string;
  category: AdCategory;
  placement: AdPlacement;
  status: AdStatus;
  startDate: string;
  endDate: string;
  budgetInr: number;
  frequencyCapPerDay: number;
  impressions: number;
  clicks: number;
  revenueInr: number;
  creativeFileName: string;
  creativeSummary: string;
  substantiationDoc?: string;
  rxPrescriptionDirectedAtPatients?: boolean;
  targetAudience: "general_public" | "hcp_only";
  auditNote: string;
  updatedAt: string;
}

export interface PlatformUserRecord {
  userId: string;
  name: string;
  email: string;
  roleLabel: string;
  city: string;
  status: "active" | "suspended";
  lastActive: string;
  consentStatus: "active" | "partial" | "revoked";
  openComplaints: number;
}

export interface PlatformOrgRecord {
  orgId: string;
  name: string;
  subtype: OrgSubtype;
  city: string;
  verificationStatus: "verified" | "pending" | "rejected" | "suspended";
  profileCompleteness: number;
  planTier: string;
  monthlyFeeInr: number;
  docsSubmitted: string[];
  updatedAt: string;
  contactEmail: string;
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  audience: "all" | "patients" | "partners";
  status: "published" | "draft";
  body: string;
  updatedAt: string;
}

export interface PlatformAuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: string;
  category: "org_verification" | "ad_approval" | "user_admin" | "pricing_publish" | "compliance";
  action: string;
  detail: string;
}

export interface HospitalDepartment {
  id: string;
  name: string;
  head: string;
  opdFeeInr: number;
  packageEstimateInr: number;
  hours: string;
  published: boolean;
}

export interface HospitalQuotation {
  quoteId: string;
  patientRef: string;
  procedure: string;
  amountInr: number;
  status: "draft" | "issued" | "revision_requested";
  updatedAt: string;
}

export interface ClinicDoctor {
  id: string;
  name: string;
  speciality: string;
  feeInr: number;
  days: string;
  hours: string;
}

export interface ClinicAppointment {
  id: string;
  patientRef: string;
  doctorName: string;
  slot: string;
  status: "confirmed" | "checked_in" | "completed";
}

export interface DiagnosticTest {
  id: string;
  name: string;
  category: "Pathology" | "Imaging" | "Cardiology" | "Package";
  priceInr: number;
  turnaroundHours: number;
  homeCollection: boolean;
}

export interface DiagnosticReportJob {
  id: string;
  patientRef: string;
  testName: string;
  status: "uploaded" | "ocr_processing" | "qa_review" | "delivered";
  ocrConfidencePct: number;
  updatedAt: string;
}

export interface PharmacyProduct {
  id: string;
  name: string;
  category: string;
  manufacturer: string;
  mrpInr: number;
  priceInr: number;
  stockQty: number;
  availability: "in_stock" | "low_stock" | "out_of_stock";
  schedule: "OTC" | "Rx (Verification Required)";
}

export interface PharmacyOrder {
  id: string;
  customerRef: string;
  items: string;
  orderType: "OTC" | "Rx Verified";
  status: "awaiting_rx_check" | "ready_for_pickup" | "dispensed";
  totalInr: number;
}

export interface PharmaProductInfo {
  id: string;
  name: string;
  category: "Medical Device" | "Preventive Wellness" | "Rx (HCP Education Only)";
  regulatoryStatus: string;
  docName: string;
  patientAdAllowed: boolean;
}

export interface FamilyProfileRecord {
  id: string;
  name: string;
  relation: string;
  age: number;
  activeJourney: string;
  docCount: number;
  consentScope: string;
}

export interface PlatformStoreState {
  users: PlatformUserRecord[];
  organisations: PlatformOrgRecord[];
  campaigns: PlatformAdCampaign[];
  announcements: PlatformAnnouncement[];
  auditLog: PlatformAuditEntry[];
  hospitalData: {
    branches: { name: string; address: string; hours: string; emergency24x7: boolean }[];
    departments: HospitalDepartment[];
    quotations: HospitalQuotation[];
    adSubmissionNote: string;
  };
  clinicData: {
    hours: string;
    doctors: ClinicDoctor[];
    appointments: ClinicAppointment[];
  };
  diagnosticsData: {
    hours: string;
    tests: DiagnosticTest[];
    reports: DiagnosticReportJob[];
  };
  pharmacyData: {
    licenseNo: string;
    products: PharmacyProduct[];
    orders: PharmacyOrder[];
  };
  pharmaData: {
    companyOverview: string;
    licenseRef: string;
    products: PharmaProductInfo[];
    invoices: { id: string; period: string; amountInr: number; status: "paid" | "due" }[];
  };
  familyProfiles: FamilyProfileRecord[];
}

function createCleanPlatformStore(): PlatformStoreState {
  // Derive registered users strictly from the 7 authentication fixture accounts (no fake counts)
  const users: PlatformUserRecord[] = DEMO_ACCOUNTS.map((acc) => ({
    userId: acc.id,
    name: acc.displayName,
    email: acc.email,
    roleLabel: acc.label,
    city: "Not specified",
    status: "active",
    lastActive: "Demo session ready",
    consentStatus: acc.id === "patient" ? "active" : "partial",
    openComplaints: 0,
  }));

  // Partner accounts start unverified/empty until verified by Admin and submitted via Partner Hub
  const organisations: PlatformOrgRecord[] = DEMO_ACCOUNTS.filter(
    (a) => a.primaryDashboard === "partner" && a.orgSubtype
  ).map((acc) => ({
    orgId: acc.orgId ?? acc.id,
    name: acc.orgName ?? acc.displayName,
    subtype: acc.orgSubtype!,
    city: "Not specified",
    verificationStatus: "pending",
    profileCompleteness: 25,
    planTier: "Unbilled Sandbox",
    monthlyFeeInr: 0,
    docsSubmitted: [],
    updatedAt: new Date().toISOString().slice(0, 10),
    contactEmail: acc.email,
  }));

  return {
    users,
    organisations,
    campaigns: [], // Starts EMPTY — zero fabricated ads or fake impressions!
    announcements: [
      {
        id: "ann-policy-01",
        title: "Real-Data Transparency & Pharmaceutical Advertising Safeguard",
        audience: "all",
        status: "published",
        body: "HealthMap queries OpenStreetMap & verified Partner Hub records. Missing prices, phone numbers, beds, and PM-JAY checks are shown honestly as unavailable.",
        updatedAt: new Date().toISOString().slice(0, 10),
      },
    ],
    auditLog: [],
    hospitalData: {
      branches: [],
      departments: [],
      quotations: [],
      adSubmissionNote: "Submitted awareness campaigns enter Admin Control Centre review.",
    },
    clinicData: {
      hours: "Operating hours not published yet",
      doctors: [],
      appointments: [],
    },
    diagnosticsData: {
      hours: "Operating hours not published yet",
      tests: [],
      reports: [],
    },
    pharmacyData: {
      licenseNo: "License number pending submission",
      products: [],
      orders: [],
    },
    pharmaData: {
      companyOverview:
        "Organisation profile pending submission. Prescription (Rx) promotions directed at patients remain blocked.",
      licenseRef: "Compliance filing pending",
      products: [],
      invoices: [],
    },
    familyProfiles: [
      {
        id: "fam-self",
        name: "Ramesh Sharma (Account Holder)",
        relation: "Self",
        age: 62,
        activeJourney: "No active journey saved",
        docCount: 0,
        consentScope: "Owner permissions",
      },
    ],
  };
}

const g = globalThis as unknown as {
  __niropathPlatformStoreV2?: PlatformStoreState;
};

export function getPlatformStore(): PlatformStoreState {
  if (!g.__niropathPlatformStoreV2) {
    g.__niropathPlatformStoreV2 = createCleanPlatformStore();
  }
  return g.__niropathPlatformStoreV2;
}

export function addPlatformAudit(entry: Omit<PlatformAuditEntry, "id" | "timestamp">) {
  const store = getPlatformStore();
  store.auditLog.unshift({
    ...entry,
    id: `aud-${Date.now().toString(36)}`,
    timestamp: new Date().toISOString(),
  });
}
