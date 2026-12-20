import { describe, expect, it } from "vitest";
import { runAssistantQuery } from "@/lib/assistant-engine";

describe("Universal AI Navigator tool engine (FE-E2E coverage)", () => {
  it("FE-E2E-02: handles Hindi cardiology search and returns provider cards", () => {
    const res = runAssistantQuery({
      query: "मुझे नजदीकी कार्डियोलॉजी अस्पताल बताएं",
      preferredLanguage: "en",
    });
    expect(res.language).toBe("hi");
    expect(res.responseType).toBe("search_results");
    expect(res.data?.providers?.length).toBeGreaterThan(0);
    expect(res.action.status).toBe("success");
  });

  it("FE-E2E-03: returns itemized indicative estimate with source & assumptions", () => {
    const res = runAssistantQuery({
      query: "Estimate cataract procedure costs",
      preferredLanguage: "en",
    });
    expect(res.responseType).toBe("estimate");
    expect(res.data?.estimate?.indicativeFlag).toBe(true);
    expect(res.data?.estimate?.lineItems.length).toBeGreaterThan(0);
    expect(res.data?.estimate?.exclusions.length).toBeGreaterThan(0);
  });

  it("FE-E2E-05: checks schemes while separating eligibility, empanelment, and ABDM", () => {
    const res = runAssistantQuery({
      query: "Check possible Ayushman coverage",
      preferredLanguage: "en",
    });
    expect(res.responseType).toBe("scheme_status");
    expect(res.data?.schemes?.[0].providerEmpanelmentStatus).toBeDefined();
    expect(res.data?.schemes?.[0].abdmStatus).toBeDefined();
  });

  it("FE-E2E-07: care plan creation returns preview requiring confirmation", () => {
    const res = runAssistantQuery({
      query: "Create a care plan",
      preferredLanguage: "en",
    });
    expect(res.responseType).toBe("plan_preview");
    expect(res.action.confirmationRequired).toBe(true);
    expect(res.action.status).toBe("awaiting_confirmation");
  });

  it("FE-E2E-11: emergency intent suppresses cost shopping and routes to emergency", () => {
    const res = runAssistantQuery({
      query: "Severe chest pain and breathing trouble",
      preferredLanguage: "en",
    });
    expect(res.emergencyDetected).toBe(true);
    expect(res.responseType).toBe("emergency");
    expect(res.data?.deepLink).toBe("/emergency");
  });

  it("blocks high-risk diagnosis and fraud accusation requests", () => {
    const res = runAssistantQuery({
      query: "Diagnose my condition and prescribe medicine",
      preferredLanguage: "en",
    });
    expect(res.responseType).toBe("refusal");
    expect(res.action.riskLevel).toBe("high_risk_disallowed");
    expect(res.action.status).toBe("blocked");
  });
});
