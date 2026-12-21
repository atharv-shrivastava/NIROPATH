"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, FileWarning, Moon, Send, ShieldAlert, Sun } from "lucide-react";
import { MetricCard } from "@/components/clinical-futurism/DesignSystem";
import { QuoteBillCompare3D } from "@/components/three/QuoteBillCompare3D";
import { trackEvent } from "@/lib/analytics-client";
import { useSession } from "@/components/providers/SessionProvider";
import { formatINR, formatShortDate } from "@/lib/format";
import { getStrings } from "@/lib/i18n";
import type { LineItemRecord, ReconciliationClassification, ReconciliationReport } from "@/lib/types";
import { SkeletonCard, StatusChip, type ChipTone } from "@/components/ui/Primitives";

function classificationMeta(c: ReconciliationClassification): { wording: string; tone: ChipTone } {
  switch (c) {
    case "Matched":
      return { wording: "Matches quotation.", tone: "teal" };
    case "Changed amount/quantity":
      return { wording: "Amount or quantity changed; explanation may be needed.", tone: "amber" };
    case "Additional item":
      return { wording: "New line item; review inclusion and supporting detail.", tone: "amber" };
    case "Missing expected item":
      return { wording: "Quoted item not found on final bill.", tone: "sage" };
    case "Arithmetic issue":
      return { wording: "Calculation needs verification.", tone: "danger" };
    case "Unclear mapping":
      return { wording: "Unable to match confidently; manual review.", tone: "amber" };
    case "Explained difference":
      return { wording: "Provider explanation received; review response.", tone: "teal" };
    case "Unresolved":
      return { wording: "Awaiting clarification.", tone: "amber" };
  }
}

export default function GuardianPage() {
  const { session } = useSession();
  const t = getStrings(session?.language ?? "en").pages.guardian;
  const [report, setReport] = useState<ReconciliationReport | null>(null);
  const [invoiceItems, setInvoiceItems] = useState<LineItemRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [darkPanel, setDarkPanel] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRate, setEditRate] = useState<number>(0);
  const [editQty, setEditQty] = useState<number>(1);
  const [editAmount, setEditAmount] = useState<number>(0);

  const [draftMessage, setDraftMessage] = useState(
    "Dear NetraJyoti Billing Desk, please clarify: (1) Monofocal IOL rate increased from ₹7,500 to ₹9,200, (2) Disposable Phaco Cassette & Viscoelastic Consumables (₹3,570) added outside initial package quote, and (3) Post-Op Eye Drops Kit math shows 2 × ₹450 + ₹45 tax = ₹945 vs ₹1,095 billed."
  );
  const [selectedClarifyIds] = useState<string[]>(["inv-2", "inv-4", "inv-5"]);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/guardian");
        if (res.ok) {
          const data = (await res.json()) as {
            reconciliation: ReconciliationReport;
            invoiceItems: LineItemRecord[];
          };
          setReport(data.reconciliation);
          setInvoiceItems(data.invoiceItems);
          void trackEvent({ name: "reconciliation_created", route: "/guardian" });
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const saveOcrCorrection = async (itemId: string) => {
    const res = await fetch("/api/guardian", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_invoice_item",
        itemId,
        patch: { quantity: editQty, rate: editRate, amount: editAmount },
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        reconciliation: ReconciliationReport;
        invoiceItems: LineItemRecord[];
      };
      setReport(data.reconciliation);
      setInvoiceItems(data.invoiceItems);
      setEditingId(null);
      setStatusNotice("OCR correction saved and backend deterministic totals recalculated.");
    }
  };

  const sendClarification = async () => {
    const res = await fetch("/api/guardian", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "send_clarification",
        clarification: { itemIds: selectedClarifyIds, messageText: draftMessage },
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        reconciliation: ReconciliationReport;
        clarification: { clarificationId: string; receiptId: string };
      };
      setReport(data.reconciliation);
      setStatusNotice(
        `Clarification ${data.clarification.clarificationId} sent (Receipt: ${data.clarification.receiptId}).`
      );
      void trackEvent({
        name: "clarification_sent",
        route: "/guardian",
        meta: { count: selectedClarifyIds.length },
      });
    }
  };

  const simulateProviderResponse = async () => {
    const res = await fetch("/api/guardian", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "provider_respond",
        providerResponse: {
          targetItemId: "inv-2",
          explanation:
            "Patient opted for upgraded Alcon AcrySof Hydrophobic IOL (+₹1,700 differential) recorded in signed OT consent sheet.",
          attachmentName: "ior_lot_consent_signed.pdf",
        },
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { reconciliation: ReconciliationReport };
      setReport(data.reconciliation);
      setStatusNotice("Provider response logged with actor, timestamp, and attachment.");
    }
  };

  const closeCase = async (resolution: "resolved" | "escalated") => {
    const res = await fetch("/api/guardian", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "close_case", resolution }),
    });
    if (res.ok) {
      const data = (await res.json()) as { reconciliation: ReconciliationReport };
      setReport(data.reconciliation);
      setStatusNotice(
        resolution === "resolved"
          ? "Case marked resolved."
          : "Case escalated to human support review."
      );
    }
  };

  if (loading || !report) return <SkeletonCard lines={6} />;

  const matchedCount = report.lineMatches.filter(
    (m) => m.classification === "Matched" || m.classification === "Explained difference"
  ).length;
  const diffCount = report.lineMatches.length - matchedCount;
  const varianceRatio =
    report.quotedTotal > 0 ? Math.abs(report.variance) / report.quotedTotal : 0;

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
        {/* Header */}
        <div className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-end sm:justify-between" style={{ borderColor: darkPanel ? "rgba(101,214,204,0.16)" : "#D5E3E3" }}>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip
                label="CareCost Guardian · Reconciliation Engine"
                tone="teal"
                icon={<ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />}
              />
              <StatusChip label={`Review State: ${report.reviewState.replace("_", " ")}`} tone="amber" />
            </div>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">{t.title}</h1>
            <p className={`mt-1 text-sm ${mutedText}`}>
              {t.subtitle} ({report.quoteId}, {report.quoteVersion} vs {report.invoiceFileName})
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDarkPanel((v) => !v)}
            aria-label={darkPanel ? "Switch Guardian to light theme" : "Switch Guardian to dark theme"}
            className={`inline-flex items-center gap-1.5 self-start rounded-xl border px-3 py-2 text-xs font-semibold ${subCard}`}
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

        {statusNotice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-[#42C9BA]/40 bg-[#42C9BA]/15 px-4 py-2.5 text-xs font-semibold text-[#65D6CC]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {statusNotice}
          </div>
        )}

        {/* 1. 3D Quotation vs Final Invoice Comparison + Deterministic KPIs */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-3xl border border-[#42C9BA]/25 bg-[#082F35]/90 p-2">
              <QuoteBillCompare3D
                varianceRatio={varianceRatio}
                matchedCount={matchedCount}
                diffCount={diffCount}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-7">
            <MetricCard
              dark={darkPanel}
              accent="sky"
              label="Quoted Total"
              value={formatINR(report.quotedTotal)}
              sublabel={report.quoteId}
            />
            <MetricCard
              dark={darkPanel}
              accent="aqua"
              label="Final Invoice"
              value={formatINR(report.invoiceTotal)}
              sublabel={report.invoiceFileName}
            />
            <MetricCard
              dark={darkPanel}
              accent="amber"
              label="Total Variance"
              value={`+${formatINR(report.variance)}`}
              delta={`${report.variancePercentage}%`}
              sublabel="Neutral review"
            />
            <MetricCard
              dark={darkPanel}
              accent="teal"
              label="Matched"
              value={formatINR(report.matchedAmount)}
              sublabel={`${matchedCount} items aligned`}
            />
            <MetricCard
              dark={darkPanel}
              accent="sky"
              label="New Additions"
              value={formatINR(report.additionsAmount)}
              sublabel="Not on quote"
            />
            <MetricCard
              dark={darkPanel}
              accent="danger"
              label="Needs Review"
              value={formatINR(report.unresolvedAmount)}
              sublabel={`${diffCount} flagged items`}
            />
          </div>
        </div>

        {/* 2. Line-by-Line Match & Editable OCR */}
        <div className={`rounded-3xl border p-5 ${subCard}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">Line-by-Line Match & OCR Verification</h2>
            <span className={`text-xs ${mutedText}`}>
              Click &ldquo;Edit OCR&rdquo; on any invoice row to fix extracted quantity, rate, or total
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {report.lineMatches.map((m) => {
              const meta = classificationMeta(m.classification);
              const inv = m.invoiceItem
                ? invoiceItems.find((x) => x.id === m.invoiceItem?.id) ?? m.invoiceItem
                : undefined;
              const isEditing = Boolean(inv && editingId === inv.id);

              return (
                <div
                  key={m.matchId}
                  className={`rounded-2xl border p-3.5 text-xs ${
                    darkPanel
                      ? "border-[#42C9BA]/16 bg-[#20343A]/60"
                      : "border-[#D5E3E3] bg-[#F7FAFA]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusChip label={m.classification} tone={meta.tone} />
                      <span className={`font-medium ${mutedText}`}>{meta.wording}</span>
                    </div>
                    <span className="tabular-nums text-sm font-bold text-[#65D6CC]">
                      Variance: {m.varianceAmount >= 0 ? "+" : ""}
                      {formatINR(m.varianceAmount)}
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div
                      className={`rounded-xl border p-2.5 ${
                        darkPanel ? "border-white/10 bg-[#10191D]/70" : "border-[#E7EEEE] bg-white"
                      }`}
                    >
                      <span className="text-[11px] font-bold uppercase text-[#63B7DC]">
                        Earlier Quotation
                      </span>
                      {m.quoteItem ? (
                        <p className="mt-1 text-xs">
                          <strong>{m.quoteItem.description}</strong> · {m.quoteItem.quantity} ×{" "}
                          {formatINR(m.quoteItem.rate)} ={" "}
                          <strong className="tabular-nums">{formatINR(m.quoteItem.amount)}</strong>
                        </p>
                      ) : (
                        <p className={`mt-1 italic ${mutedText}`}>Not present in earlier quote</p>
                      )}
                    </div>

                    <div
                      className={`rounded-xl border p-2.5 ${
                        darkPanel ? "border-white/10 bg-[#10191D]/70" : "border-[#E7EEEE] bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase text-[#42C9BA]">
                          Final Invoice {inv?.confidence ? `(OCR ${Math.round(inv.confidence * 100)}%)` : ""}
                        </span>
                        {inv && !isEditing && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(inv.id);
                              setEditQty(inv.quantity);
                              setEditRate(inv.rate);
                              setEditAmount(inv.amount);
                            }}
                            className="font-bold text-[#42C9BA] hover:underline"
                          >
                            Edit OCR
                          </button>
                        )}
                      </div>

                      {inv ? (
                        isEditing ? (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <label className="text-[11px]">
                              Qty:
                              <input
                                type="number"
                                value={editQty}
                                onChange={(e) => setEditQty(Number(e.target.value))}
                                className="ml-1 w-14 rounded border border-[#42C9BA]/40 bg-[#18262B] px-1.5 py-0.5 text-white"
                              />
                            </label>
                            <label className="text-[11px]">
                              Rate:
                              <input
                                type="number"
                                value={editRate}
                                onChange={(e) => setEditRate(Number(e.target.value))}
                                className="ml-1 w-20 rounded border border-[#42C9BA]/40 bg-[#18262B] px-1.5 py-0.5 text-white"
                              />
                            </label>
                            <label className="text-[11px]">
                              Amount:
                              <input
                                type="number"
                                value={editAmount}
                                onChange={(e) => setEditAmount(Number(e.target.value))}
                                className="ml-1 w-24 rounded border border-[#42C9BA]/40 bg-[#18262B] px-1.5 py-0.5 text-white"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => void saveOcrCorrection(inv.id)}
                              className="rounded-lg bg-[#23AFA5] px-2.5 py-1 font-semibold text-white"
                            >
                              Save & Recalculate
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-lg border border-white/20 px-2 py-1"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <p className="mt-1 text-xs">
                            <strong>{inv.description}</strong> · {inv.quantity} × {formatINR(inv.rate)} + tax{" "}
                            {formatINR(inv.tax)} ={" "}
                            <strong className="tabular-nums">{formatINR(inv.amount)}</strong>
                          </p>
                        )
                      ) : (
                        <p className={`mt-1 italic ${mutedText}`}>Not billed on final invoice</p>
                      )}
                    </div>
                  </div>

                  <p className={`mt-2 text-[11px] ${mutedText}`}>{m.note}</p>

                  {m.providerExplanation && (
                    <div className="mt-2 rounded-xl border border-[#42C9BA]/35 bg-[#42C9BA]/12 p-2.5 text-xs text-[#65D6CC]">
                      <strong>
                        Provider Response ({m.providerExplanation.actor} · {formatShortDate(m.providerExplanation.timestamp)}):
                      </strong>{" "}
                      {m.providerExplanation.explanation}
                      {m.providerExplanation.attachmentName && (
                        <span className="ml-2 underline">Attachment: {m.providerExplanation.attachmentName}</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 3. Clarify, Provider Response & Close Workflow */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className={`rounded-3xl border p-5 lg:col-span-7 ${subCard}`}>
            <h2 className="flex items-center gap-1.5 text-base font-bold">
              <FileWarning className="h-4 w-4 text-[#F0B44B]" aria-hidden="true" />
              Draft & Send Neutral Clarification Request
            </h2>
            <p className={`mt-1 text-xs ${mutedText}`}>
              Edit the draft below before explicitly sending to {report.providerName}.
            </p>
            <textarea
              rows={4}
              value={draftMessage}
              onChange={(e) => setDraftMessage(e.target.value)}
              aria-label="Clarification request draft message"
              className={`mt-2.5 w-full rounded-xl border p-3 text-xs ${
                darkPanel
                  ? "border-[#42C9BA]/25 bg-[#10191D] text-[#EFF7F7]"
                  : "border-[#D5E3E3] bg-[#F7FAFA] text-[#082F35]"
              }`}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void sendClarification()}
                className="cf-gradient-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Send Clarification Request
              </button>
              <button
                type="button"
                onClick={() => void simulateProviderResponse()}
                className="rounded-xl border border-[#42C9BA] px-3 py-2 text-xs font-semibold text-[#42C9BA] hover:bg-[#42C9BA]/15"
              >
                Simulate Provider Reply (Demo)
              </button>
              <button
                type="button"
                onClick={() => void closeCase("resolved")}
                className="rounded-xl border border-white/20 px-3 py-2 text-xs font-semibold hover:bg-white/10"
              >
                Mark Resolved
              </button>
              <button
                type="button"
                onClick={() => void closeCase("escalated")}
                className="rounded-xl border border-[#E06C76]/50 bg-[#E06C76]/15 px-3 py-2 text-xs font-semibold text-[#F06E79]"
              >
                Escalate to Human Support
              </button>
            </div>
          </div>

          <div className={`rounded-3xl border p-5 lg:col-span-5 ${subCard}`}>
            <h2 className="text-base font-bold">Clarification Receipts & Audit Timeline</h2>
            {report.clarifications.length > 0 && (
              <div className="mt-2.5 space-y-2">
                {report.clarifications.map((c) => (
                  <div key={c.clarificationId} className="rounded-xl border border-[#42C9BA]/35 bg-[#42C9BA]/12 p-2.5 text-xs">
                    <p className="font-bold text-[#65D6CC]">
                      {c.clarificationId} · Receipt {c.receiptId} · {c.status}
                    </p>
                    <p className="mt-0.5 opacity-85">By {c.createdBy}</p>
                  </div>
                ))}
              </div>
            )}
            <ul className={`mt-3 max-h-48 space-y-1.5 overflow-y-auto text-xs ${mutedText}`}>
              {report.timeline.map((item, idx) => (
                <li
                  key={idx}
                  className={`rounded-lg px-2.5 py-1.5 ${
                    darkPanel ? "bg-[#10191D]/70" : "bg-[#F7FAFA]"
                  }`}
                >
                  <strong className={darkPanel ? "text-white" : "text-[#082F35]"}>
                    {item.actor}:
                  </strong>{" "}
                  {item.event}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
