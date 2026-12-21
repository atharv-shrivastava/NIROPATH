"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  Clock,
  FileText,
  Lock,
  Orbit,
  Printer,
  ShieldCheck,
} from "lucide-react";
import type {
  ReportComparisonResult,
  ReportSummaryResult,
  SyntheticMedicalReport,
} from "@/lib/intelligence/medical-reports";

interface LandingMeta {
  valid: boolean;
  status: "active" | "expired" | "revoked" | "not_found";
  fromDate?: string;
  toDate?: string;
  expiresAt?: string;
  categories?: string[];
  includedDocCount?: number;
  recipientLabel?: string;
  allowDownloadPrint?: boolean;
  locked?: boolean;
  remainingAttempts?: number;
}

interface SharedRecordsPayload {
  shareId: string;
  patientOverview: {
    displayName: string;
    ageLabel?: string;
    fromDate: string;
    toDate: string;
    expiresAt: string;
    categories: string[];
    allowDownloadPrint: boolean;
    completenessNotice: string;
  };
  reports: Array<SyntheticMedicalReport & { summary: ReportSummaryResult }>;
  comparisons: ReportComparisonResult[];
  careJourneySummary?: {
    treatmentService: string;
    status: string;
    milestones: { title: string; type: string; targetDate: string; status: string }[];
  };
  aiNotice: string;
}

function DoctorSharedRecordsInner() {
  const params = useParams<{ shareToken: string }>();
  const shareToken = params.shareToken;

  const [meta, setMeta] = useState<LandingMeta | null>(null);
  const [pin, setPin] = useState("");
  const [clinicianLabel, setClinicianLabel] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [records, setRecords] = useState<SharedRecordsPayload | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch(`/api/shared-records/${encodeURIComponent(shareToken)}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as LandingMeta;
        setMeta(data);
        if (data.valid) {
          // If doctor already has a valid redeemed cookie in this tab, try loading directly
          const recRes = await fetch(
            `/api/shared-records/${encodeURIComponent(shareToken)}?view=records`,
            { cache: "no-store" }
          );
          if (recRes.ok) {
            const recData = (await recRes.json()) as SharedRecordsPayload & { ok: boolean };
            if (recData.ok) setRecords(recData);
          }
        }
      } catch {
        setError("Unable to verify this sharing link right now.");
      }
    })();
  }, [shareToken]);

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(pin.trim())) {
      setError("Please enter the 6-digit access PIN shared by the patient.");
      return;
    }
    setVerifying(true);
    try {
      const res = await fetch(`/api/shared-records/${encodeURIComponent(shareToken)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pin: pin.trim(),
          clinicianLabel: clinicianLabel.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "Invalid PIN.");
        return;
      }

      const recRes = await fetch(
        `/api/shared-records/${encodeURIComponent(shareToken)}?view=records`,
        { cache: "no-store" }
      );
      const recData = (await recRes.json()) as SharedRecordsPayload & { ok: boolean; error?: string };
      if (!recRes.ok || !recData.ok) {
        setError(recData.error || "Unable to load authorized medical history.");
        return;
      }
      setRecords(recData);
      setPin("");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F8F8] px-4 py-6 text-[#082F35] sm:px-6">
      <div className="mx-auto max-w-4xl space-y-5">
        {/* Minimal Standalone Header — No App Install Required */}
        <header className="cf-chamber flex flex-wrap items-center justify-between gap-3 rounded-3xl px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#23AFA5] text-[#082F35]">
              <Orbit className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-base font-extrabold tracking-tight">NIROPATH · Shared Medical History</h1>
              <p className="text-xs text-[#CFE5E3]">
                Browser-only, read-only temporary access · No app installation required
              </p>
            </div>
          </div>
          {records?.patientOverview.allowDownloadPrint && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#65D6CC]/80 bg-[#0B3C42] px-3 py-1.5 text-xs font-bold text-white"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print
            </button>
          )}
        </header>

        {!meta ? (
          <div className="rounded-3xl border border-[#8FA8AB] bg-white p-8 text-center text-sm">
            Verifying temporary sharing authorization…
          </div>
        ) : !meta.valid ? (
          <div className="rounded-3xl border border-[#B8505B] bg-[#FDEDEF] p-6 text-center text-[#8C1F2A]">
            <AlertTriangle className="mx-auto h-8 w-8" aria-hidden="true" />
            <h2 className="mt-2 text-lg font-extrabold">Access Unavailable ({meta.status})</h2>
            <p className="mt-1 text-xs">
              {meta.status === "revoked"
                ? "The patient has immediately revoked this sharing link."
                : meta.status === "expired"
                ? "This temporary sharing session has expired."
                : "This sharing link is invalid or does not exist."}
            </p>
          </div>
        ) : !records ? (
          /* PIN Verification Gate (Zero PHI exposed prior to verification) */
          <form
            onSubmit={handleVerifyPin}
            className="mx-auto max-w-md space-y-4 rounded-3xl border border-[#8FA8AB] bg-white p-6 shadow-sm"
          >
            <div className="flex items-center gap-2 text-[#0B5F5B]">
              <Lock className="h-5 w-5" aria-hidden="true" />
              <h2 className="text-lg font-extrabold text-[#082F35]">Doctor Verification Required</h2>
            </div>
            <p className="text-xs text-[#365257]">
              Authorized history period: <strong>{meta.fromDate}</strong> to <strong>{meta.toDate}</strong> ({meta.includedDocCount} document(s)). Enter the 6-digit PIN provided verbally by the patient.
            </p>
            <label className="block text-xs font-bold text-[#365257]">
              6-Digit Patient Access PIN
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="••••••"
                className="mt-1 w-full rounded-xl border border-[#59777B] bg-[#F7FAFA] px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.4em] text-[#082F35]"
              />
            </label>
            <label className="block text-xs font-bold text-[#365257]">
              Your Name / Department (for patient&apos;s audit log)
              <input
                type="text"
                value={clinicianLabel}
                onChange={(e) => setClinicianLabel(e.target.value)}
                placeholder="e.g., Dr. Mehta — Internal Medicine"
                className="mt-1 w-full rounded-xl border border-[#59777B] bg-[#F7FAFA] px-3 py-2 text-sm text-[#082F35]"
              />
            </label>
            {error && (
              <div role="alert" className="rounded-xl border border-[#B8505B] bg-[#FDEDEF] px-3 py-2 text-xs font-semibold text-[#8C1F2A]">
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={verifying || meta.locked}
              className="cf-gradient-btn w-full rounded-xl px-5 py-3 text-sm font-bold"
            >
              {meta.locked ? "Temporarily Locked" : verifying ? "Verifying…" : "Unlock Read-Only Medical History"}
            </button>
            <p className="text-[11px] text-[#365257]">
              <Clock className="mr-1 inline h-3 w-3" aria-hidden="true" />
              Expires {meta.expiresAt ? new Date(meta.expiresAt).toLocaleString("en-IN") : "soon"} · Remaining attempts: {meta.remainingAttempts ?? 5}
            </p>
          </form>
        ) : (
          /* Authorized Read-Only Clinical Timeline */
          <div className="space-y-5">
            <section className="rounded-3xl border border-[#4E8F8A] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E3F5F3] px-2.5 py-0.5 text-[11px] font-bold text-[#064A45]">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Read-Only Authorized View
                  </span>
                  <h2 className="mt-1.5 text-xl font-extrabold">{records.patientOverview.displayName}</h2>
                  <p className="text-xs text-[#365257]">
                    Shared window: {records.patientOverview.fromDate} → {records.patientOverview.toDate} · Expires{" "}
                    {new Date(records.patientOverview.expiresAt).toLocaleString("en-IN")}
                  </p>
                </div>
              </div>
              <p className="mt-3 rounded-xl bg-[#FDF4E3] p-2.5 text-[11px] font-semibold text-[#7A4605]">
                {records.patientOverview.completenessNotice}
              </p>
            </section>

            {/* Report Comparisons */}
            {records.comparisons.length > 0 && (
              <section className="rounded-3xl border border-[#8FA8AB] bg-white p-5">
                <h3 className="text-sm font-extrabold">Longitudinal Report Comparison</h3>
                {records.comparisons.map((cmp) => (
                  <div key={`${cmp.baseReportId}-${cmp.newReportId}`} className="mt-3 overflow-x-auto">
                    <p className="mb-2 text-xs text-[#365257]">
                      Comparing <strong>{cmp.baseDate}</strong> vs <strong>{cmp.newDate}</strong>
                    </p>
                    <table className="w-full min-w-[480px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#B8CCCC] text-[11px] uppercase text-[#365257]">
                          <th className="py-2 pr-3">Parameter</th>
                          <th className="py-2 pr-3">Previous</th>
                          <th className="py-2 pr-3">Latest</th>
                          <th className="py-2 pr-3">Delta</th>
                          <th className="py-2">Ref Range</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D5E3E3]">
                        {cmp.rows.map((r) => (
                          <tr key={r.parameter}>
                            <td className="py-2 pr-3 font-bold">{r.parameter}</td>
                            <td className="py-2 pr-3 tabular-nums">{r.previousValue} {r.unit}</td>
                            <td className="py-2 pr-3 tabular-nums font-bold">{r.newValue} {r.unit}</td>
                            <td className="py-2 pr-3 tabular-nums">{r.delta}</td>
                            <td className="py-2 text-[#365257]">{r.referenceRange}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="mt-2 text-[11px] text-[#365257]">{cmp.disclaimer}</p>
                  </div>
                ))}
              </section>
            )}

            {/* Chronological Document Timeline */}
            <section className="space-y-4">
              <h3 className="text-base font-extrabold">Authorized Medical Timeline ({records.reports.length})</h3>
              {records.reports.map((rpt) => (
                <article key={rpt.reportId} className="rounded-3xl border border-[#8FA8AB] bg-white p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#59777B] bg-[#E4EFF1] px-2.5 py-0.5 text-[10px] font-bold text-[#214247]">
                        <FileText className="h-3 w-3" aria-hidden="true" />
                        {rpt.reportType}
                      </span>
                      <h4 className="mt-1 text-base font-bold">{rpt.title}</h4>
                      <p className="text-xs text-[#365257]">
                        {rpt.reportDate} · {rpt.facilityName} · {rpt.qualityNote}
                      </p>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[480px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#B8CCCC] text-[11px] uppercase text-[#365257]">
                          <th className="py-1.5 pr-3">Parameter</th>
                          <th className="py-1.5 pr-3">Value</th>
                          <th className="py-1.5 pr-3">Unit</th>
                          <th className="py-1.5 pr-3">Ref Range</th>
                          <th className="py-1.5">OCR Conf</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D5E3E3]">
                        {rpt.parameters.map((p) => (
                          <tr key={p.key}>
                            <td className="py-1.5 pr-3 font-semibold">{p.name}</td>
                            <td className="py-1.5 pr-3 tabular-nums font-bold">{p.value}</td>
                            <td className="py-1.5 pr-3 text-[#365257]">{p.unit ?? "—"}</td>
                            <td className="py-1.5 pr-3 text-[#365257]">{p.referenceRange ?? "—"}</td>
                            <td className="py-1.5 tabular-nums">{Math.round(p.confidence * 100)}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="rounded-2xl bg-[#F3F8F8] p-3 text-xs">
                    <p className="font-bold text-[#0B5F5B]">AI-Generated Summary (Separated from Source Data)</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[#365257]">
                      {rpt.summary.importantObservations.aiObservations.map((o) => (
                        <li key={o}>{o}</li>
                      ))}
                    </ul>
                  </div>
                </article>
              ))}
            </section>

            {/* Optional Care Journey Summary */}
            {records.careJourneySummary && (
              <section className="rounded-3xl border border-[#8FA8AB] bg-white p-5">
                <h3 className="text-sm font-extrabold">Authorized Care Journey Summary</h3>
                <p className="text-xs text-[#365257]">
                  {records.careJourneySummary.treatmentService} · Status: {records.careJourneySummary.status}
                </p>
                <ul className="mt-2 space-y-1 text-xs">
                  {records.careJourneySummary.milestones.map((m) => (
                    <li key={m.title}>
                      • <strong>{m.title}</strong> ({m.type} · {m.targetDate} · {m.status})
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <p className="text-center text-[11px] text-[#365257]">{records.aiNotice}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function DoctorSharedRecordsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F3F8F8] text-sm font-semibold text-[#082F35]">
          Loading shared medical history viewer…
        </div>
      }
    >
      <DoctorSharedRecordsInner />
    </Suspense>
  );
}
