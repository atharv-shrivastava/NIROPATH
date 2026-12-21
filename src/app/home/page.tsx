"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calculator, Calendar, Compass, ShieldAlert, Sparkles } from "lucide-react";
import { CareOrbitExperience } from "@/components/orbit/CareOrbitExperience";
import { RobotCompanionAvatar } from "@/components/assistant/RobotCompanionAvatar";
import { GlassPanel, MetricCard } from "@/components/clinical-futurism/DesignSystem";
import { useSession } from "@/components/providers/SessionProvider";
import { formatINR } from "@/lib/format";
import { getStrings } from "@/lib/i18n";

export default function HomeWorkspace() {
  const { session, prefersReducedMotion, setAssistantOpen } = useSession();
  const t = getStrings(session?.language ?? "en").pages.home;
  const [unresolvedCount, setUnresolvedCount] = useState(4);
  const [docCount, setDocCount] = useState(2);

  useEffect(() => {
    void (async () => {
      try {
        const [gRes, rRes] = await Promise.all([
          fetch("/api/guardian"),
          fetch("/api/records"),
        ]);
        if (gRes.ok) {
          const gData = (await gRes.json()) as {
            reconciliation: { classifications: Record<string, number> };
          };
          const c = gData.reconciliation.classifications;
          const unresolved =
            (c["Changed amount/quantity"] ?? 0) +
            (c["Additional item"] ?? 0) +
            (c["Missing expected item"] ?? 0) +
            (c["Arithmetic issue"] ?? 0) +
            (c["Unclear mapping"] ?? 0) +
            (c["Unresolved"] ?? 0);
          setUnresolvedCount(unresolved);
        }
        if (rRes.ok) {
          const rData = (await rRes.json()) as { documents: unknown[] };
          setDocCount(rData.documents.length);
        }
      } catch {
        // keep initial safe demo counts
      }
    })();
  }, []);

  const firstName = (session?.actingOnBehalfOf?.patientName ?? session?.userName ?? "Ramesh").split(" ")[0];

  return (
    <div className="space-y-10">
      {/* 1. Clinical Futurism Command Hero & Animated Companion */}
      <GlassPanel variant="chamber" className="cf-grid-overlay overflow-hidden px-5 py-6 sm:px-8 sm:py-8">
        <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12">
          <div className="space-y-4 md:col-span-8">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#65D6CC]/55 bg-[#082F35]/90 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#8FE7DF]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {t.badge}
            </span>
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
              {t.greetingSuffix}, {firstName}.
              <br />
              <span className="bg-gradient-to-r from-[#8FE7DF] to-[#87D2F0] bg-clip-text text-transparent">
                {t.heroTitle}
              </span>
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-[#E2F2F0] sm:text-base">
              {t.heroDesc}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setAssistantOpen(true)}
                className="cf-gradient-btn inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {t.chatBtn}
              </button>
              <Link
                href="/healthmap"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#65D6CC]/80 bg-[#0B3C42]/92 px-4 py-2.5 text-sm font-semibold text-white transition hover:border-[#8FE7DF] hover:bg-[#135159]"
              >
                <Compass className="h-4 w-4 text-[#8FE7DF]" aria-hidden="true" />
                {t.healthMapBtn}
              </Link>
            </div>
          </div>

          <div className="flex justify-center md:col-span-4 md:justify-end">
            <RobotCompanionAvatar
              state="greeting"
              reducedMotion={prefersReducedMotion}
            />
          </div>
        </div>
      </GlassPanel>

      {/* 2. Signature Interactive 3D Care Orbit (with 2D Accessible Fallback) */}
      <CareOrbitExperience
        unresolvedGuardianCount={unresolvedCount}
        docCount={docCount}
        nextMilestoneTitle="Biometry & IOL Consult · 22 Dec"
      />

      {/* 3. Financial & Care Summary */}
      <section aria-label="Your active care summary" className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <GlassPanel variant="dark" className="flex flex-col justify-between lg:col-span-7">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#65D6CC]">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              CareCost Guardian · Quote-to-Bill Review
            </div>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {unresolvedCount} line items ready for a calm, neutral review.
            </h2>
            <p className="mt-2 max-w-lg text-sm text-[#A9C5C8]">
              Compare NetraJyoti&apos;s earlier quotation directly against the final invoice with deterministic arithmetic and editable OCR fields.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3">
            <MetricCard dark accent="sky" label="Quoted" value={formatINR(28500)} />
            <MetricCard dark accent="aqua" label="Final Bill" value={formatINR(31365)} />
            <MetricCard dark accent="amber" label="Variance" value={`+${formatINR(2865)}`} />
          </div>

          <div className="mt-5 flex justify-end border-t border-white/10 pt-4">
            <Link
              href="/guardian"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#65D6CC] hover:underline"
            >
              Review line by line <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </GlassPanel>

        {/* Right Editorial Ledger: Upcoming Visit & Saved Estimate */}
        <div
          className="divide-y rounded-3xl border px-6 py-2 lg:col-span-5"
          style={{
            borderColor: "var(--np-border)",
            backgroundColor: "var(--np-surface)",
          }}
        >
          <div className="py-5" style={{ borderColor: "var(--np-border)" }}>
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--np-secondary)" }}>
              <span>Upcoming Appointment</span>
              <Calendar className="h-4 w-4" aria-hidden="true" />
            </div>
            <h3 className="mt-1.5 text-lg font-bold" style={{ color: "var(--np-text)" }}>
              NetraJyoti Eye Institute
            </h3>
            <p className="mt-0.5 text-sm" style={{ color: "var(--np-text-muted)" }}>
              22 Dec, 02:30 PM · Ref BK-NJ-2026-104
            </p>
            <Link
              href="/appointments"
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold hover:underline"
              style={{ color: "var(--np-primary)" }}
            >
              Manage schedule <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="py-5" style={{ borderColor: "var(--np-border)" }}>
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--np-secondary)" }}>
              <span>Saved Estimate Range</span>
              <Calculator className="h-4 w-4" aria-hidden="true" />
            </div>
            <h3 className="mt-1.5 text-lg font-bold" style={{ color: "var(--np-text)" }}>
              Cataract Phacoemulsification
            </h3>
            <p className="tabular-nums mt-0.5 text-sm" style={{ color: "var(--np-text-muted)" }}>
              {formatINR(22000)} – {formatINR(38000)} (indicative · Pune)
            </p>
            <Link
              href="/cost-intelligence"
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold hover:underline"
              style={{ color: "var(--np-primary)" }}
            >
              See inclusions & exclusions <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="py-4">
            <p className="text-[11px] font-medium" style={{ color: "var(--np-text-muted)" }}>
              {docCount} documents in Medical Records · Scheme & ABDM statuses shown separately from eligibility.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
