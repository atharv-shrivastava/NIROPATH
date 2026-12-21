"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ExternalLink,
  HelpCircle,
  Info,
  Moon,
  ShieldCheck,
  Sun,
} from "lucide-react";
import {
  CostBreakdownCard,
  DataVisualizationCard,
  DonutRingChart,
  MetricCard,
} from "@/components/clinical-futurism/DesignSystem";
import { FinancialLayers3D } from "@/components/three/FinancialLayers3D";
import { useSession } from "@/components/providers/SessionProvider";
import { trackEvent } from "@/lib/analytics-client";
import { formatINR, formatShortDate } from "@/lib/format";
import { getStrings } from "@/lib/i18n";
import type { RealPriceRecord } from "@/lib/real-data/types";
import type { CostEstimateCard } from "@/lib/types";
import {
  EmptyState,
  ProvenanceBadge,
  SkeletonCard,
  StatusChip,
} from "@/components/ui/Primitives";

interface GovRefSchedule {
  scheduleId: string;
  name: string;
  publisher: string;
  officialUrl: string;
  importedRows: number;
  status: string;
  limitationNote: string;
}

export default function CostIntelligencePage() {
  const { session, setAssistantOpen } = useSession();
  const t = getStrings(session?.language ?? "en").pages.cost;
  const [estimates, setEstimates] = useState<CostEstimateCard[]>([]);
  const [verifiedPrices, setVerifiedPrices] = useState<RealPriceRecord[]>([]);
  const [govRefs, setGovRefs] = useState<GovRefSchedule[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [showWhyRange, setShowWhyRange] = useState(true);
  const [darkPanel, setDarkPanel] = useState(true);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch("/api/healthcare/pricing").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/healthcare/pricing/references").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/estimates").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([pricingData, refData, estData]) => {
        if (!active) return;
        if (pricingData?.pricing) setVerifiedPrices(pricingData.pricing as RealPriceRecord[]);
        if (refData?.schedules) setGovRefs(refData.schedules as GovRefSchedule[]);
        if (estData?.estimates) {
          const list = estData.estimates as CostEstimateCard[];
          setEstimates(list);
          if (list[0]) setSelectedId(list[0].estimateId);
        }
        void trackEvent({
          name: "estimate_viewed",
          route: "/cost-intelligence",
          meta: { count: (pricingData?.pricing?.length ?? 0) as number },
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const current = estimates.find((e) => e.estimateId === selectedId) ?? estimates[0];

  // Build 2D Donut segments strictly from real/loaded estimate line items
  const donutSegments = (() => {
    if (!current || current.lineItems.length === 0) return [];
    const grouped = new Map<string, number>();
    for (const li of current.lineItems) {
      grouped.set(li.category, (grouped.get(li.category) ?? 0) + li.expected);
    }
    const palette = ["#42C9BA", "#63B7DC", "#65D6CC", "#F0B44B", "#A28BE8"];
    return Array.from(grouped.entries()).map(([label, value], i) => ({
      label,
      value,
      color: palette[i % palette.length],
    }));
  })();

  const panelClass = darkPanel
    ? "rounded-[28px] border border-[#42C9BA]/22 bg-[#10191D] p-5 text-[#EFF7F7] shadow-[0_24px_60px_rgba(0,0,0,0.4)] sm:p-7"
    : "rounded-[28px] border border-[#D5E3E3] bg-[#F7FAFA] p-5 text-[#082F35] shadow-[0_18px_45px_rgba(8,47,53,0.08)] sm:p-7";

  const mutedText = darkPanel ? "text-[#B5CCD0]" : "text-[#365257]";
  const subCard = darkPanel
    ? "border-[#65D6CC]/32 bg-[#18262B]/95 text-[#F3FAFA]"
    : "border-[#59777B] bg-white text-[#082F35]";

  return (
    <div className={panelClass}>
      <div className="space-y-6">
        {/* Header Bar */}
        <div className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-end sm:justify-between" style={{ borderColor: darkPanel ? "rgba(101,214,204,0.16)" : "#D5E3E3" }}>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#42C9BA]">
              NIROPATH · Financial Intelligence
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{t.title}</h1>
            <p className={`mt-1 text-sm ${mutedText}`}>{t.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {estimates.map((e) => (
              <button
                key={e.estimateId}
                type="button"
                onClick={() => setSelectedId(e.estimateId)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  selectedId === e.estimateId
                    ? "border-[#42C9BA] bg-[#23AFA5] text-white"
                    : darkPanel
                    ? "border-[#42C9BA]/25 bg-[#18262B] text-[#D9E8EA] hover:bg-[#20343A]"
                    : "border-[#D5E3E3] bg-white text-[#082F35] hover:bg-[#E7EEEE]"
                }`}
              >
                {e.procedure.split("(")[0].trim()}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setDarkPanel((v) => !v)}
              aria-label={darkPanel ? "Switch financial workspace to light" : "Switch financial workspace to dark"}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${subCard}`}
            >
              {darkPanel ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-[#F0B44B]" aria-hidden="true" />
                  Light
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-[#082F35]" aria-hidden="true" />
                  Dark
                </>
              )}
            </button>
          </div>
        </div>

        {/* 3D Layered Cost Stack + KPI Overview (Reference 4) */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-3xl border border-[#42C9BA]/25 bg-[#082F35]/90 p-2">
              <FinancialLayers3D />
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <MetricCard
                dark={darkPanel}
                accent="sky"
                label="Low Range"
                value={current ? formatINR(current.low) : "—"}
                sublabel="Indicative baseline"
              />
              <MetricCard
                dark={darkPanel}
                accent="aqua"
                label="Expected"
                value={current ? formatINR(current.expected) : "—"}
                sublabel={current?.roomCategory ?? "Select estimate"}
              />
              <MetricCard
                dark={darkPanel}
                accent="amber"
                label="High Range"
                value={current ? formatINR(current.high) : "—"}
                sublabel="With variable items"
              />
            </div>

            {donutSegments.length > 0 ? (
              <DataVisualizationCard
                dark={darkPanel}
                title="Cost Category Distribution (Exact 2D)"
                subtitle="Expected share by component category — never distorted in 3D."
                badge={<StatusChip label={`${current?.lineItems.length ?? 0} line items`} tone="teal" />}
              >
                <DonutRingChart
                  dark={darkPanel}
                  segments={donutSegments}
                  centerLabel="Expected"
                  centerValue={current ? formatINR(current.expected) : "—"}
                />
              </DataVisualizationCard>
            ) : (
              <DataVisualizationCard
                dark={darkPanel}
                title="Verified Pricing Snapshot"
                subtitle="Provider-submitted & official reference data"
              >
                <p className={`text-xs ${mutedText}`}>
                  {verifiedPrices.length} verified provider prices and {govRefs.length} official reference schedules loaded.
                </p>
              </DataVisualizationCard>
            )}
          </div>
        </div>

        {/* Category A & B: Real Provider Prices vs Official Reference Schedules */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className={`rounded-3xl border p-5 ${subCard}`}>
            <h2 className="text-sm font-bold">
              {t.providerPricingTitle} ({verifiedPrices.length})
            </h2>
            {loading ? (
              <div className="mt-3">
                <SkeletonCard lines={3} />
              </div>
            ) : verifiedPrices.length === 0 ? (
              <p className="mt-2 text-xs text-[#F0B44B]">{t.providerEmpty}</p>
            ) : (
              <div className="mt-3 space-y-2">
                {verifiedPrices.map((p) => (
                  <div
                    key={p.priceId}
                    className={`rounded-xl border p-3 text-xs ${
                      darkPanel ? "border-[#42C9BA]/16 bg-[#20343A]/70" : "border-[#D5E3E3] bg-[#F7FAFA]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">{p.serviceOrProduct}</span>
                      <span className="tabular-nums font-bold text-[#42C9BA]">
                        {formatINR(p.priceInr)}
                      </span>
                    </div>
                    <p className={`mt-0.5 ${mutedText}`}>
                      {p.providerName} · {p.location} · Effective {p.effectiveDate}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={`rounded-3xl border p-5 ${subCard}`}>
            <h2 className="text-sm font-bold">{t.govRefsTitle}</h2>
            <p className={`mt-1 text-[11px] ${mutedText}`}>{t.govRefsNote}</p>
            <div className="mt-3 space-y-2">
              {govRefs.map((ref) => (
                <div
                  key={ref.scheduleId}
                  className={`rounded-xl border p-3 text-xs ${
                    darkPanel ? "border-[#42C9BA]/16 bg-[#20343A]/70" : "border-[#D5E3E3] bg-[#F7FAFA]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold">{ref.name}</p>
                      <p className={`text-[11px] ${mutedText}`}>{ref.publisher}</p>
                    </div>
                    <a
                      href={ref.officialUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#42C9BA] px-2.5 py-1 text-[11px] font-semibold text-[#42C9BA] hover:bg-[#42C9BA]/15"
                    >
                      Open Source <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#F0B44B]">{ref.limitationNote}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <SkeletonCard lines={4} />
        ) : !current ? (
          <EmptyState
            title={t.unavailableTitle}
            description={t.unavailableDesc}
            action={
              <Link
                href="/intelligence"
                className="cf-gradient-btn rounded-xl px-4 py-2 text-xs font-semibold"
              >
                {t.openHubBtn}
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {current.stale && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-[#F0B44B]/40 bg-[#F0B44B]/12 p-4 text-sm text-[#F0B44B]"
              >
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-bold">Stale source data — do not rely on as current price</p>
                  <p className="mt-0.5 text-xs opacity-90">
                    Generated {formatShortDate(current.generatedAt)}. Request a fresh written provider quotation before planning admission.
                  </p>
                </div>
              </div>
            )}

            {/* Estimate Drivers & Why This Range */}
            <div className={`rounded-3xl border p-5 ${subCard}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {current.indicativeFlag && (
                      <StatusChip label="Indicative Estimate (Not Final Bill)" tone="amber" />
                    )}
                    <StatusChip
                      label={current.providerConfirmed ? "Provider Confirmed" : "Not Provider-Confirmed Quote"}
                      tone={current.providerConfirmed ? "teal" : "neutral"}
                    />
                  </div>
                  <h2 className="text-xl font-bold">{current.procedure}</h2>
                  <p className={`text-sm ${mutedText}`}>
                    {current.facility} · {current.location} · Room: <strong>{current.roomCategory}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowWhyRange((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#42C9BA] hover:underline"
                >
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  {showWhyRange ? "Hide 'Why this range?'" : "Why this range?"}
                </button>
              </div>

              {showWhyRange && (
                <div className="mt-4 grid grid-cols-1 gap-3 border-t pt-4 text-xs md:grid-cols-2" style={{ borderColor: darkPanel ? "rgba(101,214,204,0.14)" : "#E7EEEE" }}>
                  <div>
                    <p className="font-bold">Cost Drivers:</p>
                    <ul className={`mt-1 space-y-1 ${mutedText}`}>
                      {current.drivers.map((d) => (
                        <li key={d.factor}>
                          • <strong>{d.factor}:</strong> {d.impact}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-bold">Known Missing Data & Unknowns:</p>
                    <ul className={`mt-1 space-y-1 ${mutedText}`}>
                      {current.unknowns.map((u) => (
                        <li key={u}>• {u}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {/* Line-Item Breakdown Cards */}
            <DataVisualizationCard
              dark={darkPanel}
              title="Itemized Component Breakdown"
              subtitle={`Ranges in INR (₹) · Source: ${current.sourceRefs[0]?.sourceName ?? "Platform reference"}`}
            >
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {current.lineItems.map((li) => {
                  const pct = current.expected > 0 ? Math.round((li.expected / current.expected) * 100) : 20;
                  return darkPanel ? (
                    <CostBreakdownCard
                      key={li.id}
                      title={`${li.category} · ${li.label}`}
                      amount={`${formatINR(li.low)} – ${formatINR(li.high)}`}
                      caption={`Expected ${formatINR(li.expected)} (${pct}%)${li.notes ? ` · ${li.notes}` : ""}`}
                      percent={pct}
                    />
                  ) : (
                    <div
                      key={li.id}
                      className="rounded-2xl border border-[#D5E3E3] bg-[#F7FAFA] p-4 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{li.label}</span>
                        <span className="tabular-nums font-bold text-[#0F6F6A]">
                          {formatINR(li.low)} – {formatINR(li.high)}
                        </span>
                      </div>
                      <p className="mt-1 text-[#46666B]">
                        {li.category} · Expected {formatINR(li.expected)} ({pct}%)
                      </p>
                    </div>
                  );
                })}
              </div>
            </DataVisualizationCard>

            {/* Included / Excluded / Provenance */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className={`rounded-3xl border p-5 ${subCard}`}>
                <h3 className="text-sm font-bold text-[#42C9BA]">Included & Assumptions</h3>
                <ul className="mt-2 space-y-1 text-xs">
                  {current.inclusions.map((inc) => (
                    <li key={inc}>✓ {inc}</li>
                  ))}
                </ul>
                <h4 className={`mt-3 text-xs font-bold uppercase ${mutedText}`}>Assumptions</h4>
                <ul className={`mt-1 space-y-1 text-xs ${mutedText}`}>
                  {current.assumptions.map((a) => (
                    <li key={a}>• {a}</li>
                  ))}
                </ul>
              </div>

              <div className={`rounded-3xl border p-5 ${subCard}`}>
                <h3 className="text-sm font-bold text-[#F0B44B]">Exclusions, Caps & Provenance</h3>
                <ul className="mt-2 space-y-1 text-xs">
                  {current.exclusions.map((exc) => (
                    <li key={exc}>✕ {exc}</li>
                  ))}
                </ul>
                {current.caps.length > 0 && (
                  <p className="mt-2 rounded-lg bg-[#F0B44B]/12 p-2 text-xs text-[#F0B44B]">
                    <Info className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                    {current.caps[0]}
                  </p>
                )}
                <div className="mt-3 space-y-2 border-t pt-3" style={{ borderColor: darkPanel ? "rgba(101,214,204,0.14)" : "#E7EEEE" }}>
                  {current.sourceRefs.map((src, i) => (
                    <ProvenanceBadge key={i} provenance={src} />
                  ))}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-2">
              <Link href="/compare" className={`rounded-xl border px-4 py-2 text-xs font-semibold ${subCard}`}>
                Compare Providers
              </Link>
              <Link href="/schemes" className={`rounded-xl border px-4 py-2 text-xs font-semibold ${subCard}`}>
                Check Scheme Coverage
              </Link>
              <Link href="/care-plan" className="cf-gradient-btn rounded-xl px-4 py-2 text-xs font-semibold">
                Use in Care Plan
              </Link>
              <button
                type="button"
                onClick={() => setAssistantOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#42C9BA] px-4 py-2 text-xs font-semibold text-[#42C9BA] hover:bg-[#42C9BA]/15"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Ask AI to Explain Estimate
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
