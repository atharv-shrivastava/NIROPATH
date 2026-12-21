"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  Printer,
  QrCode,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { DataVisualizationCard, MetricCard } from "@/components/clinical-futurism/DesignSystem";
import { StatusChip } from "@/components/ui/Primitives";
import type {
  ShareAccessDuration,
  ShareCategory,
  ShareHistoryRangePreset,
  ShareSessionPublicSummary,
} from "@/lib/sharing/share-store";

const RANGE_OPTIONS: Array<{ value: ShareHistoryRangePreset; label: string }> = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "6m", label: "Last 6 months" },
  { value: "1y", label: "Last 1 year" },
  { value: "3y", label: "Last 3 years" },
  { value: "custom", label: "Custom range" },
  { value: "all", label: "All available history" },
];

const DURATION_OPTIONS: Array<{ value: ShareAccessDuration; label: string }> = [
  { value: "15m", label: "15 minutes" },
  { value: "30m", label: "30 minutes" },
  { value: "1h", label: "1 hour" },
  { value: "6h", label: "6 hours" },
  { value: "24h", label: "24 hours" },
];

const CATEGORY_OPTIONS: Array<{ value: ShareCategory; label: string }> = [
  { value: "medical_reports", label: "All Medical Reports" },
  { value: "blood_tests", label: "Blood Tests" },
  { value: "diagnostic_reports", label: "Diagnostic Reports" },
  { value: "prescriptions", label: "Prescriptions" },
  { value: "documented_diagnoses", label: "Documented Diagnoses" },
  { value: "discharge_summaries", label: "Discharge Summaries" },
  { value: "medication_history", label: "Medication History" },
  { value: "recorded_allergies", label: "Recorded Allergies" },
  { value: "procedures", label: "Procedures" },
  { value: "care_journey", label: "Care Journey" },
  { value: "report_comparisons", label: "Previous Report Comparisons" },
];

interface CreatedSharePayload {
  session: ShareSessionPublicSummary;
  shareToken: string;
  accessPin: string;
  shareUrl: string;
  qrSvg: string;
}

export default function ShareHistoryPage() {
  const [rangePreset, setRangePreset] = useState<ShareHistoryRangePreset>("1y");
  const [customFrom, setCustomFrom] = useState("2025-01-01");
  const [customTo, setCustomTo] = useState("2026-12-31");
  const [duration, setDuration] = useState<ShareAccessDuration>("30m");
  const [categories, setCategories] = useState<ShareCategory[]>([
    "medical_reports",
    "blood_tests",
    "prescriptions",
    "report_comparisons",
  ]);
  const [recipientLabel, setRecipientLabel] = useState("");
  const [allowDownloadPrint, setAllowDownloadPrint] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [created, setCreated] = useState<CreatedSharePayload | null>(null);
  const [sessions, setSessions] = useState<ShareSessionPublicSummary[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadSessions = useCallback(async () => {
    try {
      const res = await fetch("/api/medical-shares", { cache: "no-store" });
      if (res.ok) {
        const d = (await res.json()) as { sessions: ShareSessionPublicSummary[] };
        setSessions(d.sessions);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetch("/api/medical-shares", { cache: "no-store" })
      .then(async (res) =>
        res.ok
          ? ((await res.json()) as { sessions: ShareSessionPublicSummary[] })
          : null
      )
      .then((d) => {
        if (active && d) setSessions(d.sessions);
      })
      .catch(() => {
        // ignore initial fetch error
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!created) return;
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [created]);

  const toggleCategory = (cat: ShareCategory) => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleGenerate = async () => {
    setError(null);
    setNotice(null);
    if (categories.length === 0) {
      setError("Select at least one record category to share.");
      return;
    }
    if (!consentChecked) {
      setError("Please review and confirm your sharing consent before generating the QR code.");
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch("/api/medical-shares", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          historyRangePreset: rangePreset,
          customFrom: rangePreset === "custom" ? customFrom : undefined,
          customTo: rangePreset === "custom" ? customTo : undefined,
          categories,
          accessDuration: duration,
          recipientLabel: recipientLabel.trim() || undefined,
          allowDownloadPrint,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Could not create QR sharing session.");
        return;
      }
      setCreated(data as CreatedSharePayload);
      setNotice("Temporary QR code generated! Share the 6-digit PIN separately with your doctor.");
      await loadSessions();
    } finally {
      setGenerating(false);
    }
  };

  const handleRevoke = async (shareId: string) => {
    const res = await fetch(`/api/medical-shares/${encodeURIComponent(shareId)}/revoke`, {
      method: "POST",
    });
    if (res.ok) {
      setNotice("Sharing session immediately revoked. Any open doctor link is now blocked.");
      if (created?.session.shareId === shareId) setCreated(null);
      await loadSessions();
    }
  };

  const downloadQrSvg = () => {
    if (!created) return;
    const blob = new Blob([created.qrSvg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `niropath-share-${created.session.shareId}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyShareUrl = async () => {
    if (!created) return;
    await navigator.clipboard.writeText(created.shareUrl).catch(() => {});
    setNotice("Secure sharing link copied. Remember to share the 6-digit PIN verbally, NOT in the URL.");
  };

  const remainingSec = created
    ? Math.max(0, Math.floor((new Date(created.session.expiresAt).getTime() - nowMs) / 1000))
    : 0;
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0B5F5B]">
            NIROPATH · Temporary Doctor Access
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--np-text)] sm:text-3xl">
            Share Medical History (QR Code)
          </h1>
          <p className="mt-1 text-sm text-[var(--np-text-muted)]">
            Doctors scan with any smartphone camera — no NIROPATH app installation required. Access is read-only, PIN-protected, time-limited, and revocable.
          </p>
        </div>
        <Link
          href="/records"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#59777B] bg-white px-4 py-2 text-xs font-bold text-[#082F35] hover:bg-[#E3F5F3]"
        >
          Upload / Scan Reports
        </Link>
      </div>

      {notice && (
        <div role="status" className="flex items-center gap-2 rounded-2xl border border-[#4E8F8A] bg-[#E3F5F3] px-4 py-3 text-xs font-semibold text-[#064A45]">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-2xl border border-[#B8505B] bg-[#FDEDEF] px-4 py-3 text-xs font-semibold text-[#8C1F2A]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: 5-Step Sharing Wizard */}
        <div className="space-y-4 lg:col-span-7">
          <DataVisualizationCard
            title="Step 1 — Select Medical History Period"
            subtitle="Independent from how long the QR link stays active."
          >
            <div className="flex flex-wrap gap-2">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRangePreset(opt.value)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    rangePreset === opt.value
                      ? "border-[#0B5F5B] bg-[#0B5F5B] text-white"
                      : "border-[#59777B] bg-white text-[#082F35] hover:bg-[#E3F5F3]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {rangePreset === "custom" && (
              <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                <label className="block font-semibold text-[var(--np-text-muted)]">
                  From Date
                  <input
                    type="date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#59777B] bg-white px-3 py-2 text-[#082F35]"
                  />
                </label>
                <label className="block font-semibold text-[var(--np-text-muted)]">
                  To Date
                  <input
                    type="date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#59777B] bg-white px-3 py-2 text-[#082F35]"
                  />
                </label>
              </div>
            )}
          </DataVisualizationCard>

          <DataVisualizationCard
            title="Step 2 — Select Categories to Share"
            subtitle="Doctors can ONLY view records inside the selected period and categories."
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {CATEGORY_OPTIONS.map((opt) => {
                const checked = categories.includes(opt.value);
                return (
                  <label
                    key={opt.value}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      checked
                        ? "border-[#0B5F5B] bg-[#E3F5F3] text-[#064A45]"
                        : "border-[#8FA8AB] bg-white text-[#082F35]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCategory(opt.value)}
                      className="h-4 w-4 accent-[#0B5F5B]"
                    />
                    {opt.label}
                  </label>
                );
              })}
            </div>
          </DataVisualizationCard>

          <DataVisualizationCard
            title="Step 3 & 4 — Access Duration & Consent Review"
            subtitle="Configure session expiry separately from historical record dates."
          >
            <div className="space-y-4 text-xs">
              <div>
                <p className="mb-1.5 font-bold text-[var(--np-text)]">QR Session Access Duration</p>
                <div className="flex flex-wrap gap-2">
                  {DURATION_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDuration(opt.value)}
                      className={`rounded-xl border px-3 py-1.5 font-bold transition ${
                        duration === opt.value
                          ? "border-[#0B5F5B] bg-[#0B5F5B] text-white"
                          : "border-[#59777B] bg-white text-[#082F35] hover:bg-[#E3F5F3]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block font-semibold text-[var(--np-text-muted)]">
                Intended Recipient (optional label for audit log)
                <input
                  type="text"
                  value={recipientLabel}
                  onChange={(e) => setRecipientLabel(e.target.value)}
                  placeholder="e.g., Dr. Verma — Cardiology OPD"
                  className="mt-1 w-full rounded-xl border border-[#59777B] bg-white px-3 py-2 text-sm text-[#082F35]"
                />
              </label>

              <label className="flex cursor-pointer items-center gap-2 font-semibold text-[var(--np-text)]">
                <input
                  type="checkbox"
                  checked={allowDownloadPrint}
                  onChange={(e) => setAllowDownloadPrint(e.target.checked)}
                  className="h-4 w-4 accent-[#0B5F5B]"
                />
                Allow visiting doctor to print/download authorized report summaries
              </label>

              <label className="flex cursor-pointer items-start gap-2 rounded-2xl border border-[#B27A27] bg-[#FDF4E3] p-3 font-semibold text-[#7A4605]">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#0B5F5B]"
                />
                <span>
                  I explicitly authorize temporary read-only browser access to the selected date range ({rangePreset}) and {categories.length} category(s) for {duration}. No patient data is embedded inside the QR image.
                </span>
              </label>

              <button
                type="button"
                disabled={generating}
                onClick={() => void handleGenerate()}
                className="cf-gradient-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold"
              >
                <QrCode className="h-4 w-4" aria-hidden="true" />
                {generating ? "Generating Secure QR…" : "Step 5 — Generate Temporary QR Code"}
              </button>
            </div>
          </DataVisualizationCard>
        </div>

        {/* Right: Generated QR Display & One-Time PIN */}
        <div className="space-y-4 lg:col-span-5">
          {created ? (
            <DataVisualizationCard
              title="Active QR Sharing Session"
              subtitle={`Expires in ${mins}m ${secs.toString().padStart(2, "0")}s`}
              badge={<StatusChip label={`${created.session.includedDocCount} docs included`} tone="teal" />}
            >
              <div className="flex flex-col items-center gap-4">
                <div
                  className="rounded-2xl border-2 border-[#082F35] bg-white p-3 shadow-md"
                  dangerouslySetInnerHTML={{ __html: created.qrSvg }}
                />

                <div className="w-full rounded-2xl border-2 border-[#B27A27] bg-[#FDF4E3] p-3 text-center">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A4605]">
                    Separate One-Time Access PIN (NOT inside QR)
                  </p>
                  <p className="mt-1 font-mono text-3xl font-extrabold tracking-[0.35em] text-[#082F35]">
                    {created.accessPin}
                  </p>
                  <p className="mt-1 text-[11px] text-[#7A4605]">
                    Share this PIN verbally with the doctor. Possession of the QR alone cannot open records.
                  </p>
                </div>

                <div className="grid w-full grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={downloadQrSvg}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#59777B] bg-white px-3 py-2 font-bold text-[#082F35] hover:bg-[#E3F5F3]"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download QR
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#59777B] bg-white px-3 py-2 font-bold text-[#082F35] hover:bg-[#E3F5F3]"
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    Print QR
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyShareUrl()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#59777B] bg-white px-3 py-2 font-bold text-[#082F35] hover:bg-[#E3F5F3]"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy Link
                  </button>
                  <Link
                    href={`/shared-records/${created.shareToken}`}
                    target="_blank"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0B5F5B] bg-[#E3F5F3] px-3 py-2 font-bold text-[#064A45] hover:opacity-90"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    Doctor View
                  </Link>
                </div>

                <button
                  type="button"
                  onClick={() => void handleRevoke(created.session.shareId)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#B8505B] bg-[#FDEDEF] px-4 py-2 text-xs font-bold text-[#8C1F2A]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Revoke Access Immediately
                </button>
              </div>
            </DataVisualizationCard>
          ) : (
            <DataVisualizationCard
              title="Security Architecture"
              subtitle="Zero patient data is stored in the QR image itself."
            >
              <ul className="space-y-2.5 text-xs text-[var(--np-text-muted)]">
                <li className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0B5F5B]" aria-hidden="true" />
                  <span><strong>Opaque 256-bit token:</strong> Only its SHA-256 hash is stored server-side.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#0B5F5B]" aria-hidden="true" />
                  <span><strong>Independent expiry:</strong> Share 3 years of labs for just 15–30 minutes.</span>
                </li>
                <li className="flex items-start gap-2">
                  <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-[#0B5F5B]" aria-hidden="true" />
                  <span><strong>Separate PIN verification:</strong> Attempt-limited (5 tries → 15-min lockout).</span>
                </li>
              </ul>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <MetricCard accent="teal" label="Active Shares" value={String(sessions.filter((s) => s.status === "active").length)} />
                <MetricCard accent="sky" label="Total Sessions" value={String(sessions.length)} />
              </div>
            </DataVisualizationCard>
          )}
        </div>
      </div>

      {/* Who Viewed My Medical History? Audit Log */}
      <DataVisualizationCard
        title="Who Viewed My Medical History?"
        subtitle="Audit trail of QR creations, PIN verifications, document views, and revocations."
      >
        {sessions.length === 0 ? (
          <p className="text-xs text-[var(--np-text-muted)]">No sharing sessions created yet.</p>
        ) : (
          <div className="space-y-3">
            {sessions.map((s) => (
              <div key={s.shareId} className="rounded-2xl border border-[#8FA8AB] bg-white p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#082F35]">{s.shareId}</span>
                    <StatusChip
                      label={s.status}
                      tone={s.status === "active" ? "teal" : s.status === "revoked" ? "danger" : "amber"}
                    />
                    <span className="text-[#365257]">
                      Range: {s.fromDate} → {s.toDate} ({s.includedDocCount} docs)
                    </span>
                  </div>
                  {s.status === "active" && (
                    <button
                      type="button"
                      onClick={() => void handleRevoke(s.shareId)}
                      className="rounded-lg border border-[#B8505B] bg-[#FDEDEF] px-2.5 py-1 font-bold text-[#8C1F2A]"
                    >
                      Revoke
                    </button>
                  )}
                </div>
                <ul className="mt-2 space-y-1 border-t border-[#D5E3E3] pt-2 text-[11px] text-[#365257]">
                  {s.auditEvents.slice(0, 6).map((ev) => (
                    <li key={ev.eventId}>
                      <strong>{new Date(ev.timestamp).toLocaleString("en-IN")}</strong> ·{" "}
                      <span className="uppercase">{ev.eventType}</span> ({ev.outcome}) — {ev.actorLabel}: {ev.note}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </DataVisualizationCard>
    </div>
  );
}
