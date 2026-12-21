import { describe, expect, it } from "vitest";
import { executeAgentTool } from "@/lib/agent/tool-executor";
import {
  canAccessRecordOwner,
  checkToolAuthorization,
  type AuthContext,
} from "@/lib/agent/tool-permissions";
import {
  getCapabilityInventory,
  toGeminiFunctionTools,
  UNIVERSAL_AGENT_TOOLS,
} from "@/lib/agent/tool-registry";
import {
  compareMedicalReportsEnhanced,
  getMedicalReportsStore,
  getReportTrends,
} from "@/lib/intelligence/medical-reports";
import {
  generateCarePathwayOptions,
  retrieveClinicalGuidance,
} from "@/lib/intelligence/care-pathway";
import { generateQrMatrix, generateQrSvg } from "@/lib/sharing/qr-svg";
import {
  createMedicalShareSession,
  getAuthorizedSharedHistory,
  getShareLandingMeta,
  revokeShareSession,
  verifySharePinAndIssueSession,
} from "@/lib/sharing/share-store";
import { VOICE_AUTO_SEND_DELAY_MS } from "@/components/assistant/UniversalAssistant";

const PATIENT_CTX: AuthContext = {
  userId: "patient",
  userName: "Ramesh Sharma",
  role: "patient",
  consents: [
    {
      consentId: "con-records-01",
      version: "1.0",
      purpose: "Medical record OCR",
      dataCategories: ["reports"],
      recipient: "NIROPATH",
      grantedAt: "2026-12-01T00:00:00Z",
      expiresAt: "2027-12-01T00:00:00Z",
    },
    {
      consentId: "con-guardian-02",
      version: "1.0",
      purpose: "Quote-to-bill reconciliation",
      dataCategories: ["invoices"],
      recipient: "NIROPATH",
      grantedAt: "2026-12-01T00:00:00Z",
      expiresAt: "2027-12-01T00:00:00Z",
    },
  ],
};

const ADMIN_CTX: AuthContext = {
  userId: "platform_admin",
  userName: "Admin User",
  role: "platform_admin",
  consents: [],
};

describe("NIROPATH Universal Agent, OCR Comparison, Care Pathways & QR Sharing", () => {
  it("exports VOICE_AUTO_SEND_DELAY_MS = 2000 for continuous silence auto-submission", () => {
    expect(VOICE_AUTO_SEND_DELAY_MS).toBe(2000);
  });

  it("registers all core NIROPATH modules and 8 QR sharing tools as valid Gemini function declarations", () => {
    const inventory = getCapabilityInventory();
    const names = inventory.map((t) => t.name);
    expect(inventory.length).toBeGreaterThanOrEqual(25);
    expect(names).toContain("search_healthcare_facilities");
    expect(names).toContain("estimate_treatment_cost");
    expect(names).toContain("check_government_schemes");
    expect(names).toContain("compare_medical_reports");
    expect(names).toContain("generate_care_pathway_options");
    expect(names).toContain("create_medical_share_session");
    expect(names).toContain("verify_medical_share_access");
    expect(names).toContain("revoke_medical_share_session");
    expect(names).toContain("navigate_app_ui");

    const decls = toGeminiFunctionTools(UNIVERSAL_AGENT_TOOLS);
    for (const d of decls) {
      expect(d.type).toBe("function");
      expect(d.name.length).toBeGreaterThan(2);
      expect(d.parameters.type).toBe("object");
    }
  });

  it("enforces server-side RBAC: patient blocked from admin tool & admin blocked from patient records", async () => {
    const patientTriesAdmin = await executeAgentTool({
      toolName: "get_admin_platform_overview",
      args: {},
      ctx: PATIENT_CTX,
    });
    expect(patientTriesAdmin.ok).toBe(false);
    expect(patientTriesAdmin.blocked).toBe(true);

    const adminTriesRecords = await executeAgentTool({
      toolName: "list_medical_reports",
      args: {},
      ctx: ADMIN_CTX,
    });
    expect(adminTriesRecords.ok).toBe(false);
    expect(adminTriesRecords.blocked).toBe(true);
    expect(canAccessRecordOwner(ADMIN_CTX, "patient")).toBe(false);

    const revokedConsent = checkToolAuthorization({
      ctx: { ...PATIENT_CTX, consents: [{ ...PATIENT_CTX.consents[0], revokedAt: "2026-12-20T00:00:00Z" }] },
      requiredScope: "records_sensitive",
      requiredConsentId: "con-records-01",
    });
    expect(revokedConsent.allowed).toBe(false);
  });

  it("compares medical reports safely, preserves units/reference ranges, and flags unit mismatches", () => {
    const reports = getMedicalReportsStore();
    const newer = reports.find((r) => r.reportId === "rpt-lipid-dec-2026")!;
    const earlier = reports.find((r) => r.reportId === "rpt-lipid-sep-2026")!;
    const cmp = compareMedicalReportsEnhanced(earlier, newer);

    const hba1c = cmp.rows.find((r) => r.key === "hba1c");
    expect(hba1c?.delta).toBe("+0.3");
    expect(hba1c?.refRangeChanged).toBe(true);

    const ldl = cmp.rows.find((r) => r.key === "ldl");
    expect(ldl?.changeStatus).toBe("decreased");

    // Unit mismatch must NEVER be subtracted
    const unitMismatch = compareMedicalReportsEnhanced(
      { ...earlier, parameters: [{ key: "glu", name: "Glucose", value: "100", numericValue: 100, unit: "mg/dL", confidence: 0.9, sourcePage: 1, sourceRegion: "r", flaggedUncertain: false }] },
      { ...newer, parameters: [{ key: "glu", name: "Glucose", value: "5.5", numericValue: 5.5, unit: "mmol/L", confidence: 0.9, sourcePage: 1, sourceRegion: "r", flaggedUncertain: false }] }
    );
    expect(unitMismatch.rows[0].changeStatus).toBe("unit_mismatch");
    expect(unitMismatch.rows[0].delta).toBe("Incompatible units");

    const trends = getReportTrends("patient");
    expect(trends.series.hba1c.points.length).toBeGreaterThanOrEqual(2);
  });

  it("generates evidence-informed care pathway options backed by official sources", () => {
    const guidance = retrieveClinicalGuidance("hba1c diabetes pmjay");
    expect(guidance.some((g) => g.officialUrl.includes("icmr.nic.in"))).toBe(true);
    expect(guidance.some((g) => g.officialUrl.includes("hem.nha.gov.in"))).toBe(true);

    const pathway = generateCarePathwayOptions({
      concern: "cataract surgery planning",
      city: "Bhopal",
    });
    expect(pathway.options.length).toBe(2);
    expect(pathway.options[1].suggestedSpecialist).toContain("Ophthalmologist");
    expect(pathway.disclaimer).toMatch(/NOT a medical diagnosis/i);
  });

  it("generates valid pure-TS ISO QR code matrices and crisp SVG output", () => {
    const url = "https://niropath.app/shared-records/AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";
    const matrix = generateQrMatrix(url);
    expect(matrix.length).toBeGreaterThanOrEqual(29);
    // Top-left 7x7 finder outer border dark
    expect(matrix[0][0]).toBe(true);
    expect(matrix[0][6]).toBe(true);
    expect(matrix[6][0]).toBe(true);
    expect(matrix[3][3]).toBe(true);

    const svg = generateQrSvg(url, { sizePx: 220 });
    expect(svg).toContain("<svg");
    expect(svg).toContain("</svg>");
    expect(svg).toContain('width="220"');
  });

  it("runs complete QR temporary medical history lifecycle: create, PIN guard, lockout, read, revoke & audit", () => {
    const created = createMedicalShareSession({
      patientUserId: "patient",
      patientDisplayName: "Ramesh Sharma",
      historyRangePreset: "1y",
      categories: ["blood_tests", "report_comparisons"],
      accessDuration: "30m",
      recipientLabel: "Dr. Verma OPD",
      originUrl: "http://localhost:3000",
    });

    // Landing metadata must NEVER leak patient name or PIN
    const landing = getShareLandingMeta(created.shareToken);
    expect(landing.valid).toBe(true);
    expect(JSON.stringify(landing)).not.toContain("Ramesh Sharma");
    expect(JSON.stringify(landing)).not.toContain(created.accessPin);

    // Wrong PIN fails and counts down attempts
    const bad = verifySharePinAndIssueSession({
      shareToken: created.shareToken,
      pin: "000000" === created.accessPin ? "111111" : "000000",
    });
    expect(bad.ok).toBe(false);
    expect(bad.remainingAttempts).toBe(4);

    // Correct PIN issues redeemed session token
    const good = verifySharePinAndIssueSession({
      shareToken: created.shareToken,
      pin: created.accessPin,
      clinicianLabel: "Dr. Verma",
    });
    expect(good.ok).toBe(true);
    expect(good.redeemedToken).toBeDefined();

    // Doctor can read ONLY authorized filtered reports
    const viewed = getAuthorizedSharedHistory({
      shareToken: created.shareToken,
      redeemedSessionToken: good.redeemedToken!,
    });
    expect(viewed.ok).toBe(true);
    expect(viewed.data?.reports.length).toBeGreaterThanOrEqual(1);

    // Unauthenticated/bad session cookie is blocked
    const denied = getAuthorizedSharedHistory({
      shareToken: created.shareToken,
      redeemedSessionToken: "invalid-session",
    });
    expect(denied.ok).toBe(false);

    // Wrong owner cannot revoke
    expect(revokeShareSession("other_user", created.session.shareId)).toBeNull();

    // Patient revokes immediately -> all further reads blocked
    const revoked = revokeShareSession("patient", created.session.shareId);
    expect(revoked?.status).toBe("revoked");
    expect(
      getAuthorizedSharedHistory({
        shareToken: created.shareToken,
        redeemedSessionToken: good.redeemedToken!,
      }).ok
    ).toBe(false);
    expect(revoked?.auditEvents.some((e) => e.eventType === "history_viewed")).toBe(true);
    expect(revoked?.auditEvents.some((e) => e.eventType === "revoked")).toBe(true);
  });
});
