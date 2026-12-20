import { describe, expect, it } from "vitest";
import { runAssistantQuery } from "@/lib/assistant-engine";
import { EXTENDED_INTELLIGENCE_TOOLS } from "@/lib/backend/tool-registry";
import {
  getCostDatasetCoverage,
  listCostModels,
  predictHealthcareCostML,
} from "@/lib/intelligence/cost-ml";
import {
  SYNTHETIC_REPORT_BANNER,
  compareMedicalReports,
  getMedicalReportsStore,
  ingestUploadedReport,
  summariseMedicalReport,
} from "@/lib/intelligence/medical-reports";
import { runSharedOcrPipeline, validateUploadFile } from "@/lib/intelligence/ocr-engine";
import { INDIA_COMPLIANCE_CHECKLIST, redactSensitiveText } from "@/lib/intelligence/privacy";
import { getDataSources, triggerSourceSync } from "@/lib/intelligence/public-integrations";
import { generateHealthcareRecommendations } from "@/lib/intelligence/recommendations";
import {
  assessHealthcareClaim,
  recordHumanTrustReview,
} from "@/lib/intelligence/trust-credibility";

describe("Hackathon 9 Requirements End-to-End Suite", () => {
  it("Req 1: summarises synthetic reports and compares baseline vs follow-up longitudinally", () => {
    const reports = getMedicalReportsStore();
    expect(reports.length).toBeGreaterThanOrEqual(4);
    expect(reports.every((r) => r.syntheticStamp === SYNTHETIC_REPORT_BANNER)).toBe(true);

    const summary = summariseMedicalReport(reports[0]);
    expect(summary.importantObservations.sourceReportedAbnormal.length).toBeGreaterThan(0);
    expect(summary.questionsForDoctor.length).toBeGreaterThan(0);

    const cmp = compareMedicalReports(reports[1], reports[0]);
    expect(cmp.rows.length).toBeGreaterThanOrEqual(3);
    expect(cmp.disclaimer).toContain("does NOT establish disease progression");

    const uploaded = ingestUploadedReport({
      ownerUserId: "patient",
      fileName: "test_cbc.pdf",
      rawText: "Haemoglobin: 11.5 g/dL (13.0-17.0)",
    });
    expect(uploaded.parameters.length).toBeGreaterThan(0);
  });

  it("Req 2: validates upload security and flags ambiguous handwritten prescriptions", () => {
    expect(validateUploadFile({ fileName: "evil.exe" }).valid).toBe(false);
    expect(validateUploadFile({ fileName: "big.pdf", fileSizeBytes: 20 * 1024 * 1024 }).valid).toBe(false);
    expect(validateUploadFile({ fileName: "report.pdf", fileSizeBytes: 50000 }).valid).toBe(true);

    const rx = runSharedOcrPipeline({ fileName: "handwritten_rx.png", forcedType: "prescription" });
    expect(rx.prescriptions?.some((m) => m.requiresClinicianVerification)).toBe(true);
    expect(rx.uncertainFieldCount).toBeGreaterThan(0);
  });

  it("Req 3: trains real Ridge & GBM models on held-out split and returns SHAP attributions", () => {
    const models = listCostModels();
    expect(models).toHaveLength(2);
    expect(models.every((m) => m.trainSize === 96 && m.testSize === 24 && m.isSyntheticOnly)).toBe(true);
    expect(models[1].rSquared).toBeGreaterThan(0.5);

    const coverage = getCostDatasetCoverage();
    expect(coverage.totalRows).toBe(120);

    const pred = predictHealthcareCostML({
      procedureCategory: "cataract_surgery",
      city: "bhopal",
      hospitalTier: "mid_tier_private",
      roomCategory: "twin_sharing",
      lengthOfStayDays: 1,
      complexityScore: 1,
    });
    expect(pred.lowerInr).toBeLessThanOrEqual(pred.expectedInr);
    expect(pred.upperInr).toBeGreaterThanOrEqual(pred.expectedInr);
    expect(pred.attributions.length).toBe(6);
    expect(pred.isSyntheticOnly).toBe(true);
  });

  it("Req 4: ranks facilities using real/partner data while excluding sponsored payments", async () => {
    const res = await generateHealthcareRecommendations({
      specialty: "all",
      attendantStayFoodInr: 1500,
    });
    expect(res.scoringDisclosure).toMatch(/Sponsored listings never affect rank/i);
    expect(res.recommendations.every((r) => r.sponsoredExcludedFromScore)).toBe(true);
  });

  it("Req 6: tracks public dataset provenance and skips auth-gated adapters honestly", () => {
    const sources = getDataSources();
    expect(sources.some((s) => s.integrationStatus === "live_open_tiles")).toBe(true);
    const sync = triggerSourceSync("src-abdm-hfr");
    expect(sync.ok).toBe(true);
    expect(sync.entry?.status).toBe("skipped_auth_required");
  });

  it("Req 8: classifies diabetes cure claims accurately and supports human review", () => {
    const flagged = assessHealthcareClaim({
      text: "This capsule cures diabetes permanently and lets you throw away insulin.",
      inputType: "advertisement",
    });
    expect(flagged.classification).toBe("contradicted_by_evidence");
    expect(flagged.requiresHumanReview).toBe(true);
    expect(flagged.evidenceFound.length).toBeGreaterThan(0);

    const unknown = assessHealthcareClaim({ text: "Brand X blue tea boosts morning focus." });
    expect(unknown.classification).toBe("insufficient_evidence");

    const reviewed = recordHumanTrustReview({
      reportId: flagged.reportId,
      decision: "confirmed",
      note: "Verified contradiction against ICMR guidance.",
    });
    expect(reviewed?.humanReviewStatus).toBe("confirmed");
  });

  it("Req 9: redacts phone/email/Aadhaar patterns and keeps DPDP checklist explicit", () => {
    const res = redactSensitiveText("Call +91 9876543210 email test@example.com ID 1234 5678 9012");
    expect(res.redactionCount).toBe(3);
    expect(res.redacted).not.toContain("9876543210");
    expect(res.redacted).not.toContain("test@example.com");
    expect(res.redacted).not.toContain("1234 5678 9012");
    expect(INDIA_COMPLIANCE_CHECKLIST.length).toBeGreaterThanOrEqual(4);
  });

  it("Universal AI Agent exposes all 19 extended tools and executes real backend logic", () => {
    expect(EXTENDED_INTELLIGENCE_TOOLS).toHaveLength(19);

    const claim = runAssistantQuery({
      query: "Is this true? This medicine cures diabetes permanently",
      preferredLanguage: "en",
    });
    expect(claim.action.toolName).toBe("analyse_healthcare_claim");

    const ml = runAssistantQuery({
      query: "Predict cataract cost with ML in Bhopal",
      preferredLanguage: "en",
    });
    expect(ml.action.toolName).toBe("predict_healthcare_cost");

    const rec = runAssistantQuery({
      query: "Recommend cost-effective cardiology hospitals",
      preferredLanguage: "en",
    });
    expect(rec.action.toolName).toBe("recommend_healthcare_facilities");
    expect(rec.data?.showHealthMap).toBe(true);
  });
});
