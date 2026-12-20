"use client";

import React, { useEffect, useState } from "react";
import { Calendar, CheckCircle2, XCircle } from "lucide-react";
import { formatINR } from "@/lib/format";
import type { BookingRecord, ProviderCard } from "@/lib/types";
import { Card, SkeletonCard, StatusChip } from "@/components/ui/Primitives";

export default function AppointmentsPage() {
  const [providers, setProviders] = useState<ProviderCard[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);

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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#132624]">Appointments & Verified Slot Booking</h1>
        <p className="mt-1 text-sm text-[#475E5B]">
          Appointment slots appear only when supplied by a provider feed. Booking references are generated strictly after backend confirmation.
        </p>
      </div>

      {receipt && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-[#B2D3CE] bg-[#E6F2F0] p-4 text-sm font-semibold text-[#0B4640]"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          Booking confirmed! Reference: {receipt.bookingReference} · {receipt.providerName} ({receipt.slot})
        </div>
      )}

      {/* Booking Form */}
      <Card>
        <h2 className="text-base font-bold text-[#132624]">Request Appointment</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label htmlFor="bk-provider" className="block text-xs font-semibold text-[#475E5B]">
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
              className="mt-1 w-full rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] px-3 py-2 text-sm"
            >
              {providers.map((p) => (
                <option key={p.providerId} value={p.providerId}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="bk-service" className="block text-xs font-semibold text-[#475E5B]">
              Service
            </label>
            <input
              id="bk-service"
              type="text"
              value={service}
              onChange={(e) => setService(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#D4DFDC] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="bk-slot" className="block text-xs font-semibold text-[#475E5B]">
              Verified Feed Slot
            </label>
            {currentProvider?.availableSlots?.length ? (
              <select
                id="bk-slot"
                value={selectedSlot}
                onChange={(e) => setSelectedSlot(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] px-3 py-2 text-sm"
              >
                {currentProvider.availableSlots.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            ) : (
              <p className="mt-2 text-xs text-[#855207]">
                No live feed slots — call {currentProvider?.contactPhone}.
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
                className="rounded-xl bg-[#0F5C54] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B4640]"
              >
                Review Booking Details
              </button>
            ) : (
              <div className="rounded-2xl border border-[#E8CC99] bg-[#FDF5E6] p-4 text-xs">
                <p className="font-bold text-[#132624]">Final Booking Confirmation</p>
                <p className="mt-1 text-[#475E5B]">
                  Provider: <strong>{currentProvider.name}</strong> · Service: <strong>{service}</strong> · Slot: <strong>{selectedSlot}</strong> · Estimated Consultation Fee: <strong>{formatINR(1200)}</strong>
                </p>
                <p className="mt-1 text-[#855207]">
                  Terms: Free reschedule or cancellation up to 4 hours prior (synthetic demo policy).
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void confirmBooking()}
                    className="rounded-xl bg-[#0F5C54] px-4 py-2 font-semibold text-white"
                  >
                    Confirm & Submit Booking
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewOpen(false)}
                    className="rounded-xl border border-[#D4DFDC] bg-white px-3 py-2 font-semibold"
                  >
                    Back
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </Card>

      {/* Visit Schedule */}
      <Card>
        <h2 className="flex items-center gap-1.5 text-base font-bold text-[#132624]">
          <Calendar className="h-4 w-4 text-[#0F5C54]" aria-hidden="true" />
          Scheduled Visits
        </h2>
        <div className="mt-3 space-y-2.5">
          {bookings.map((b) => (
            <div
              key={b.bookingReference}
              className="flex flex-col gap-2 rounded-xl border border-[#E4ECEA] bg-[#FAF9F6] p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusChip label={b.bookingReference} tone="teal" />
                  <StatusChip
                    label={b.status}
                    tone={b.status === "confirmed" ? "sage" : "danger"}
                  />
                </div>
                <p className="mt-1 font-bold text-[#132624]">
                  {b.providerName} — {b.service}
                </p>
                <p className="text-[#475E5B]">
                  Slot: {b.slot} · Est. fee {formatINR(b.feeEstimate)} · Booked by {b.bookedBy} for {b.forPatient}
                </p>
              </div>
              {b.status === "confirmed" && (
                <button
                  type="button"
                  onClick={() => void cancelBooking(b.bookingReference)}
                  className="inline-flex items-center gap-1 self-start rounded-lg border border-[#E7B7B7] px-3 py-1.5 font-semibold text-[#8E2323]"
                >
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Cancel
                </button>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
