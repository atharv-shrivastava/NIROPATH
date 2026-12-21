"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  FileText,
  ScanLine,
  Trash2,
  Upload,
} from "lucide-react";
import {
  ClinicalRangeBar,
  DataVisualizationCard,
  MedicalStatusIndicator,
  MetricCard,
} from "@/components/clinical-futurism/DesignSystem";
import { MedicalScanViewer } from "@/components/three/MedicalScanViewer";
import { trackEvent } from "@/lib/analytics-client";
import { useSession } from "@/components/providers/SessionProvider";
import { formatShortDate } from "@/lib/format";
import { getStrings } from "@/lib/i18n";
import type { DocumentJob } from "@/lib/types";
import { Card, SkeletonCard, StatusChip } from "@/components/ui/Primitives";

function parseRangeParameter(
  valueStr: string,
  refRange?: string
): { val: number; low: number; high: number; status: "low" | "normal" | "high" } | null {
  if (!refRange) return null;
  const valMatch = valueStr.match(/-?\d+(\.\d+)?/);
  const rangeMatch = refRange.match(/(-?\d+(?:\.\d+)?)\s*[-–to]+\s*(-?\d+(?:\.\d+)?)/i);
  if (!valMatch || !rangeMatch) return null;
  const val = Number.parseFloat(valMatch[0]);
  const low = Number.parseFloat(rangeMatch[1]);
  const high = Number.parseFloat(rangeMatch[2]);
  if (!Number.isFinite(val) || !Number.isFinite(low) || !Number.isFinite(high) || high <= low) {
    return null;
  }
  const status = val < low ? "low" : val > high ? "high" : "normal";
  return { val, low, high, status };
}

export default function MedicalRecordsPage() {
  const { session } = useSession();
  const t = getStrings(session?.language ?? "en").pages.records;
  const [docs, setDocs] = useState<DocumentJob[]>([]);
  const [selectedId, setSelectedId] = useState<string>("doc-lab-01");
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [uploadType, setUploadType] = useState<DocumentJob["type"]>("report");
  const [editingFieldKey, setEditingFieldKey] = useState<string | null>(null);
  const [editingVal, setEditingVal] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [useGeminiVision, setUseGeminiVision] = useState(true);
  const [scanResult, setScanResult] = useState<{
    reportId: string;
    engine: string;
    stages: Array<{ stage: string; status: string; detail: string }>;
    fieldCount: number;
  } | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/records");
        if (res.ok) {
          const data = (await res.json()) as { documents: DocumentJob[] };
          setDocs(data.documents);
          if (data.documents[0]) setSelectedId(data.documents[0].documentId);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const currentDoc = docs.find((d) => d.documentId === selectedId) ?? docs[0];

  const handleFileUpload = async (fileName: string, fileObj?: File) => {
    setScanning(true);
    try {
      let scanOk = false;
      if (fileObj) {
        const form = new FormData();
        form.append("file", fileObj);
        form.append("useGeminiVision", String(useGeminiVision));
        const scanRes = await fetch("/api/medical-reports/ocr-scan", {
          method: "POST",
          body: form,
        });
        if (scanRes.ok) {
          const sd = (await scanRes.json()) as {
            report: { reportId: string; parameters: unknown[] };
            ocr: {
              ocrEngineMode: string;
              pipelineStages: Array<{ stage: string; status: string; detail: string }>;
            };
          };
          setScanResult({
            reportId: sd.report.reportId,
            engine: sd.ocr.ocrEngineMode,
            stages: sd.ocr.pipelineStages,
            fieldCount: sd.report.parameters.length,
          });
          scanOk = true;
        }
      }

      const res = await fetch("/api/records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName, type: uploadType, pageCount: 1 }),
      });
      if (res.ok) {
        const data = (await res.json()) as { document: DocumentJob };
        setDocs((prev) => [data.document, ...prev]);
        setSelectedId(data.document.documentId);
        setNotice(
          scanOk
            ? `Scanned & uploaded "${fileName}" via OCR pipeline. Review extracted fields below or generate a temporary doctor QR link.`
            : `Uploaded "${fileName}". Original remains preserved; review OCR fields below.`
        );
        void trackEvent({ name: "document_uploaded", route: "/records", meta: { type: uploadType } });
      }
    } finally {
      window.setTimeout(() => setScanning(false), 1200);
    }
  };

  const saveCorrection = async (documentId: string, fieldKey: string) => {
    const res = await fetch("/api/records", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentId, fieldKey, newValue: editingVal }),
    });
    if (res.ok) {
      const data = (await res.json()) as { document: DocumentJob };
      setDocs((prev) => prev.map((d) => (d.documentId === documentId ? data.document : d)));
      setEditingFieldKey(null);
      setNotice(`Saved correction for "${fieldKey}". Original uploaded file remains unchanged.`);
      void trackEvent({ name: "extraction_corrected", route: "/records", meta: { fieldKey } });
    }
  };

  const changeDocType = async (documentId: string, newType: DocumentJob["type"]) => {
    const res = await fetch("/api/records", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentId, type: newType }),
    });
    if (res.ok) {
      const data = (await res.json()) as { document: DocumentJob };
      setDocs((prev) => prev.map((d) => (d.documentId === documentId ? data.document : d)));
    }
  };

  const deleteDocument = async (documentId: string) => {
    const res = await fetch(`/api/records?documentId=${encodeURIComponent(documentId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setDocs((prev) => prev.filter((d) => d.documentId !== documentId));
      setNotice("Document and its derived extraction were removed from this demo session.");
    }
  };

  const rangeItems = (currentDoc?.extractedFields ?? [])
    .map((f) => {
      const parsed = parseRangeParameter(f.value, f.referenceRange);
      return parsed ? { field: f, parsed } : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const abnormalCount = rangeItems.filter((x) => x.parsed.status !== "normal").length;

  return (
    <div className="space-y-6">
      {/* Header + Upload Strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0B5F5B]">
            NIROPATH · Clinical Medical Analytics
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--np-text)] sm:text-3xl">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--np-text-muted)]">{t.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Document classification type"
            value={uploadType}
            onChange={(e) => setUploadType(e.target.value as DocumentJob["type"])}
            className="rounded-xl border border-[var(--np-border)] bg-[var(--np-surface-solid)] px-3 py-2 text-xs font-semibold"
          >
            <option value="report">Report</option>
            <option value="prescription">Prescription</option>
            <option value="quotation">Quotation</option>
            <option value="invoice">Invoice</option>
            <option value="other">Other</option>
          </select>

          <label className="cf-gradient-btn inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Upload / Scan Report</span>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileUpload(file.name, file);
              }}
            />
          </label>

          <a
            href="/share-history"
            className="rounded-xl border border-[#0B5F5B] bg-white px-3 py-2 text-xs font-bold text-[#0B5F5B] hover:bg-[#E3F5F3]"
          >
            Share History (QR)
          </a>

          <button
            type="button"
            onClick={() =>
              void handleFileUpload(`sample_${uploadType}_${Date.now().toString().slice(-3)}.pdf`)
            }
            className="rounded-xl border border-[#59777B] bg-white px-3 py-2 text-xs font-bold text-[#082F35] hover:bg-[#E3F5F3]"
          >
            Simulate Sample Upload
          </button>
        </div>
      </div>

      {/* Dedicated Upload & Scan Medical Reports Panel */}
      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-[var(--np-text)]">
              <ScanLine className="h-4 w-4 text-[#0B5F5B]" aria-hidden="true" />
              Upload &amp; Scan Medical Reports (OCR + Optional Gemini Vision)
            </h2>
            <p className="mt-0.5 text-xs text-[var(--np-text-muted)]">
              Supports PDF, JPG, PNG, WEBP, TXT, and mobile camera scans (max 15 MB). Use synthetic test reports during free-tier development.
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#59777B] bg-white px-3 py-2 text-xs font-semibold text-[#082F35]">
            <input
              type="checkbox"
              checked={useGeminiVision}
              onChange={(e) => setUseGeminiVision(e.target.checked)}
              className="h-4 w-4 accent-[#0B5F5B]"
            />
            Use Gemini Vision for photographed reports
          </label>
        </div>

        {scanResult && (
          <div className="mt-3 rounded-2xl border border-[#4E8F8A] bg-[#E3F5F3] p-3 text-xs text-[#064A45]">
            <p className="font-bold">
              Scan completed · Report ID: <span className="font-mono">{scanResult.reportId}</span> · Engine:{" "}
              <span className="font-mono">{scanResult.engine}</span> · Extracted {scanResult.fieldCount} field(s)
            </p>
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-5">
              {scanResult.stages.map((st) => (
                <div key={st.stage} className="rounded-xl bg-white/90 px-2.5 py-1.5 text-[11px] text-[#082F35]">
                  <p className="font-bold">{st.stage}</p>
                  <p className="text-[#365257]">{st.status}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#9AD8D2] bg-[#E3F5F3] px-4 py-2.5 text-xs font-semibold text-[#08514C]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          {notice}
        </div>
      )}

      {loading ? (
        <SkeletonCard lines={6} />
      ) : (
        /* Reference 3 Layout: Professional Left Sidebar + Main Clinical Workspace */
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* LEFT SIDEBAR: Document Selection + 3D Laser Scan Preview */}
          <aside className="space-y-4 lg:col-span-3">
            <Card className="p-4">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--np-border)]">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--np-text-muted)]">
                  Document Vault ({docs.length})
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setScanning(true);
                    window.setTimeout(() => setScanning(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0B5F5B] hover:underline"
                >
                  <ScanLine className="h-3 w-3" aria-hidden="true" />
                  Rescan
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {docs.map((d) => {
                  const active = currentDoc?.documentId === d.documentId;
                  return (
                    <button
                      key={d.documentId}
                      type="button"
                      onClick={() => setSelectedId(d.documentId)}
                      className={`w-full rounded-2xl border p-3 text-left transition ${
                        active
                          ? "border-[#23AFA5] bg-[#E3F5F3]/90 text-[#082F35] shadow-sm"
                          : "border-[var(--np-border)] bg-[var(--np-surface-solid)] hover:border-[#23AFA5]/50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 truncate text-xs font-bold">
                          <FileText className="h-3.5 w-3.5 shrink-0 text-[#23AFA5]" aria-hidden="true" />
                          <span className="truncate">{d.fileName}</span>
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[10px] opacity-80">
                        <span className="font-semibold uppercase">{d.type}</span>
                        <span>OCR {Math.round(d.fieldConfidence * 100)}%</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </Card>

            <div className="overflow-hidden rounded-3xl border border-[#42C9BA]/25 bg-[#082F35] p-2 shadow-lg">
              <MedicalScanViewer
                scanning={scanning}
                docLabel={currentDoc?.fileName ?? "No document"}
              />
            </div>

            <div className="rounded-2xl border border-[#ECCE93] bg-[#FDF4E3] p-3 text-[11px] font-semibold text-[#8A5608]">
              SYNTHETIC DEMONSTRATION DATA - NOT A REAL PATIENT REPORT.
            </div>
          </aside>

          {/* MAIN WORKSPACE: Metrics, 2D Reference-Range Charts, Raw Table, Summary */}
          {currentDoc && (
            <div className="space-y-5 lg:col-span-9">
              {/* Top Metrics Strip */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <MetricCard
                  accent="teal"
                  label="OCR Confidence"
                  value={`${Math.round(currentDoc.fieldConfidence * 100)}%`}
                  sublabel={`${currentDoc.pageCount} page(s)`}
                />
                <MetricCard
                  accent="sky"
                  label="Extracted Fields"
                  value={String(currentDoc.extractedFields.length)}
                  sublabel={`Type: ${currentDoc.type}`}
                />
                <MetricCard
                  accent={abnormalCount > 0 ? "amber" : "aqua"}
                  label="Out of Ref Range"
                  value={String(abnormalCount)}
                  sublabel={rangeItems.length > 0 ? `of ${rangeItems.length} ranged` : "No ref ranges"}
                />
                <MetricCard
                  accent="teal"
                  label="Status"
                  value={currentDoc.status === "needs_review" ? "Review" : "Ready"}
                  sublabel={formatShortDate(currentDoc.uploadedAt)}
                />
              </div>

              {/* Exact 2D Clinical Parameter Range Comparison (Reference 3) */}
              {rangeItems.length > 0 && (
                <DataVisualizationCard
                  title="Blood & Lab Parameters Range Comparison (Exact 2D)"
                  subtitle="Low (coral) · Supplied reference range (teal) · High (amber). Visualization does not establish a diagnosis."
                  badge={<StatusChip label="Exact Reference Ranges" tone="teal" />}
                >
                  <div className="space-y-3">
                    {rangeItems.map(({ field, parsed }) => (
                      <ClinicalRangeBar
                        key={field.key}
                        name={field.label}
                        value={parsed.val}
                        unit={field.unit ?? ""}
                        low={parsed.low}
                        high={parsed.high}
                        status={parsed.status}
                      />
                    ))}
                  </div>
                </DataVisualizationCard>
              )}

              {/* Structured Raw Extracted Data Table + Inline Edit */}
              <DataVisualizationCard
                title={`Raw Extracted Data — ${currentDoc.fileName}`}
                subtitle={`Redaction: ${currentDoc.redactionStatus} · Original file: ${currentDoc.originalFileAvailable ? "Preserved (immutable)" : "Unavailable"}`}
                badge={
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Correct document classification"
                      value={currentDoc.type}
                      onChange={(e) =>
                        void changeDocType(currentDoc.documentId, e.target.value as DocumentJob["type"])
                      }
                      className="rounded-lg border border-[var(--np-border)] bg-[var(--np-surface-solid)] px-2.5 py-1 text-xs font-semibold"
                    >
                      <option value="report">Report</option>
                      <option value="prescription">Prescription</option>
                      <option value="quotation">Quotation</option>
                      <option value="invoice">Invoice</option>
                      <option value="other">Other</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => void deleteDocument(currentDoc.documentId)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#EAB6BC] bg-[#FDEDEF] px-2.5 py-1 text-xs font-semibold text-[#A62D38]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                }
              >
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--np-border)] text-[11px] uppercase tracking-wider text-[var(--np-text-muted)]">
                        <th className="py-2 pr-3">Parameter</th>
                        <th className="py-2 pr-3">Value</th>
                        <th className="py-2 pr-3">Unit</th>
                        <th className="py-2 pr-3">Ref Range</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 pr-3">Confidence</th>
                        <th className="py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--np-border)]">
                      {currentDoc.extractedFields.map((f) => {
                        const parsed = parseRangeParameter(f.value, f.referenceRange);
                        const isEditing = editingFieldKey === f.key;
                        return (
                          <tr key={f.key} className="hover:bg-[var(--np-surface-warm)]/60">
                            <td className="py-2.5 pr-3 font-semibold">{f.label}</td>
                            <td className="py-2.5 pr-3 tabular-nums font-bold">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={editingVal}
                                  onChange={(e) => setEditingVal(e.target.value)}
                                  aria-label={`Edit ${f.label}`}
                                  className="w-28 rounded-lg border border-[#23AFA5] bg-white px-2 py-1 text-xs text-[#082F35]"
                                />
                              ) : (
                                f.value
                              )}
                            </td>
                            <td className="py-2.5 pr-3 text-[var(--np-text-muted)]">{f.unit ?? "—"}</td>
                            <td className="py-2.5 pr-3 text-[var(--np-text-muted)]">
                              {f.referenceRange ?? "—"}
                            </td>
                            <td className="py-2.5 pr-3">
                              {parsed ? (
                                <MedicalStatusIndicator status={parsed.status} />
                              ) : (
                                <MedicalStatusIndicator
                                  status={f.confidence < 0.85 ? "pending" : "verified"}
                                  label={f.confidence < 0.85 ? "Verify" : "Extracted"}
                                />
                              )}
                            </td>
                            <td className="py-2.5 pr-3 tabular-nums">
                              {Math.round(f.confidence * 100)}% (P{f.sourcePage})
                            </td>
                            <td className="py-2.5 text-right">
                              {isEditing ? (
                                <div className="inline-flex gap-1">
                                  <button
                                    type="button"
                                    onClick={() => void saveCorrection(currentDoc.documentId, f.key)}
                                    className="rounded-lg bg-[#23AFA5] px-2.5 py-1 font-bold text-white"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingFieldKey(null)}
                                    className="rounded-lg border border-[var(--np-border)] px-2 py-1"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingFieldKey(f.key);
                                    setEditingVal(f.value);
                                  }}
                                  className="font-bold text-[#0F6F6A] hover:underline"
                                >
                                  Edit
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 rounded-xl bg-[var(--np-surface-warm)] p-3 text-[11px] text-[var(--np-text-muted)]">
                  <strong>Data Retention:</strong> {currentDoc.retentionDisclosure}
                </p>
              </DataVisualizationCard>

              {/* AI-Generated Patient-Friendly Summary (Clearly separated from raw values) */}
              {currentDoc.summary && (
                <DataVisualizationCard
                  title="AI-Assisted Patient-Friendly Summary"
                  subtitle="Separated from raw extracted lab data — always confirm with a qualified doctor."
                  badge={
                    <StatusChip
                      label="Navigation Support — Not Diagnosis"
                      tone="sage"
                      icon={<Activity className="h-3.5 w-3.5" aria-hidden="true" />}
                    />
                  }
                >
                  <p className="text-sm leading-relaxed">{currentDoc.summary.patientFriendlySummary}</p>
                  <p className="mt-2 text-xs text-[var(--np-text-muted)]">
                    <strong>General terminology note:</strong> {currentDoc.summary.generalExplanation}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--np-text-muted)]">
                    Reference: {currentDoc.summary.referenceSource}
                  </p>
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#ECCE93] bg-[#FDF4E3] p-3 text-xs text-[#8A5608]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{currentDoc.summary.disclaimer}</span>
                  </div>
                </DataVisualizationCard>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
