"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpDown, Info } from "lucide-react";
import { trackEvent } from "@/lib/analytics-client";
import { formatINR, formatShortDate } from "@/lib/format";
import { REFERENCE_CITY_PRESETS } from "@/lib/real-data/types";
import type { ProviderCard } from "@/lib/types";
import { Card, EmptyState, ProvenanceBadge, SkeletonCard, StatusChip } from "@/components/ui/Primitives";

export default function ComparePage() {
  const [providers, setProviders] = useState<ProviderCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [city, setCity] = useState("bhopal");
  const [sortBy, setSortBy] = useState<"score" | "price" | "distance">("score");
  const [costWeight, setCostWeight] = useState(40);
  const [distanceWeight, setDistanceWeight] = useState(30);
  const [verifiedWeight, setVerifiedWeight] = useState(30);
  const [requireEmpanelled, setRequireEmpanelled] = useState(false);

  useEffect(() => {
    let active = true;
    void fetch(`/api/providers?city=${encodeURIComponent(city)}`)
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as { providers: ProviderCard[] };
      })
      .then((data) => {
        if (!active || !data) return;
        setProviders(data.providers.slice(0, 4));
        void trackEvent({
          name: "provider_compared",
          route: "/compare",
          meta: { count: Math.min(4, data.providers.length) },
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [city]);

  const ranked = useMemo(() => {
    const totalW = Math.max(1, costWeight + distanceWeight + verifiedWeight);
    const items = providers
      .filter((p) =>
        requireEmpanelled ? p.schemeEmpanelment.status === "empanelled_verified" : true
      )
      .map((p) => {
        // Note: isSponsored NEVER enters clinical/value score (PRD 9.5 & FE-E2E-04)
        const priceNorm =
          p.priceRange.low > 0 ? Math.max(0, 100 - (p.priceRange.low / 45000) * 100) : 50;
        const distNorm = Math.max(0, 100 - p.distance * 10);
        const verNorm =
          p.verificationStatus === "verified"
            ? 100
            : p.verificationStatus === "provisional"
            ? 55
            : 20;
        const score = Math.round(
          (priceNorm * costWeight + distNorm * distanceWeight + verNorm * verifiedWeight) /
            totalW
        );
        const reasons = [
          p.verificationStatus === "verified"
            ? "Verified Partner Hub record & timestamp"
            : "Community-mapped OpenStreetMap record (© OSM contributors)",
          `${p.distance} km distance from selected city`,
          p.priceRange.low > 0
            ? `Published floor ${formatINR(p.priceRange.low)}`
            : "Price not published by provider (neutral cost weight applied)",
        ];
        return { provider: p, score, reasons };
      });

    if (sortBy === "price") {
      items.sort(
        (a, b) =>
          (a.provider.priceRange.low || Number.MAX_SAFE_INTEGER) -
          (b.provider.priceRange.low || Number.MAX_SAFE_INTEGER)
      );
    } else if (sortBy === "distance") {
      items.sort((a, b) => a.provider.distance - b.provider.distance);
    } else {
      items.sort((a, b) => b.score - a.score);
    }
    return items;
  }, [providers, costWeight, distanceWeight, verifiedWeight, sortBy, requireEmpanelled]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#132624]">
          Provider Comparison & Explainable Ranking
        </h1>
        <p className="mt-1 text-sm text-[#475E5B]">
          Compare 2 to 4 providers side-by-side. Weights adjust ranking transparently; required scheme/safety constraints remain hard filters, and sponsored listings never affect scores.
        </p>
      </div>

      {/* Controls */}
      <Card>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div>
            <label htmlFor="w-cost" className="block text-xs font-semibold text-[#132624]">
              Cost Weight: {costWeight}%
            </label>
            <input
              id="w-cost"
              type="range"
              min={0}
              max={100}
              value={costWeight}
              onChange={(e) => setCostWeight(Number(e.target.value))}
              className="mt-1 w-full accent-[#0F5C54]"
            />
          </div>
          <div>
            <label htmlFor="w-dist" className="block text-xs font-semibold text-[#132624]">
              Distance Weight: {distanceWeight}%
            </label>
            <input
              id="w-dist"
              type="range"
              min={0}
              max={100}
              value={distanceWeight}
              onChange={(e) => setDistanceWeight(Number(e.target.value))}
              className="mt-1 w-full accent-[#0F5C54]"
            />
          </div>
          <div>
            <label htmlFor="w-ver" className="block text-xs font-semibold text-[#132624]">
              Verification & Freshness: {verifiedWeight}%
            </label>
            <input
              id="w-ver"
              type="range"
              min={0}
              max={100}
              value={verifiedWeight}
              onChange={(e) => setVerifiedWeight(Number(e.target.value))}
              className="mt-1 w-full accent-[#0F5C54]"
            />
          </div>
          <div className="flex flex-col justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#132624]">
              <input
                type="checkbox"
                checked={requireEmpanelled}
                onChange={(e) => setRequireEmpanelled(e.target.checked)}
                className="h-4 w-4 accent-[#0F5C54]"
              />
              Hard constraint: Verified Empanelled
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Reference city for real facilities"
                value={city}
                onChange={(e) => {
                  setLoading(true);
                  setCity(e.target.value);
                }}
                className="rounded-lg border border-[#D4DFDC] bg-[#F8F7F3] px-2.5 py-1.5 text-xs font-semibold"
              >
                {REFERENCE_CITY_PRESETS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <ArrowUpDown className="h-4 w-4 text-[#0F5C54]" aria-hidden="true" />
              <select
                aria-label="Sort providers"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "score" | "price" | "distance")}
                className="flex-1 rounded-lg border border-[#D4DFDC] bg-[#F8F7F3] px-2.5 py-1.5 text-xs font-semibold"
              >
                <option value="score">Sort: Explainable Score</option>
                <option value="price">Sort: Lowest Price Floor</option>
                <option value="distance">Sort: Nearest Distance</option>
              </select>
            </div>
          </div>
        </div>
      </Card>

      {loading ? (
        <SkeletonCard lines={5} />
      ) : ranked.length === 0 ? (
        <EmptyState
          title="No verified or mapped facilities matched"
          description="Try unchecking 'Verified Empanelled' or switching city above to inspect real OpenStreetMap / verified Partner facilities."
        />
      ) : (
        <>
          {/* Responsive Cards for Mobile + Side-by-Side Table for Desktop */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {ranked.map(({ provider, score, reasons }, idx) => (
              <Card key={provider.providerId}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusChip label={`Rank #${idx + 1} · Score ${score}/100`} tone="teal" />
                      {provider.isSponsored && (
                        <StatusChip label="Sponsored (excluded from score)" tone="amber" />
                      )}
                    </div>
                    <h2 className="mt-2 text-base font-bold text-[#132624]">
                      {provider.name}
                    </h2>
                    <p className="text-xs text-[#475E5B]">
                      {provider.distance} km · {provider.address}
                    </p>
                  </div>
                  <div className="text-right">
                    {provider.priceRange.low > 0 ? (
                      <p className="tabular-nums text-lg font-bold text-[#132624]">
                        {formatINR(provider.priceRange.low)} – {formatINR(provider.priceRange.high)}
                      </p>
                    ) : (
                      <p className="text-xs font-semibold text-[#6F521B]">
                        Price not published
                      </p>
                    )}
                    <p className="text-[11px] text-[#475E5B]">
                      Updated {formatShortDate(provider.sourceUpdatedAt)}
                    </p>
                  </div>
                </div>

                <div className="mt-3">
                  <ProvenanceBadge provenance={provider.provenance} />
                </div>

                <div className="mt-3 rounded-xl bg-[#F8F7F3] p-3 text-xs">
                  <p className="flex items-center gap-1 font-bold text-[#132624]">
                    <Info className="h-3.5 w-3.5 text-[#0F5C54]" aria-hidden="true" />
                    Why ranked here:
                  </p>
                  <ul className="mt-1 space-y-0.5 text-[#475E5B]">
                    {reasons.map((r) => (
                      <li key={r}>• {r}</li>
                    ))}
                  </ul>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href={`/appointments?providerId=${provider.providerId}`}
                    className="rounded-xl bg-[#0F5C54] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B4640]"
                  >
                    Book / Check Slots
                  </Link>
                  <Link
                    href="/schemes"
                    className="rounded-xl border border-[#D4DFDC] px-3 py-1.5 text-xs font-semibold text-[#132624] hover:bg-[#EDF2EF]"
                  >
                    Check Scheme Fit
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
