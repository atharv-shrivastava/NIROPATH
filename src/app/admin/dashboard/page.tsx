"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Building2,
  CheckCircle2,
  CreditCard,
  Database,
  ExternalLink,
  FileText,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Orbit,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { useDemoAuth } from "@/components/auth/DemoAuthProvider";
import { useSession } from "@/components/providers/SessionProvider";
import { formatINR } from "@/lib/format";
import { getStrings } from "@/lib/i18n";
import type { AppLanguage } from "@/lib/types";
import type {
  AdCategory,
  AdPlacement,
  AdStatus,
  PlatformAdCampaign,
  PlatformAnnouncement,
  PlatformAuditEntry,
  PlatformOrgRecord,
  PlatformUserRecord,
} from "@/lib/platform/store";
import type { SyncJobRecord } from "@/lib/real-data/registry";
import type {
  ExternalDataSourceDescriptor,
  RealFacilityRecord,
  RealPriceRecord,
} from "@/lib/real-data/types";
import { StatusChip } from "@/components/ui/Primitives";

type AdminSection =
  | "overview"
  | "real_data"
  | "users"
  | "organisations"
  | "ads"
  | "revenue"
  | "compliance"
  | "content"
  | "analytics";

interface AdminRealDataPayload {
  sources: ExternalDataSourceDescriptor[];
  syncJobs: SyncJobRecord[];
  partnerFacilities: RealFacilityRecord[];
  partnerPrices: RealPriceRecord[];
  pmjayReferences: {
    facilityName: string;
    officialSearchUrl: string;
    hospitalId: string | null;
    state: string;
    district: string;
    status: string;
    verifiedAt: string | null;
    note: string;
  }[];
  auditEvents: { id: string; timestamp: string; actor: string; action: string; detail: string }[];
}

interface AdminPayload {
  summary: {
    totalDemoUsers: number;
    activeUsers30d: number;
    totalOrganisations: number;
    pendingVerifications: number;
    listedFacilities: number;
    publishedPricesCount?: number;
    monthlyRecurringRevenueInr: number;
    totalCampaigns: number;
    activeCampaigns: number;
    pendingCampaigns: number;
    totalAdRevenueInr: number;
  };
  users: PlatformUserRecord[];
  organisations: PlatformOrgRecord[];
  campaigns: PlatformAdCampaign[];
  announcements: PlatformAnnouncement[];
  auditLog: PlatformAuditEntry[];
}

const SIDEBAR_ITEMS: { id: AdminSection; label: string; icon: React.ReactNode }[] = [
  { id: "overview", label: "Platform Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
  { id: "real_data", label: "Real Data Management", icon: <Database className="h-4 w-4" /> },
  { id: "users", label: "User Management", icon: <Users className="h-4 w-4" /> },
  { id: "organisations", label: "Organisations", icon: <Building2 className="h-4 w-4" /> },
  { id: "ads", label: "Advertisement Manager", icon: <Megaphone className="h-4 w-4" /> },
  { id: "revenue", label: "Subscriptions & Revenue", icon: <CreditCard className="h-4 w-4" /> },
  { id: "compliance", label: "Compliance & Audit", icon: <ShieldCheck className="h-4 w-4" /> },
  { id: "content", label: "Platform Content", icon: <FileText className="h-4 w-4" /> },
  { id: "analytics", label: "Analytics", icon: <BarChart3 className="h-4 w-4" /> },
];

function AdminDashboardInner() {
  const router = useRouter();
  const { demoUser, logoutDemo } = useDemoAuth();
  const { session, updateSession } = useSession();
  const lang = session?.language ?? "en";
  const adminStrings = getStrings(lang).pages.admin;
  const [section, setSection] = useState<AdminSection>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [data, setData] = useState<AdminPayload | null>(null);
  const [realData, setRealData] = useState<AdminRealDataPayload | null>(null);
  const [pmjayHospName, setPmjayHospName] = useState("");
  const [pmjayState, setPmjayState] = useState("Madhya Pradesh");
  const [pmjayDistrict, setPmjayDistrict] = useState("Bhopal");
  const [pmjayId, setPmjayId] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState("");
  const [orgFilter, setOrgFilter] = useState("all");

  // Create campaign form state
  const [newAdTitle, setNewAdTitle] = useState("");
  const [newAdAdvertiser, setNewAdAdvertiser] = useState("PreventiveCare Devices Demo");
  const [newAdCategory, setNewAdCategory] = useState<AdCategory>("Medical Devices");
  const [newAdPlacement, setNewAdPlacement] = useState<AdPlacement>("patient_home_banner");
  const [newAdBudget, setNewAdBudget] = useState("45000");
  const [newAdCreative, setNewAdCreative] = useState("banner_approved_demo.png");

  // Announcement form state
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annAudience, setAnnAudience] = useState<"all" | "patients" | "partners">("all");

  const loadData = useCallback(async () => {
    const [res, rRes] = await Promise.all([
      fetch("/api/platform?scope=admin", { cache: "no-store" }),
      fetch("/api/admin/data-management", { cache: "no-store" }),
    ]);
    if (res.ok) {
      setData((await res.json()) as AdminPayload);
    }
    if (rRes.ok) {
      setRealData((await rRes.json()) as AdminRealDataPayload);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch("/api/platform?scope=admin", { cache: "no-store" }),
      fetch("/api/admin/data-management", { cache: "no-store" }),
    ]).then(async ([res, rRes]) => {
      if (!active) return;
      if (res.ok) setData((await res.json()) as AdminPayload);
      if (rRes.ok) setRealData((await rRes.json()) as AdminRealDataPayload);
    });
    return () => {
      active = false;
    };
  }, []);

  const triggerSync = async (sourceId: string) => {
    setNotice(null);
    const res = await fetch("/api/healthcare/data-sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sourceId, cityId: "bhopal", radiusKm: 5 }),
    });
    const d = (await res.json()) as { ok?: boolean; job?: { message?: string } };
    setNotice(d.job?.message ?? (res.ok ? "Sync completed." : "Sync did not run."));
    await loadData();
  };

  const mutateRealData = async (payload: Record<string, unknown>, message: string) => {
    setNotice(null);
    const res = await fetch("/api/admin/data-management", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setNotice(message);
      await loadData();
    }
  };

  const mutate = async (payload: Record<string, unknown>, message: string) => {
    setNotice(null);
    const res = await fetch("/api/platform", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setNotice(message);
      await loadData();
    }
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdTitle.trim()) return;
    await mutate(
      {
        action: "create_campaign",
        title: newAdTitle.trim(),
        advertiserName: newAdAdvertiser,
        category: newAdCategory,
        placement: newAdPlacement,
        budgetInr: Number(newAdBudget) || 25000,
        creativeFileName: newAdCreative,
      },
      `Created and published sponsored campaign "${newAdTitle.trim()}".`
    );
    setNewAdTitle("");
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    await mutate(
      {
        action: "publish_announcement",
        title: annTitle.trim(),
        body: annBody.trim(),
        audience: annAudience,
      },
      `Published announcement "${annTitle.trim()}".`
    );
    setAnnTitle("");
    setAnnBody("");
  };

  const filteredUsers = (data?.users ?? []).filter(
    (u) =>
      u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.roleLabel.toLowerCase().includes(userSearch.toLowerCase())
  );

  const filteredOrgs = (data?.organisations ?? []).filter(
    (o) => orgFilter === "all" || o.subtype === orgFilter
  );

  return (
    <div className="flex min-h-screen bg-[#F5F4F0] text-[#142321]">
      {/* Dark Charcoal Governance Sidebar (Desktop) */}
      <aside className="hidden w-64 shrink-0 flex-col bg-[#12201E] text-[#E6ECEA] lg:flex">
        <div className="flex items-center gap-2.5 border-b border-[#233734] px-5 py-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4FB3A7] text-[#0E1716]">
            <Orbit className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-extrabold tracking-wide text-white">NIROPATH</p>
            <p className="text-[11px] text-[#9BB2AC]">Control Centre · Admin</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {SIDEBAR_ITEMS.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                  active
                    ? "bg-[#4FB3A7] text-[#0E1716]"
                    : "text-[#C2D1CD] hover:bg-[#1E322F] hover:text-white"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.id === "ads" && data?.summary.pendingCampaigns ? (
                  <span className="ml-auto rounded-full bg-[#C4654A] px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {data.summary.pendingCampaigns}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#233734] p-4 text-xs">
          <p className="font-semibold text-white">{demoUser?.displayName}</p>
          <p className="truncate text-[11px] text-[#9BB2AC]">{demoUser?.email}</p>
          <button
            type="button"
            onClick={() => void logoutDemo().then(() => router.push("/login"))}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#2F4743] px-3 py-2 text-xs font-semibold text-[#D6E2DF] hover:bg-[#1E322F]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Logout / Switch Role
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative z-10 flex h-full w-64 flex-col bg-[#12201E] text-[#E6ECEA]">
            <div className="flex items-center justify-between border-b border-[#233734] px-4 py-4">
              <span className="text-sm font-extrabold text-white">Control Centre</span>
              <button type="button" onClick={() => setMobileNavOpen(false)} aria-label="Close menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {SIDEBAR_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold ${
                    section === item.id ? "bg-[#4FB3A7] text-[#0E1716]" : "text-[#C2D1CD]"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <div className="border-t border-[#233734] p-4">
              <button
                type="button"
                onClick={() => void logoutDemo().then(() => router.push("/login"))}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#2F4743] px-3 py-2 text-xs font-semibold text-white"
              >
                <LogOut className="h-3.5 w-3.5" /> Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2DF] bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open Control Centre menu"
              className="rounded-lg border border-[#DCE2DF] p-2 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-base font-bold sm:text-lg">
                {SIDEBAR_ITEMS.find((s) => s.id === section)?.label}
              </h1>
              <p className="text-[11px] text-[#5B756D]">
                {adminStrings.title} · {adminStrings.subtitle}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-[#DCE2DF] bg-[#F5F4F0] p-0.5 text-[11px] font-semibold">
              {(["en", "hi", "hinglish"] as AppLanguage[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => void updateSession({ language: code })}
                  className={`rounded px-2 py-0.5 ${
                    lang === code ? "bg-[#0F5C54] text-white" : "text-[#142321]"
                  }`}
                >
                  {code === "hi" ? "हिन्दी" : code === "hinglish" ? "Hinglish" : "EN"}
                </button>
              ))}
            </div>
            <StatusChip label="Admin Governance" tone="teal" />
            <button
              type="button"
              onClick={() => void logoutDemo().then(() => router.push("/login"))}
              className="rounded-lg border border-[#DCE2DF] px-2.5 py-1.5 text-xs font-semibold lg:hidden"
            >
              Logout
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 p-4 sm:p-6">
          {notice && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-[#B2D3CE] bg-[#E6F2F0] px-4 py-2.5 text-xs font-semibold text-[#0B4640]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {notice}
            </div>
          )}

          {!data ? (
            <p className="text-sm text-[#5B756D]">Loading Control Centre data…</p>
          ) : section === "overview" ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="rounded-2xl border border-[#DCE2DF] bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5B756D]">
                    Total Demo Users
                  </p>
                  <p className="mt-1 tabular-nums text-2xl font-extrabold">
                    {data.summary.totalDemoUsers.toLocaleString("en-IN")}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#0F4C45]">
                    {data.summary.activeUsers30d} active (30d)
                  </p>
                </div>
                <div className="rounded-2xl border border-[#DCE2DF] bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5B756D]">
                    Organisations
                  </p>
                  <p className="mt-1 tabular-nums text-2xl font-extrabold">
                    {data.summary.totalOrganisations}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#C4654A]">
                    {data.summary.pendingVerifications} pending verification
                  </p>
                </div>
                <div className="rounded-2xl border border-[#DCE2DF] bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5B756D]">
                    Ad Campaigns
                  </p>
                  <p className="mt-1 tabular-nums text-2xl font-extrabold">
                    {data.summary.totalCampaigns}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#B87A1E]">
                    {data.summary.pendingCampaigns} awaiting review · {data.summary.activeCampaigns} live
                  </p>
                </div>
                <div className="rounded-2xl border border-[#DCE2DF] bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5B756D]">
                    Platform Revenue (MRR)
                  </p>
                  <p className="mt-1 tabular-nums text-2xl font-extrabold text-[#0F4C45]">
                    {formatINR(data.summary.monthlyRecurringRevenueInr + data.summary.totalAdRevenueInr)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#5B756D]">
                    Includes {formatINR(data.summary.totalAdRevenueInr)} ad revenue
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="rounded-2xl border border-[#DCE2DF] bg-white p-5 lg:col-span-7">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold">Priority Approval Queues</h2>
                    <button
                      type="button"
                      onClick={() => setSection("ads")}
                      className="text-xs font-semibold text-[#0F4C45] hover:underline"
                    >
                      Open Advertisement Manager →
                    </button>
                  </div>
                  <div className="mt-3 space-y-2">
                    {data.campaigns
                      .filter((c) => c.status === "pending_review")
                      .slice(0, 4)
                      .map((camp) => (
                        <div
                          key={camp.campaignId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6ECEA] bg-[#FAF9F6] p-3 text-xs"
                        >
                          <div>
                            <p className="font-bold">{camp.title}</p>
                            <p className="text-[#5B756D]">
                              {camp.advertiserName} · {camp.category} · {camp.targetAudience === "hcp_only" ? "HCP Only" : "Patient Safe"}
                            </p>
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void mutate(
                                  { action: "review_campaign", campaignId: camp.campaignId, status: "approved" },
                                  `Approved "${camp.title}" — now eligible for sponsored placements.`
                                )
                              }
                              className="rounded-lg bg-[#0F4C45] px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void mutate(
                                  { action: "review_campaign", campaignId: camp.campaignId, status: "rejected" },
                                  `Rejected "${camp.title}".`
                                )
                              }
                              className="rounded-lg border border-[#E7B7B7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#B33A3A]"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-[#DCE2DF] bg-white p-5 lg:col-span-5">
                  <h2 className="text-sm font-bold">Recent System Activity</h2>
                  <ul className="mt-3 space-y-2.5 text-xs">
                    {data.auditLog.slice(0, 5).map((entry) => (
                      <li key={entry.id} className="border-b border-[#EEF2F0] pb-2 last:border-0">
                        <span className="font-bold text-[#0F4C45]">{entry.action}</span>
                        <p className="text-[#4A5E5A]">{entry.detail}</p>
                        <span className="text-[10px] text-[#7A8F89]">
                          {entry.actor} ({entry.role}) · {new Date(entry.timestamp).toLocaleString("en-IN")}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : section === "real_data" ? (
            <div className="space-y-5">
              {/* External Data Sources & Live Sync Triggers */}
              <section className="rounded-2xl border border-[#DCE2DF] bg-white p-5">
                <h2 className="text-sm font-bold">Healthcare Data Sources &amp; API Status</h2>
                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {(realData?.sources ?? []).map((src) => (
                    <div key={src.sourceId} className="rounded-xl border border-[#E6ECEA] bg-[#FAF9F6] p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold">{src.name}</span>
                        <StatusChip
                          label={src.status.replaceAll("_", " ")}
                          tone={src.status === "connected" || src.status === "local_database" ? "teal" : src.status === "api_key_required" ? "amber" : "neutral"}
                        />
                      </div>
                      <p className="mt-1 text-[#4A5E5A]">{src.notes}</p>
                      <p className="mt-1 text-[11px] text-[#5B756D]">
                        Licence: {src.licenceAndAttribution} · Last sync: {src.lastSyncAt ?? "Never"}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void triggerSync(src.sourceId)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0F4C45] px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          <RefreshCw className="h-3 w-3" /> Run Sync Check
                        </button>
                        {src.officialUrl.startsWith("http") && (
                          <a
                            href={src.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2DF] bg-white px-2.5 py-1 text-[11px] font-semibold"
                          >
                            Official Portal <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Partner Facility Approval Queue */}
              <section className="rounded-2xl border border-[#DCE2DF] bg-white p-5">
                <h2 className="text-sm font-bold">
                  Partner-Submitted Facilities ({realData?.partnerFacilities.length ?? 0})
                </h2>
                {!realData?.partnerFacilities.length ? (
                  <p className="mt-2 text-xs text-[#5B756D]">
                    No partner facilities submitted yet. Log into Partner Hub (/partner/dashboard) to submit a real facility for verification.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2 text-xs">
                    {realData.partnerFacilities.map((f) => (
                      <div key={f.facilityId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6ECEA] p-3">
                        <div>
                          <p className="font-bold">
                            {f.name} ({f.facilityType})
                          </p>
                          <p className="text-[#5B756D]">
                            {f.address ?? "Address unavailable"} · {f.lat}, {f.lng} · Status: {f.approvalStatus}
                          </p>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => void mutateRealData({ action: "review_facility", facilityId: f.facilityId, decision: "approved" }, `Approved ${f.name} for HealthMap.`)}
                            className="rounded-lg bg-[#0F4C45] px-2.5 py-1 font-semibold text-white"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => void mutateRealData({ action: "review_facility", facilityId: f.facilityId, decision: "stale" }, `Marked ${f.name} outdated/stale.`)}
                            className="rounded-lg border border-[#DCE2DF] px-2.5 py-1 font-semibold"
                          >
                            Mark Stale
                          </button>
                          <button
                            type="button"
                            onClick={() => void mutateRealData({ action: "review_facility", facilityId: f.facilityId, decision: "rejected" }, `Rejected ${f.name}.`)}
                            className="rounded-lg border border-[#E7B7B7] px-2.5 py-1 font-semibold text-[#B33A3A]"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Partner Pricing Approval Queue */}
              <section className="rounded-2xl border border-[#DCE2DF] bg-white p-5">
                <h2 className="text-sm font-bold">
                  Partner-Submitted Pricing Records ({realData?.partnerPrices.length ?? 0})
                </h2>
                {!realData?.partnerPrices.length ? (
                  <p className="mt-2 text-xs text-[#5B756D]">
                    No provider pricing submitted yet. Never displaying fabricated tariffs.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2 text-xs">
                    {realData.partnerPrices.map((p) => (
                      <div key={p.priceId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6ECEA] p-3">
                        <div>
                          <p className="font-bold">
                            {p.serviceOrProduct} — {formatINR(p.priceInr)} ({p.category})
                          </p>
                          <p className="text-[#5B756D]">
                            {p.providerName} · Effective {p.effectiveDate} · Status: {p.verificationStatus}
                          </p>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => void mutateRealData({ action: "review_price", priceId: p.priceId, decision: "verified" }, `Verified price "${p.serviceOrProduct}".`)}
                            className="rounded-lg bg-[#0F4C45] px-2.5 py-1 font-semibold text-white"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => void mutateRealData({ action: "review_price", priceId: p.priceId, decision: "expired" }, `Marked price expired.`)}
                            className="rounded-lg border border-[#DCE2DF] px-2.5 py-1 font-semibold"
                          >
                            Expire
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* PM-JAY HEM Verification Record */}
              <section className="rounded-2xl border border-[#DCE2DF] bg-white p-5">
                <h2 className="text-sm font-bold">PM-JAY Source-Linked Empanelment Verification</h2>
                <p className="text-[11px] text-[#5B756D]">
                  Verify against official NHA portal (<a className="underline" href="https://hem.nha.gov.in/search" target="_blank" rel="noopener noreferrer">hem.nha.gov.in/search</a>) before recording HEM ID.
                </p>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <input value={pmjayHospName} onChange={(e) => setPmjayHospName(e.target.value)} placeholder="Exact hospital name" className="rounded-xl border border-[#DCE2DF] px-3 py-2 text-xs" />
                  <input value={pmjayState} onChange={(e) => setPmjayState(e.target.value)} placeholder="State" className="rounded-xl border border-[#DCE2DF] px-3 py-2 text-xs" />
                  <input value={pmjayDistrict} onChange={(e) => setPmjayDistrict(e.target.value)} placeholder="District" className="rounded-xl border border-[#DCE2DF] px-3 py-2 text-xs" />
                  <div className="flex gap-2">
                    <input value={pmjayId} onChange={(e) => setPmjayId(e.target.value)} placeholder="Official HEM ID" className="flex-1 rounded-xl border border-[#DCE2DF] px-3 py-2 text-xs" />
                    <button
                      type="button"
                      onClick={() => {
                        if (!pmjayHospName.trim()) return;
                        void mutateRealData(
                          { action: "verify_pmjay", hospitalName: pmjayHospName.trim(), state: pmjayState, district: pmjayDistrict, hospitalId: pmjayId },
                          `Recorded PM-JAY verification entry for ${pmjayHospName.trim()}.`
                        );
                        setPmjayHospName("");
                        setPmjayId("");
                      }}
                      className="rounded-xl bg-[#0F4C45] px-3 py-2 text-xs font-semibold text-white"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </section>
            </div>
          ) : section === "users" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DCE2DF] bg-white p-4">
                <div className="relative w-full max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#5B756D]" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search user name, email, or role…"
                    className="w-full rounded-xl border border-[#DCE2DF] bg-[#FAF9F6] py-2 pl-9 pr-3 text-xs"
                  />
                </div>
                <span className="text-xs text-[#5B756D]">
                  Showing {filteredUsers.length} featured records of {data.summary.totalDemoUsers.toLocaleString("en-IN")} demo users
                </span>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-[#DCE2DF] bg-white">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="border-b border-[#E6ECEA] bg-[#FAF9F6] text-[11px] uppercase tracking-wide text-[#5B756D]">
                    <tr>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">City</th>
                      <th className="px-4 py-3">Consent</th>
                      <th className="px-4 py-3">Complaints</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2F0]">
                    {filteredUsers.map((u) => (
                      <tr key={u.userId}>
                        <td className="px-4 py-3">
                          <p className="font-bold">{u.name}</p>
                          <p className="font-mono text-[11px] text-[#5B756D]">{u.email}</p>
                        </td>
                        <td className="px-4 py-3">{u.roleLabel}</td>
                        <td className="px-4 py-3">{u.city}</td>
                        <td className="px-4 py-3 capitalize">{u.consentStatus}</td>
                        <td className="px-4 py-3 tabular-nums">{u.openComplaints}</td>
                        <td className="px-4 py-3">
                          <StatusChip
                            label={u.status}
                            tone={u.status === "active" ? "teal" : "danger"}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() =>
                              void mutate(
                                { action: "toggle_user_status", userId: u.userId },
                                `Toggled ${u.name} account status.`
                              )
                            }
                            className="rounded-lg border border-[#DCE2DF] px-2.5 py-1 text-[11px] font-semibold hover:bg-[#FAF9F6]"
                          >
                            {u.status === "active" ? "Suspend" : "Activate"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : section === "organisations" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {["all", "hospital", "clinic", "diagnostics", "pharmacy", "pharma"].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setOrgFilter(t)}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${
                      orgFilter === t
                        ? "border-[#0F4C45] bg-[#0F4C45] text-white"
                        : "border-[#DCE2DF] bg-white text-[#142321]"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {filteredOrgs.map((org) => (
                  <div key={org.orgId} className="rounded-2xl border border-[#DCE2DF] bg-white p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wide text-[#5B756D]">
                          {org.subtype} · {org.city}
                        </p>
                        <h3 className="text-base font-bold">{org.name}</h3>
                        <p className="font-mono text-[11px] text-[#5B756D]">{org.contactEmail}</p>
                      </div>
                      <StatusChip
                        label={org.verificationStatus}
                        tone={
                          org.verificationStatus === "verified"
                            ? "teal"
                            : org.verificationStatus === "pending"
                            ? "amber"
                            : "danger"
                        }
                      />
                    </div>

                    <div className="mt-3 text-xs text-[#4A5E5A]">
                      <p>
                        Profile completeness: <strong>{org.profileCompleteness}%</strong> · Plan:{" "}
                        <strong>{org.planTier}</strong> ({formatINR(org.monthlyFeeInr)}/mo)
                      </p>
                      <p className="mt-1">Docs: {org.docsSubmitted.join(", ")}</p>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2 border-t border-[#EEF2F0] pt-3">
                      <button
                        type="button"
                        onClick={() =>
                          void mutate(
                            { action: "review_org", orgId: org.orgId, status: "verified" },
                            `Verified ${org.name}.`
                          )
                        }
                        className="rounded-lg bg-[#0F4C45] px-3 py-1.5 text-[11px] font-semibold text-white"
                      >
                        Approve / Verify
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void mutate(
                            { action: "review_org", orgId: org.orgId, status: "rejected" },
                            `Rejected ${org.name}.`
                          )
                        }
                        className="rounded-lg border border-[#DCE2DF] px-3 py-1.5 text-[11px] font-semibold"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void mutate(
                            { action: "review_org", orgId: org.orgId, status: "suspended" },
                            `Suspended ${org.name}.`
                          )
                        }
                        className="rounded-lg border border-[#E7B7B7] px-3 py-1.5 text-[11px] font-semibold text-[#B33A3A]"
                      >
                        Suspend
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : section === "ads" ? (
            <div className="space-y-5">
              {/* Create Sponsored Campaign Form */}
              <form
                onSubmit={handleCreateCampaign}
                className="rounded-2xl border border-[#DCE2DF] bg-white p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-1.5 text-sm font-bold">
                    <Plus className="h-4 w-4 text-[#0F4C45]" />
                    Create & Schedule Sponsored Campaign
                  </h2>
                  <span className="text-[11px] font-medium text-[#855207]">
                    No PHI targeting · Clearly labelled Sponsored
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <input
                    required
                    value={newAdTitle}
                    onChange={(e) => setNewAdTitle(e.target.value)}
                    placeholder="Campaign title"
                    className="rounded-xl border border-[#DCE2DF] bg-[#FAF9F6] px-3 py-2 text-xs"
                  />
                  <input
                    value={newAdAdvertiser}
                    onChange={(e) => setNewAdAdvertiser(e.target.value)}
                    placeholder="Advertiser name"
                    className="rounded-xl border border-[#DCE2DF] bg-[#FAF9F6] px-3 py-2 text-xs"
                  />
                  <select
                    value={newAdCategory}
                    onChange={(e) => setNewAdCategory(e.target.value as AdCategory)}
                    className="rounded-xl border border-[#DCE2DF] bg-[#FAF9F6] px-3 py-2 text-xs"
                  >
                    <option>Medical Devices</option>
                    <option>General Healthcare Products</option>
                    <option>Preventive Wellness</option>
                    <option>Eligible Insurance Products</option>
                    <option>Healthcare Technology</option>
                    <option>Approved Healthcare Awareness</option>
                  </select>
                  <select
                    value={newAdPlacement}
                    onChange={(e) => setNewAdPlacement(e.target.value as AdPlacement)}
                    className="rounded-xl border border-[#DCE2DF] bg-[#FAF9F6] px-3 py-2 text-xs"
                  >
                    <option value="patient_home_banner">Patient Home Banner</option>
                    <option value="healthmap_sponsored_card">HealthMap Sponsored Card</option>
                    <option value="cost_intelligence_edu">Cost Intelligence Edu Slot</option>
                    <option value="partner_hub_notice">Partner Hub Notice (B2B/HCP)</option>
                  </select>
                  <input
                    type="number"
                    min={5000}
                    value={newAdBudget}
                    onChange={(e) => setNewAdBudget(e.target.value)}
                    placeholder="Budget INR"
                    className="rounded-xl border border-[#DCE2DF] bg-[#FAF9F6] px-3 py-2 text-xs"
                  />
                  <input
                    value={newAdCreative}
                    onChange={(e) => setNewAdCreative(e.target.value)}
                    placeholder="Creative filename"
                    className="rounded-xl border border-[#DCE2DF] bg-[#FAF9F6] px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="mt-3 rounded-xl bg-[#0F4C45] px-4 py-2 text-xs font-semibold text-white"
                >
                  Publish Approved Campaign
                </button>
              </form>

              {/* All Campaigns Queue */}
              <div className="space-y-2.5">
                {data.campaigns.map((camp) => {
                  const tone =
                    camp.status === "approved"
                      ? "teal"
                      : camp.status === "pending_review"
                      ? "amber"
                      : "danger";
                  return (
                    <div
                      key={camp.campaignId}
                      className="rounded-2xl border border-[#DCE2DF] bg-white p-4 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="text-sm font-bold">{camp.title}</h3>
                            <StatusChip label={camp.status.replace("_", " ")} tone={tone} />
                            <StatusChip
                              label={camp.targetAudience === "hcp_only" ? "HCP Only" : "Patient Safe"}
                              tone="sage"
                            />
                          </div>
                          <p className="mt-0.5 text-[#5B756D]">
                            {camp.advertiserName} · {camp.category} · Placement: <code>{camp.placement}</code>
                          </p>
                          <p className="mt-1 text-[#4A5E5A]">{camp.creativeSummary}</p>
                          <p className="mt-1 text-[11px] text-[#7A8F89]">
                            Creative: {camp.creativeFileName} · {camp.startDate} to {camp.endDate} · Cap {camp.frequencyCapPerDay}/day · Budget {formatINR(camp.budgetInr)} · {camp.impressions.toLocaleString("en-IN")} impressions · Revenue {formatINR(camp.revenueInr)}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {(["approved", "paused", "rejected", "removed"] as AdStatus[]).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                void mutate(
                                  { action: "review_campaign", campaignId: camp.campaignId, status: st },
                                  `Campaign "${camp.title}" → ${st}.`
                                )
                              }
                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold capitalize ${
                                st === "approved"
                                  ? "border-[#0F4C45] bg-[#0F4C45] text-white"
                                  : "border-[#DCE2DF] bg-white text-[#142321]"
                              }`}
                            >
                              {st === "approved" ? "Approve" : st === "paused" ? "Pause" : st === "rejected" ? "Reject" : "Remove"}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : section === "revenue" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-2xl border border-[#DCE2DF] bg-white p-4">
                  <p className="text-xs font-semibold text-[#5B756D]">Organisation Subscriptions (MRR)</p>
                  <p className="mt-1 tabular-nums text-2xl font-extrabold text-[#0F4C45]">
                    {formatINR(data.summary.monthlyRecurringRevenueInr)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#7A8F89]">
                    Computed strictly from verified billing records ({data.organisations.filter((o) => o.monthlyFeeInr > 0).length} billed orgs)
                  </p>
                </div>
                <div className="rounded-2xl border border-[#DCE2DF] bg-white p-4">
                  <p className="text-xs font-semibold text-[#5B756D]">Approved Sponsored Campaign Revenue</p>
                  <p className="mt-1 tabular-nums text-2xl font-extrabold text-[#0F4C45]">
                    {formatINR(data.summary.totalAdRevenueInr)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#7A8F89]">
                    {data.summary.activeCampaigns} approved active campaign(s)
                  </p>
                </div>
                <div className="rounded-2xl border border-[#DCE2DF] bg-white p-4">
                  <p className="text-xs font-semibold text-[#5B756D]">Verified Partner Facilities &amp; Tariffs</p>
                  <p className="mt-1 tabular-nums text-2xl font-extrabold text-[#142321]">
                    {data.summary.listedFacilities} / {data.summary.publishedPricesCount ?? 0}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#7A8F89]">
                    Live approved facilities / published prices
                  </p>
                </div>
              </div>
            </div>
          ) : section === "compliance" ? (
            <div className="rounded-2xl border border-[#DCE2DF] bg-white p-5">
              <h2 className="text-sm font-bold">Immutable Platform Audit Log (Demo)</h2>
              <div className="mt-3 divide-y divide-[#EEF2F0] text-xs">
                {data.auditLog.map((e) => (
                  <div key={e.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                    <div>
                      <span className="font-bold text-[#0F4C45]">{e.action}</span>{" "}
                      <span className="text-[#5B756D]">({e.category})</span>
                      <p className="mt-0.5 text-[#142321]">{e.detail}</p>
                    </div>
                    <span className="text-[11px] text-[#7A8F89]">
                      {e.actor} ({e.role}) · {new Date(e.timestamp).toLocaleString("en-IN")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : section === "content" ? (
            <div className="space-y-4">
              <form
                onSubmit={handlePublishAnnouncement}
                className="rounded-2xl border border-[#DCE2DF] bg-white p-5 space-y-3"
              >
                <h2 className="text-sm font-bold">Publish Public / Partner Announcement</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    required
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Announcement title"
                    className="rounded-xl border border-[#DCE2DF] bg-[#FAF9F6] px-3 py-2 text-xs sm:col-span-2"
                  />
                  <select
                    value={annAudience}
                    onChange={(e) => setAnnAudience(e.target.value as "all" | "patients" | "partners")}
                    className="rounded-xl border border-[#DCE2DF] bg-[#FAF9F6] px-3 py-2 text-xs"
                  >
                    <option value="all">All Users</option>
                    <option value="patients">Patients Only</option>
                    <option value="partners">Partners Only</option>
                  </select>
                </div>
                <textarea
                  required
                  rows={2}
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  placeholder="Write clear, non-promotional informational notice…"
                  className="w-full rounded-xl border border-[#DCE2DF] bg-[#FAF9F6] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#0F4C45] px-4 py-2 text-xs font-semibold text-white"
                >
                  Publish Announcement
                </button>
              </form>

              <div className="space-y-2.5">
                {data.announcements.map((a) => (
                  <div key={a.id} className="rounded-2xl border border-[#DCE2DF] bg-white p-4 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold">{a.title}</h3>
                      <StatusChip label={a.audience} tone="sage" />
                    </div>
                    <p className="mt-1 text-[#4A5E5A]">{a.body}</p>
                    <p className="mt-1 text-[10px] text-[#7A8F89]">Updated {a.updatedAt}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#DCE2DF] bg-white p-5">
                <h2 className="text-sm font-bold">Live Database &amp; External Sync Telemetry</h2>
                <div className="mt-3 space-y-2 text-xs text-[#4A5E5A]">
                  <p>Registered demo login accounts: <strong>{data.summary.totalDemoUsers}</strong></p>
                  <p>Registered partner organisations: <strong>{data.summary.totalOrganisations}</strong> ({data.summary.pendingVerifications} pending verification)</p>
                  <p>Approved partner facilities on HealthMap: <strong>{data.summary.listedFacilities}</strong></p>
                  <p>Verified published prices: <strong>{data.summary.publishedPricesCount ?? 0}</strong></p>
                  <p>External data sync jobs executed: <strong>{realData?.syncJobs.length ?? 0}</strong></p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#DCE2DF] bg-white p-5">
                <h2 className="text-sm font-bold">Recent Sync Jobs</h2>
                {!realData?.syncJobs.length ? (
                  <p className="mt-3 text-xs text-[#5B756D]">
                    Not yet available — run a sync check in Real Data Management or search a location in HealthMap to record real telemetry.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2 text-xs">
                    {realData.syncJobs.slice(0, 5).map((j) => (
                      <li key={j.jobId} className="rounded-xl border border-[#EEF2F0] p-2.5">
                        <strong>{j.sourceId}</strong> · {j.status} ({j.recordsImported} records)
                        <p className="text-[#5B756D]">{j.message}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <RoleGuard requiredDashboard="admin">
      <AdminDashboardInner />
    </RoleGuard>
  );
}
