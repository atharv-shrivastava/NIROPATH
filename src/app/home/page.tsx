"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calculator, Calendar, Compass, ShieldAlert, Sparkles } from "lucide-react";
import { CareOrbitExperience } from "@/components/orbit/CareOrbitExperience";
import { RobotCompanionAvatar } from "@/components/assistant/RobotCompanionAvatar";
import { useSession } from "@/components/providers/SessionProvider";
import { formatINR } from "@/lib/format";

export default function HomeWorkspace() {
  const { session, prefersReducedMotion, setAssistantOpen } = useSession();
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
      {/* 1. Editorial Welcome & Ghibli-Inspired Companion Hero */}
      <section
        aria-label="Welcome and AI Companion"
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
              NIROPATH Care Portal
            </p>
            <h1
              className="font-editorial text-3xl leading-tight sm:text-4xl lg:text-5xl"
              style={{ color: "var(--np-text)" }}
            >
              Good to see you, {firstName}.<br />
              Healthcare, made calmer and clearer.
            </h1>
            <p
              className="max-w-xl text-sm leading-relaxed sm:text-base"
              style={{ color: "var(--np-text-muted)" }}
            >
              Say hello to <strong>NIROPATH Bot</strong>, your friendly AI healthcare companion — chat naturally in English, Hindi, or Hinglish, explore the Care Orbit below, or review quotes and bills without the usual guesswork.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setAssistantOpen(true)}
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-95"
                style={{ backgroundColor: "var(--np-primary)" }}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Chat with NIROPATH Bot
              </button>
              <Link
                href="/healthmap"
                className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-sm font-semibold transition hover:opacity-90"
                style={{
                  borderColor: "var(--np-border)",
                  color: "var(--np-text)",
                  backgroundColor: "var(--np-bg)",
                }}
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                Open HealthMap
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
      </section>

      {/* 2. Signature Interactive 3D Care Orbit (with 2D Accessible Fallback) */}
      <CareOrbitExperience
        unresolvedGuardianCount={unresolvedCount}
        docCount={docCount}
        nextMilestoneTitle="Biometry & IOL Consult · 22 Dec"
      />

      {/* 3. Asymmetric Editorial Snapshot (Not 12 identical boxes!) */}
      <section aria-label="Your active care summary" className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Feature Composition: Fair-Bill / CareCost Guardian */}
        <div
          className="flex flex-col justify-between rounded-3xl border p-6 lg:col-span-7"
          style={{
            borderColor: "var(--np-border)",
            backgroundColor: "var(--np-surface-warm)",
          }}
        >
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--np-terracotta)" }}>
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              CareCost Guardian · Quote-to-Bill Review
            </div>
            <h2 className="font-editorial mt-2 text-2xl sm:text-3xl" style={{ color: "var(--np-text)" }}>
              {unresolvedCount} line items ready for a calm, neutral review.
            </h2>
            <p className="mt-2 max-w-lg text-sm" style={{ color: "var(--np-text-muted)" }}>
              Compare NetraJyoti&apos;s earlier quotation directly against the final invoice with deterministic arithmetic and editable OCR fields.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-t pt-4" style={{ borderColor: "var(--np-border)" }}>
            <div className="flex flex-wrap gap-6">
              <div>
                <span className="text-[11px] uppercase tracking-wide" style={{ color: "var(--np-text-muted)" }}>
                  Quoted
                </span>
                <p className="tabular-nums text-xl font-bold" style={{ color: "var(--np-text)" }}>
                  {formatINR(28500)}
                </p>
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-wide" style={{ color: "var(--np-text-muted)" }}>
                  Final Bill
                </span>
                <p className="tabular-nums text-xl font-bold" style={{ color: "var(--np-text)" }}>
                  {formatINR(31365)}
                </p>
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-wide" style={{ color: "var(--np-terracotta)" }}>
                  Difference
                </span>
                <p className="tabular-nums text-xl font-bold" style={{ color: "var(--np-terracotta)" }}>
                  +{formatINR(2865)}
                </p>
              </div>
            </div>

            <Link
              href="/guardian"
              className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
              style={{ color: "var(--np-primary)" }}
            >
              Review line by line <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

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
