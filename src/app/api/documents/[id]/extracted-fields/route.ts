import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { getDocumentOwnerContext } from "@/lib/documents/document-access";
import { getDocument } from "@/lib/documents/document-service";
import { getExtraction } from "@/lib/medical-ocr/ocr-persistence";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await getDocumentOwnerContext();
  if (!auth) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Authentication required." }, { status: 401 });
  const { id } = await context.params;
  const document = await getDocument(auth.ownerUserId, id);
  if (!document) return NextResponse.json({ code: "NOT_FOUND", message: "Document not found." }, { status: 404 });
  const extraction = await getExtraction(auth.ownerUserId, id);
  if (!extraction) return NextResponse.json({ fields: [], extraction: null, awaiting: true });
  return NextResponse.json({ fields: extraction.fields, extraction, awaiting: false });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await getDocumentOwnerContext();
  if (!auth) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Authentication required." }, { status: 401 });
  const { id } = await context.params;
  const document = await getDocument(auth.ownerUserId, id);
  if (!document) return NextResponse.json({ code: "NOT_FOUND", message: "Document not found." }, { status: 404 });
  const body = await request.json() as {
    fieldKey?: string;
    correctedRawValue?: string;
    correctedUnit?: string;
    correctedReferenceRange?: string;
    manualReviewStatus?: "pending" | "confirmed" | "rejected";
  };
  if (!body.fieldKey) return NextResponse.json({ code: "INVALID_FIELD", message: "A field key is required." }, { status: 400 });

  if (process.env.DATABASE_URL) {
    const sql = neon(process.env.DATABASE_URL);
    await sql.query(
      `UPDATE extracted_fields SET
         corrected_raw_value = COALESCE($1, corrected_raw_value),
         corrected_unit = COALESCE($2, corrected_unit),
         corrected_reference_range = COALESCE($3, corrected_reference_range),
         manual_review_status = COALESCE($4, manual_review_status),
         validation_status = CASE WHEN $4 = 'confirmed' THEN 'valid' ELSE validation_status END,
         corrected_by = $5,
         reviewed_by = $5,
         review_timestamp = NOW(),
         corrected_at = NOW()
       WHERE document_id = $6 AND field_key = $7`,
      [body.correctedRawValue ?? null, body.correctedUnit ?? null, body.correctedReferenceRange ?? null,
       body.manualReviewStatus ?? null, auth.displayName, id, body.fieldKey]
    );
  } else {
    const extraction = await getExtraction(auth.ownerUserId, id);
    if (extraction) {
      const field = extraction.fields.find((item) => item.fieldKey === body.fieldKey);
      if (field) {
        if (body.correctedRawValue !== undefined) field.rawValue = body.correctedRawValue;
        if (body.correctedUnit !== undefined) field.unit = body.correctedUnit;
        if (body.correctedReferenceRange !== undefined) field.referenceRange = body.correctedReferenceRange;
        if (body.manualReviewStatus) field.manualReviewStatus = body.manualReviewStatus;
        field.validationStatus = body.manualReviewStatus === "confirmed" ? "valid" : "pending";
        const { saveExtraction } = await import("@/lib/medical-ocr/ocr-persistence");
        await saveExtraction(auth.ownerUserId, extraction);
      }
    }
  }
  return NextResponse.json({ corrected: true, fieldKey: body.fieldKey });
}
