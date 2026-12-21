"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Brain,
  CheckCircle2,
  Database,
  FileSearch,
  Lock,
  RefreshCw,
  Scale,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";
import { formatINR } from "@/lib/format";
import { getStrings } from "@/lib/i18n";
import type {
  CostPredictionRecord,
  ModelMetrics,
} from "@/lib/intelligence/cost-ml";
import type {
  ReportComparisonResult,
  ReportSummaryResult,
  SyntheticMedicalReport,
} from "@/lib/intelligence/medical-reports";
import type { HealthcareDataSourceMeta } from "@/lib/intelligence/public-integrations";
import type { RecommendationResult } from "@/lib/intelligence/recommendations";
import type { CredibilityReport } from "@/lib/intelligence/trust-credibility";
import type {
  PrivacyAccessLog,
  PrivacyComplianceItem,
} from "@/lib/intelligence/privacy";
import { StatusChip } from "@/components/ui/Primitives";

type TabId =
  | "reports"
  | "ml"
  | "recommend"
  | "sources"
  | "credibility"
  | "privacy";

const TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: "reports", label: "Reports & OCR", icon: <FileSearch className="h-4 w-4" /> },
  { id: "ml", label: "ML Cost Predictor", icon: <Brain className="h-4 w-4" /> },
  { id: "recommend", label: "Recommender", icon: <Scale className="h-4 w-4" /> },
  { id: "sources", label: "Data Sources", icon: <Database className="h-4 w-4" /> },
  { id: "credibility", label: "Claim Checker", icon: <ShieldAlert className="h-4 w-4" /> },
  { id: "privacy", label: "Privacy Centre", icon: <Lock className="h-4 w-4" /> },
];

export default function IntelligenceHubPage() {
  const { session } = useSession();
  const t = getStrings(session?.language ?? "en").pages.intelligence;
  const localizedTabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: "reports", label: t.tabs.reports, icon: TABS[0].icon },
    { id: "ml", label: t.tabs.ml, icon: TABS[1].icon },
    { id: "recommend", label: t.tabs.recommend, icon: TABS[2].icon },
    { id: "sources", label: t.tabs.sources, icon: TABS[3].icon },
    { id: "credibility", label: t.tabs.credibility, icon: TABS[4].icon },
    { id: "privacy", label: t.tabs.privacy, icon: TABS[5].icon },
  ];
  const [tab, setTab] = useState<TabId>("reports");

  // Req 1 & 2: Medical Reports + OCR
  const [reports, setReports] = useState<SyntheticMedicalReport[]>([]);
  const [selectedReportId, setSelectedReportId] = useState<string>("");
  const [summary, setSummary] = useState<ReportSummaryResult | null>(null);
  const [comparison, setComparison] = useState<ReportComparisonResult | null>(null);
  const [uploadFileName, setUploadFileName] = useState("sample_lab_report.pdf");
  const [uploadRawText, setUploadRawText] = useState(
    "Haemoglobin: 11.8 g/dL (13.0-17.0)\nFasting Glucose: 124 mg/dL (70-110)\nHbA1c: 6.9 % (4.0-5.6)"
  );

  // Req 3: ML Cost Prediction
  const [models, setModels] = useState<ModelMetrics[]>([]);
  const [mlProc, setMlProc] = useState("cataract_surgery");
  const [mlCity, setMlCity] = useState("bhopal");
  const [mlTier, setMlTier] = useState("mid_tier_private");
  const [mlRoom, setMlRoom] = useState("twin_sharing");
  const [mlLos, setMlLos] = useState(1);
  const [mlComplexity, setMlComplexity] = useState(1);
  const [mlDemoMode, setMlDemoMode] = useState(false);
  const [mlNotice, setMlNotice] = useState<string | null>(null);
  const [mlPred, setMlPred] = useState<CostPredictionRecord | null>(null);

  // Req 4: Recommendations
  const [recSpec, setRecSpec] = useState("all");
  const [recBudget, setRecBudget] = useState(30000);
  const [recStayFood, setRecStayFood] = useState(1200);
  const [recIncomeLoss, setRecIncomeLoss] = useState(0);
  const [recResult, setRecResult] = useState<RecommendationResult | null>(null);

  // Req 6: Public Sources
  const [sources, setSources] = useState<HealthcareDataSourceMeta[]>([]);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Req 8: Credibility Checker
  const [claimText, setClaimText] = useState(
    "This herbal capsule permanently cures diabetes in 7 days and lets you throw away insulin."
  );
  const [claimReport, setClaimReport] = useState<CredibilityReport | null>(null);

  // Req 9: Privacy Centre
  const [privacyLogs, setPrivacyLogs] = useState<PrivacyAccessLog[]>([]);
  const [compliance, setCompliance] = useState<PrivacyComplianceItem[]>([]);
  const [redactInput, setRedactInput] = useState(
    "Call Ramesh at +91 9876543210 or ramesh.demo@gmail.com with ID 1234 5678 9012."
  );
  const [redactedOut, setRedactedOut] = useState<string | null>(null);
  const [privacyNotice, setPrivacyNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetch("/api/medical-reports/synthetic-samples")
      .then((r) => r.json())
      .then((d: { samples: SyntheticMedicalReport[] }) => {
        if (!active) return;
        setReports(d.samples);
        if (d.samples[0]) {
          setSelectedReportId(d.samples[0].reportId);
          void fetch(`/api/medical-reports/${d.samples[0].reportId}/summary`)
            .then((sr) => sr.json())
            .then((sd: { summary: ReportSummaryResult }) => {
              if (active) setSummary(sd.summary);
            });
        }
      });
    void fetch("/api/cost-prediction/models")
      .then((r) => r.json())
      .then((d: { models: ModelMetrics[] }) => {
        if (active) setModels(d.models);
      });
    void fetch("/api/integrations/sources")
      .then((r) => r.json())
      .then((d: { sources: HealthcareDataSourceMeta[] }) => {
        if (active) setSources(d.sources);
      });
    void fetch("/api/privacy")
      .then((r) => r.json())
      .then((d: { accessLogs: PrivacyAccessLog[]; complianceChecklist: PrivacyComplianceItem[] }) => {
        if (!active) return;
        setPrivacyLogs(d.accessLogs);
        setCompliance(d.complianceChecklist);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadSummary = async (id: string) => {
    setSelectedReportId(id);
    const res = await fetch(`/api/medical-reports/${id}/summary`);
    if (res.ok) {
      const d = (await res.json()) as { summary: ReportSummaryResult };
      setSummary(d.summary);
    }
  };

  const handleUploadReport = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/medical-reports/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName: uploadFileName, rawText: uploadRawText }),
    });
    if (res.ok) {
      const d = (await res.json()) as { report: SyntheticMedicalReport };
      setReports((prev) => [d.report, ...prev]);
      await loadSummary(d.report.reportId);
    }
  };

  const handleComparePair = async () => {
    const res = await fetch("/api/medical-reports/compare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        baseReportId: "rpt-lipid-sep-2026",
        newReportId: "rpt-lipid-dec-2026",
      }),
    });
    if (res.ok) {
      setComparison(((await res.json()) as { comparison: ReportComparisonResult }).comparison);
    }
  };

  const runMlPredict = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/cost-prediction/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        procedureCategory: mlProc,
        city: mlCity,
        hospitalTier: mlTier,
        roomCategory: mlRoom,
        lengthOfStayDays: mlLos,
        complexityScore: mlComplexity,
        demonstrationMode: mlDemoMode,
      }),
    });
    if (res.ok) {
      const d = (await res.json()) as {
        message?: string;
        prediction: CostPredictionRecord | null;
      };
      setMlNotice(d.message ?? null);
      setMlPred(d.prediction);
    }
  };

  const runRecommend = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/recommendations/healthcare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        specialty: recSpec,
        budgetInr: recBudget,
        attendantStayFoodInr: recStayFood,
        estimatedIncomeLossInr: recIncomeLoss,
      }),
    });
    if (res.ok) {
      setRecResult(((await res.json()) as { result: RecommendationResult }).result);
    }
  };

  const runSync = async (sourceId: string) => {
    const res = await fetch("/api/integrations/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sourceId }),
    });
    if (res.ok) {
      const d = (await res.json()) as { entry: { detail: string } };
      setSyncNotice(d.entry.detail);
    }
  };

  const runClaimCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/trust/check-claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: claimText, inputType: "advertisement" }),
    });
    if (res.ok) {
      setClaimReport(((await res.json()) as { report: CredibilityReport }).report);
    }
  };

  const runRedact = async () => {
    const res = await fetch("/api/privacy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "redact_preview", text: redactInput }),
    });
    if (res.ok) {
      const d = (await res.json()) as { redacted: string; redactionCount: number };
      setRedactedOut(`${d.redacted} (${d.redactionCount} sensitive pattern(s) redacted)`);
    }
  };

  const requestPrivacyAction = async (action: "export_request" | "delete_request") => {
    const res = await fetch("/api/privacy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      const d = (await res.json()) as { message: string };
      setPrivacyNotice(d.message);
      const refreshed = await fetch("/api/privacy");
      if (refreshed.ok) {
        setPrivacyLogs(((await refreshed.json()) as { accessLogs: PrivacyAccessLog[] }).accessLogs);
      }
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--np-terracotta)" }}>
            Integrated Hackathon Intelligence Suite
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl" style={{ color: "var(--np-text)" }}>
            {t.title}
          </h1>
          <p className="mt-1 text-sm" style={{ color: "var(--np-text-muted)" }}>
            {t.subtitle}
          </p>
        </div>
        <Link
          href="/assistant"
          className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white"
          style={{ backgroundColor: "var(--np-primary)" }}
        >
          <Sparkles className="h-3.5 w-3.5" /> Ask AI Navigator
        </Link>
      </div>

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-2">
        {localizedTabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition"
            style={{
              borderColor: tab === item.id ? "var(--np-primary)" : "var(--np-border)",
              backgroundColor: tab === item.id ? "var(--np-primary)" : "var(--np-surface)",
              color: tab === item.id ? "#FFFFFF" : "var(--np-text)",
            }}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* === TAB 1: REPORTS & OCR === */}
      {tab === "reports" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <form
              onSubmit={handleUploadReport}
              className="space-y-3 rounded-2xl border p-4"
              style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface)" }}
            >
              <h2 className="text-sm font-bold">Upload & Parse via Shared OCR Pipeline</h2>
              <input
                value={uploadFileName}
                onChange={(e) => setUploadFileName(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 text-xs"
                style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
              />
              <textarea
                rows={4}
                value={uploadRawText}
                onChange={(e) => setUploadRawText(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 font-mono text-xs"
                style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
              />
              <button
                type="submit"
                className="rounded-xl px-4 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: "var(--np-primary)" }}
              >
                Process & Summarise
              </button>
            </form>

            <div
              className="space-y-2 rounded-2xl border p-4"
              style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface)" }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Synthetic Sample Reports ({reports.length})</h2>
                <button
                  type="button"
                  onClick={() => void handleComparePair()}
                  className="text-xs font-semibold hover:underline"
                  style={{ color: "var(--np-primary)" }}
                >
                  Compare Sep vs Dec →
                </button>
              </div>
              {reports.map((r) => (
                <button
                  key={r.reportId}
                  type="button"
                  onClick={() => void loadSummary(r.reportId)}
                  className="block w-full rounded-xl border p-3 text-left text-xs transition"
                  style={{
                    borderColor: selectedReportId === r.reportId ? "var(--np-primary)" : "var(--np-border)",
                    backgroundColor: selectedReportId === r.reportId ? "var(--np-primary-soft)" : "var(--np-bg)",
                  }}
                >
                  <p className="font-bold">{r.title}</p>
                  <p style={{ color: "var(--np-text-muted)" }}>
                    {r.reportType} · {r.reportDate} · {r.parameters.length} fields
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4 lg:col-span-7">
            {summary && (
              <div
                className="space-y-3 rounded-2xl border p-5 text-xs"
                style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface)" }}
              >
                <div className="rounded-xl border border-[#E8CC99] bg-[#FDF5E6] px-3 py-1.5 font-bold text-[#855207]">
                  {summary.syntheticStamp}
                </div>
                <h2 className="text-base font-bold">{summary.overview.reportType} Summary</h2>
                <p style={{ color: "var(--np-text-muted)" }}>
                  {summary.overview.facilityName} · {summary.overview.reportDate} · {summary.overview.qualityNote}
                </p>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-left">
                    <thead className="border-b text-[10px] uppercase" style={{ borderColor: "var(--np-border)", color: "var(--np-text-muted)" }}>
                      <tr>
                        <th className="py-1.5">Parameter</th>
                        <th className="py-1.5">Value</th>
                        <th className="py-1.5">Ref Range</th>
                        <th className="py-1.5">Confidence</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: "var(--np-border)" }}>
                      {summary.extractedFindings.map((p) => (
                        <tr key={p.key}>
                          <td className="py-1.5 font-semibold">{p.name}</td>
                          <td className="py-1.5 tabular-nums">
                            {p.value} {p.unit ?? ""}
                          </td>
                          <td className="py-1.5">{p.referenceRange ?? "n/a"}</td>
                          <td className="py-1.5">
                            <StatusChip
                              label={`${Math.round(p.confidence * 100)}%${p.flaggedUncertain ? " Verify" : ""}`}
                              tone={p.flaggedUncertain ? "amber" : "teal"}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <h3 className="font-bold">Plain-Language Explanation</h3>
                  <ul className="mt-1 space-y-1" style={{ color: "var(--np-text-muted)" }}>
                    {summary.plainLanguageExplanation.map((line, i) => (
                      <li key={i}>• {line}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="font-bold">Questions to Ask Your Doctor</h3>
                  <ul className="mt-1 space-y-1">
                    {summary.questionsForDoctor.map((q, i) => (
                      <li key={i}>? {q}</li>
                    ))}
                  </ul>
                </div>
                <p className="text-[11px]" style={{ color: "var(--np-text-muted)" }}>{summary.disclaimer}</p>
              </div>
            )}

            {comparison && (
              <div
                className="space-y-2 rounded-2xl border p-5 text-xs"
                style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface-warm)" }}
              >
                <h3 className="text-sm font-bold">
                  Longitudinal Comparison ({comparison.baseDate} vs {comparison.newDate})
                </h3>
                {comparison.rows.map((row) => (
                  <div key={row.parameter} className="flex flex-wrap justify-between gap-2 border-b border-[#D8DFDB] py-1.5">
                    <span className="font-bold">{row.parameter}</span>
                    <span className="tabular-nums">
                      {row.previousValue} → <strong>{row.newValue}</strong> {row.unit} ({row.delta})
                    </span>
                  </div>
                ))}
                <p className="text-[11px]" style={{ color: "var(--np-text-muted)" }}>{comparison.disclaimer}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* === TAB 2: ML COST PREDICTOR === */}
      {tab === "ml" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {models.map((m) => (
              <div
                key={m.modelId}
                className="rounded-2xl border p-4 text-xs"
                style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface)" }}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-bold">{m.name}</h2>
                  <StatusChip label="Synthetic Only" tone="amber" />
                </div>
                <p className="mt-2 tabular-nums">
                  Train/Test: <strong>{m.trainSize}/{m.testSize}</strong> · Held-out MAE:{" "}
                  <strong>{formatINR(m.maeInr)}</strong> · RMSE: <strong>{formatINR(m.rmseInr)}</strong> · R²:{" "}
                  <strong>{m.rSquared}</strong> · 80% Interval Coverage: <strong>{m.interval80CoveragePct}%</strong>
                </p>
              </div>
            ))}
          </div>

          <form
            onSubmit={runMlPredict}
            className="grid grid-cols-1 gap-3 rounded-2xl border p-5 sm:grid-cols-3 lg:grid-cols-6"
            style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface)" }}
          >
            <select value={mlProc} onChange={(e) => setMlProc(e.target.value)} className="rounded-xl border px-2.5 py-2 text-xs">
              <option value="consultation">Consultation</option>
              <option value="diagnostics">Diagnostics</option>
              <option value="cataract_surgery">Cataract Surgery</option>
              <option value="angiography">Angiography</option>
              <option value="knee_replacement">Knee Replacement</option>
              <option value="hospitalisation_general">General Hospitalisation</option>
            </select>
            <select value={mlCity} onChange={(e) => setMlCity(e.target.value)} className="rounded-xl border px-2.5 py-2 text-xs">
              <option value="bhopal">Bhopal</option>
              <option value="indore">Indore</option>
              <option value="pune">Pune</option>
              <option value="mumbai">Mumbai</option>
              <option value="delhi">Delhi</option>
            </select>
            <select value={mlTier} onChange={(e) => setMlTier(e.target.value)} className="rounded-xl border px-2.5 py-2 text-xs">
              <option value="public_charitable">Public / Charitable</option>
              <option value="mid_tier_private">Mid-Tier Private</option>
              <option value="corporate_tertiary">Corporate Tertiary</option>
            </select>
            <select value={mlRoom} onChange={(e) => setMlRoom(e.target.value)} className="rounded-xl border px-2.5 py-2 text-xs">
              <option value="general">General Ward</option>
              <option value="twin_sharing">Twin Sharing</option>
              <option value="single_private">Single Private</option>
              <option value="deluxe">Deluxe</option>
            </select>
            <input type="number" min={0} max={14} value={mlLos} onChange={(e) => setMlLos(Number(e.target.value))} className="rounded-xl border px-2.5 py-2 text-xs" placeholder="LOS Days" />
            <div className="flex gap-2">
              <select value={mlComplexity} onChange={(e) => setMlComplexity(Number(e.target.value))} className="w-20 rounded-xl border px-2 py-2 text-xs">
                <option value={1}>L1</option>
                <option value={2}>L2</option>
                <option value={3}>L3</option>
              </select>
              <button type="submit" className="flex-1 rounded-xl px-3 py-2 text-xs font-semibold text-white" style={{ backgroundColor: "var(--np-primary)" }}>
                Check Cost
              </button>
            </div>
            <label className="col-span-full flex items-center gap-2 text-xs" style={{ color: "var(--np-text-muted)" }}>
              <input type="checkbox" checked={mlDemoMode} onChange={(e) => setMlDemoMode(e.target.checked)} className="h-4 w-4" />
              Enable synthetic ML demonstration preview (otherwise shows real verified tariff availability honestly)
            </label>
          </form>

          {mlNotice && (
            <div className="rounded-xl border border-[#E8CC99] bg-[#FDF5E6] px-4 py-2.5 text-xs text-[#855207]">
              {mlNotice}
            </div>
          )}

          {mlPred && (
            <div
              className="space-y-4 rounded-2xl border p-5"
              style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface-warm)" }}
            >
              <div className="rounded-xl border border-[#E8CC99] bg-[#FDF5E6] px-3 py-2 text-xs font-semibold text-[#855207]">
                {mlPred.demonstrationWarning}
              </div>
              <div className="flex flex-wrap gap-6">
                <div>
                  <p className="text-[11px] uppercase" style={{ color: "var(--np-text-muted)" }}>Lower</p>
                  <p className="tabular-nums text-xl font-bold">{formatINR(mlPred.lowerInr)}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase" style={{ color: "var(--np-primary)" }}>Expected (ML)</p>
                  <p className="tabular-nums text-2xl font-extrabold" style={{ color: "var(--np-primary)" }}>{formatINR(mlPred.expectedInr)}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase" style={{ color: "var(--np-text-muted)" }}>Upper</p>
                  <p className="tabular-nums text-xl font-bold">{formatINR(mlPred.upperInr)}</p>
                </div>
              </div>
              <div className="space-y-2 text-xs">
                <h3 className="font-bold">SHAP-Style Additive Feature Attributions</h3>
                {mlPred.attributions.map((a) => (
                  <div key={a.feature} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-2.5 text-[#142321]">
                    <span><strong>{a.feature}</strong> ({a.valueLabel}): {a.explanation}</span>
                    <StatusChip
                      label={`${a.impactInr >= 0 ? "+" : ""}${formatINR(a.impactInr)}`}
                      tone={a.direction === "increases" ? "amber" : a.direction === "decreases" ? "teal" : "sage"}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* === TAB 3: EXPLAINABLE RECOMMENDER === */}
      {tab === "recommend" && (
        <div className="space-y-4">
          <form
            onSubmit={runRecommend}
            className="grid grid-cols-1 gap-3 rounded-2xl border p-5 sm:grid-cols-2 lg:grid-cols-5"
            style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface)" }}
          >
            <select value={recSpec} onChange={(e) => setRecSpec(e.target.value)} className="rounded-xl border px-3 py-2 text-xs">
              <option value="all">All Specialities</option>
              <option value="cardio">Cardiology</option>
              <option value="oph">Ophthalmology / Cataract</option>
              <option value="diag">Diagnostics</option>
            </select>
            <input type="number" value={recBudget} onChange={(e) => setRecBudget(Number(e.target.value))} placeholder="Budget INR" className="rounded-xl border px-3 py-2 text-xs" />
            <input type="number" value={recStayFood} onChange={(e) => setRecStayFood(Number(e.target.value))} placeholder="Stay + Food INR" className="rounded-xl border px-3 py-2 text-xs" />
            <input type="number" value={recIncomeLoss} onChange={(e) => setRecIncomeLoss(Number(e.target.value))} placeholder="Income Loss INR" className="rounded-xl border px-3 py-2 text-xs" />
            <button type="submit" className="rounded-xl px-4 py-2 text-xs font-semibold text-white" style={{ backgroundColor: "var(--np-primary)" }}>
              Rank Options
            </button>
          </form>

          {recResult && (
            <div className="space-y-3">
              <p className="text-xs" style={{ color: "var(--np-text-muted)" }}>{recResult.scoringDisclosure}</p>
              {recResult.sourceError && (
                <p className="rounded-xl border border-[#E7B7B7] bg-[#FCEEEE] px-3 py-2 text-xs text-[#8E2323]">
                  {recResult.sourceError}
                </p>
              )}
              {recResult.recommendations.map((r) => (
                <div
                  key={r.facility.facilityId}
                  className="rounded-2xl border p-4 text-xs"
                  style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface)" }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm">#{r.rank} {r.facility.name}</span>
                        <StatusChip label={`Score ${r.score}/100`} tone="teal" />
                        {r.facility.isSponsored && <StatusChip label="Sponsored (excluded from score)" tone="amber" />}
                      </div>
                      <p className="mt-1" style={{ color: "var(--np-text-muted)" }}>{r.whyMatched.join(" · ")}</p>
                      <p className="mt-0.5 text-[11px] text-[#855207]">{r.unavailableInfo.join(" · ")}</p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="text-sm font-extrabold" style={{ color: "var(--np-primary)" }}>
                        {r.familyExpense.totalWithPublishedPriceInr !== null
                          ? `Total: ${formatINR(r.familyExpense.totalWithPublishedPriceInr)}`
                          : "Price not published"}
                      </p>
                      <p className="text-[11px]" style={{ color: "var(--np-text-muted)" }}>
                        Travel ₹{r.familyExpense.roundTripTravelInr} + Stay/Food ₹{r.familyExpense.attendantStayFoodInr}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* === TAB 4: PUBLIC DATA SOURCES === */}
      {tab === "sources" && (
        <div className="space-y-3">
          {syncNotice && (
            <div className="flex items-center gap-2 rounded-xl border border-[#B2D3CE] bg-[#E6F2F0] px-4 py-2 text-xs font-semibold text-[#0B4640]">
              <CheckCircle2 className="h-4 w-4" /> {syncNotice}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {sources.map((s) => (
              <div
                key={s.sourceId}
                className="flex flex-col justify-between rounded-2xl border p-4 text-xs"
                style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface)" }}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold">{s.name}</h3>
                    <StatusChip
                      label={s.integrationStatus.replaceAll("_", " ")}
                      tone={s.integrationStatus === "live_open_tiles" ? "teal" : s.freshness === "stale" ? "amber" : "sage"}
                    />
                  </div>
                  <p className="mt-1" style={{ color: "var(--np-text-muted)" }}>{s.publisher} · {s.licenceTerms}</p>
                  <p className="mt-1"><strong>Auth:</strong> {s.authRequired}</p>
                  <p className="mt-1" style={{ color: "var(--np-text-muted)" }}>{s.notes}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void runSync(s.sourceId)}
                  className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold"
                  style={{ borderColor: "var(--np-border)" }}
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Test Sync / Freshness
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* === TAB 5: CREDIBILITY & MISINFORMATION CHECKER === */}
      {tab === "credibility" && (
        <div className="space-y-4">
          <form
            onSubmit={runClaimCheck}
            className="space-y-3 rounded-2xl border p-5"
            style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface)" }}
          >
            <h2 className="text-sm font-bold">Verify a Healthcare Claim, Forwarded Message, or Ad</h2>
            <textarea
              rows={3}
              value={claimText}
              onChange={(e) => setClaimText(e.target.value)}
              className="w-full rounded-xl border p-3 text-sm"
              style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
            />
            <button type="submit" className="rounded-xl px-4 py-2 text-xs font-semibold text-white" style={{ backgroundColor: "var(--np-primary)" }}>
              Run Evidence Alignment Check
            </button>
          </form>

          {claimReport && (
            <div
              className="space-y-3 rounded-2xl border p-5 text-xs"
              style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface-warm)" }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <StatusChip
                  label={claimReport.classification.replaceAll("_", " ")}
                  tone={claimReport.classification === "supported_by_evidence" ? "teal" : "danger"}
                />
                <StatusChip label={`Confidence: ${claimReport.confidenceLabel}`} tone="sage" />
                {claimReport.requiresHumanReview && <StatusChip label="Queued for Human Review" tone="amber" />}
              </div>
              <p className="text-sm leading-relaxed">{claimReport.explanation}</p>
              {claimReport.evidenceFound.map((ev) => (
                <a
                  key={ev.sourceName}
                  href={ev.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-xl bg-white p-3 text-[#142321] hover:underline"
                >
                  <strong>{ev.sourceName}</strong> ({ev.organisation}, {ev.publicationDate}): {ev.excerpt}
                </a>
              ))}
              <p className="text-[11px]" style={{ color: "var(--np-text-muted)" }}>{claimReport.antiDefamationNotice}</p>
            </div>
          )}
        </div>
      )}

      {/* === TAB 6: PRIVACY CENTRE === */}
      {tab === "privacy" && (
        <div className="space-y-4">
          {privacyNotice && (
            <div className="flex items-center gap-2 rounded-xl border border-[#B2D3CE] bg-[#E6F2F0] px-4 py-2 text-xs font-semibold text-[#0B4640]">
              <CheckCircle2 className="h-4 w-4" /> {privacyNotice}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div
              className="space-y-3 rounded-2xl border p-5 text-xs"
              style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface)" }}
            >
              <h2 className="text-sm font-bold">PII Redaction Preview (Before External AI Prompts)</h2>
              <textarea
                rows={2}
                value={redactInput}
                onChange={(e) => setRedactInput(e.target.value)}
                className="w-full rounded-xl border p-2.5 text-xs"
                style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
              />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void runRedact()} className="rounded-xl px-3.5 py-2 font-semibold text-white" style={{ backgroundColor: "var(--np-primary)" }}>
                  Test Redaction
                </button>
                <button type="button" onClick={() => void requestPrivacyAction("export_request")} className="rounded-xl border px-3.5 py-2 font-semibold" style={{ borderColor: "var(--np-border)" }}>
                  Request Data Export
                </button>
                <button type="button" onClick={() => void requestPrivacyAction("delete_request")} className="rounded-xl border border-[#E7B7B7] px-3.5 py-2 font-semibold text-[#B33A3A]">
                  Request Deletion
                </button>
              </div>
              {redactedOut && <p className="rounded-xl bg-[#E6F2F0] p-2.5 font-mono text-[#0B4640]">{redactedOut}</p>}
            </div>

            <div
              className="space-y-2 rounded-2xl border p-5 text-xs"
              style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface)" }}
            >
              <h2 className="text-sm font-bold">India DPDP / ABDM / Pharma Ad Checklist</h2>
              {compliance.map((c) => (
                <div key={c.id} className="rounded-xl border p-2.5" style={{ borderColor: "var(--np-border)" }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">{c.control}</span>
                    <StatusChip label={c.status.replaceAll("_", " ")} tone={c.status === "implemented_demo" ? "teal" : "amber"} />
                  </div>
                  <p style={{ color: "var(--np-text-muted)" }}>{c.framework} — {c.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div
            className="rounded-2xl border p-5 text-xs"
            style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface)" }}
          >
            <h2 className="text-sm font-bold">Recent Privacy & Access Audit Logs</h2>
            <div className="mt-2 divide-y" style={{ borderColor: "var(--np-border)" }}>
              {privacyLogs.slice(0, 6).map((l) => (
                <div key={l.logId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>
                    <strong>{l.action.toUpperCase()}</strong> on <code>{l.resource}</code> by {l.actorRole} — {l.note}
                  </span>
                  <StatusChip label={l.outcome} tone={l.outcome === "allowed" ? "teal" : "danger"} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
