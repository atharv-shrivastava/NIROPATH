"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Calculator,
  Calendar,
  FileText,
  MapPin,
  ShieldAlert,
  Sparkles,
  Users,
  WifiOff,
} from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { useDemoAuth } from "@/components/auth/DemoAuthProvider";
import { CareOrbitExperience } from "@/components/orbit/CareOrbitExperience";
import { RobotCompanionAvatar } from "@/components/assistant/RobotCompanionAvatar";
import { useSession } from "@/components/providers/SessionProvider";
import { formatINR } from "@/lib/format";
import type {
  FamilyProfileRecord,
  PlatformAdCampaign,
  PlatformAnnouncement,
} from "@/lib/platform/store";
import { StatusChip } from "@/components/ui/Primitives";

const OFFLINE_CACHE_KEY = "niropath_patient_offline_snapshot_v1";

function PatientCarePortalInner() {
  const { demoUser } = useDemoAuth();
  const { prefersReducedMotion, setAssistantOpen } = useSession();

  const [ads, setAds] = useState<PlatformAdCampaign[]>([]);
  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [family, setFamily] = useState<FamilyProfileRecord[]>([]);
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberRelation, setNewMemberRelation] = useState("Parent");
  const [newMemberAge, setNewMemberAge] = useState("65");

  // True Out-of-Pocket Calculator (Local vs Referral City)
  const [treatmentCost, setTreatmentCost] = useState(28500);
  const [diagAndMeds, setDiagAndMeds] = useState(4800);
  const [travelRoundTrip, setTravelRoundTrip] = useState(1200);
  const [stayAndFood, setStayAndFood] = useState(2500);
  const [incomeLoss, setIncomeLoss] = useState(3000);
  const [otherCityTravelBoost, setOtherCityTravelBoost] = useState(9500);

  // Offline / Low-bandwidth cache state
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(OFFLINE_CACHE_KEY);
      if (!raw) return null;
      return (JSON.parse(raw) as { syncedAt?: string }).syncedAt ?? null;
    } catch {
      return null;
    }
  });
  const [offlineSim, setOfflineSim] = useState(false);

  const loadFeed = useCallback(async () => {
    try {
      const res = await fetch("/api/platform?scope=patient_ads", { cache: "no-store" });
      if (res.ok) {
        const d = (await res.json()) as {
          campaigns: PlatformAdCampaign[];
          announcements: PlatformAnnouncement[];
          familyProfiles: FamilyProfileRecord[];
        };
        setAds(d.campaigns);
        setAnnouncements(d.announcements);
        setFamily(d.familyProfiles);
      }
    } catch {
      // keep existing offline data
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetch("/api/platform?scope=patient_ads", { cache: "no-store" })
      .then(async (res) =>
        res.ok
          ? ((await res.json()) as {
              campaigns: PlatformAdCampaign[];
              announcements: PlatformAnnouncement[];
              familyProfiles: FamilyProfileRecord[];
            })
          : null
      )
      .then((d) => {
        if (!active || !d) return;
        setAds(d.campaigns);
        setAnnouncements(d.announcements);
        setFamily(d.familyProfiles);
      })
      .catch(() => {
        // keep offline snapshot
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSyncOffline = () => {
    const stamp = new Date().toISOString();
    try {
      window.localStorage.setItem(
        OFFLINE_CACHE_KEY,
        JSON.stringify({
          syncedAt: stamp,
          emergencyNumbers: ["108 (Ambulance)", "112 (Emergency)"],
          savedProvider: "Sahyadri Heart & Multispecialty Care (+91-20-5550-1102)",
          checklist: ["Ayushman/MJPJAY card", "Recent lab PDF", "Written hospital quote"],
        })
      );
      setLastSyncedAt(stamp);
    } catch {
      // ignore storage quota
    }
  };

  const handleAddFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    const res = await fetch("/api/platform", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_family_profile",
        name: newMemberName.trim(),
        relation: newMemberRelation,
        age: Number(newMemberAge) || 40,
      }),
    });
    if (res.ok) {
      setNewMemberName("");
      await loadFeed();
    }
  };

  const totalLocal = treatmentCost + diagAndMeds + travelRoundTrip + stayAndFood + incomeLoss;
  const totalOtherCity = totalLocal + otherCityTravelBoost;
  const firstName = (demoUser?.displayName ?? "Ramesh").split(" ")[0];

  return (
    <div className="space-y-8">
      {/* Offline Mode Indicator Banner */}
      {offlineSim && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E8CC99] bg-[#FDF5E6] px-4 py-2.5 text-xs text-[#855207]"
        >
          <span className="flex items-center gap-2 font-semibold">
            <WifiOff className="h-4 w-4" aria-hidden="true" />
            Low-Bandwidth / Offline Preview Active — showing locally cached checklist & emergency numbers (108 / 112). Live AI search and real-time feeds require connectivity.
          </span>
          <button
            type="button"
            onClick={() => setOfflineSim(false)}
            className="rounded-lg border border-[#D4B06A] bg-white px-2.5 py-1 font-semibold"
          >
            Back Online
          </button>
        </div>
      )}

      {/* 1. Personalised Welcome & Animated Robot Companion */}
      <section
        className="overflow-hidden rounded-3xl border px-5 py-6 sm:px-8 sm:py-8"
        style={{
          borderColor: "var(--np-border)",
          backgroundColor: "var(--np-surface)",
        }}
      >
        <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12">
          <div className="space-y-4 md:col-span-8">
            <p
              className="text-xs font-semibold uppercase tracking-[0.14em]"
              style={{ color: "var(--np-terracotta)" }}
            >
              NIROPATH Care Portal · Patient & Family Workspace
            </p>
            <h1 className="font-editorial text-3xl leading-tight sm:text-4xl" style={{ color: "var(--np-text)" }}>
              Good to see you, {firstName}.<br />
              Everything for calmer care, in one place.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed" style={{ color: "var(--np-text-muted)" }}>
              Explore your 3D Care Orbit, talk to <strong>NIROPATH Bot</strong> (EN / हिन्दी / Hinglish), locate hospitals on <strong>HealthMap</strong>, compare bills fairly, or calculate true family out-of-pocket expenses.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setAssistantOpen(true)}
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white"
                style={{ backgroundColor: "var(--np-primary)" }}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Open Full-Screen AI Navigator
              </button>
              <Link
                href="/healthmap"
                className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-sm font-semibold"
                style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                Open HealthMap
              </Link>
              <Link
                href="/guardian"
                className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-sm font-semibold"
                style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
              >
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                Fair-Bill AI
              </Link>
              <Link
                href="/intelligence"
                className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-sm font-semibold"
                style={{ borderColor: "var(--np-primary)", backgroundColor: "var(--np-primary-soft)", color: "var(--np-primary)" }}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Intelligence Hub (ML / Reports / Trust)
              </Link>
            </div>
          </div>

          <div className="flex justify-center md:col-span-4 md:justify-end">
            <RobotCompanionAvatar state="greeting" reducedMotion={prefersReducedMotion} />
          </div>
        </div>
      </section>

      {/* 2. Signature 3D Care Orbit */}
      <CareOrbitExperience
        unresolvedGuardianCount={4}
        docCount={2}
        nextMilestoneTitle="Biometry & IOL Consult · 22 Dec"
      />

      {/* 3. Quick Healthcare Actions & Notifications */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div
          className="grid grid-cols-2 gap-3 rounded-3xl border p-5 sm:grid-cols-4 lg:col-span-8"
          style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface)" }}
        >
          {[
            { href: "/records", label: "Medical Vault & OCR", desc: "Upload labs & Rx", icon: <FileText className="h-4 w-4" /> },
            { href: "/cost-intelligence", label: "Cost Intelligence", desc: "Ranges & assumptions", icon: <Calculator className="h-4 w-4" /> },
            { href: "/schemes", label: "Scheme Navigator", desc: "PM-JAY / MJPJAY", icon: <ShieldAlert className="h-4 w-4" /> },
            { href: "/appointments", label: "Appointments", desc: "Manage visits", icon: <Calendar className="h-4 w-4" /> },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex flex-col justify-between rounded-2xl border p-3.5 transition hover:border-[#0F4C45]"
              style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
            >
              <span style={{ color: "var(--np-primary)" }}>{item.icon}</span>
              <div className="mt-3">
                <p className="text-xs font-bold">{item.label}</p>
                <p className="text-[11px]" style={{ color: "var(--np-text-muted)" }}>{item.desc}</p>
              </div>
            </Link>
          ))}
        </div>

        <div
          className="rounded-3xl border p-5 lg:col-span-4"
          style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface-warm)" }}
        >
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold">
              <Bell className="h-4 w-4" style={{ color: "var(--np-terracotta)" }} />
              Notifications
            </h2>
            <span className="text-[11px]" style={{ color: "var(--np-text-muted)" }}>
              {announcements.length + 1} updates
            </span>
          </div>
          <ul className="mt-3 space-y-2 text-xs">
            <li className="rounded-xl bg-white/80 p-2.5 text-[#142321]">
              <strong>Reminder:</strong> Carry Ayushman/MJPJAY card for NetraJyoti visit (22 Dec).
            </li>
            {announcements.slice(0, 2).map((a) => (
              <li key={a.id} className="rounded-xl bg-white/80 p-2.5 text-[#142321]">
                <strong>{a.title}:</strong> {a.body}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 4. True Out-of-Pocket Calculator */}
      <section
        aria-label="True Out-of-Pocket Family Expenditure Calculator"
        className="rounded-3xl border p-6"
        style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface)" }}
      >
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--np-terracotta)" }}>
              Beyond the Hospital Bill
            </p>
            <h2 className="font-editorial text-2xl">True Out-of-Pocket Calculator</h2>
            <p className="text-xs" style={{ color: "var(--np-text-muted)" }}>
              Combine medical estimates with travel, attendant stay, food, and estimated income loss. Values distinguish entered vs estimated amounts.
            </p>
          </div>
          <Link href="/cost-intelligence" className="text-xs font-semibold hover:underline" style={{ color: "var(--np-primary)" }}>
            Full Cost Intelligence <ArrowRight className="inline h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
            {[
              { label: "Procedure / Treatment (Estimated)", val: treatmentCost, set: setTreatmentCost },
              { label: "Diagnostics & Medicines (Estimated)", val: diagAndMeds, set: setDiagAndMeds },
              { label: "Round-Trip Local Travel (Entered)", val: travelRoundTrip, set: setTravelRoundTrip },
              { label: "Stay, Attendant & Food (Entered)", val: stayAndFood, set: setStayAndFood },
              { label: "Est. Income Loss (Entered)", val: incomeLoss, set: setIncomeLoss },
              { label: "Out-of-City Travel Delta (Estimate)", val: otherCityTravelBoost, set: setOtherCityTravelBoost },
            ].map((field) => (
              <label key={field.label} className="block text-xs">
                <span className="font-semibold" style={{ color: "var(--np-text-muted)" }}>
                  {field.label}
                </span>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={field.val}
                  onChange={(e) => field.set(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full rounded-xl border px-3 py-2 text-sm tabular-nums"
                  style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
                />
              </label>
            ))}
          </div>

          <div
            className="flex flex-col justify-between rounded-2xl border p-5 lg:col-span-5"
            style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface-warm)" }}
          >
            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--np-text-muted)" }}>
                  Local City Total (Pune)
                </p>
                <p className="tabular-nums text-3xl font-extrabold" style={{ color: "var(--np-primary)" }}>
                  {formatINR(totalLocal)}
                </p>
              </div>
              <div className="border-t pt-3" style={{ borderColor: "var(--np-border)" }}>
                <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--np-text-muted)" }}>
                  Referral City Comparison (with extra travel/stay)
                </p>
                <p className="tabular-nums text-2xl font-bold" style={{ color: "var(--np-terracotta)" }}>
                  {formatINR(totalOtherCity)}
                </p>
                <p className="mt-1 text-[11px]" style={{ color: "var(--np-text-muted)" }}>
                  Extra family burden: +{formatINR(otherCityTravelBoost)}
                </p>
              </div>
            </div>
            <p className="mt-4 text-[11px]" style={{ color: "var(--np-text-muted)" }}>
              Indicative planning calculation only — verify exact hospital tariffs before deciding.
            </p>
          </div>
        </div>
      </section>

      {/* 5. Family Profiles + Offline / Low-Bandwidth Snapshot */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div
          className="rounded-3xl border p-5 lg:col-span-7"
          style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface)" }}
        >
          <h2 className="flex items-center gap-1.5 text-lg font-bold">
            <Users className="h-4 w-4" style={{ color: "var(--np-primary)" }} />
            Family Profiles & Consent Scopes
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {family.map((m) => (
              <div
                key={m.id}
                className="rounded-2xl border p-3.5 text-xs"
                style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold">{m.name}</p>
                  <StatusChip label={m.relation} tone="sage" />
                </div>
                <p className="mt-1" style={{ color: "var(--np-text-muted)" }}>
                  Age {m.age} · {m.docCount} docs · {m.activeJourney}
                </p>
                <p className="mt-1 text-[11px]" style={{ color: "var(--np-primary)" }}>
                  Consent: {m.consentScope}
                </p>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddFamily} className="mt-4 flex flex-wrap gap-2">
            <input
              value={newMemberName}
              onChange={(e) => setNewMemberName(e.target.value)}
              placeholder="Add family member name"
              className="flex-1 min-w-[160px] rounded-xl border px-3 py-2 text-xs"
              style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
            />
            <input
              value={newMemberRelation}
              onChange={(e) => setNewMemberRelation(e.target.value)}
              placeholder="Relation"
              className="w-28 rounded-xl border px-3 py-2 text-xs"
              style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
            />
            <input
              type="number"
              value={newMemberAge}
              onChange={(e) => setNewMemberAge(e.target.value)}
              className="w-20 rounded-xl border px-3 py-2 text-xs"
              style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
            />
            <button
              type="submit"
              className="rounded-xl px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: "var(--np-primary)" }}
            >
              Add Profile
            </button>
          </form>
        </div>

        <div
          className="rounded-3xl border p-5 lg:col-span-5"
          style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface-warm)" }}
        >
          <h2 className="flex items-center gap-1.5 text-lg font-bold">
            <WifiOff className="h-4 w-4" style={{ color: "var(--np-primary)" }} />
            Offline / Low-Bandwidth Vault
          </h2>
          <p className="mt-1 text-xs" style={{ color: "var(--np-text-muted)" }}>
            Cache saved emergency contacts, checklists, and last-synced prices locally for weak-signal areas.
          </p>
          <div className="mt-3 space-y-2 rounded-2xl bg-white/80 p-3 text-xs text-[#142321]">
            <p><strong>Emergency:</strong> 108 (Ambulance) · 112 (National)</p>
            <p><strong>Saved Hospital:</strong> Sahyadri Heart (+91-20-5550-1102)</p>
            <p>
              <strong>Last Synced:</strong>{" "}
              {lastSyncedAt ? new Date(lastSyncedAt).toLocaleString("en-IN") : "Not synced yet"}
            </p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSyncOffline}
              className="rounded-xl px-3.5 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: "var(--np-primary)" }}
            >
              Sync Offline Snapshot
            </button>
            <button
              type="button"
              onClick={() => setOfflineSim((v) => !v)}
              className="rounded-xl border border-[#D4DFDC] bg-white px-3.5 py-2 text-xs font-semibold text-[#142321]"
            >
              {offlineSim ? "Exit Offline Preview" : "Preview Offline Mode"}
            </button>
          </div>
        </div>
      </section>

      {/* 6. Clearly Labelled Admin-Approved Sponsored Healthcare Content */}
      {ads.length > 0 && (
        <section
          aria-label="Sponsored Healthcare Education"
          className="rounded-3xl border border-[#E8D5B0] bg-[#FDF9F1] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-[#EBD9B4] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#6E4909]">
              Sponsored · Admin-Approved Contextual Placement
            </span>
            <span className="text-[11px] text-[#7A6030]">
              Never targeted using your medical records · Never affects provider rankings
            </span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {ads.slice(0, 2).map((ad) => (
              <div key={ad.campaignId} className="rounded-2xl border border-[#E8D5B0] bg-white p-4 text-xs">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#8A5A2B]">
                  {ad.category} · {ad.advertiserName}
                </p>
                <h3 className="mt-1 text-sm font-bold text-[#142321]">{ad.title}</h3>
                <p className="mt-1 text-[#4A5E5A]">{ad.creativeSummary}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function UserDashboardPage() {
  return (
    <RoleGuard requiredDashboard="patient">
      <PatientCarePortalInner />
    </RoleGuard>
  );
}
