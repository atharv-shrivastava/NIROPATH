import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import type { DocumentJob } from "@/lib/types";

export async function GET() {
  const store = getStore();
  return NextResponse.json({ documents: store.documents });
}

export async function POST(request: Request) {
  const store = getStore();
  const body = (await request.json()) as {
    fileName: string;
    type: DocumentJob["type"];
    pageCount?: number;
  };

  if (!body.fileName) {
    return NextResponse.json(
      { code: "MISSING_FILE", message: "File name is required.", retriable: false, traceId: `tr_${Date.now()}` },
      { status: 400 }
    );
  }

  const newDoc: DocumentJob = {
    documentId: `doc-${Date.now().toString(36)}`,
    fileName: body.fileName,
    type: body.type ?? "report",
    status: "needs_review",
    processingProgress: 100,
    pageCount: body.pageCount ?? 1,
    uploadedAt: new Date().toISOString(),
    fieldConfidence: 0.84,
    redactionStatus: "pii_masked",
    originalFileAvailable: true,
    sourceType: "user_uploaded",
    isSynthetic: true,
    extractedFields: [
      {
        key: "doc_date",
        label: "Document Date",
        value: "2026-12-20",
        confidence: 0.91,
        sourcePage: 1,
        sourceRegion: "Top header",
      },
      {
        key: "primary_value",
        label: body.type === "invoice" ? "Printed Total" : "Key Measurement",
        value: body.type === "invoice" ? "31365" : "118",
        unit: body.type === "invoice" ? "INR" : "mg/dL",
        referenceRange: body.type === "invoice" ? undefined : "70 - 110 mg/dL (Fasting)",
        confidence: 0.74,
        sourcePage: 1,
        sourceRegion: "Body section (verify OCR)",
      },
    ],
    summary:
      body.type === "report"
        ? {
            patientFriendlySummary:
              "Uploaded report processed in demo OCR pipeline. Key value 118 mg/dL has 74% OCR confidence—please verify against the original file.",
            keyMeasurements: [
              {
                name: "Key Measurement",
                value: "118",
                unit: "mg/dL",
                referenceRange: "70 - 110 mg/dL",
                date: "2026-12-20",
                lowConfidence: true,
              },
            ],
            generalExplanation:
              "Extracted fields preserve original units and reference intervals without clinical diagnosis.",
            referenceSource: "NIROPATH OCR Extractor (Demo)",
            disclaimer:
              "Navigation support only. Please review clinical interpretation with a qualified physician.",
          }
        : undefined,
    retentionDisclosure:
      "Original file and extracted fields remain separated; click Delete Document anytime to purge.",
  };

  store.documents.unshift(newDoc);
  return NextResponse.json({ document: newDoc }, { status: 201 });
}

export async function PATCH(request: Request) {
  const store = getStore();
  const body = (await request.json()) as {
    documentId: string;
    type?: DocumentJob["type"];
    fieldKey?: string;
    newValue?: string;
    redactionStatus?: DocumentJob["redactionStatus"];
  };

  const doc = store.documents.find((d) => d.documentId === body.documentId);
  if (!doc) {
    return NextResponse.json(
      { code: "DOC_NOT_FOUND", message: "Document not found.", retriable: false, traceId: `tr_${Date.now()}` },
      { status: 404 }
    );
  }

  if (body.type) doc.type = body.type;
  if (body.redactionStatus) doc.redactionStatus = body.redactionStatus;

  if (body.fieldKey && typeof body.newValue === "string") {
    const field = doc.extractedFields.find((f) => f.key === body.fieldKey);
    if (field) {
      field.value = body.newValue;
      field.confidence = 1.0;
      field.correctedBy = store.session.userName;
      field.correctedAt = new Date().toISOString();
      doc.status = "ready";
    }
  }

  return NextResponse.json({ document: doc });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const documentId = searchParams.get("documentId");
  const store = getStore();
  const before = store.documents.length;
  store.documents = store.documents.filter((d) => d.documentId !== documentId);
  if (store.documents.length === before) {
    return NextResponse.json(
      { code: "DOC_NOT_FOUND", message: "Document not found.", retriable: false, traceId: `tr_${Date.now()}` },
      { status: 404 }
    );
  }
  return NextResponse.json({ deleted: true, documentId });
}
