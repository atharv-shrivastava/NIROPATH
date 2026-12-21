"use client";

import React, { useEffect, useState } from "react";
import { Building2, CheckCircle2, FileSpreadsheet, MessageSquare } from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";
import { formatINR, formatShortDate } from "@/lib/format";
import { getStrings } from "@/lib/i18n";
import type { ProviderQuotationDraft } from "@/lib/store";
import type { BookingRecord, ProviderCard, ReconciliationReport } from "@/lib/types";
import { Card, SkeletonCard, StatusChip } from "@/components/ui/Primitives";

export default function ProviderPortalPage() {
  const { session } = useSession();
  const provStrings = getStrings(session?.language ?? "en").pages.partner;
  const [facility, setFacility] = useState<ProviderCard | null>(null);
  const [quotes, setQuotes] = useState<ProviderQuotationDraft[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [reconciliation, setReconciliation] = useState<ReconciliationReport | null>(null);
  const [loading, setLoading] = useState(true);

  const [newRoomCat, setNewRoomCat] = useState("Daycare Single Suite");
  const [replyText, setReplyText] = useState(
    "Standard disposable phaco cassette was billed separately as per facility tariff schedule v2.4."
  );
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/provider-portal");
        if (res.ok) {
          const data = (await res.json()) as {
            facility: ProviderCard;
            quotes: ProviderQuotationDraft[];
            bookings: BookingRecord[];
            reconciliation: ReconciliationReport;
          };
          setFacility(data.facility);
          setQuotes(data.quotes);
          setBookings(data.bookings);
          setReconciliation(data.reconciliation);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const reviseQuote = async () => {
    const res = await fetch("/api/provider-portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "revise_quote", roomCategory: newRoomCat }),
    });
    if (res.ok) {
      const data = (await res.json()) as { quotes: ProviderQuotationDraft[] };
      setQuotes(data.quotes);
      setNotice("Created new quotation version rather than modifying accepted quote silently.");
    }
  };

  const answerClarification = async () => {
    const res = await fetch("/api/provider-portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "answer_clarification",
        targetItemId: "inv-4",
        explanation: replyText,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { reconciliation: ReconciliationReport };
      setReconciliation(data.reconciliation);
      setNotice("Posted explanation to CareCost Guardian clarification inbox.");
    }
  };

  if (loading || !facility) return <SkeletonCard lines={6} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <StatusChip label={`${provStrings.patientPortal} · Active Role: ${session?.role}`} tone="sage" />
          <h1 className="mt-2 text-2xl font-bold text-[#132624]">
            {facility.name}
          </h1>
          <p className="mt-1 text-sm text-[#475E5B]">
            Scoped facility profile, tariff catalogue, versioned quotations, bookings, and CareCost Guardian clarification inbox. Provider subscription never influences patient ranking.
          </p>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#B2D3CE] bg-[#E6F2F0] px-4 py-2.5 text-xs font-semibold text-[#0B4640]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          {notice}
        </div>
      )}

      {/* Overview Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <span className="text-xs text-[#475E5B]">Confirmed Appointments</span>
          <p className="mt-1 text-2xl font-bold text-[#132624]">{bookings.length}</p>
        </Card>
        <Card>
          <span className="text-xs text-[#475E5B]">Quote Versions</span>
          <p className="mt-1 text-2xl font-bold text-[#0F5C54]">{quotes.length}</p>
        </Card>
        <Card>
          <span className="text-xs text-[#475E5B]">Open Clarifications</span>
          <p className="mt-1 text-2xl font-bold text-[#C8821A]">
            {reconciliation?.clarifications.length ?? 0}
          </p>
        </Card>
        <Card>
          <span className="text-xs text-[#475E5B]">Tariff Freshness</span>
          <p className="mt-1 text-sm font-bold text-[#132624]">
            {formatShortDate(facility.sourceUpdatedAt)}
          </p>
        </Card>
      </div>

      {/* Quotation Workspace (PRD 11.2: new version instead of silent edit) */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-base font-bold text-[#132624]">
            <FileSpreadsheet className="h-4 w-4 text-[#0F5C54]" aria-hidden="true" />
            Versioned Quotation Workspace
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newRoomCat}
              onChange={(e) => setNewRoomCat(e.target.value)}
              aria-label="Room category for revised quote"
              className="rounded-xl border border-[#D4DFDC] px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => void reviseQuote()}
              className="rounded-xl bg-[#0F5C54] px-3 py-1.5 text-xs font-semibold text-white"
            >
              Create New Quote Version
            </button>
          </div>
        </div>

        <div className="mt-3 space-y-2.5">
          {quotes.map((q) => (
            <div
              key={`${q.quoteId}-v${q.version}`}
              className="rounded-xl border border-[#E4ECEA] bg-[#FAF9F6] p-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#132624]">
                  {q.quoteId} · Version {q.version} ({q.status})
                </span>
                <span className="text-[#475E5B]">
                  Approver: {q.approver} · Valid until {q.validityDate}
                </span>
              </div>
              <p className="mt-1 text-[#475E5B]">
                Patient: {q.patientLabel} · Room: <strong>{q.roomCategory}</strong> · Total:{" "}
                <strong className="tabular-nums">
                  {formatINR(q.items.reduce((s, i) => s + i.amount, 0))}
                </strong>
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* Clarification Inbox & Facility Info */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <h2 className="flex items-center gap-1.5 text-base font-bold text-[#132624]">
            <MessageSquare className="h-4 w-4 text-[#C8821A]" aria-hidden="true" />
            Clarification Inbox
          </h2>
          <p className="mt-1 text-xs text-[#475E5B]">
            Respond to line item inv-4 (Disposable Phaco Cassette & Viscoelastic Consumables) with supporting detail:
          </p>
          <textarea
            rows={3}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            className="mt-2 w-full rounded-xl border border-[#D4DFDC] p-2.5 text-xs"
          />
          <button
            type="button"
            onClick={() => void answerClarification()}
            className="mt-2 rounded-xl bg-[#0F5C54] px-4 py-2 text-xs font-semibold text-white"
          >
            Submit Provider Explanation
          </button>
        </Card>

        <Card>
          <h2 className="flex items-center gap-1.5 text-base font-bold text-[#132624]">
            <Building2 className="h-4 w-4 text-[#0F5C54]" aria-hidden="true" />
            Facility Profile & Scope Guardrails
          </h2>
          <p className="mt-2 text-xs text-[#475E5B]">
            Address: {facility.address} · Phone: {facility.contactPhone}
          </p>
          <p className="mt-1 text-xs text-[#475E5B]">
            Specialties: {facility.specialties.join(", ")}
          </p>
          <p className="mt-2 rounded-xl bg-[#EDF2EF] p-2.5 text-xs text-[#354E47]">
            Least-privilege rule: Provider staff see only records linked to assigned quotations, bookings, and clarification episodes.
          </p>
        </Card>
      </div>
    </div>
  );
}
