"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ExternalLink, HelpCircle, Info, ShieldCheck } from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";
import { trackEvent } from "@/lib/analytics-client";
import { formatINR, formatShortDate } from "@/lib/format";
import type { RealPriceRecord } from "@/lib/real-data/types";
import type { CostEstimateCard } from "@/lib/types";
import {
  AmountDisplay,
  Card,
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
  const { setAssistantOpen } = useSession();
  const [estimates, setEstimates] = useState<CostEstimateCard[]>([]);
  const [verifiedPrices, setVerifiedPrices] = useState<RealPriceRecord[]>([]);
  const [govRefs, setGovRefs] = useState<GovRefSchedule[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [showWhyRange, setShowWhyRange] = useState(true);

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

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#132624]">Cost Intelligence</h1>
          <p className="mt-1 text-sm text-[#475E5B]">
            Real provider-published tariffs and official government reference schedules — unpublished prices are never fabricated.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {estimates.map((e) => (
            <button
              key={e.estimateId}
              type="button"
              onClick={() => setSelectedId(e.estimateId)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                selectedId === e.estimateId
                  ? "border-[#0F5C54] bg-[#0F5C54] text-white"
                  : "border-[#D4DFDC] bg-white text-[#132624] hover:bg-[#EDF2EF]"
              }`}
            >
              {e.procedure.split("(")[0].trim()}
            </button>
          ))}
        </div>
      </div>

      {/* Category A & B: Real Provider Prices vs Official Reference Schedules */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-sm font-bold text-[#132624]">
            Verified Provider-Submitted Pricing ({verifiedPrices.length})
          </h2>
          {loading ? (
            <div className="mt-3">
              <SkeletonCard lines={3} />
            </div>
          ) : verifiedPrices.length === 0 ? (
            <p className="mt-2 text-xs text-[#6F521B]">
              Price not published by provider. Verified hospital, clinic, diagnostic, and pharmacy tariffs appear here after Partner Hub submission and Admin approval.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {verifiedPrices.map((p) => (
                <div
                  key={p.priceId}
                  className="rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#132624]">{p.serviceOrProduct}</span>
                    <span className="tabular-nums font-bold text-[#0F5C54]">
                      {formatINR(p.priceInr)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#475E5B]">
                    {p.providerName} · {p.location} · Effective {p.effectiveDate}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h2 className="text-sm font-bold text-[#132624]">
            Official Government Reference Schedules
          </h2>
          <p className="mt-1 text-[11px] text-[#475E5B]">
            Kept strictly separate from private market quotes.
          </p>
          <div className="mt-3 space-y-2">
            {govRefs.map((ref) => (
              <div
                key={ref.scheduleId}
                className="rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] p-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-[#132624]">{ref.name}</p>
                    <p className="text-[11px] text-[#475E5B]">{ref.publisher}</p>
                  </div>
                  <a
                    href={ref.officialUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#0F5C54] px-2.5 py-1 text-[11px] font-semibold text-[#0F5C54] hover:bg-[#E6F2F0]"
                  >
                    Open Source <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
                <p className="mt-1.5 text-[11px] text-[#6F521B]">{ref.limitationNote}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {loading ? (
        <SkeletonCard lines={4} />
      ) : !current ? (
        <EmptyState
          title="Reliable market cost estimate currently unavailable"
          description="Synthetic treatment estimates have been disabled so fabricated numbers are never shown as real hospital quotes. Use Fair-Bill AI or the ML Demonstration Sandbox in Cost & Document Intelligence."
          action={
            <Link
              href="/intelligence"
              className="rounded-xl bg-[#0F5C54] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B4640]"
            >
              Open Cost & Document Intelligence
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {current.stale && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-[#E8CC99] bg-[#FDF5E6] p-4 text-sm text-[#855207]"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-bold">Stale source data — do not rely on as current price</p>
                <p className="mt-0.5 text-xs">
                  Generated {formatShortDate(current.generatedAt)}. Request a fresh written provider quotation before planning admission.
                </p>
              </div>
            </div>
          )}

          {/* Estimate Summary & Range */}
          <Card>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  {current.indicativeFlag && (
                    <StatusChip label="Indicative Estimate (Not Final Bill)" tone="amber" />
                  )}
                  <StatusChip
                    label={
                      current.providerConfirmed
                        ? "Provider Confirmed"
                        : "Not Provider-Confirmed Quote"
                    }
                    tone={current.providerConfirmed ? "teal" : "neutral"}
                  />
                </div>
                <h2 className="text-xl font-bold text-[#132624]">{current.procedure}</h2>
                <p className="text-sm text-[#475E5B]">
                  {current.facility} · {current.location} · Room: <strong>{current.roomCategory}</strong>
                </p>
              </div>

              <div className="grid grid-cols-3 gap-4 rounded-2xl border border-[#E4ECEA] bg-[#F8F7F3] p-3 sm:p-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase text-[#475E5B]">Low</span>
                  <AmountDisplay amount={current.low} amountType={current.amountType} size="md" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase text-[#0F5C54]">Expected</span>
                  <AmountDisplay amount={current.expected} amountType={current.amountType} size="lg" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase text-[#475E5B]">High</span>
                  <AmountDisplay amount={current.high} amountType={current.amountType} size="md" />
                </div>
              </div>
            </div>

            {/* Confidence & "Why this range?" */}
            <div className="mt-4 rounded-2xl border border-[#D4DFDC] bg-[#FAF9F6] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusChip
                    label={
                      current.evidenceStrength === "adequate"
                        ? "Adequate Reference Data"
                        : current.evidenceStrength === "limited_data"
                        ? "Limited Data"
                        : "Insufficient Evidence"
                    }
                    tone={current.evidenceStrength === "adequate" ? "teal" : "amber"}
                  />
                  <span className="text-xs font-medium text-[#132624]">
                    {current.confidenceLabel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowWhyRange((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#0F5C54] hover:underline"
                >
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  {showWhyRange ? "Hide 'Why this range?'" : "Why this range?"}
                </button>
              </div>

              {showWhyRange && (
                <div className="mt-3 grid grid-cols-1 gap-3 border-t border-[#E4ECEA] pt-3 text-xs md:grid-cols-2">
                  <div>
                    <p className="font-bold text-[#132624]">Cost Drivers:</p>
                    <ul className="mt-1 space-y-1 text-[#475E5B]">
                      {current.drivers.map((d) => (
                        <li key={d.factor}>
                          • <strong>{d.factor}:</strong> {d.impact}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-bold text-[#132624]">Known Missing Data & Unknowns:</p>
                    <ul className="mt-1 space-y-1 text-[#475E5B]">
                      {current.unknowns.map((u) => (
                        <li key={u}>• {u}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Line-Item Breakdown */}
          <Card>
            <h3 className="text-base font-bold text-[#132624]">Itemized Breakdown</h3>
            <p className="mt-0.5 text-xs text-[#475E5B]">
              Plain-language caption: Component ranges in INR (₹) for {current.procedure}; source: {current.sourceRefs[0]?.sourceName}.
            </p>
            <div className="mt-3 space-y-2.5">
              {current.lineItems.map((li) => (
                <div
                  key={li.id}
                  className="flex flex-col gap-1 rounded-xl border border-[#E4ECEA] bg-[#FAF9F6] p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusChip label={li.category} tone="sage" />
                      <span className="text-sm font-semibold text-[#132624]">{li.label}</span>
                    </div>
                    {li.notes && <p className="mt-1 text-xs text-[#855207]">{li.notes}</p>}
                  </div>
                  <div className="tabular-nums text-sm font-bold text-[#132624]">
                    {formatINR(li.low)} – {formatINR(li.high)}{" "}
                    <span className="text-xs font-normal text-[#475E5B]">
                      (exp. {formatINR(li.expected)})
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Included / Excluded / Assumptions & Provenance */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card>
              <h3 className="text-sm font-bold text-[#0F5C54]">Included & Assumptions</h3>
              <ul className="mt-2 space-y-1 text-xs text-[#132624]">
                {current.inclusions.map((inc) => (
                  <li key={inc}>✓ {inc}</li>
                ))}
              </ul>
              <h4 className="mt-3 text-xs font-bold uppercase text-[#475E5B]">Assumptions</h4>
              <ul className="mt-1 space-y-1 text-xs text-[#475E5B]">
                {current.assumptions.map((a) => (
                  <li key={a}>• {a}</li>
                ))}
              </ul>
            </Card>

            <Card>
              <h3 className="text-sm font-bold text-[#855207]">Exclusions, Caps & Provenance</h3>
              <ul className="mt-2 space-y-1 text-xs text-[#132624]">
                {current.exclusions.map((exc) => (
                  <li key={exc}>✕ {exc}</li>
                ))}
              </ul>
              {current.caps.length > 0 && (
                <p className="mt-2 rounded-lg bg-[#FDF5E6] p-2 text-xs text-[#855207]">
                  <Info className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                  {current.caps[0]}
                </p>
              )}
              <div className="mt-3 space-y-2 border-t border-[#E4ECEA] pt-3">
                {current.sourceRefs.map((src, i) => (
                  <ProvenanceBadge key={i} provenance={src} />
                ))}
              </div>
            </Card>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-2">
            <Link
              href="/compare"
              className="rounded-xl border border-[#D4DFDC] bg-white px-4 py-2 text-xs font-semibold text-[#132624] hover:bg-[#EDF2EF]"
            >
              Compare Providers
            </Link>
            <Link
              href="/schemes"
              className="rounded-xl border border-[#D4DFDC] bg-white px-4 py-2 text-xs font-semibold text-[#132624] hover:bg-[#EDF2EF]"
            >
              Check Scheme Coverage
            </Link>
            <Link
              href="/care-plan"
              className="rounded-xl bg-[#0F5C54] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B4640]"
            >
              Use in Care Plan
            </Link>
            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F5C54] px-4 py-2 text-xs font-semibold text-[#0F5C54] hover:bg-[#E6F2F0]"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Ask AI to Explain Estimate
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
