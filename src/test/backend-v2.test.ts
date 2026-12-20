import { describe, expect, it } from "vitest";
import { computeCostEstimateV1 } from "@/lib/backend/cost-model";
import {
  appendAuditEvent,
  consumeConfirmationToken,
  issueConfirmationToken,
  redactSensitiveMetadata,
  verifyAuditChainIntegrity,
} from "@/lib/backend/events";
import { computeVariancePercent, lineTotalPaise, sumPaise, toPaise } from "@/lib/backend/money";
import { optimiseCarePathway } from "@/lib/backend/pathway-optimiser";
import { evaluatePolicy } from "@/lib/backend/policy";
import { evaluateProviderReliability } from "@/lib/backend/reliability";
import { GOVERNED_TOOL_REGISTRY } from "@/lib/backend/tool-registry";
import { ANOMALY_SIGNALS, TRUST_SOURCES } from "@/lib/backend/trust-registry";
import { SEED_SESSION } from "@/lib/seed-data";

describe("NIROPATH Backend PRD v2.0 Acceptance Suite", () => {
  it("computes deterministic integer-paise money arithmetic without float drift", () => {
    const line1 = lineTotalPaise({ quantity: 2, unitRatePaise: toPaise(450.5), taxPaise: toPaise(45) });
    const line2 = toPaise(1000);
    expect(line1).toBe(94600); // ₹946.00 exactly
    expect(sumPaise([line1, line2])).toBe(194600);
    expect(computeVariancePercent(0, 1000)).toBeNull();
    expect(computeVariancePercent(100000, 110000)).toBe(10);
  });

  it("AC-CORE-F-01 & AC-ADV-09: enforces cross-tenant isolation, consent, and PII redaction", () => {
    const crossTenant = evaluatePolicy({
      session: SEED_SESSION,
      action: "provider.read_quote",
      resource: "quote-b",
      riskTier: "R1",
      actorTenantId: "tenant_a",
      resourceTenantId: "tenant_b",
      requestId: "req_t1",
    });
    expect(crossTenant.allowed).toBe(false);
    expect(crossTenant.code).toBe("FORBIDDEN");

    const redacted = redactSensitiveMetadata({
      provider_id: "prov-1",
      aadhaar_number: "1234-5678-9012",
      raw_audio: "base64...",
      api_token: "secret-xyz",
    });
    expect(redacted.aadhaar_number).toBe("[REDACTED]");
    expect(redacted.raw_audio).toBe("[REDACTED]");
    expect(redacted.api_token).toBe("[REDACTED]");
    expect(redacted.provider_id).toBe("prov-1");
  });

  it("verifies tamper-evident SHA-256 audit hash chain and single-use confirmation tokens", () => {
    appendAuditEvent({
      actorId: "user-1",
      actorRole: "patient",
      action: "test.action",
      resource: "res-1",
      outcome: "executed",
      reason: "Unit test verification",
      requestId: "req_audit_test",
    });
    expect(verifyAuditChainIntegrity().valid).toBe(true);

    const token = issueConfirmationToken({
      toolName: "booking.create",
      actingUserId: "user-ramesh-01",
      payload: { slot: "Tomorrow 10 AM" },
    });
    const first = consumeConfirmationToken({ token, actingUserId: "user-ramesh-01" });
    expect(first.ok).toBe(true);
    const second = consumeConfirmationToken({ token, actingUserId: "user-ramesh-01" });
    expect(second.ok).toBe(false);
  });

  it("registers all 16 mandatory governed tools (PRD Section 7.1)", () => {
    expect(GOVERNED_TOOL_REGISTRY.length).toBe(16);
    expect(GOVERNED_TOOL_REGISTRY.some((t) => t.name === "guardian.reconcile")).toBe(true);
    expect(GOVERNED_TOOL_REGISTRY.some((t) => t.name === "payment.initiate")).toBe(true);
  });

  it("AC-CORE-B-02 & AC-ADV-03: returns paise totals for known procedure and insufficient_data fallback for unknown", () => {
    const known = computeCostEstimateV1({ procedureQuery: "cataract", roomCategory: "Single suite" });
    expect(known.status).toBe("ready");
    expect(known.total?.expected_paise).toBeGreaterThan(0);
    expect(known.drivers.some((d) => d.feature === "room_category")).toBe(true);

    const unknown = computeCostEstimateV1({ procedureQuery: "experimental alien procedure xyz" });
    expect(unknown.status).toBe("insufficient_data");
    expect(unknown.line_items).toHaveLength(0);
  });

  it("AC-ADV-05: orders care pathway DAG topologically and flags possible duplicate diagnostics", () => {
    const res = optimiseCarePathway([
      {
        id: "m2",
        title: "Cataract Procedure",
        type: "Procedure",
        targetDate: "2026-12-28",
        status: "pending",
        prerequisiteIds: ["m1"],
        owner: "Hospital",
      },
      {
        id: "m1",
        title: "Pre-op Lipid Blood Panel",
        type: "Tests",
        targetDate: "2026-12-18",
        status: "scheduled",
        owner: "Lab",
      },
      {
        id: "m3",
        title: "Repeat Lipid Screening",
        type: "Tests",
        targetDate: "2026-12-22",
        status: "scheduled",
        owner: "Lab",
      },
    ]);
    expect(res.cycle_detected).toBe(false);
    expect(res.ordered_milestones[0].id).toBe("m1");
    expect(res.duplicate_diagnostic_signals[0]?.flag).toBe("possible duplicate - clinician review");
    expect(res.overdue_milestones).toContain("m1");
  });

  it("AC-INN-05: withholds provider reliability score below minimum sample threshold", () => {
    const low = evaluateProviderReliability({ providerId: "prov-a", sampleSize: 4 });
    expect(low.public_score_withheld).toBe(true);
    expect(low.operational_metrics).toBeUndefined();

    const enough = evaluateProviderReliability({ providerId: "prov-b", sampleSize: 15 });
    expect(enough.public_score_withheld).toBe(false);
    expect(enough.operational_metrics?.itemized_match_rate).toBeGreaterThan(0);
  });

  it("AC-ADV-06 & AC-ADV-08: trust sources include checksums/URLs and anomaly signals never accuse fraud", () => {
    expect(TRUST_SOURCES.length).toBeGreaterThanOrEqual(3);
    expect(TRUST_SOURCES[0].source_url).toContain("nha.gov.in");
    expect(TRUST_SOURCES[0].checksum_sha256.length).toBeGreaterThan(8);
    expect(ANOMALY_SIGNALS.every((s) => s.automated_fraud_accusation === false)).toBe(true);
  });
});
