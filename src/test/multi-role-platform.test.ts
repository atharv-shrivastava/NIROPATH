import { describe, expect, it } from "vitest";
import {
  DEMO_ACCOUNTS,
  authenticateDemoCredentials,
  canAccessPath,
  toPublicDemoUser,
} from "@/lib/auth/demo-auth";
import { getPlatformStore } from "@/lib/platform/store";

describe("Unified 7-account Demo Authentication", () => {
  it("contains exactly 7 demo accounts mapping to exactly 3 primary dashboards", () => {
    expect(DEMO_ACCOUNTS).toHaveLength(7);
    const dashboards = new Set(DEMO_ACCOUNTS.map((a) => a.redirectTo));
    expect([...dashboards].sort()).toEqual([
      "/admin/dashboard",
      "/partner/dashboard",
      "/user/dashboard",
    ]);
  });

  it("authenticates every single demo email/password combination", () => {
    const expected: [string, string, string][] = [
      ["niropath.admin.demo@gmail.com", "Admin@2026", "/admin/dashboard"],
      ["niropath.patient.demo@gmail.com", "Patient@2026", "/user/dashboard"],
      ["niropath.hospital.demo@gmail.com", "Hospital@2026", "/partner/dashboard"],
      ["niropath.clinic.demo@gmail.com", "Clinic@2026", "/partner/dashboard"],
      ["niropath.diagnostics.demo@gmail.com", "Diagnostics@2026", "/partner/dashboard"],
      ["niropath.pharmacy.demo@gmail.com", "Pharmacy@2026", "/partner/dashboard"],
      ["niropath.pharma.demo@gmail.com", "Pharma@2026", "/partner/dashboard"],
    ];

    for (const [email, pass, target] of expected) {
      const acc = authenticateDemoCredentials(email, pass);
      expect(acc, `expected ${email} to authenticate`).not.toBeNull();
      expect(acc?.redirectTo).toBe(target);
      expect("password" in toPublicDemoUser(acc!)).toBe(false);
    }
  });

  it("rejects incorrect email or password", () => {
    expect(authenticateDemoCredentials("niropath.admin.demo@gmail.com", "wrong")).toBeNull();
    expect(authenticateDemoCredentials("nobody@gmail.com", "Admin@2026")).toBeNull();
  });

  it("enforces strict URL-level role isolation across the 3 dashboards", () => {
    const admin = toPublicDemoUser(authenticateDemoCredentials("niropath.admin.demo@gmail.com", "Admin@2026")!);
    const patient = toPublicDemoUser(authenticateDemoCredentials("niropath.patient.demo@gmail.com", "Patient@2026")!);
    const hospital = toPublicDemoUser(authenticateDemoCredentials("niropath.hospital.demo@gmail.com", "Hospital@2026")!);

    expect(canAccessPath(null, "/admin/dashboard")).toBe(false);
    expect(canAccessPath(null, "/user/dashboard")).toBe(false);
    expect(canAccessPath(null, "/partner/dashboard")).toBe(false);
    expect(canAccessPath(null, "/login")).toBe(true);

    expect(canAccessPath(admin, "/admin/dashboard")).toBe(true);
    expect(canAccessPath(admin, "/user/dashboard")).toBe(false);
    expect(canAccessPath(admin, "/partner/dashboard")).toBe(false);

    expect(canAccessPath(patient, "/user/dashboard")).toBe(true);
    expect(canAccessPath(patient, "/admin/dashboard")).toBe(false);
    expect(canAccessPath(patient, "/partner/dashboard")).toBe(false);

    expect(canAccessPath(hospital, "/partner/dashboard")).toBe(true);
    expect(canAccessPath(hospital, "/admin/dashboard")).toBe(false);
    expect(canAccessPath(hospital, "/user/dashboard")).toBe(false);
  });
});

describe("Shared Multi-Role Platform Store (Clean Real-Data Baseline)", () => {
  it("keeps strictly the 7 demo accounts, 5 partner orgs, and 0 fabricated ads/revenue", () => {
    const store = getPlatformStore();
    expect(store.users).toHaveLength(7);
    expect(store.campaigns).toHaveLength(0);
    expect(store.organisations.every((o) => o.monthlyFeeInr === 0)).toBe(true);
    expect(store.organisations.map((o) => o.subtype).sort()).toEqual([
      "clinic",
      "diagnostics",
      "hospital",
      "pharma",
      "pharmacy",
    ]);
  });
});
