"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, FileText, Trash2, Upload } from "lucide-react";
import { trackEvent } from "@/lib/analytics-client";
import { formatShortDate } from "@/lib/format";
import type { DocumentJob } from "@/lib/types";
import { Card, SkeletonCard, StatusChip } from "@/components/ui/Primitives";

export default function MedicalRecordsPage() {
  const [docs, setDocs] = useState<DocumentJob[]>([]);
  const [selectedId, setSelectedId] = useState<string>("doc-lab-01");
  const [loading, setLoading] = useState(true);
  const [uploadType, setUploadType] = useState<DocumentJob["type"]>("report");
  const [editingFieldKey, setEditingFieldKey] = useState<string | null>(null);
  const [editingVal, setEditingVal] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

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

  const handleFileUpload = async (fileName: string) => {
    const res = await fetch("/api/records", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName, type: uploadType, pageCount: 1 }),
    });
    if (res.ok) {
      const data = (await res.json()) as { document: DocumentJob };
      setDocs((prev) => [data.document, ...prev]);
      setSelectedId(data.document.documentId);
      setNotice(`Uploaded "${fileName}". Original remains preserved; review OCR fields below.`);
      void trackEvent({ name: "document_uploaded", route: "/records", meta: { type: uploadType } });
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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#132624]">Medical Records & Report Summary</h1>
        <p className="mt-1 text-sm text-[#475E5B]">
          Upload PDFs or images, verify OCR confidence side-by-side without overwriting the original, and read plain-language summaries with strict clinical restraint.
        </p>
      </div>

      {/* Upload Zone (Keyboard accessible file picker + drag-and-drop) */}
      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#132624]">Upload Medical Document</h2>
            <p className="text-xs text-[#475E5B]">
              Accepted formats: PDF, PNG, JPG, JPEG · Max size: 15 MB · Original file is never overwritten.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Document classification type"
              value={uploadType}
              onChange={(e) => setUploadType(e.target.value as DocumentJob["type"])}
              className="rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] px-3 py-2 text-xs font-semibold"
            >
              <option value="report">Report</option>
              <option value="prescription">Prescription</option>
              <option value="quotation">Quotation</option>
              <option value="invoice">Invoice</option>
              <option value="other">Other</option>
            </select>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F5C54] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B4640]">
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Choose File</span>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileUpload(file.name);
                }}
              />
            </label>

            <button
              type="button"
              onClick={() => void handleFileUpload(`sample_${uploadType}_${Date.now().toString().slice(-3)}.pdf`)}
              className="rounded-xl border border-[#0F5C54] px-3 py-2 text-xs font-semibold text-[#0F5C54] hover:bg-[#E6F2F0]"
            >
              Simulate Sample Upload
            </button>
          </div>
        </div>
      </Card>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#B2D3CE] bg-[#E6F2F0] px-4 py-2.5 text-xs font-semibold text-[#0B4640]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          {notice}
        </div>
      )}

      {loading ? (
        <SkeletonCard lines={5} />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Document List */}
          <div className="space-y-2.5 lg:col-span-4">
            {docs.map((d) => (
              <button
                key={d.documentId}
                type="button"
                onClick={() => setSelectedId(d.documentId)}
                className={`w-full rounded-2xl border p-3.5 text-left transition ${
                  currentDoc?.documentId === d.documentId
                    ? "border-[#0F5C54] bg-[#E6F2F0]"
                    : "border-[#D4DFDC] bg-white hover:bg-[#FAF9F6]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 truncate text-xs font-bold text-[#132624]">
                    <FileText className="h-4 w-4 shrink-0 text-[#0F5C54]" aria-hidden="true" />
                    <span className="truncate">{d.fileName}</span>
                  </span>
                  <StatusChip
                    label={d.status === "needs_review" ? "Needs review" : "Ready"}
                    tone={d.status === "needs_review" ? "amber" : "teal"}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-[#475E5B]">
                  Type: <strong className="uppercase">{d.type}</strong> · OCR {Math.round(d.fieldConfidence * 100)}% · {d.pageCount}p · {formatShortDate(d.uploadedAt)}
                </p>
              </button>
            ))}
          </div>

          {/* Side-by-Side Original & Editable Extraction + Report Summary */}
          {currentDoc && (
            <div className="space-y-4 lg:col-span-8">
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4ECEA] pb-3">
                  <div>
                    <h2 className="text-base font-bold text-[#132624]">{currentDoc.fileName}</h2>
                    <p className="text-xs text-[#475E5B]">
                      Redaction: <strong>{currentDoc.redactionStatus}</strong> · Original available:{" "}
                      <strong>{currentDoc.originalFileAvailable ? "Yes (preserved)" : "No"}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Correct document classification"
                      value={currentDoc.type}
                      onChange={(e) =>
                        void changeDocType(currentDoc.documentId, e.target.value as DocumentJob["type"])
                      }
                      className="rounded-lg border border-[#D4DFDC] bg-[#F8F7F3] px-2.5 py-1.5 text-xs font-semibold"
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
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E7B7B7] bg-[#FCEEEE] px-2.5 py-1.5 text-xs font-semibold text-[#8E2323]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </div>

                {/* Side-by-Side Panel */}
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {/* Original File Representation */}
                  <div className="rounded-2xl border border-[#D4DFDC] bg-[#FAF9F6] p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-[#475E5B]">
                      Original Source Preview (Immutable)
                    </p>
                    <div className="mt-3 space-y-2 rounded-xl border border-[#E4ECEA] bg-white p-3 font-mono text-xs text-[#132624]">
                      <p className="font-bold">{currentDoc.fileName}</p>
                      <p className="text-[#475E5B]">Pages: {currentDoc.pageCount} · PII Masked View</p>
                      <hr className="border-[#E4ECEA]" />
                      {currentDoc.extractedFields.map((f) => (
                        <p key={f.key}>
                          [P{f.sourcePage} · {f.sourceRegion}] {f.label}: {f.value} {f.unit ?? ""}
                        </p>
                      ))}
                    </div>
                  </div>

                  {/* Extracted Fields with Confidence & Edit */}
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-wide text-[#475E5B]">
                      Extracted Fields (Click Edit to Correct)
                    </p>
                    {currentDoc.extractedFields.map((f) => {
                      const lowConf = f.confidence < 0.85;
                      const isEditing = editingFieldKey === f.key;
                      return (
                        <div
                          key={f.key}
                          className={`rounded-xl border p-3 text-xs ${
                            lowConf
                              ? "border-[#E8CC99] bg-[#FDF5E6]"
                              : "border-[#D4DFDC] bg-white"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#132624]">{f.label}</span>
                            <StatusChip
                              label={`${Math.round(f.confidence * 100)}% conf · P${f.sourcePage}`}
                              tone={lowConf ? "amber" : "teal"}
                            />
                          </div>
                          {isEditing ? (
                            <div className="mt-2 flex gap-2">
                              <input
                                type="text"
                                value={editingVal}
                                onChange={(e) => setEditingVal(e.target.value)}
                                aria-label={`Edit ${f.label}`}
                                className="flex-1 rounded-lg border border-[#0F5C54] px-2 py-1 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => void saveCorrection(currentDoc.documentId, f.key)}
                                className="rounded-lg bg-[#0F5C54] px-2.5 py-1 font-semibold text-white"
                              >
                                Save
                              </button>
                            </div>
                          ) : (
                            <div className="mt-1.5 flex items-center justify-between gap-2">
                              <span>
                                <strong className="text-sm text-[#132624]">
                                  {f.value} {f.unit ?? ""}
                                </strong>
                                {f.referenceRange && (
                                  <span className="ml-2 text-[#475E5B]">
                                    (Ref: {f.referenceRange})
                                  </span>
                                )}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingFieldKey(f.key);
                                  setEditingVal(f.value);
                                }}
                                className="font-semibold text-[#0F5C54] hover:underline"
                              >
                                Edit
                              </button>
                            </div>
                          )}
                          <p className="mt-1 text-[11px] text-[#475E5B]">
                            Region: {f.sourceRegion}
                            {f.correctedBy ? ` · Corrected by ${f.correctedBy}` : ""}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <p className="mt-4 rounded-xl bg-[#EDF2EF] p-3 text-xs text-[#354E47]">
                  <strong>Data Retention:</strong> {currentDoc.retentionDisclosure}
                </p>
              </Card>

              {/* Medical Report Summary (PRD 8.5: clinical restraint, exact units, doctor instruction) */}
              {currentDoc.summary && (
                <Card>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-[#132624]">
                      Patient-Friendly Report Summary
                    </h3>
                    <StatusChip label="Navigation Support — Not Diagnosis" tone="sage" />
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#132624]">
                    {currentDoc.summary.patientFriendlySummary}
                  </p>
                  <p className="mt-2 text-xs text-[#475E5B]">
                    <strong>General terminology note:</strong> {currentDoc.summary.generalExplanation}
                  </p>
                  <p className="mt-1 text-[11px] text-[#475E5B]">
                    Reference: {currentDoc.summary.referenceSource}
                  </p>
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#E8CC99] bg-[#FDF5E6] p-3 text-xs text-[#855207]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{currentDoc.summary.disclaimer}</span>
                  </div>
                </Card>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
