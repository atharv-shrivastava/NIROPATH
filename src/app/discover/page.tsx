"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, CheckSquare, MapPin, Phone, Search, ShieldCheck, Square } from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";
import { Card, EmptyState, ErrorBanner, ProvenanceBadge, SkeletonCard, StatusChip } from "@/components/ui/Primitives";
import { formatAmountTypeLabel, formatINR, formatShortDate } from "@/lib/format";
import { REFERENCE_CITY_PRESETS } from "@/lib/real-data/types";
import type { ProviderCard } from "@/lib/types";

export default function DiscoverPage() {
  const { setAssistantOpen } = useSession();
  const [providers, setProviders] = useState<ProviderCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [specialty, setSpecialty] = useState("all");
  const [empanelledOnly, setEmpanelledOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [city, setCity] = useState("bhopal");
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);

  const fetchProviders = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (specialty !== "all") params.set("specialty", specialty);
      if (empanelledOnly) params.set("empanelled", "true");
      if (city === "gps" && gpsCoords) {
        params.set("lat", String(gpsCoords.lat));
        params.set("lng", String(gpsCoords.lng));
      } else {
        params.set("city", city);
      }
      const res = await fetch(`/api/providers?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load providers");
      const data = (await res.json()) as { providers: ProviderCard[] };
      setProviders(data.providers);
      setError(null);
      if (data.providers[0] && !selectedId) setSelectedId(data.providers[0].providerId);
    } catch {
      setError("Could not load provider directory. Please retry.");
    } finally {
      setLoading(false);
    }
  }, [query, specialty, empanelledOnly, selectedId, city, gpsCoords]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (specialty !== "all") params.set("specialty", specialty);
    if (empanelledOnly) params.set("empanelled", "true");
    if (city === "gps" && gpsCoords) {
      params.set("lat", String(gpsCoords.lat));
      params.set("lng", String(gpsCoords.lng));
    } else if (city !== "gps") {
      params.set("city", city);
    }
    void fetch(`/api/providers?${params.toString()}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed");
        return (await res.json()) as { providers: ProviderCard[] };
      })
      .then((data) => {
        if (!active) return;
        setProviders(data.providers);
        setError(null);
        if (data.providers[0]) setSelectedId((prev) => prev ?? data.providers[0].providerId);
      })
      .catch(() => {
        if (active) setError("Could not load provider directory. Please retry.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query, specialty, empanelledOnly, city, gpsCoords]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < 4
        ? [...prev, id]
        : prev
    );
  };

  const selectedProvider = providers.find((p) => p.providerId === selectedId) ?? providers[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#132624]">Discover Healthcare</h1>
          <p className="mt-1 text-sm text-[#475E5B]">
            Synchronized facility map and accessible list with verified source timestamps and scheme empanelment status.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/healthmap"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F5C54] bg-white px-4 py-2 text-xs font-semibold text-[#0F5C54] hover:bg-[#E6F2F0]"
          >
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            Open Interactive HealthMap
          </Link>
          <Link
            href={`/compare?ids=${compareIds.join(",")}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F5C54] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B4640]"
          >
            Compare Selected ({compareIds.length})
          </Link>
        </div>
      </div>

      {/* Search & Filters (PRD 8.2: never demand precise GPS, hide/avoid fabricated filters) */}
      <Card>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#5D7A72]" aria-hidden="true" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search cardiology, cataract, lab, hospital…"
              aria-label="Search specialty, treatment, hospital or lab"
              className="w-full rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] py-2 pl-9 pr-3 text-sm text-[#132624]"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="specialty-filter" className="sr-only">
              Specialty
            </label>
            <select
              id="specialty-filter"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="w-full rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] px-3 py-2 text-sm text-[#132624]"
            >
              <option value="all">All specialties</option>
              <option value="cardio">Cardiology</option>
              <option value="oph">Ophthalmology / Cataract</option>
              <option value="diag">Diagnostics / Labs</option>
              <option value="general">General Medicine</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="city-select" className="sr-only">
              Location city
            </label>
            <select
              id="city-select"
              value={city}
              onChange={(e) => {
                const next = e.target.value;
                setCity(next);
                if (next === "gps" && typeof navigator !== "undefined" && "geolocation" in navigator) {
                  setLoading(true);
                  navigator.geolocation.getCurrentPosition(
                    (pos) => setGpsCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
                    () => {
                      setError("Location permission denied or unavailable. Switched to Bhopal reference.");
                      setCity("bhopal");
                      setLoading(false);
                    },
                    { timeout: 10000 }
                  );
                } else {
                  setLoading(true);
                }
              }}
              className="w-full rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] px-3 py-2 text-sm text-[#132624]"
            >
              {REFERENCE_CITY_PRESETS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label} ({c.state})
                </option>
              ))}
              <option value="gps">Use Browser GPS Location</option>
            </select>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] px-3 py-2 text-xs font-semibold text-[#132624] md:col-span-2">
            <input
              type="checkbox"
              checked={empanelledOnly}
              onChange={(e) => setEmpanelledOnly(e.target.checked)}
              className="h-4 w-4 accent-[#0F5C54]"
            />
            Verified Empanelled
          </label>
        </div>
      </Card>

      {error && <ErrorBanner error={error} onRetry={() => void fetchProviders()} />}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
        </div>
      ) : providers.length === 0 ? (
        <EmptyState
          title="No matching providers in this filter"
          description="Try clearing the specialty or empanelment filter, or ask NIROPATH Navigator."
          action={
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSpecialty("all");
                setEmpanelledOnly(false);
              }}
              className="rounded-xl bg-[#0F5C54] px-4 py-2 text-xs font-semibold text-white"
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Accessible List (always synced with map) */}
          <div className="space-y-3 lg:col-span-7">
            {providers.map((prov) => {
              const isSelected = selectedProvider?.providerId === prov.providerId;
              const inCompare = compareIds.includes(prov.providerId);
              return (
                <Card
                  key={prov.providerId}
                  className={isSelected ? "border-[#0F5C54] ring-2 ring-[#0F5C54]/20" : ""}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-bold text-[#132624]">{prov.name}</h2>
                        <StatusChip label={prov.providerType} tone="sage" />
                        {prov.isSponsored && (
                          <StatusChip label="Sponsored Placement" tone="amber" />
                        )}
                      </div>
                      <p className="flex items-center gap-1 text-xs text-[#475E5B]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0F5C54]" aria-hidden="true" />
                        <span>
                          {prov.distance} km · {prov.address}
                        </span>
                      </p>
                      <ProvenanceBadge provenance={prov.provenance} />
                    </div>

                    <div className="text-left sm:text-right">
                      {prov.priceRange.low > 0 ? (
                        <>
                          <p className="tabular-nums text-base font-bold text-[#132624]">
                            {formatINR(prov.priceRange.low)} – {formatINR(prov.priceRange.high)}
                          </p>
                          <p className="text-[11px] text-[#475E5B]">
                            {formatAmountTypeLabel(prov.priceRange.amountType)} · {prov.priceRange.procedure}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-xs font-semibold text-[#6F521B]">
                            Price not published by provider
                          </p>
                          <p className="text-[11px] text-[#5D7A72]">
                            Never estimated or fabricated
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {prov.services.map((srv) => (
                      <span
                        key={srv}
                        className="rounded-lg bg-[#F8F7F3] px-2 py-0.5 text-[11px] font-medium text-[#354E47]"
                      >
                        {srv}
                      </span>
                    ))}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4ECEA] pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusChip
                        label={
                          prov.schemeEmpanelment.status === "empanelled_verified"
                            ? `Empanelled (${prov.schemeEmpanelment.schemes.join(", ")})`
                            : prov.schemeEmpanelment.status === "unverified"
                            ? "Scheme status unverified"
                            : "Not scheme-empanelled"
                        }
                        tone={
                          prov.schemeEmpanelment.status === "empanelled_verified"
                            ? "teal"
                            : "neutral"
                        }
                      />
                      {prov.abdmConnected && (
                        <StatusChip
                          label={`ABDM Connected (${prov.abdmStatusDate})`}
                          tone="sage"
                          icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
                        />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleCompare(prov.providerId)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D4DFDC] px-2.5 py-1.5 text-xs font-semibold text-[#132624] hover:bg-[#EDF2EF]"
                      >
                        {inCompare ? (
                          <CheckSquare className="h-3.5 w-3.5 text-[#0F5C54]" aria-hidden="true" />
                        ) : (
                          <Square className="h-3.5 w-3.5 text-[#5D7A72]" aria-hidden="true" />
                        )}
                        Compare
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedId(prov.providerId)}
                        className="rounded-lg border border-[#0F5C54] px-3 py-1.5 text-xs font-semibold text-[#0F5C54] hover:bg-[#E6F2F0]"
                      >
                        Inspect Detail
                      </button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Live HealthMap Link + Selected Facility Detail */}
          <div className="space-y-4 lg:col-span-5">
            <Card>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#132624]">
                  Real Facility Coordinates ({city.toUpperCase()})
                </h2>
                <span className="text-[11px] text-[#475E5B]">© OpenStreetMap contributors</span>
              </div>
              <p className="mt-2 text-xs text-[#475E5B]">
                Loaded {providers.length} real OpenStreetMap / verified Partner Hub facilities. View all pins and turn-by-turn routing on the live MapLibre GL JS HealthMap.
              </p>
              <Link
                href="/healthmap"
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F5C54] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B4640]"
              >
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                Open Interactive MapLibre HealthMap
              </Link>
            </Card>

            {selectedProvider && (
              <Card>
                <h2 className="text-base font-bold text-[#132624]">
                  {selectedProvider.name}
                </h2>
                <p className="mt-1 text-xs text-[#475E5B]">
                  {selectedProvider.address} · Updated {formatShortDate(selectedProvider.sourceUpdatedAt)}
                </p>
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#132624]">
                  <Phone className="h-3.5 w-3.5 text-[#0F5C54]" aria-hidden="true" />
                  {selectedProvider.contactPhone}
                </p>
                {selectedProvider.qualityEvidence && (
                  <p className="mt-2 rounded-xl bg-[#EDF2EF] p-2.5 text-xs text-[#354E47]">
                    <strong>Verification note:</strong> {selectedProvider.qualityEvidence}
                  </p>
                )}

                <div className="mt-3">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-[#475E5B]">
                    Appointment Availability
                  </h3>
                  {selectedProvider.availabilityStatus === "slots_available" &&
                  selectedProvider.availableSlots ? (
                    <div className="mt-2 space-y-2">
                      <p className="text-xs text-[#0F5C54]">
                        Provider feed slots (synthetic demo):
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedProvider.availableSlots.map((slot) => (
                          <Link
                            key={slot}
                            href={`/appointments?providerId=${selectedProvider.providerId}&slot=${encodeURIComponent(slot)}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#0F5C54] bg-[#E6F2F0] px-2.5 py-1.5 text-xs font-semibold text-[#0B4640] hover:bg-[#0F5C54] hover:text-white"
                          >
                            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                            {slot}
                          </Link>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-[#855207]">
                      Live booking slots unavailable — contact facility desk directly before visiting.
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E4ECEA] pt-3">
                  <Link
                    href="/cost-intelligence"
                    className="rounded-xl border border-[#D4DFDC] px-3 py-1.5 text-xs font-semibold text-[#132624] hover:bg-[#EDF2EF]"
                  >
                    View Cost Estimate
                  </Link>
                  <button
                    type="button"
                    onClick={() => setAssistantOpen(true)}
                    className="rounded-xl bg-[#0F5C54] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B4640]"
                  >
                    Ask AI About Facility
                  </button>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
