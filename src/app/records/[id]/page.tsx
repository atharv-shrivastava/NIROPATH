"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Card } from "@/components/ui/Primitives";
import type { MedicalDocumentRecord } from "@/lib/documents/document-types";

export default function DocumentDetailPage() {
  const params = useParams<{ id: string }>();
  const [document, setDocument] = useState<MedicalDocumentRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch(`/api/documents/${encodeURIComponent(params.id)}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Document not found or access was denied.");
        const data = await response.json() as { document: MedicalDocumentRecord };
        setDocument(data.document);
      })
      .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Unable to load document."));
  }, [params.id]);

  if (error) return <Card><p className="text-sm text-[#A62D38]">{error}</p></Card>;
  if (!document) return <Card><p className="text-sm text-[var(--np-text-muted)]">Loading document…</p></Card>;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0B5F5B]">Medical Document</p>
        <h1 className="mt-1 text-2xl font-extrabold">{document.documentName}</h1>
      </div>
      {document.mimeType === "application/pdf" ? (
        <Card><iframe title={document.documentName} src={`/api/documents/${document.id}/file`} className="h-[620px] w-full rounded-xl border border-[var(--np-border)]" /></Card>
      ) : (
        <Card>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/documents/${document.id}/file`} alt={document.documentName} className="mx-auto max-h-[620px] max-w-full object-contain" />
        </Card>
      )}
      <Card>
        <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
          <div><dt className="text-[var(--np-text-muted)]">Category</dt><dd className="mt-1 font-bold">{document.category}</dd></div>
          <div><dt className="text-[var(--np-text-muted)]">Report date</dt><dd className="mt-1 font-bold">{document.reportDate ?? "Not provided"}</dd></div>
          <div><dt className="text-[var(--np-text-muted)]">Provider</dt><dd className="mt-1 font-bold">{document.healthcareProvider ?? "Not provided"}</dd></div>
          <div><dt className="text-[var(--np-text-muted)]">Doctor</dt><dd className="mt-1 font-bold">{document.doctorName ?? "Not provided"}</dd></div>
          <div><dt className="text-[var(--np-text-muted)]">Processing status</dt><dd className="mt-1 font-bold">{document.status}</dd></div>
          <div><dt className="text-[var(--np-text-muted)]">Verification</dt><dd className="mt-1 font-bold">{document.verificationStatus}</dd></div>
        </dl>
        <div className="mt-4 rounded-xl border border-[var(--np-border)] p-3">
          <h2 className="text-xs font-extrabold">Medical Analysis</h2>
          <p className="mt-1 text-xs text-[var(--np-text-muted)]">Awaiting OCR. No AI findings are fabricated for this document.</p>
        </div>
      </Card>
    </div>
  );
}
