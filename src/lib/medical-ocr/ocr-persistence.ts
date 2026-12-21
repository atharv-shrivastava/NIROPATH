import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { neon } from "@neondatabase/serverless";
import type { MedicalExtractionResult, MedicalExtractedField } from "./ocr-types";

const localRoot = path.join(process.cwd(), ".niropath-data");
const localIndex = path.join(localRoot, "medical-extractions.json");

function db() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured");
  return neon(process.env.DATABASE_URL);
}

async function readLocalIndex(): Promise<Record<string, MedicalExtractionResult>> {
  try {
    return JSON.parse(await readFile(localIndex, "utf8")) as Record<string, MedicalExtractionResult>;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
}

async function writeLocalIndex(index: Record<string, MedicalExtractionResult>) {
  await mkdir(localRoot, { recursive: true });
  await writeFile(localIndex, JSON.stringify(index, null, 2), { mode: 0o600 });
}

export async function saveExtraction(ownerUserId: string, result: MedicalExtractionResult) {
  if (!process.env.DATABASE_URL) {
    const index = await readLocalIndex();
    index[result.documentId] = result;
    await writeLocalIndex(index);
    return result;
  }

  const sql = db();
  await sql.query(
    `UPDATE medical_documents SET processing_status = $1, status = $1, updated_at = NOW()
     WHERE document_id = $2 AND owner_user_id = $3`,
    [result.status, result.documentId, ownerUserId]
  );
  await sql.query(
    `INSERT INTO document_processing_jobs
      (document_id, engine_mode, overall_confidence, uncertain_field_count, status,
       processing_status, provider_name, model_version, external_ai_used,
       pipeline_stage, retry_count, metadata_json)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [result.documentId, "medical_ocr", null,
     result.fields.filter((field) => field.flaggedUncertain).length,
     result.status, result.status, result.providerName, result.modelVersion ?? null,
     result.externalAiUsed, "PERSISTED", 0, JSON.stringify({ processedAt: result.processedAt })]
  );
  await sql.query(`DELETE FROM document_pages WHERE document_id = $1`, [result.documentId]);
  await sql.query(`DELETE FROM extracted_fields WHERE document_id = $1`, [result.documentId]);

  for (const page of result.pages) {
    await sql.query(
      `INSERT INTO document_pages
        (document_id, page_number, preprocessing_profile, raw_ocr_text, status,
         quality_status, engine_name, engine_version, blocks_json, processed_at, quality_json)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [result.documentId, page.pageNumber, {}, page.text, result.status,
       page.qualityStatus, page.engineName, page.engineVersion, JSON.stringify(page.blocks),
       page.processedAt, JSON.stringify(page.qualityDetails)]
    );
  }

  for (const field of result.fields) {
    await sql.query(
      `INSERT INTO extracted_fields
        (document_id, field_key, field_name, raw_value, numeric_value, unit,
         reference_range, source_reported_status, confidence, source_page, source_region,
         flagged_uncertain, original_field_name, canonical_field_name, raw_value_original,
         qualitative_value, normalized_unit, lower_reference_bound, upper_reference_bound,
         comparison_operator, specimen_type, collection_date, report_date, source_text,
         bounding_box, ocr_confidence, extraction_confidence, confidence_category,
         extraction_method, provider_name, model_version, validation_status,
         manual_review_status, uncertainty_reason)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34)`,
      [result.documentId, field.fieldKey, field.fieldName, field.rawValue, field.numericValue ?? null,
       field.unit ?? null, field.referenceRange ?? null, field.sourceReportedStatus ?? "unspecified",
       field.extractionConfidence, field.sourcePage, "OCR source evidence",
       field.flaggedUncertain, field.originalFieldName, field.canonicalFieldName ?? null,
       field.rawValue, field.qualitativeValue ?? null, field.unit ?? null,
       field.lowerReferenceBound ?? null, field.upperReferenceBound ?? null,
       field.comparisonOperator ?? null, field.specimenType ?? null, field.collectionDate ?? null,
       field.reportDate ?? null, field.sourceText, field.boundingBox ? JSON.stringify(field.boundingBox) : null,
       field.ocrConfidence ?? null, field.extractionConfidence, field.confidenceCategory,
       field.extractionMethod, field.providerName, field.modelVersion ?? null,
       field.validationStatus, field.manualReviewStatus, field.uncertaintyReason ?? null]
    );
  }

  await sql.query(
    `INSERT INTO document_extraction_metadata
      (document_id, patient_name, patient_age, patient_sex, patient_identifier,
       laboratory_name, hospital_name, referring_doctor, collection_date, sample_type,
       report_identifier, page_count, report_status, ownership_review_required, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,NOW())
     ON CONFLICT (document_id) DO UPDATE SET
       patient_name = EXCLUDED.patient_name,
       patient_age = EXCLUDED.patient_age,
       patient_sex = EXCLUDED.patient_sex,
       patient_identifier = EXCLUDED.patient_identifier,
       laboratory_name = EXCLUDED.laboratory_name,
       hospital_name = EXCLUDED.hospital_name,
       referring_doctor = EXCLUDED.referring_doctor,
       collection_date = EXCLUDED.collection_date,
       sample_type = EXCLUDED.sample_type,
       report_identifier = EXCLUDED.report_identifier,
       page_count = EXCLUDED.page_count,
       report_status = EXCLUDED.report_status,
       ownership_review_required = EXCLUDED.ownership_review_required,
       updated_at = NOW()`,
    [result.documentId, result.metadata.patientName ?? null, result.metadata.patientAge ?? null,
     result.metadata.patientSex ?? null, result.metadata.patientIdentifier ?? null,
     result.metadata.laboratoryName ?? null, result.metadata.hospitalName ?? null,
     result.metadata.referringDoctor ?? null, result.metadata.collectionDate ?? null,
     result.metadata.sampleType ?? null, result.metadata.reportIdentifier ?? null,
     result.metadata.pageCount, result.metadata.reportStatus ?? null,
     result.metadata.ownershipReviewRequired]
  );

  return result;
}

export async function getExtraction(ownerUserId: string, documentId: string) {
  if (!process.env.DATABASE_URL) {
    const index = await readLocalIndex();
    return index[documentId] ?? null;
  }
  const sql = db();
  const owned = await sql.query(
    `SELECT document_id FROM medical_documents WHERE document_id = $1 AND owner_user_id = $2`,
    [documentId, ownerUserId]
  );
  if (!owned[0]) return null;
  const pages = await sql.query(
    `SELECT * FROM document_pages WHERE document_id = $1 ORDER BY page_number`,
    [documentId]
  );
  const fields = await sql.query(
    `SELECT * FROM extracted_fields WHERE document_id = $1 ORDER BY source_page, field_name`,
    [documentId]
  );
  const metadataRows = await sql.query(
    `SELECT * FROM document_extraction_metadata WHERE document_id = $1`,
    [documentId]
  );
  const documentRow = await sql.query(
    `SELECT processing_status, updated_at FROM medical_documents WHERE document_id = $1`,
    [documentId]
  );
  const mappedFields: MedicalExtractedField[] = fields.map((row) => ({
    fieldKey: String(row.field_key),
    fieldName: String(row.field_name),
    originalFieldName: String(row.original_field_name ?? row.field_name),
    canonicalFieldName: row.canonical_field_name ? String(row.canonical_field_name) : undefined,
    rawValue: row.corrected_raw_value ? String(row.corrected_raw_value) : String(row.raw_value),
    qualitativeValue: row.qualitative_value ? String(row.qualitative_value) : undefined,
    numericValue: row.numeric_value === null ? undefined : Number(row.numeric_value),
    unit: row.corrected_unit ? String(row.corrected_unit) : row.unit ? String(row.unit) : undefined,
    referenceRange: row.corrected_reference_range ? String(row.corrected_reference_range) : row.reference_range ? String(row.reference_range) : undefined,
    lowerReferenceBound: row.lower_reference_bound === null ? undefined : Number(row.lower_reference_bound),
    upperReferenceBound: row.upper_reference_bound === null ? undefined : Number(row.upper_reference_bound),
    comparisonOperator: row.comparison_operator ? String(row.comparison_operator) : undefined,
    sourceReportedStatus: row.source_reported_status ? String(row.source_reported_status) as MedicalExtractedField["sourceReportedStatus"] : "unspecified",
    specimenType: row.specimen_type ? String(row.specimen_type) : undefined,
    collectionDate: row.collection_date ? String(row.collection_date).slice(0, 10) : undefined,
    reportDate: row.report_date ? String(row.report_date).slice(0, 10) : undefined,
    sourceDocumentId: documentId,
    sourcePage: Number(row.source_page),
    sourceText: String(row.source_text ?? ""),
    boundingBox: row.bounding_box ? row.bounding_box as MedicalExtractedField["boundingBox"] : undefined,
    ocrConfidence: row.ocr_confidence === null ? undefined : Number(row.ocr_confidence),
    extractionConfidence: Number(row.extraction_confidence ?? row.confidence),
    confidenceCategory: String(row.confidence_category ?? "UNVERIFIED") as MedicalExtractedField["confidenceCategory"],
    extractionMethod: String(row.extraction_method ?? "deterministic_table_parser") as MedicalExtractedField["extractionMethod"],
    providerName: String(row.provider_name ?? "unknown"),
    modelVersion: row.model_version ? String(row.model_version) : undefined,
    validationStatus: String(row.validation_status ?? "pending") as MedicalExtractedField["validationStatus"],
    manualReviewStatus: String(row.manual_review_status ?? "pending") as MedicalExtractedField["manualReviewStatus"],
    uncertaintyReason: row.uncertainty_reason ? String(row.uncertainty_reason) : undefined,
    flaggedUncertain: Boolean(row.flagged_uncertain),
  }));
  const metadataRow = metadataRows[0];
  return {
    documentId,
    status: String(documentRow[0]?.processing_status ?? "NEEDS_REVIEW") as MedicalExtractionResult["status"],
    providerName: "medical-ocr",
    externalAiUsed: false,
    pages: pages.map((row) => ({
      pageNumber: Number(row.page_number),
      text: String(row.raw_ocr_text ?? ""),
      blocks: Array.isArray(row.blocks_json) ? row.blocks_json : [],
      engineName: String(row.engine_name ?? "unknown"),
      engineVersion: String(row.engine_version ?? "unknown"),
      ocrConfidence: row.quality_json?.engineConfidence ?? undefined,
      qualityStatus: String(row.quality_status ?? "NEEDS_MANUAL_REVIEW") as import("./ocr-types").OcrQualityStatus,
      qualityDetails: row.quality_json ?? {},
      processedAt: String(row.processed_at ?? documentRow[0]?.updated_at),
    })),
    fields: mappedFields,
    metadata: {
      patientName: metadataRow?.patient_name ? String(metadataRow.patient_name) : undefined,
      patientAge: metadataRow?.patient_age ? String(metadataRow.patient_age) : undefined,
      patientSex: metadataRow?.patient_sex ? String(metadataRow.patient_sex) : undefined,
      patientIdentifier: metadataRow?.patient_identifier ? String(metadataRow.patient_identifier) : undefined,
      laboratoryName: metadataRow?.laboratory_name ? String(metadataRow.laboratory_name) : undefined,
      hospitalName: metadataRow?.hospital_name ? String(metadataRow.hospital_name) : undefined,
      referringDoctor: metadataRow?.referring_doctor ? String(metadataRow.referring_doctor) : undefined,
      reportDate: undefined,
      collectionDate: metadataRow?.collection_date ? String(metadataRow.collection_date).slice(0, 10) : undefined,
      sampleType: metadataRow?.sample_type ? String(metadataRow.sample_type) : undefined,
      reportIdentifier: metadataRow?.report_identifier ? String(metadataRow.report_identifier) : undefined,
      pageCount: Number(metadataRow?.page_count ?? pages.length),
      reportStatus: metadataRow?.report_status ? String(metadataRow.report_status) : undefined,
      ownershipReviewRequired: Boolean(metadataRow?.ownership_review_required),
    },
    errors: [],
    processedAt: String(documentRow[0]?.updated_at ?? new Date().toISOString()),
  };
}
