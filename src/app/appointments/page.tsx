"use client";

import React, { useEffect, useState } from "react";
import { Calendar, CheckCircle2, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { AppointmentCard, MetricCard } from "@/components/clinical-futurism/DesignSystem";
import { useSession } from "@/components/providers/SessionProvider";
import { formatINR } from "@/lib/format";
import { getStrings } from "@/lib/i18n";
import type { BookingRecord, ProviderCard } from "@/lib/types";
import { SkeletonCard } from "@/components/ui/Primitives";

type ViewMode = "day" | "week" | "month";

const DAYS_HEADER = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

export default function AppointmentsPage() {
  const { session } = useSession();
  const t = getStrings(session?.language ?? "en").pages.appointments;
  const [providers, setProviders] = useState<ProviderCard[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<ViewMode>("week");
  const [selectedDay, setSelectedDay] = useState(22);
  const [showComposer, setShowComposer] = useState(false);

  const [selectedProvId, setSelectedProvId] = useState("prov-netra-vision");
  const [selectedSlot, setSelectedSlot] = useState("Tomorrow, 09:45 AM");
  const [service, setService] = useState("Biometry & IOL Consultation");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [receipt, setReceipt] = useState<BookingRecord | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const [pRes, bRes] = await Promise.all([
          fetch("/api/providers"),
          fetch("/api/bookings"),
        ]);
        if (pRes.ok) {
          const pData = (await pRes.json()) as { providers: ProviderCard[] };
          setProviders(pData.providers);
          if (pData.providers[0]) {
            setSelectedProvId(pData.providers[0].providerId);
            if (pData.providers[0].availableSlots?.[0]) {
              setSelectedSlot(pData.providers[0].availableSlots[0]);
            }
          }
        }
        if (bRes.ok) {
          const bData = (await bRes.json()) as { bookings: BookingRecord[] };
          setBookings(bData.bookings);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const currentProvider =
    providers.find((p) => p.providerId === selectedProvId) ?? providers[0];

  const confirmBooking = async () => {
    if (!currentProvider) return;
    const res = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        providerId: currentProvider.providerId,
        providerName: currentProvider.name,
        service,
        slot: selectedSlot,
        feeEstimate: 1200,
        cancellationTerms: "Free cancellation up to 4 hours prior (synthetic demo policy).",
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { booking: BookingRecord };
      setBookings((prev) => [data.booking, ...prev]);
      setReceipt(data.booking);
      setReviewOpen(false);
      setShowComposer(false);
    }
  };

  const cancelBooking = async (bookingReference: string) => {
    const res = await fetch("/api/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingReference, status: "cancelled" }),
    });
    if (res.ok) {
      const data = (await res.json()) as { booking: BookingRecord };
      setBookings((prev) =>
        prev.map((b) => (b.bookingReference === bookingReference ? data.booking : b))
      );
    }
  };

  if (loading) return <SkeletonCard lines={5} />;

  const confirmedCount = bookings.filter((b) => b.status === "confirmed").length;
  const accentColors = ["#23AFA5", "#63B7DC", "#65D6CC", "#F0B44B"];

  return (
    <div className="cf-schedule-backdrop rounded-[28px] border border-white/70 p-4 shadow-[0_22px_55px_rgba(8,47,53,0.12)] sm:p-6">
      <div className="space-y-5">
        {/* Top Translucent Schedule Header (Reference 2) */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0C6B78]">
              NIROPATH · Glassmorphism Scheduling
            </p>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-[var(--np-text)] sm:text-3xl">
              {t.title}
            </h1>
            <p className="text-xs text-[var(--np-text-muted)]">{t.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-full border border-[#59777B] bg-white/95 p-1 text-xs font-bold">
              {(["day", "week", "month"] as ViewMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`rounded-full px-3 py-1 capitalize transition ${
                    viewMode === mode
                      ? "bg-[#0B5F5B] text-white shadow-sm"
                      : "text-[#28474C] hover:bg-[#E3F5F3] hover:text-[#082F35]"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowComposer((v) => !v)}
              className="cf-gradient-btn inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add New
            </button>
          </div>
        </div>

        {receipt && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-2xl border border-[#9AD8D2] bg-[#E3F5F3]/95 p-3.5 text-xs font-semibold text-[#08514C] backdrop-blur"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            Booking confirmed! Reference: {receipt.bookingReference} · {receipt.providerName} (
            {receipt.slot})
          </div>
        )}

        {/* Expandable Booking Composer */}
        {showComposer && (
          <div className="cf-glass rounded-3xl p-5">
            <h2 className="text-sm font-bold text-[var(--np-text)]">{t.requestTitle}</h2>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label htmlFor="bk-provider" className="block text-xs font-semibold text-[var(--np-text-muted)]">
                  Provider Facility
                </label>
                <select
                  id="bk-provider"
                  value={selectedProvId}
                  onChange={(e) => {
                    const next = providers.find((p) => p.providerId === e.target.value);
                    setSelectedProvId(e.target.value);
                    if (next?.availableSlots?.[0]) setSelectedSlot(next.availableSlots[0]);
                  }}
                  className="mt-1 w-full rounded-xl border border-[var(--np-border)] bg-white px-3 py-2 text-sm text-[#082F35]"
                >
                  {providers.map((p) => (
                    <option key={p.providerId} value={p.providerId}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="bk-service" className="block text-xs font-semibold text-[var(--np-text-muted)]">
                  Service
                </label>
                <input
                  id="bk-service"
                  type="text"
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--np-border)] bg-white px-3 py-2 text-sm text-[#082F35]"
                />
              </div>
              <div>
                <label htmlFor="bk-slot" className="block text-xs font-semibold text-[var(--np-text-muted)]">
                  Verified Feed Slot
                </label>
                {currentProvider?.availableSlots?.length ? (
                  <select
                    id="bk-slot"
                    value={selectedSlot}
                    onChange={(e) => setSelectedSlot(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--np-border)] bg-white px-3 py-2 text-sm text-[#082F35]"
                  >
                    {currentProvider.availableSlots.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="mt-2 text-xs text-[#8A5608]">
                    No live feed slots — call {currentProvider?.contactPhone || "facility directly"}.
                  </p>
                )}
              </div>
            </div>

            {currentProvider?.availableSlots?.length ? (
              <div className="mt-4">
                {!reviewOpen ? (
                  <button
                    type="button"
                    onClick={() => setReviewOpen(true)}
                    className="cf-gradient-btn rounded-xl px-4 py-2 text-xs font-bold"
                  >
                    Review Booking Details
                  </button>
                ) : (
                  <div className="rounded-2xl border border-[#ECCE93] bg-[#FDF4E3] p-4 text-xs text-[#082F35]">
                    <p className="font-bold">Final Booking Confirmation</p>
                    <p className="mt-1 text-[#46666B]">
                      Provider: <strong>{currentProvider.name}</strong> · Service:{" "}
                      <strong>{service}</strong> · Slot: <strong>{selectedSlot}</strong> · Est. Fee:{" "}
                      <strong>{formatINR(1200)}</strong>
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => void confirmBooking()}
                        className="rounded-xl bg-[#23AFA5] px-4 py-2 font-bold text-white"
                      >
                        Confirm & Submit Booking
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewOpen(false)}
                        className="rounded-xl border border-[#D5E3E3] bg-white px-3 py-2 font-semibold"
                      >
                        Back
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}

        {/* Main Split: Floating Appointment Workspace + Right Monthly Activity Mini-Calendar */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Workspace */}
          <div className="cf-glass rounded-3xl p-5 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--np-border)] pb-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--np-text)]">
                <Calendar className="h-4 w-4 text-[#23AFA5]" aria-hidden="true" />
                <span>
                  {selectedDay} December 2026 ·{" "}
                  <span className="capitalize text-[#0C6B78]">{viewMode} View</span>
                </span>
              </div>
              <span className="text-[11px] font-semibold text-[var(--np-text-muted)]">
                {confirmedCount} confirmed · {bookings.length} total
              </span>
            </div>

            {bookings.length === 0 ? (
              <p className="py-10 text-center text-xs text-[var(--np-text-muted)]">
                No appointments scheduled yet. Click &ldquo;Add New&rdquo; to request a slot.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {bookings.map((b, i) => (
                  <AppointmentCard
                    key={b.bookingReference}
                    title={b.service}
                    provider={`${b.providerName} · ${b.bookingReference}`}
                    timeSlot={b.slot}
                    status={b.status}
                    accentColor={accentColors[i % accentColors.length]}
                    onAction={
                      b.status === "confirmed"
                        ? () => void cancelBooking(b.bookingReference)
                        : undefined
                    }
                    actionLabel={b.status === "confirmed" ? "Cancel" : undefined}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Right Monthly Activity Mini-Calendar */}
          <aside className="cf-glass rounded-3xl p-5 lg:col-span-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--np-text)]">Monthly Activity</h2>
              <div className="flex items-center gap-1 text-[#46666B]">
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs font-bold text-[var(--np-text)]">Dec 2026</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[var(--np-text-muted)]">
              {DAYS_HEADER.map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs">
              {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => {
                const isSelected = day === selectedDay;
                const hasAppt = day === 22 || day === 24 || day === 28;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    className={`relative flex h-8 w-full items-center justify-center rounded-full font-semibold transition ${
                      isSelected
                        ? "bg-[#23AFA5] text-white shadow-md"
                        : "text-[var(--np-text)] hover:bg-[#E3F5F3]"
                    }`}
                  >
                    {day}
                    {hasAppt && !isSelected && (
                      <span
                        className="absolute bottom-1 h-1 w-1 rounded-full bg-[#63B7DC]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[var(--np-border)] pt-4">
              <MetricCard
                accent="teal"
                label="Confirmed"
                value={String(confirmedCount)}
              />
              <MetricCard
                accent="sky"
                label="Total Fee"
                value={formatINR(
                  bookings
                    .filter((b) => b.status === "confirmed")
                    .reduce((sum, b) => sum + b.feeEstimate, 0)
                )}
              />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
