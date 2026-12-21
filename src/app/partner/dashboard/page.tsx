"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  FlaskConical,
  Hospital,
  LogOut,
  Megaphone,
  Orbit,
  Pill,
  ShieldAlert,
  Stethoscope,
  TestTube2,
} from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { useDemoAuth } from "@/components/auth/DemoAuthProvider";
import { useSession } from "@/components/providers/SessionProvider";
import type { OrgSubtype } from "@/lib/auth/demo-auth";
import { formatINR } from "@/lib/format";
import { getStrings } from "@/lib/i18n";
import type { AppLanguage } from "@/lib/types";
import type {
  AdCategory,
  ClinicAppointment,
  ClinicDoctor,
  DiagnosticReportJob,
  DiagnosticTest,
  HospitalDepartment,
  HospitalQuotation,
  PharmaProductInfo,
  PharmacyOrder,
  PharmacyProduct,
  PlatformAdCampaign,
  PlatformAnnouncement,
  PlatformOrgRecord,
} from "@/lib/platform/store";
import type { RealFacilityRecord, RealPriceRecord } from "@/lib/real-data/types";
import { StatusChip } from "@/components/ui/Primitives";

interface PartnerPayload {
  orgSubtype: OrgSubtype;
  org: PlatformOrgRecord | null;
  workspaceData: Record<string, unknown>;
  orgCampaigns: PlatformAdCampaign[];
  partnerAnnouncements: PlatformAnnouncement[];
  approvedPartnerNotices: PlatformAdCampaign[];
}

const SUBTYPE_META: Record<
  OrgSubtype,
  { title: string; subtitle: string; accent: string; icon: React.ReactNode }
> = {
  hospital: {
    title: "Hospital Operations Workspace",
    subtitle: "Branches, departments, live published pricing (synced to HealthMap), quotations & campaigns",
    accent: "#1D5E6B",
    icon: <Hospital className="h-5 w-5" />,
  },
  clinic: {
    title: "Clinic Workspace",
    subtitle: "Simple, fast desk tools for doctors, consultation fees, hours & appointments",
    accent: "#4E6E5D",
    icon: <Stethoscope className="h-5 w-5" />,
  },
  diagnostics: {
    title: "Diagnostic Centre Workspace",
    subtitle: "Test catalogue, pricing, report uploads & OCR processing status tracking",
    accent: "#2F5C75",
    icon: <TestTube2 className="h-5 w-5" />,
  },
  pharmacy: {
    title: "Pharmacy Workspace",
    subtitle: "Medicine catalogue, live inventory, availability & regulated Rx order verification",
    accent: "#3D6B53",
    icon: <Pill className="h-5 w-5" />,
  },
  pharma: {
    title: "Pharmaceutical Partner Workspace",
    subtitle: "Permitted products, HCP educational materials, compliant campaign submission & billing",
    accent: "#8A5A2B",
    icon: <FlaskConical className="h-5 w-5" />,
  },
};

function PartnerHubInner() {
  const router = useRouter();
  const { demoUser, logoutDemo } = useDemoAuth();
  const { session, updateSession } = useSession();
  const lang = session?.language ?? "en";
  const partnerStrings = getStrings(lang).pages.partner;
  const [data, setData] = useState<PartnerPayload | null>(null);
  const [orgFacilities, setOrgFacilities] = useState<RealFacilityRecord[]>([]);
  const [orgPrices, setOrgPrices] = useState<RealPriceRecord[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Real Facility & Pricing submission state (synced to Admin queue -> HealthMap & Cost Pricing)
  const [facName, setFacName] = useState("");
  const [facCity, setFacCity] = useState("Bhopal");
  const [facAddress, setFacAddress] = useState("");
  const [facLat, setFacLat] = useState("23.2599");
  const [facLng, setFacLng] = useState("77.4126");
  const [facPhone, setFacPhone] = useState("");
  const [facHours, setFacHours] = useState("Mon–Sat 09:00–19:00");
  const [facSpecialties, setFacSpecialties] = useState("");
  const [facEmergency, setFacEmergency] = useState(false);

  const [priceService, setPriceService] = useState("");
  const [priceCategory, setPriceCategory] = useState<RealPriceRecord["category"]>("consultation");
  const [priceInr, setPriceInr] = useState("500");
  const [priceConditions, setPriceConditions] = useState("Standard OPD visit");

  // Hospital form state
  const [newQuoteProc, setNewQuoteProc] = useState("Coronary Angiography Daycare");
  const [newQuoteAmt, setNewQuoteAmt] = useState("23000");

  // Diagnostics form state
  const [newTestName, setNewTestName] = useState("");
  const [newTestPrice, setNewTestPrice] = useState("550");

  // Pharma / Hospital campaign submission state
  const [campTitle, setCampTitle] = useState("");
  const [campCategory, setCampCategory] = useState<AdCategory>("Approved Healthcare Awareness");
  const [campAudience, setCampAudience] = useState<"general_public" | "hcp_only">("general_public");
  const [campRxFlag, setCampRxFlag] = useState(false);
  const [campBudget, setCampBudget] = useState("40000");

  const loadData = useCallback(async () => {
    const [res, fRes, pRes] = await Promise.all([
      fetch("/api/platform?scope=partner", { cache: "no-store" }),
      fetch("/api/partner/facilities", { cache: "no-store" }),
      fetch("/api/partner/pricing", { cache: "no-store" }),
    ]);
    if (res.ok) setData((await res.json()) as PartnerPayload);
    if (fRes.ok) setOrgFacilities(((await fRes.json()) as { facilities: RealFacilityRecord[] }).facilities);
    if (pRes.ok) setOrgPrices(((await pRes.json()) as { prices: RealPriceRecord[] }).prices);
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch("/api/platform?scope=partner", { cache: "no-store" }),
      fetch("/api/partner/facilities", { cache: "no-store" }),
      fetch("/api/partner/pricing", { cache: "no-store" }),
    ]).then(async ([res, fRes, pRes]) => {
      if (!active) return;
      if (res.ok) setData((await res.json()) as PartnerPayload);
      if (fRes.ok) setOrgFacilities(((await fRes.json()) as { facilities: RealFacilityRecord[] }).facilities);
      if (pRes.ok) setOrgPrices(((await pRes.json()) as { prices: RealPriceRecord[] }).prices);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmitRealFacility = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setErrorMsg(null);
    const res = await fetch("/api/partner/facilities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: facName,
        city: facCity,
        address: facAddress,
        lat: Number(facLat),
        lng: Number(facLng),
        phone: facPhone,
        operatingHoursRaw: facHours,
        specialties: facSpecialties.split(",").map((s) => s.trim()).filter(Boolean),
        emergencyTagged: facEmergency,
      }),
    });
    const body = (await res.json()) as { message?: string };
    if (!res.ok) {
      setErrorMsg(body.message ?? "Could not submit facility.");
      return;
    }
    setFacName("");
    setFacAddress("");
    setNotice("Submitted facility record to Admin Control Centre verification queue.");
    await loadData();
  };

  const handleSubmitRealPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setErrorMsg(null);
    const res = await fetch("/api/partner/pricing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        facilityId: orgFacilities[0]?.facilityId,
        serviceOrProduct: priceService,
        category: priceCategory,
        priceInr: Number(priceInr),
        location: facCity,
        conditions: priceConditions,
      }),
    });
    const body = (await res.json()) as { message?: string };
    if (!res.ok) {
      setErrorMsg(body.message ?? "Could not submit pricing.");
      return;
    }
    setPriceService("");
    setNotice("Submitted service pricing to Admin review queue (appears in HealthMap & Cost Pricing once verified).");
    await loadData();
  };

  const mutate = async (payload: Record<string, unknown>, okMessage: string) => {
    setNotice(null);
    setErrorMsg(null);
    const res = await fetch("/api/platform", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await res.json()) as { ok?: boolean; message?: string };
    if (!res.ok) {
      setErrorMsg(body.message ?? "Action could not be completed.");
      return;
    }
    setNotice(okMessage);
    await loadData();
  };

  const handleCampaignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await mutate(
      {
        action: "submit_campaign",
        title: campTitle.trim(),
        category: campCategory,
        targetAudience: campAudience,
        rxPrescriptionDirectedAtPatients: campRxFlag,
        budgetInr: Number(campBudget) || 30000,
      },
      `Submitted "${campTitle.trim()}" to the Admin Advertisement Manager approval queue.`
    );
    if (!campRxFlag || campAudience === "hcp_only") {
      setCampTitle("");
    }
  };

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F7F6] text-sm text-[#4A5E5A]">
        Loading Partner Hub workspace…
      </div>
    );
  }

  const meta = SUBTYPE_META[data.orgSubtype];
  const org = data.org;
  const ws = data.workspaceData;

  return (
    <div className="min-h-screen bg-[#F5F7F6] text-[#142321]">
      {/* Adaptive Partner Hub Header */}
      <header
        className="border-b px-4 py-3 text-white sm:px-6"
        style={{ backgroundColor: meta.accent, borderColor: "rgba(255,255,255,0.16)" }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
              {meta.icon}
            </span>
            <div className="leading-tight">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                  NIROPATH Partner Hub
                </span>
                <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold uppercase">
                  {data.orgSubtype}
                </span>
              </div>
              <h1 className="text-base font-bold sm:text-lg">
                {org?.name ?? demoUser?.orgName}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1 rounded-xl bg-white/15 p-1 text-[11px] font-semibold">
              {(["en", "hi", "hinglish"] as AppLanguage[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => void updateSession({ language: code })}
                  className={`rounded-lg px-2 py-0.5 ${
                    lang === code ? "bg-white text-[#142321]" : "text-white/90"
                  }`}
                >
                  {code === "hi" ? "हिन्दी" : code === "hinglish" ? "Hinglish" : "EN"}
                </button>
              ))}
            </div>
            <span className="hidden text-white/80 sm:inline">
              {demoUser?.displayName}
            </span>
            <button
              type="button"
              onClick={() => void logoutDemo().then(() => router.push("/login"))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 font-semibold text-white hover:bg-white/25"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              {partnerStrings.logout}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
        {/* Shared Organisation Profile & Verification Strip */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#D8E1DD] bg-white p-4">
            <p className="text-[11px] font-semibold uppercase text-[#5B756D]">Workspace Type</p>
            <p className="mt-1 text-base font-bold capitalize">{data.orgSubtype}</p>
            <p className="text-[11px] text-[#5B756D]">{org?.city ?? "Pune"}</p>
          </div>
          <div className="rounded-2xl border border-[#D8E1DD] bg-white p-4">
            <p className="text-[11px] font-semibold uppercase text-[#5B756D]">Verification</p>
            <div className="mt-1.5">
              <StatusChip
                label={org?.verificationStatus ?? "pending"}
                tone={org?.verificationStatus === "verified" ? "teal" : "amber"}
              />
            </div>
            <p className="mt-1 text-[11px] text-[#5B756D]">Profile {org?.profileCompleteness ?? 85}% complete</p>
          </div>
          <div className="rounded-2xl border border-[#D8E1DD] bg-white p-4">
            <p className="text-[11px] font-semibold uppercase text-[#5B756D]">Active Plan</p>
            <p className="mt-1 text-base font-bold">{org?.planTier ?? "Partner Standard"}</p>
            <p className="text-[11px] text-[#0F4C45]">
              {formatINR(org?.monthlyFeeInr ?? 12000)}/mo (demo)
            </p>
          </div>
          <div className="rounded-2xl border border-[#D8E1DD] bg-white p-4">
            <p className="text-[11px] font-semibold uppercase text-[#5B756D]">Data Isolation</p>
            <p className="mt-1 flex items-center gap-1 text-xs font-bold text-[#0F4C45]">
              <Orbit className="h-3.5 w-3.5" /> Scoped to this Org
            </p>
            <p className="text-[11px] text-[#5B756D]">No cross-org private access</p>
          </div>
        </section>

        <p className="text-xs text-[#5B756D]">
          {meta.subtitle}. Verified records submitted below flow into NIROPATH HealthMap and Cost Pricing after Admin review.
        </p>

        {/* Live Partner Real Facility & Pricing Submission Console */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <form onSubmit={handleSubmitRealFacility} className="space-y-2.5 rounded-2xl border border-[#D8E1DD] bg-white p-5">
            <h2 className="text-sm font-bold">Submit Verified Facility Profile (Enters Admin Queue)</h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input required value={facName} onChange={(e) => setFacName(e.target.value)} placeholder="Facility / branch name" className="rounded-xl border border-[#D8E1DD] bg-[#FAF9F6] px-3 py-2 text-xs" />
              <input value={facCity} onChange={(e) => setFacCity(e.target.value)} placeholder="City" className="rounded-xl border border-[#D8E1DD] bg-[#FAF9F6] px-3 py-2 text-xs" />
              <input value={facAddress} onChange={(e) => setFacAddress(e.target.value)} placeholder="Street address" className="rounded-xl border border-[#D8E1DD] bg-[#FAF9F6] px-3 py-2 text-xs sm:col-span-2" />
              <input required value={facLat} onChange={(e) => setFacLat(e.target.value)} placeholder="Latitude" className="rounded-xl border border-[#D8E1DD] bg-[#FAF9F6] px-3 py-2 text-xs" />
              <input required value={facLng} onChange={(e) => setFacLng(e.target.value)} placeholder="Longitude" className="rounded-xl border border-[#D8E1DD] bg-[#FAF9F6] px-3 py-2 text-xs" />
              <input value={facPhone} onChange={(e) => setFacPhone(e.target.value)} placeholder="Verified phone number" className="rounded-xl border border-[#D8E1DD] bg-[#FAF9F6] px-3 py-2 text-xs" />
              <input value={facHours} onChange={(e) => setFacHours(e.target.value)} placeholder="Operating hours" className="rounded-xl border border-[#D8E1DD] bg-[#FAF9F6] px-3 py-2 text-xs" />
              <input value={facSpecialties} onChange={(e) => setFacSpecialties(e.target.value)} placeholder="Specialities (comma separated)" className="rounded-xl border border-[#D8E1DD] bg-[#FAF9F6] px-3 py-2 text-xs sm:col-span-2" />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#4A5E5A]">
              <input type="checkbox" checked={facEmergency} onChange={(e) => setFacEmergency(e.target.checked)} className="h-4 w-4" />
              24x7 Emergency facility (requires Admin verification)
            </label>
            <button type="submit" className="rounded-xl px-4 py-2 text-xs font-semibold text-white" style={{ backgroundColor: meta.accent }}>
              Submit Facility for Verification
            </button>

            {orgFacilities.length === 0 ? (
              <p className="pt-1 text-[11px] text-[#5B756D]">No real facility records submitted yet under this organisation.</p>
            ) : (
              <div className="space-y-1.5 pt-2 text-xs">
                {orgFacilities.map((f) => (
                  <div key={f.facilityId} className="flex items-center justify-between rounded-xl border border-[#EEF2F0] p-2">
                    <span><strong>{f.name}</strong> ({f.city ?? "City n/a"})</span>
                    <StatusChip label={f.approvalStatus ?? "pending_review"} tone={f.approvalStatus === "approved" ? "teal" : "amber"} />
                  </div>
                ))}
              </div>
            )}
          </form>

          <form onSubmit={handleSubmitRealPrice} className="space-y-2.5 rounded-2xl border border-[#D8E1DD] bg-white p-5">
            <h2 className="text-sm font-bold">Publish Real Service / Test / Product Price (INR)</h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input required value={priceService} onChange={(e) => setPriceService(e.target.value)} placeholder="Service, test, procedure, or product" className="rounded-xl border border-[#D8E1DD] bg-[#FAF9F6] px-3 py-2 text-xs sm:col-span-2" />
              <select value={priceCategory} onChange={(e) => setPriceCategory(e.target.value as RealPriceRecord["category"])} className="rounded-xl border border-[#D8E1DD] bg-[#FAF9F6] px-3 py-2 text-xs">
                <option value="consultation">Consultation Charge</option>
                <option value="procedure">Procedure / Surgery</option>
                <option value="package">Treatment Package</option>
                <option value="lab_test">Laboratory Test</option>
                <option value="imaging">Imaging / Radiology</option>
                <option value="pharmacy_product">Pharmacy Product</option>
              </select>
              <input required type="number" min={1} value={priceInr} onChange={(e) => setPriceInr(e.target.value)} placeholder="Price in INR" className="rounded-xl border border-[#D8E1DD] bg-[#FAF9F6] px-3 py-2 text-xs" />
              <input value={priceConditions} onChange={(e) => setPriceConditions(e.target.value)} placeholder="Applicable conditions (e.g., OPD General)" className="rounded-xl border border-[#D8E1DD] bg-[#FAF9F6] px-3 py-2 text-xs sm:col-span-2" />
            </div>
            <button type="submit" className="rounded-xl px-4 py-2 text-xs font-semibold text-white" style={{ backgroundColor: meta.accent }}>
              Submit Verified Tariff
            </button>

            {orgPrices.length === 0 ? (
              <p className="pt-1 text-[11px] text-[#5B756D]">Price not published by provider yet. Verified submissions display with source &amp; effective date.</p>
            ) : (
              <div className="space-y-1.5 pt-2 text-xs">
                {orgPrices.map((p) => (
                  <div key={p.priceId} className="flex items-center justify-between rounded-xl border border-[#EEF2F0] p-2">
                    <span><strong>{p.serviceOrProduct}</strong> · {formatINR(p.priceInr)}</span>
                    <StatusChip label={p.verificationStatus} tone={p.verificationStatus === "verified" ? "teal" : "amber"} />
                  </div>
                ))}
              </div>
            )}
          </form>
        </section>

        {notice && (
          <div role="status" className="flex items-center gap-2 rounded-xl border border-[#B2D3CE] bg-[#E6F2F0] px-4 py-2.5 text-xs font-semibold text-[#0B4640]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {notice}
          </div>
        )}
        {errorMsg && (
          <div role="alert" className="flex items-center gap-2 rounded-xl border border-[#E7B7B7] bg-[#FCEEEE] px-4 py-2.5 text-xs font-semibold text-[#8E2323]">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            {errorMsg}
          </div>
        )}

        {/* ===== SUBTYPE 1: HOSPITAL WORKSPACE ===== */}
        {data.orgSubtype === "hospital" && (() => {
          const branches = (ws.branches as { name: string; address: string; hours: string; emergency24x7: boolean }[]) ?? [];
          const departments = (ws.departments as HospitalDepartment[]) ?? [];
          const quotations = (ws.quotations as HospitalQuotation[]) ?? [];
          return (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <section className="rounded-2xl border border-[#D8E1DD] bg-white p-5">
                  <h2 className="flex items-center gap-1.5 text-sm font-bold">
                    <Building2 className="h-4 w-4 text-[#1D5E6B]" /> Branches & Operating Info
                  </h2>
                  <div className="mt-3 space-y-2.5 text-xs">
                    {branches.map((b) => (
                      <div key={b.name} className="rounded-xl border border-[#E6ECEA] bg-[#FAF9F6] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold">{b.name}</span>
                          {b.emergency24x7 && <StatusChip label="24x7 Emergency" tone="danger" />}
                        </div>
                        <p className="text-[#4A5E5A]">{b.address}</p>
                        <p className="text-[11px] text-[#5B756D]">{b.hours}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded-2xl border border-[#D8E1DD] bg-white p-5">
                  <h2 className="text-sm font-bold">Digital Quotation Management</h2>
                  <div className="mt-3 space-y-2 text-xs">
                    {quotations.map((q) => (
                      <div key={q.quoteId} className="flex items-center justify-between gap-2 rounded-xl border border-[#E6ECEA] p-3">
                        <div>
                          <p className="font-bold">{q.quoteId} · {q.procedure}</p>
                          <p className="text-[#5B756D]">{q.patientRef} · {q.updatedAt}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold tabular-nums text-[#0F4C45]">{formatINR(q.amountInr)}</p>
                          <StatusChip label={q.status.replace("_", " ")} tone={q.status === "issued" ? "teal" : "amber"} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <input
                      value={newQuoteProc}
                      onChange={(e) => setNewQuoteProc(e.target.value)}
                      className="flex-1 rounded-xl border border-[#D8E1DD] px-3 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      value={newQuoteAmt}
                      onChange={(e) => setNewQuoteAmt(e.target.value)}
                      className="w-28 rounded-xl border border-[#D8E1DD] px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void mutate(
                          { action: "add_quotation", procedure: newQuoteProc, amountInr: Number(newQuoteAmt) },
                          "Issued new digital quotation (demo)."
                        )
                      }
                      className="rounded-xl bg-[#1D5E6B] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Issue Quote
                    </button>
                  </div>
                </section>
              </div>

              <section className="rounded-2xl border border-[#D8E1DD] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold">Departments & Published Pricing (Syncs to HealthMap)</h2>
                  <span className="text-[11px] text-[#0F4C45]">
                    Cardiology updates sync directly to patient directory
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
                  {departments.map((d) => (
                    <div key={d.id} className="rounded-xl border border-[#E6ECEA] bg-[#FAF9F6] p-3.5 text-xs">
                      <p className="font-bold">{d.name}</p>
                      <p className="text-[#5B756D]">Head: {d.head}</p>
                      <p className="mt-2">
                        OPD: <strong className="tabular-nums">{formatINR(d.opdFeeInr)}</strong> · Package:{" "}
                        <strong className="tabular-nums text-[#0F4C45]">{formatINR(d.packageEstimateInr)}</strong>
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          void mutate(
                            {
                              action: "update_department_price",
                              deptId: d.id,
                              opdFeeInr: d.opdFeeInr,
                              packageEstimateInr: d.packageEstimateInr + 500,
                            },
                            `Updated ${d.name} package estimate (+₹500) and synced with shared provider registry.`
                          )
                        }
                        className="mt-2 rounded-lg border border-[#1D5E6B] px-2.5 py-1 text-[11px] font-semibold text-[#1D5E6B]"
                      >
                        Demo Publish +₹500
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          );
        })()}

        {/* ===== SUBTYPE 2: CLINIC WORKSPACE (Simpler & Faster) ===== */}
        {data.orgSubtype === "clinic" && (() => {
          const doctors = (ws.doctors as ClinicDoctor[]) ?? [];
          const appointments = (ws.appointments as ClinicAppointment[]) ?? [];
          return (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <section className="rounded-2xl border border-[#D8E1DD] bg-white p-5">
                <h2 className="text-sm font-bold">Doctors & Consultation Charges</h2>
                <p className="text-[11px] text-[#5B756D]">Operating hours: {String(ws.hours ?? "")}</p>
                <div className="mt-3 space-y-2.5 text-xs">
                  {doctors.map((doc) => (
                    <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6ECEA] bg-[#FAF9F6] p-3">
                      <div>
                        <p className="font-bold">{doc.name}</p>
                        <p className="text-[#5B756D]">{doc.speciality} · {doc.days} ({doc.hours})</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold tabular-nums">{formatINR(doc.feeInr)}</span>
                        <button
                          type="button"
                          onClick={() =>
                            void mutate(
                              { action: "update_doctor_fee", doctorId: doc.id, feeInr: doc.feeInr + 50 },
                              `Updated ${doc.name} consultation fee.`
                            )
                          }
                          className="rounded-lg border border-[#4E6E5D] px-2 py-1 text-[11px] font-semibold text-[#4E6E5D]"
                        >
                          +₹50
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-[#D8E1DD] bg-white p-5">
                <h2 className="text-sm font-bold">Today&apos;s Appointments (Demo)</h2>
                <div className="mt-3 space-y-2.5 text-xs">
                  {appointments.map((apt) => (
                    <div key={apt.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#E6ECEA] p-3">
                      <div>
                        <p className="font-bold">{apt.patientRef} · {apt.slot}</p>
                        <p className="text-[#5B756D]">{apt.doctorName}</p>
                      </div>
                      <StatusChip label={apt.status.replace("_", " ")} tone={apt.status === "checked_in" ? "teal" : "sage"} />
                    </div>
                  ))}
                </div>
              </section>
            </div>
          );
        })()}

        {/* ===== SUBTYPE 3: DIAGNOSTICS WORKSPACE ===== */}
        {data.orgSubtype === "diagnostics" && (() => {
          const tests = (ws.tests as DiagnosticTest[]) ?? [];
          const reports = (ws.reports as DiagnosticReportJob[]) ?? [];
          return (
            <div className="space-y-5">
              <section className="rounded-2xl border border-[#D8E1DD] bg-white p-5">
                <h2 className="text-sm font-bold">Report Delivery & OCR Processing Queue</h2>
                <p className="text-[11px] text-[#5B756D]">
                  OCR extraction assists digitisation — reports are never marked medically validated automatically.
                </p>
                <div className="mt-3 space-y-2.5 text-xs">
                  {reports.map((r) => (
                    <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6ECEA] bg-[#FAF9F6] p-3">
                      <div>
                        <p className="font-bold">{r.id} · {r.testName}</p>
                        <p className="text-[#5B756D]">
                          {r.patientRef} · OCR Confidence: <strong>{r.ocrConfidencePct}%</strong> · {r.updatedAt}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusChip
                          label={r.status.replace("_", " ")}
                          tone={r.status === "delivered" ? "teal" : "amber"}
                        />
                        {r.status !== "delivered" && (
                          <button
                            type="button"
                            onClick={() =>
                              void mutate(
                                { action: "advance_report_status", reportId: r.id },
                                `Advanced report ${r.id} workflow stage.`
                              )
                            }
                            className="rounded-lg bg-[#2F5C75] px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            Advance Stage
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-[#D8E1DD] bg-white p-5">
                <h2 className="text-sm font-bold">Test Catalogue & Pricing</h2>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                  {tests.map((t) => (
                    <div key={t.id} className="rounded-xl border border-[#E6ECEA] p-3">
                      <p className="text-[10px] font-bold uppercase text-[#5B756D]">{t.category}</p>
                      <p className="font-bold">{t.name}</p>
                      <p className="mt-1 font-bold tabular-nums text-[#2F5C75]">{formatINR(t.priceInr)}</p>
                      <p className="text-[11px] text-[#5B756D]">
                        TAT {t.turnaroundHours}h {t.homeCollection ? "· Home sample" : ""}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <input
                    value={newTestName}
                    onChange={(e) => setNewTestName(e.target.value)}
                    placeholder="Add diagnostic test name"
                    className="flex-1 rounded-xl border border-[#D8E1DD] px-3 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    value={newTestPrice}
                    onChange={(e) => setNewTestPrice(e.target.value)}
                    className="w-28 rounded-xl border border-[#D8E1DD] px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newTestName.trim()) return;
                      void mutate(
                        { action: "add_test", name: newTestName.trim(), priceInr: Number(newTestPrice), homeCollection: true },
                        `Added test "${newTestName.trim()}" to catalogue.`
                      );
                      setNewTestName("");
                    }}
                    className="rounded-xl bg-[#2F5C75] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Add Test
                  </button>
                </div>
              </section>
            </div>
          );
        })()}

        {/* ===== SUBTYPE 4: PHARMACY WORKSPACE ===== */}
        {data.orgSubtype === "pharmacy" && (() => {
          const products = (ws.products as PharmacyProduct[]) ?? [];
          const orders = (ws.orders as PharmacyOrder[]) ?? [];
          return (
            <div className="space-y-5">
              <section className="rounded-2xl border border-[#D8E1DD] bg-white p-5">
                <h2 className="text-sm font-bold">Medicine Catalogue & Inventory (Synthetic Demo)</h2>
                <p className="text-[11px] text-[#5B756D]">
                  License Ref: {String(ws.licenseNo ?? "")} · Rx items require valid prescription verification before dispensing.
                </p>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-xs">
                    <thead className="border-b border-[#E6ECEA] text-[11px] uppercase text-[#5B756D]">
                      <tr>
                        <th className="py-2 pr-3">Product</th>
                        <th className="py-2 pr-3">Schedule</th>
                        <th className="py-2 pr-3">Price / MRP</th>
                        <th className="py-2 pr-3">Stock</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2">Adjust</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF2F0]">
                      {products.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2.5 pr-3">
                            <p className="font-bold">{p.name}</p>
                            <p className="text-[11px] text-[#5B756D]">{p.manufacturer}</p>
                          </td>
                          <td className="py-2.5 pr-3">{p.schedule}</td>
                          <td className="py-2.5 pr-3 tabular-nums">
                            <strong>{formatINR(p.priceInr)}</strong> / {formatINR(p.mrpInr)}
                          </td>
                          <td className="py-2.5 pr-3 tabular-nums font-bold">{p.stockQty}</td>
                          <td className="py-2.5 pr-3">
                            <StatusChip
                              label={p.availability.replace("_", " ")}
                              tone={p.availability === "in_stock" ? "teal" : p.availability === "low_stock" ? "amber" : "danger"}
                            />
                          </td>
                          <td className="py-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                void mutate(
                                  { action: "update_stock", productId: p.id, stockQty: p.stockQty + 15 },
                                  `Restocked +15 units for ${p.name}.`
                                )
                              }
                              className="rounded-lg border border-[#3D6B53] px-2 py-1 text-[11px] font-semibold text-[#3D6B53]"
                            >
                              +15 Stock
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-2xl border border-[#D8E1DD] bg-white p-5">
                <h2 className="text-sm font-bold">Permitted Order Workflows</h2>
                <div className="mt-3 space-y-2.5 text-xs">
                  {orders.map((o) => (
                    <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6ECEA] bg-[#FAF9F6] p-3">
                      <div>
                        <p className="font-bold">{o.id} · {o.items}</p>
                        <p className="text-[#5B756D]">{o.customerRef} · {o.orderType} · {formatINR(o.totalInr)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusChip label={o.status.replaceAll("_", " ")} tone={o.status === "dispensed" ? "teal" : "amber"} />
                        {o.status !== "dispensed" && (
                          <button
                            type="button"
                            onClick={() =>
                              void mutate(
                                { action: "advance_order_status", orderId: o.id },
                                `Updated order ${o.id}.`
                              )
                            }
                            className="rounded-lg bg-[#3D6B53] px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            Next Step
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          );
        })()}

        {/* ===== SUBTYPE 5: PHARMACEUTICAL COMPANY WORKSPACE ===== */}
        {data.orgSubtype === "pharma" && (() => {
          const products = (ws.products as PharmaProductInfo[]) ?? [];
          const invoices = (ws.invoices as { id: string; period: string; amountInr: number; status: string }[]) ?? [];
          return (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#E8CC99] bg-[#FDF5E6] p-4 text-xs text-[#734808]">
                <strong>Indian Pharmaceutical Advertising Safeguard:</strong> Unrestricted prescription-medicine (Rx) advertisements directed at patients are strictly prohibited here (Drugs &amp; Magic Remedies Act / UCPMP principles). Only approved non-Rx awareness, device, wellness, or HCP-only educational materials may be submitted for Admin review.
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <section className="rounded-2xl border border-[#D8E1DD] bg-white p-5">
                  <h2 className="text-sm font-bold">Permitted Product &amp; Documentation Catalogue</h2>
                  <div className="mt-3 space-y-2.5 text-xs">
                    {products.map((p) => (
                      <div key={p.id} className="rounded-xl border border-[#E6ECEA] bg-[#FAF9F6] p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold">{p.name}</span>
                          <StatusChip
                            label={p.patientAdAllowed ? "Public Edu Allowed" : "HCP Only"}
                            tone={p.patientAdAllowed ? "teal" : "amber"}
                          />
                        </div>
                        <p className="text-[#5B756D]">{p.category} · {p.regulatoryStatus}</p>
                        <p className="mt-1 text-[11px] font-mono text-[#7A8F89]">Doc: {p.docName}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded-2xl border border-[#D8E1DD] bg-white p-5">
                  <h2 className="text-sm font-bold">Billing &amp; Subscription Invoices</h2>
                  <div className="mt-3 space-y-2 text-xs">
                    {invoices.map((inv) => (
                      <div key={inv.id} className="flex items-center justify-between rounded-xl border border-[#E6ECEA] p-3">
                        <div>
                          <p className="font-bold">{inv.id}</p>
                          <p className="text-[#5B756D]">{inv.period}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold tabular-nums">{formatINR(inv.amountInr)}</p>
                          <StatusChip label={inv.status} tone={inv.status === "paid" ? "teal" : "amber"} />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          );
        })()}

        {/* Shared Campaign Submission Module (Pharma & Hospital) */}
        {(data.orgSubtype === "pharma" || data.orgSubtype === "hospital") && (
          <section className="rounded-2xl border border-[#D8E1DD] bg-white p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold">
              <Megaphone className="h-4 w-4 text-[#8A5A2B]" />
              Submit Campaign to Admin Control Centre Approval Queue
            </h2>
            <form onSubmit={handleCampaignSubmit} className="mt-3 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  required
                  value={campTitle}
                  onChange={(e) => setCampTitle(e.target.value)}
                  placeholder="Campaign title"
                  className="rounded-xl border border-[#D8E1DD] bg-[#FAF9F6] px-3 py-2 text-xs"
                />
                <select
                  value={campCategory}
                  onChange={(e) => setCampCategory(e.target.value as AdCategory)}
                  className="rounded-xl border border-[#D8E1DD] bg-[#FAF9F6] px-3 py-2 text-xs"
                >
                  <option>Approved Healthcare Awareness</option>
                  <option>Medical Devices</option>
                  <option>Preventive Wellness</option>
                  <option>Healthcare Technology</option>
                </select>
                <select
                  value={campAudience}
                  onChange={(e) => setCampAudience(e.target.value as "general_public" | "hcp_only")}
                  className="rounded-xl border border-[#D8E1DD] bg-[#FAF9F6] px-3 py-2 text-xs"
                >
                  <option value="general_public">General Public (Non-Rx Only)</option>
                  <option value="hcp_only">HCP Only (Partner Hub)</option>
                </select>
                <input
                  type="number"
                  value={campBudget}
                  onChange={(e) => setCampBudget(e.target.value)}
                  placeholder="Budget INR"
                  className="rounded-xl border border-[#D8E1DD] bg-[#FAF9F6] px-3 py-2 text-xs"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#4A5E5A]">
                <input
                  type="checkbox"
                  checked={campRxFlag}
                  onChange={(e) => setCampRxFlag(e.target.checked)}
                  className="h-4 w-4 accent-[#8A5A2B]"
                />
                Contains prescription-medicine (Rx) promotion (automatically blocked if targeting General Public)
              </label>
              <button
                type="submit"
                className="rounded-xl px-4 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: meta.accent }}
              >
                Submit for Admin Review
              </button>
            </form>

            {data.orgCampaigns.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-[#EEF2F0] pt-3 text-xs">
                <p className="font-bold text-[#5B756D]">Your Submitted Campaigns</p>
                {data.orgCampaigns.map((c) => (
                  <div key={c.campaignId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6ECEA] p-3">
                    <div>
                      <p className="font-bold">{c.title}</p>
                      <p className="text-[11px] text-[#5B756D]">{c.targetAudience} · {c.auditNote}</p>
                    </div>
                    <StatusChip
                      label={c.status.replace("_", " ")}
                      tone={c.status === "approved" ? "teal" : c.status === "pending_review" ? "amber" : "danger"}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Shared Partner Announcements */}
        {data.partnerAnnouncements.length > 0 && (
          <section className="rounded-2xl border border-[#D8E1DD] bg-white p-4 text-xs">
            <h2 className="font-bold">Platform Notices</h2>
            <ul className="mt-2 space-y-1.5 text-[#4A5E5A]">
              {data.partnerAnnouncements.map((a) => (
                <li key={a.id}>
                  <strong className="text-[#142321]">{a.title}:</strong> {a.body}
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}

export default function PartnerDashboardPage() {
  return (
    <RoleGuard requiredDashboard="partner">
      <PartnerHubInner />
    </RoleGuard>
  );
}
