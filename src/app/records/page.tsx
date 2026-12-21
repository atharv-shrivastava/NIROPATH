"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Download, FileText, Search, Trash2, Upload } from "lucide-react";
import { MEDICAL_DOCUMENT_CATEGORIES, type MedicalDocumentRecord } from "@/lib/documents/document-types";
import { Card, StatusChip } from "@/components/ui/Primitives";
import type { MedicalExtractionResult } from "@/lib/medical-ocr/ocr-types";

type UploadItem = {
  file: File;
  progress: number;
  status: "queued" | "uploading" | "success" | "duplicate" | "error";
  message?: string;
};

export default function MedicalRecordsPage() {
  const [documents, setDocuments] = useState<MedicalDocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [format, setFormat] = useState("");
  const [sort, setSort] = useState("uploaded-desc");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [uploadItems, setUploadItems] = useState<UploadItem[]>([]);
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const [reportDateFrom, setReportDateFrom] = useState("");
  const [reportDateTo, setReportDateTo] = useState("");
  const [uploadDateFrom, setUploadDateFrom] = useState("");
  const [uploadDateTo, setUploadDateTo] = useState("");
  const [imageZoom, setImageZoom] = useState(100);
  const [imageRotation, setImageRotation] = useState(0);
  const [extraction, setExtraction] = useState<MedicalExtractionResult | null>(null);
  const [processing, setProcessing] = useState(false);
  const [correction, setCorrection] = useState<{ fieldKey: string; rawValue: string; unit: string; referenceRange: string } | null>(null);
  const [allowExternalAi, setAllowExternalAi] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [metadata, setMetadata] = useState({ documentName: "", category: "", reportDate: "", healthcareProvider: "", doctorName: "", notes: "" });
  const inputRef = useRef<HTMLInputElement>(null);

  const loadDocuments = useCallback(async () => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (category) params.set("category", category);
    if (status) params.set("status", status);
    if (format) params.set("format", format);
    if (reportDateFrom) params.set("reportDateFrom", reportDateFrom);
    if (reportDateTo) params.set("reportDateTo", reportDateTo);
    if (uploadDateFrom) params.set("uploadDateFrom", uploadDateFrom);
    if (uploadDateTo) params.set("uploadDateTo", uploadDateTo);
    params.set("sort", sort);
    const response = await fetch(`/api/documents?${params}`, { cache: "no-store" });
    if (response.status === 401) {
      setNotice("Please sign in before accessing medical documents.");
      setDocuments([]);
    } else if (response.ok) {
      const data = await response.json() as { documents: MedicalDocumentRecord[] };
      setDocuments(data.documents);
      if (!selectedId && data.documents[0]) setSelectedId(data.documents[0].id);
    }
    setLoading(false);
  }, [search, category, status, format, sort, selectedId, reportDateFrom, reportDateTo, uploadDateFrom, uploadDateTo]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadDocuments(), 0);
    return () => window.clearTimeout(timer);
  }, [loadDocuments]);

  useEffect(() => {
    const delay = window.setTimeout(() => void loadDocuments(), 250);
    return () => window.clearTimeout(delay);
  }, [loadDocuments]);

  const selected = documents.find((document) => document.id === selectedId) ?? null;

  const selectDocument = (document: MedicalDocumentRecord) => {
    setSelectedId(document.id);
    setImageZoom(100);
    setImageRotation(0);
    setMetadata({
      documentName: document.documentName,
      category: document.category,
      reportDate: document.reportDate ?? "",
      healthcareProvider: document.healthcareProvider ?? "",
      doctorName: document.doctorName ?? "",
      notes: document.notes ?? "",
    });
    void fetch(`/api/documents/${document.id}/extracted-fields`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const data = await response.json() as { extraction?: MedicalExtractionResult | null };
        setExtraction(data.extraction ?? null);
      });
  };

  const uploadFiles = async (files: File[]) => {
    if (!files.length) return;
    uploadAbortRef.current?.abort();
    uploadAbortRef.current = new AbortController();
    setUploadItems(files.map((file) => ({ file, progress: 0, status: "queued" })));
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      setUploadItems((items) => items.map((item, i) => i === index ? { ...item, status: "uploading", progress: 35 } : item));
      const form = new FormData();
      form.append("files", file);
      form.append("documentName", file.name);
      form.append("category", category || "Other Medical Documents");
      form.append("allowDuplicate", String(allowDuplicate));
      try {
        const response = await fetch("/api/documents/upload", {
          method: "POST",
          body: form,
          signal: uploadAbortRef.current.signal,
        });
        const data = await response.json() as {
          uploaded?: MedicalDocumentRecord[];
          duplicates?: Array<{ fileName: string; duplicateId: string }>;
          failures?: Array<{ fileName: string; message: string }>;
        };
        if (response.status === 401) {
          setUploadItems((items) => items.map((item, i) => i === index ? { ...item, status: "error", progress: 100, message: "Sign in required." } : item));
        } else if (data.failures?.length) {
          setUploadItems((items) => items.map((item, i) => i === index ? { ...item, status: "error", progress: 100, message: data.failures?.[0].message } : item));
        } else if (data.duplicates?.length) {
          setUploadItems((items) => items.map((item, i) => i === index ? { ...item, status: "duplicate", progress: 100, message: "Identical document already exists. Upload cancelled." } : item));
        } else if (data.uploaded?.[0]) {
          setUploadItems((items) => items.map((item, i) => i === index ? { ...item, status: "success", progress: 100 } : item));
          setSelectedId(data.uploaded[0].id);
          setNotice(`Uploaded "${file.name}" securely.`);
        }
      } catch {
        setUploadItems((items) => items.map((item, i) => i === index ? { ...item, status: "error", progress: 100, message: "Network interruption. Retry upload." } : item));
      }
    }
    await loadDocuments();
  };

  const saveMetadata = async () => {
    if (!selected) return;
    const response = await fetch(`/api/documents/${selected.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(metadata),
    });
    if (response.ok) {
      setNotice("Document metadata updated.");
      setEditing(false);
      await loadDocuments();
    }
  };

  const deleteDocument = async () => {
    if (!selected) return;
    if (!window.confirm(`Delete "${selected.documentName}"? This also removes the original stored file.`)) return;
    const response = await fetch(`/api/documents/${selected.id}`, { method: "DELETE" });
    if (response.ok) {
      setSelectedId(null);
      setNotice("Document and its original stored file were deleted.");
      await loadDocuments();
    }
  };

  const retryProcessing = async () => {
    if (!selected) return;
    const response = await fetch(`/api/documents/${selected.id}/retry`, { method: "POST" });
    if (response.ok) {
      setNotice("Processing retry queued.");
      await loadDocuments();
    }
  };

  const processDocument = async () => {
    if (!selected) return;
    setProcessing(true);
    const form = new FormData();
    form.append("allowExternalAi", String(allowExternalAi));
    const response = await fetch(`/api/documents/${selected.id}/process`, { method: "POST", body: form });
    if (response.ok) {
      const data = await response.json() as { extraction: MedicalExtractionResult };
      setExtraction(data.extraction);
      setNotice("OCR extraction completed. Review extracted fields against the original.");
    } else {
      setNotice("OCR processing could not be completed. The original document remains available.");
    }
    setProcessing(false);
  };

  const saveFieldCorrection = async () => {
    if (!selected || !correction) return;
    const response = await fetch(`/api/documents/${selected.id}/extracted-fields`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fieldKey: correction.fieldKey,
        correctedRawValue: correction.rawValue,
        correctedUnit: correction.unit,
        correctedReferenceRange: correction.referenceRange,
        manualReviewStatus: "confirmed",
      }),
    });
    if (response.ok) {
      setExtraction((current) => current ? {
        ...current,
        fields: current.fields.map((field) => field.fieldKey === correction.fieldKey
          ? { ...field, rawValue: correction.rawValue, unit: correction.unit || undefined, referenceRange: correction.referenceRange || undefined, manualReviewStatus: "confirmed", validationStatus: "valid", flaggedUncertain: false }
          : field),
      } : current);
      setCorrection(null);
      setNotice("Extracted field correction saved. Original OCR evidence was preserved.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0B5F5B]">NIROPATH · Medical Vault</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--np-text)] sm:text-3xl">Medical Documents</h1>
          <p className="mt-1 text-sm text-[var(--np-text-muted)]">Upload, organize and open authorized medical reports.</p>
        </div>
        <button type="button" onClick={() => inputRef.current?.click()} className="cf-gradient-btn inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold">
          <Upload className="h-4 w-4" /> Upload documents
        </button>
        <input ref={inputRef} type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,image/*" className="sr-only"
          onChange={(event) => void uploadFiles(Array.from(event.target.files ?? []))} />
      </div>

      <Card>
        <div
          onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => { event.preventDefault(); setDragging(false); void uploadFiles(Array.from(event.dataTransfer.files)); }}
          className={`flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 text-center transition ${dragging ? "border-[#23AFA5] bg-[#E3F5F3]" : "border-[var(--np-border)] bg-[var(--np-surface-warm)]"}`}
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="h-7 w-7 text-[#0B5F5B]" />
          <p className="mt-2 text-sm font-bold">Drop medical documents here</p>
          <p className="mt-1 text-xs text-[var(--np-text-muted)]">PDF, JPG, JPEG, PNG or WEBP · 15 MB maximum each</p>
        </div>
        {uploadItems.length > 0 && (
          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input type="checkbox" checked={allowDuplicate} onChange={(event) => setAllowDuplicate(event.target.checked)} />
                Retain a separate copy for duplicate documents
              </label>
              <button type="button" onClick={() => uploadAbortRef.current?.abort()} className="rounded-lg border border-[var(--np-border)] px-3 py-1.5 text-xs font-bold">
                Cancel remaining uploads
              </button>
            </div>
            {uploadItems.map((item, index) => (
              <div key={`${item.file.name}-${index}`} className="rounded-xl border border-[var(--np-border)] p-3 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate font-semibold">{item.file.name}</span>
                  <span className="font-bold">{item.status}</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--np-border)]">
                  <div className="h-full bg-[#23AFA5] transition-all" style={{ width: `${item.progress}%` }} />
                </div>
                {item.message && <p className="mt-2 text-[11px] text-[#A62D38]">{item.message}</p>}
              </div>
            ))}
          </div>
        )}
      </Card>

      {notice && <div role="status" className="rounded-xl border border-[#9AD8D2] bg-[#E3F5F3] px-4 py-2.5 text-xs font-semibold text-[#08514C]">{notice}</div>}

      <div className="grid grid-cols-1 gap-2 md:grid-cols-6">
        <label className="relative md:col-span-2">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--np-text-muted)]" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, provider or doctor" className="w-full rounded-xl border border-[var(--np-border)] bg-[var(--np-surface-solid)] py-2.5 pl-9 pr-3 text-xs" />
        </label>
        <select value={category} onChange={(event) => setCategory(event.target.value)} className="rounded-xl border border-[var(--np-border)] bg-[var(--np-surface-solid)] px-3 py-2 text-xs">
          <option value="">All categories</option>
          {MEDICAL_DOCUMENT_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <select value={format} onChange={(event) => setFormat(event.target.value)} className="rounded-xl border border-[var(--np-border)] bg-[var(--np-surface-solid)] px-3 py-2 text-xs">
          <option value="">All formats</option><option value="PDF">PDF</option><option value="JPEG">JPEG</option><option value="JPG">JPG</option><option value="PNG">PNG</option><option value="WEBP">WEBP</option>
        </select>
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-xl border border-[var(--np-border)] bg-[var(--np-surface-solid)] px-3 py-2 text-xs">
          <option value="">All processing statuses</option>
          <option value="QUEUED">Queued</option>
          <option value="PROCESSING">Processing</option>
          <option value="PROCESSED">Processed</option>
          <option value="FAILED">Failed</option>
          <option value="NEEDS_REVIEW">Needs review</option>
        </select>
        <select value={sort} onChange={(event) => setSort(event.target.value)} className="rounded-xl border border-[var(--np-border)] bg-[var(--np-surface-solid)] px-3 py-2 text-xs">
          <option value="uploaded-desc">Recently uploaded</option><option value="uploaded-asc">Oldest uploaded</option><option value="report-desc">Newest report</option><option value="report-asc">Oldest report</option><option value="name-asc">Alphabetical</option>
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <label className="text-[11px] text-[var(--np-text-muted)]">
          Report date from
          <input type="date" value={reportDateFrom} onChange={(event) => setReportDateFrom(event.target.value)} className="mt-1 w-full rounded-xl border border-[var(--np-border)] bg-[var(--np-surface-solid)] px-3 py-2 text-xs" />
        </label>
        <label className="text-[11px] text-[var(--np-text-muted)]">
          Report date to
          <input type="date" value={reportDateTo} onChange={(event) => setReportDateTo(event.target.value)} className="mt-1 w-full rounded-xl border border-[var(--np-border)] bg-[var(--np-surface-solid)] px-3 py-2 text-xs" />
        </label>
        <label className="text-[11px] text-[var(--np-text-muted)]">
          Upload date from
          <input type="date" value={uploadDateFrom} onChange={(event) => setUploadDateFrom(event.target.value)} className="mt-1 w-full rounded-xl border border-[var(--np-border)] bg-[var(--np-surface-solid)] px-3 py-2 text-xs" />
        </label>
        <label className="text-[11px] text-[var(--np-text-muted)]">
          Upload date to
          <input type="date" value={uploadDateTo} onChange={(event) => setUploadDateTo(event.target.value)} className="mt-1 w-full rounded-xl border border-[var(--np-border)] bg-[var(--np-surface-solid)] px-3 py-2 text-xs" />
        </label>
      </div>

      {loading ? (
        <Card><p className="text-sm text-[var(--np-text-muted)]">Loading document library…</p></Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <aside className="space-y-2 lg:col-span-4">
            {documents.length === 0 ? (
              <Card><p className="text-sm text-[var(--np-text-muted)]">No documents match this view.</p></Card>
            ) : documents.map((document) => (
              <button key={document.id} type="button" onClick={() => selectDocument(document)}
                className={`w-full rounded-2xl border p-3 text-left ${selectedId === document.id ? "border-[#23AFA5] bg-[#E3F5F3]" : "border-[var(--np-border)] bg-[var(--np-surface-solid)]"}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0"><p className="flex items-center gap-1.5 truncate text-xs font-bold"><FileText className="h-4 w-4 shrink-0 text-[#0B5F5B]" />{document.documentName}</p><p className="mt-1 text-[11px] text-[var(--np-text-muted)]">{document.category}</p></div>
                  <StatusChip label={document.status} tone={document.status === "QUEUED" ? "amber" : "teal"} />
                </div>
              </button>
            ))}
          </aside>

          <main className="space-y-4 lg:col-span-8">
            {!selected ? <Card><p className="text-sm text-[var(--np-text-muted)]">Select a document to preview and manage it.</p></Card> : (
              <>
                <Card>
                  {selected.mimeType === "application/pdf" ? (
                    <iframe title={selected.documentName} src={`/api/documents/${selected.id}/file`} className="h-[520px] w-full rounded-xl border border-[var(--np-border)] bg-white" />
                  ) : (
                    <div className="relative flex min-h-96 items-center justify-center overflow-auto rounded-xl border border-[var(--np-border)] bg-[#111827]">
                      <div className="absolute left-3 top-3 z-10 flex gap-2 rounded-lg bg-white/95 p-1.5">
                        <button type="button" onClick={() => setImageZoom((value) => Math.max(25, value - 25))} className="rounded px-2 py-1 text-xs font-bold">−</button>
                        <span className="px-1 py-1 text-xs font-bold">{imageZoom}%</span>
                        <button type="button" onClick={() => setImageZoom((value) => Math.min(300, value + 25))} className="rounded px-2 py-1 text-xs font-bold">+</button>
                        <button type="button" onClick={() => setImageRotation((value) => (value + 90) % 360)} className="rounded px-2 py-1 text-xs font-bold">Rotate</button>
                        <button type="button" onClick={async (event) => {
                          const container = event.currentTarget.closest("div.relative");
                          if (container && document.fullscreenEnabled) await container.requestFullscreen();
                        }} className="rounded px-2 py-1 text-xs font-bold">Fit/fullscreen</button>
                      </div>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/documents/${selected.id}/file`} alt={selected.documentName} style={{ transform: `scale(${imageZoom / 100}) rotate(${imageRotation}deg)` }} className="max-h-[520px] max-w-full object-contain transition-transform" />
                    </div>
                  )}
                </Card>
                <Card>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h2 className="text-lg font-extrabold">{selected.documentName}</h2>
                      <p className="mt-1 text-xs text-[var(--np-text-muted)]">{selected.category} · {selected.format} · {Math.round(selected.fileSizeBytes / 1024)} KB</p>
                      <p className="mt-1 text-xs text-[var(--np-text-muted)]">Uploaded {new Date(selected.uploadedAt).toLocaleString()}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <a href={`/api/documents/${selected.id}/file`} download={selected.originalFileName} className="inline-flex items-center gap-1 rounded-lg border border-[var(--np-border)] px-3 py-2 text-xs font-bold"><Download className="h-3.5 w-3.5" />Download</a>
                      <button type="button" onClick={() => setEditing((value) => !value)} className="rounded-lg border border-[var(--np-border)] px-3 py-2 text-xs font-bold">Edit metadata</button>
                      <button type="button" onClick={() => void retryProcessing()} className="rounded-lg border border-[var(--np-border)] px-3 py-2 text-xs font-bold">Retry processing</button>
                      <button type="button" onClick={() => void deleteDocument()} className="inline-flex items-center gap-1 rounded-lg border border-[#EAB6BC] bg-[#FDEDEF] px-3 py-2 text-xs font-bold text-[#A62D38]"><Trash2 className="h-3.5 w-3.5" />Delete</button>
                    </div>
                  </div>

                  {editing ? (
                    <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                      <input value={metadata.documentName} onChange={(event) => setMetadata((value) => ({ ...value, documentName: event.target.value }))} placeholder="Document name" className="rounded-xl border border-[var(--np-border)] px-3 py-2 text-xs" />
                      <select value={metadata.category} onChange={(event) => setMetadata((value) => ({ ...value, category: event.target.value }))} className="rounded-xl border border-[var(--np-border)] px-3 py-2 text-xs">{MEDICAL_DOCUMENT_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select>
                      <input type="date" value={metadata.reportDate} onChange={(event) => setMetadata((value) => ({ ...value, reportDate: event.target.value }))} className="rounded-xl border border-[var(--np-border)] px-3 py-2 text-xs" />
                      <input value={metadata.healthcareProvider} onChange={(event) => setMetadata((value) => ({ ...value, healthcareProvider: event.target.value }))} placeholder="Hospital or laboratory" className="rounded-xl border border-[var(--np-border)] px-3 py-2 text-xs" />
                      <input value={metadata.doctorName} onChange={(event) => setMetadata((value) => ({ ...value, doctorName: event.target.value }))} placeholder="Doctor name" className="rounded-xl border border-[var(--np-border)] px-3 py-2 text-xs" />
                      <textarea value={metadata.notes} onChange={(event) => setMetadata((value) => ({ ...value, notes: event.target.value }))} placeholder="Notes" className="min-h-20 rounded-xl border border-[var(--np-border)] px-3 py-2 text-xs md:col-span-2" />
                      <button type="button" onClick={() => void saveMetadata()} className="cf-gradient-btn rounded-xl px-4 py-2 text-xs font-bold md:w-fit">Save changes</button>
                    </div>
                  ) : (
                    <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                      <div><dt className="text-[var(--np-text-muted)]">Report date</dt><dd className="mt-1 font-semibold">{selected.reportDate ?? "Not provided"}</dd></div>
                      <div><dt className="text-[var(--np-text-muted)]">Provider</dt><dd className="mt-1 font-semibold">{selected.healthcareProvider ?? "Not provided"}</dd></div>
                      <div><dt className="text-[var(--np-text-muted)]">Doctor</dt><dd className="mt-1 font-semibold">{selected.doctorName ?? "Not provided"}</dd></div>
                      <div><dt className="text-[var(--np-text-muted)]">Verification</dt><dd className="mt-1 font-semibold">{selected.verificationStatus}</dd></div>
                      <div className="sm:col-span-2"><dt className="text-[var(--np-text-muted)]">Notes</dt><dd className="mt-1 font-semibold">{selected.notes || "No notes"}</dd></div>
                    </dl>
                  )}
                  <div className="mt-4 rounded-xl border border-[var(--np-border)] bg-[var(--np-surface-warm)] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-extrabold">Medical Analysis</h3>
                        <p className="mt-1 text-xs text-[var(--np-text-muted)]">
                          {extraction ? `${extraction.status} · ${extraction.fields.length} structured field(s) · ${extraction.pages.length} page(s)` : "Awaiting OCR. No extracted findings are fabricated."}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="flex items-center gap-2 text-[11px] font-semibold">
                          <input type="checkbox" checked={allowExternalAi} onChange={(event) => setAllowExternalAi(event.target.checked)} />
                          Authorized Gemini Vision
                        </label>
                        <button type="button" disabled={processing} onClick={() => void processDocument()} className="cf-gradient-btn rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-60">
                          {processing ? "Processing…" : "Process OCR"}
                        </button>
                      </div>
                    </div>
                    {extraction && (
                      <div className="mt-3 space-y-2">
                        {extraction.pages.map((page) => (
                          <div key={page.pageNumber} className="flex items-center justify-between rounded-lg border border-[var(--np-border)] bg-white px-3 py-2 text-[11px]">
                            <span>Page {page.pageNumber}</span>
                            <span className="font-bold">{page.qualityStatus} · {page.engineName}</span>
                          </div>
                        ))}
                        {extraction.fields.length === 0 ? (
                          <p className="text-xs text-[var(--np-text-muted)]">No structured parameters were extracted. Review the original or retry with external AI enabled.</p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full min-w-[620px] text-left text-xs">
                              <thead><tr className="border-b border-[var(--np-border)]"><th className="py-2">Parameter</th><th>Value</th><th>Unit</th><th>Reference</th><th>Page</th><th>Review</th></tr></thead>
                              <tbody>
                                {extraction.fields.map((field) => (
                                  <tr key={`${field.fieldKey}-${field.sourcePage}-${field.rawValue}`} className="border-b border-[var(--np-border)]">
                                    <td className="py-2 pr-2 font-semibold">{field.fieldName}</td>
                                    <td className="pr-2">{field.rawValue}</td>
                                    <td className="pr-2">{field.unit ?? "—"}</td>
                                    <td className="pr-2">{field.referenceRange ?? "—"}</td>
                                    <td>{field.sourcePage}</td>
                                    <td>
                                      <button type="button" onClick={() => setCorrection({ fieldKey: field.fieldKey, rawValue: field.rawValue, unit: field.unit ?? "", referenceRange: field.referenceRange ?? "" })} className="text-[#0B5F5B] underline">
                                        {field.manualReviewStatus}
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                        {correction && (
                          <div className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--np-border)] bg-white p-3 md:grid-cols-4">
                            <input value={correction.rawValue} onChange={(event) => setCorrection((value) => value ? { ...value, rawValue: event.target.value } : value)} aria-label="Corrected value" className="rounded-lg border border-[var(--np-border)] px-2 py-1.5" />
                            <input value={correction.unit} onChange={(event) => setCorrection((value) => value ? { ...value, unit: event.target.value } : value)} aria-label="Corrected unit" placeholder="Unit" className="rounded-lg border border-[var(--np-border)] px-2 py-1.5" />
                            <input value={correction.referenceRange} onChange={(event) => setCorrection((value) => value ? { ...value, referenceRange: event.target.value } : value)} aria-label="Corrected reference range" placeholder="Reference range" className="rounded-lg border border-[var(--np-border)] px-2 py-1.5" />
                            <button type="button" onClick={() => void saveFieldCorrection()} className="rounded-lg bg-[#0B5F5B] px-3 py-1.5 font-bold text-white">Save correction</button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </Card>
              </>
            )}
          </main>
        </div>
      )}
    </div>
  );
}
