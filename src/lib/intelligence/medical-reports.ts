/**
 * NIROPATH Medical Report Dataset & Summarisation Engine (Requirement 1)
 * ----------------------------------------------------------------------
 * Every built-in sample report is explicitly stamped:
 *   "SYNTHETIC DEMONSTRATION DATA - NOT A REAL PATIENT REPORT."
 */

import { type ExtractedParameter, runSharedOcrPipeline } from "./ocr-engine";

export const SYNTHETIC_REPORT_BANNER =
  "SYNTHETIC DEMONSTRATION DATA - NOT A REAL PATIENT REPORT.";

export interface SyntheticMedicalReport {
  reportId: string;
  ownerUserId: string;
  title: string;
  reportType:
    | "CBC"
    | "Blood Glucose"
    | "Lipid Profile"
    | "Liver Function Test"
    | "Kidney Function Test"
    | "Thyroid Function Test"
    | "Urine Examination"
    | "Prescription"
    | "Discharge Summary";
  facilityName: string;
  reportDate: string;
  patientDisplayName: string;
  qualityNote: string;
  isSynthetic: true;
  syntheticStamp: typeof SYNTHETIC_REPORT_BANNER;
  parameters: ExtractedParameter[];
  missingFields: string[];
  rawText?: string;
}

export interface ReportSummaryResult {
  reportId: string;
  syntheticStamp: string;
  overview: {
    reportType: string;
    facilityName: string;
    reportDate: string;
    patientDisplayName: string;
    qualityNote: string;
  };
  extractedFindings: ExtractedParameter[];
  plainLanguageExplanation: string[];
  importantObservations: {
    sourceReportedAbnormal: string[];
    aiObservations: string[];
    missingOrUnclear: string[];
    inconsistencies: string[];
  };
  questionsForDoctor: string[];
  disclaimer: string;
}

export interface ReportComparisonResult {
  baseReportId: string;
  newReportId: string;
  baseDate: string;
  newDate: string;
  rows: {
    parameter: string;
    previousValue: string;
    newValue: string;
    unit: string;
    delta: string;
    referenceRange: string;
    trendNote: string;
  }[];
  disclaimer: string;
}

const PARAMETER_GLOSSARY: Record<string, string> = {
  haemoglobin: "Protein in red blood cells that carries oxygen through the body.",
  wbc: "White blood cell count, broadly associated with the body's immune response.",
  platelets: "Cell fragments involved in normal blood clotting.",
  hba1c: "Average blood sugar level over roughly the past 2–3 months.",
  fasting_glucose: "Blood sugar measured after an overnight fast.",
  ldl: "Low-density lipoprotein cholesterol, often tracked in cardiovascular risk discussions.",
  hdl: "High-density lipoprotein cholesterol.",
  triglycerides: "A type of fat circulating in the bloodstream.",
  alt_sgpt: "Liver enzyme commonly included in liver function panels.",
  ast_sgot: "Enzyme measured in liver and general tissue panels.",
  creatinine: "Waste marker commonly measured to evaluate kidney filtration.",
  egfr: "Calculated estimate of kidney filtering rate.",
  tsh: "Thyroid-stimulating hormone released by the pituitary gland to regulate thyroid activity.",
};

const INITIAL_SYNTHETIC_REPORTS: SyntheticMedicalReport[] = [
  {
    reportId: "rpt-lipid-dec-2026",
    ownerUserId: "patient",
    title: "Lipid Profile & HbA1c Follow-Up (Multi-Abnormal)",
    reportType: "Lipid Profile",
    facilityName: "AarogyaPath Diagnostics (Synthetic Demo)",
    reportDate: "2026-12-18",
    patientDisplayName: "Ramesh Sharma (Synthetic)",
    qualityNote: "Clean digital PDF export (1 low-confidence field on page 2)",
    isSynthetic: true,
    syntheticStamp: SYNTHETIC_REPORT_BANNER,
    missingFields: ["Fasting duration hours not printed on header"],
    parameters: [
      { key: "hba1c", name: "HbA1c", value: "7.1", numericValue: 7.1, unit: "%", referenceRange: "4.0 - 5.6", sourceReportedStatus: "high", confidence: 0.97, sourcePage: 1, sourceRegion: "Metabolic Table", flaggedUncertain: false },
      { key: "ldl", name: "LDL Cholesterol", value: "128", numericValue: 128, unit: "mg/dL", referenceRange: "0 - 100", sourceReportedStatus: "high", confidence: 0.95, sourcePage: 1, sourceRegion: "Lipid Panel", flaggedUncertain: false },
      { key: "hdl", name: "HDL Cholesterol", value: "44", numericValue: 44, unit: "mg/dL", referenceRange: "40 - 60", sourceReportedStatus: "normal", confidence: 0.96, sourcePage: 1, sourceRegion: "Lipid Panel", flaggedUncertain: false },
      { key: "triglycerides", name: "Triglycerides", value: "168", numericValue: 168, unit: "mg/dL", referenceRange: "0 - 150", sourceReportedStatus: "high", confidence: 0.94, sourcePage: 1, sourceRegion: "Lipid Panel", flaggedUncertain: false },
      { key: "creatinine", name: "Serum Creatinine", value: "0.95", numericValue: 0.95, unit: "mg/dL", referenceRange: "0.7 - 1.3", sourceReportedStatus: "normal", confidence: 0.72, sourcePage: 2, sourceRegion: "Renal Footer (blurry scan)", flaggedUncertain: true, flagReason: "OCR confidence 72% — double-check printed digit." },
    ],
  },
  {
    reportId: "rpt-lipid-sep-2026",
    ownerUserId: "patient",
    title: "Lipid Profile & HbA1c Baseline (Earlier Report)",
    reportType: "Lipid Profile",
    facilityName: "Bhopal Civic Lab Demo (Synthetic)",
    reportDate: "2026-09-12",
    patientDisplayName: "Ramesh Sharma (Synthetic)",
    qualityNote: "Clean scanned PDF (slightly different lab reference range)",
    isSynthetic: true,
    syntheticStamp: SYNTHETIC_REPORT_BANNER,
    missingFields: [],
    parameters: [
      { key: "hba1c", name: "HbA1c", value: "6.8", numericValue: 6.8, unit: "%", referenceRange: "4.0 - 5.7", sourceReportedStatus: "high", confidence: 0.96, sourcePage: 1, sourceRegion: "Summary Table", flaggedUncertain: false },
      { key: "ldl", name: "LDL Cholesterol", value: "142", numericValue: 142, unit: "mg/dL", referenceRange: "0 - 100", sourceReportedStatus: "high", confidence: 0.94, sourcePage: 1, sourceRegion: "Lipid Panel", flaggedUncertain: false },
      { key: "hdl", name: "HDL Cholesterol", value: "41", numericValue: 41, unit: "mg/dL", referenceRange: "40 - 60", sourceReportedStatus: "normal", confidence: 0.95, sourcePage: 1, sourceRegion: "Lipid Panel", flaggedUncertain: false },
      { key: "triglycerides", name: "Triglycerides", value: "180", numericValue: 180, unit: "mg/dL", referenceRange: "0 - 150", sourceReportedStatus: "high", confidence: 0.93, sourcePage: 1, sourceRegion: "Lipid Panel", flaggedUncertain: false },
      { key: "creatinine", name: "Serum Creatinine", value: "0.92", numericValue: 0.92, unit: "mg/dL", referenceRange: "0.7 - 1.3", sourceReportedStatus: "normal", confidence: 0.92, sourcePage: 1, sourceRegion: "Renal Line", flaggedUncertain: false },
    ],
  },
  {
    reportId: "rpt-cbc-normal-2026",
    ownerUserId: "patient",
    title: "Complete Blood Count (Normal Example)",
    reportType: "CBC",
    facilityName: "Metro Diagnostics Demo (Synthetic)",
    reportDate: "2026-11-04",
    patientDisplayName: "Sunita Sharma (Synthetic)",
    qualityNote: "Clear PDF with full reference intervals",
    isSynthetic: true,
    syntheticStamp: SYNTHETIC_REPORT_BANNER,
    missingFields: [],
    parameters: [
      { key: "haemoglobin", name: "Haemoglobin", value: "13.8", numericValue: 13.8, unit: "g/dL", referenceRange: "12.0 - 15.5", sourceReportedStatus: "normal", confidence: 0.98, sourcePage: 1, sourceRegion: "CBC Table", flaggedUncertain: false },
      { key: "wbc", name: "WBC Count", value: "6800", numericValue: 6800, unit: "/uL", referenceRange: "4000 - 11000", sourceReportedStatus: "normal", confidence: 0.97, sourcePage: 1, sourceRegion: "CBC Table", flaggedUncertain: false },
      { key: "platelets", name: "Platelets", value: "245", numericValue: 245, unit: "10^3/uL", referenceRange: "150 - 450", sourceReportedStatus: "normal", confidence: 0.96, sourcePage: 1, sourceRegion: "CBC Table", flaggedUncertain: false },
    ],
  },
  {
    reportId: "rpt-thyroid-lft-poor-scan",
    ownerUserId: "patient",
    title: "Thyroid & LFT (Poor-Quality Scan / Incomplete Fields)",
    reportType: "Thyroid Function Test",
    facilityName: "Community Health Lab Demo (Synthetic)",
    reportDate: "2026-10-20",
    patientDisplayName: "Ramesh Sharma (Synthetic)",
    qualityNote: "Skewed low-resolution photo — demonstrates uncertainty flags",
    isSynthetic: true,
    syntheticStamp: SYNTHETIC_REPORT_BANNER,
    missingFields: ["Free T3 missing", "Lab technician signature cropped"],
    parameters: [
      { key: "tsh", name: "TSH", value: "5.4", numericValue: 5.4, unit: "uIU/mL", referenceRange: "0.4 - 4.0", sourceReportedStatus: "high", confidence: 0.76, sourcePage: 1, sourceRegion: "Skewed scan row 1", flaggedUncertain: false },
      { key: "alt_sgpt", name: "ALT (SGPT)", value: "48", numericValue: 48, unit: "U/L", referenceRange: "7 - 40", sourceReportedStatus: "high", confidence: 0.68, sourcePage: 1, sourceRegion: "Low contrast LFT footer", flaggedUncertain: true, flagReason: "Confidence 68% — confirm digit against paper copy." },
    ],
  },
];

const reportStoreGlobal = globalThis as unknown as {
  __niropathMedicalReports?: SyntheticMedicalReport[];
};

export function getMedicalReportsStore(): SyntheticMedicalReport[] {
  if (!reportStoreGlobal.__niropathMedicalReports) {
    reportStoreGlobal.__niropathMedicalReports = [...INITIAL_SYNTHETIC_REPORTS];
  }
  return reportStoreGlobal.__niropathMedicalReports;
}

export function summariseMedicalReport(report: SyntheticMedicalReport): ReportSummaryResult {
  const sourceReportedAbnormal = report.parameters
    .filter((p) => p.sourceReportedStatus === "high" || p.sourceReportedStatus === "low" || p.sourceReportedStatus === "abnormal")
    .map((p) => `${p.name}: ${p.value} ${p.unit ?? ""} (printed ref ${p.referenceRange ?? "n/a"}, marked ${p.sourceReportedStatus})`);

  const uncertain = report.parameters
    .filter((p) => p.flaggedUncertain)
    .map((p) => `${p.name} (${Math.round(p.confidence * 100)}% OCR confidence)${p.flagReason ? ` — ${p.flagReason}` : ""}`);

  const plainLanguageExplanation = report.parameters.map((p) => {
    const gloss = PARAMETER_GLOSSARY[p.key] ?? "Laboratory measurement extracted from the uploaded report.";
    const statusText =
      p.sourceReportedStatus === "high"
        ? "appears above the printed reference range"
        : p.sourceReportedStatus === "low"
        ? "appears below the printed reference range"
        : p.sourceReportedStatus === "normal"
        ? "is within the printed reference range"
        : "does not include a clearly printed reference range";
    return `${p.name} (${p.value} ${p.unit ?? ""}): ${gloss} In this report, it ${statusText}.`;
  });

  const aiObservations: string[] = [];
  if (sourceReportedAbnormal.length === 0) {
    aiObservations.push("All extracted parameters fall within the reference intervals printed on this document.");
  } else {
    aiObservations.push(
      `${sourceReportedAbnormal.length} parameter(s) sit outside the reference range shown on the report. Ranges can vary between labs and individual health contexts.`
    );
  }
  if (report.parameters.some((p) => p.key === "ldl") && report.parameters.some((p) => p.key === "hba1c")) {
    aiObservations.push("Both glucose-average (HbA1c) and lipid parameters are present — discussing them together with your physician is often helpful.");
  }

  const questionsForDoctor =
    sourceReportedAbnormal.length > 0
      ? [
          `Could you explain what my out-of-range value(s) (${report.parameters.filter((p) => p.sourceReportedStatus === "high" || p.sourceReportedStatus === "low").map((p) => p.name).join(", ")}) mean in my personal health context?`,
          "Should any of these tests be repeated after a specific interval or fasting window?",
          "Are there lifestyle adjustments or follow-up reviews you recommend discussing?",
        ]
      : [
          "Are these baseline values appropriate for my age and medical history?",
          "When would you recommend my next routine preventive screening?",
        ];

  return {
    reportId: report.reportId,
    syntheticStamp: report.syntheticStamp,
    overview: {
      reportType: report.reportType,
      facilityName: report.facilityName,
      reportDate: report.reportDate,
      patientDisplayName: report.patientDisplayName,
      qualityNote: report.qualityNote,
    },
    extractedFindings: report.parameters,
    plainLanguageExplanation,
    importantObservations: {
      sourceReportedAbnormal,
      aiObservations,
      missingOrUnclear: [...report.missingFields, ...uncertain],
      inconsistencies: uncertain.length > 0 ? ["Verify low-confidence OCR values before making any decisions."] : [],
    },
    questionsForDoctor,
    disclaimer:
      "Educational summary only — NOT a medical diagnosis or treatment recommendation. Discuss results with a qualified doctor.",
  };
}

export function compareMedicalReports(
  baseReport: SyntheticMedicalReport,
  newReport: SyntheticMedicalReport
): ReportComparisonResult {
  const baseByKey = new Map(baseReport.parameters.map((p) => [p.key, p]));
  const rows: ReportComparisonResult["rows"] = [];

  for (const np of newReport.parameters) {
    const bp = baseByKey.get(np.key);
    if (!bp) continue;
    const prevNum = bp.numericValue;
    const nextNum = np.numericValue;
    let delta = "n/a";
    let trendNote = "Non-numeric or unit mismatch";
    if (
      typeof prevNum === "number" &&
      typeof nextNum === "number" &&
      (bp.unit ?? "") === (np.unit ?? "")
    ) {
      const diff = Number((nextNum - prevNum).toFixed(2));
      delta = diff > 0 ? `+${diff}` : `${diff}`;
      trendNote =
        diff === 0
          ? "Unchanged between reports"
          : diff > 0
          ? "Increased vs earlier report (clinical context required)"
          : "Decreased vs earlier report (clinical context required)";
    }
    rows.push({
      parameter: np.name,
      previousValue: bp.value,
      newValue: np.value,
      unit: np.unit ?? bp.unit ?? "",
      delta,
      referenceRange: np.referenceRange ?? bp.referenceRange ?? "n/a",
      trendNote,
    });
  }

  return {
    baseReportId: baseReport.reportId,
    newReportId: newReport.reportId,
    baseDate: baseReport.reportDate,
    newDate: newReport.reportDate,
    rows,
    disclaimer:
      "A numerical trend alone does NOT establish disease progression or improvement. Different labs may use different assay methods and reference ranges.",
  };
}

export function ingestUploadedReport(params: {
  ownerUserId: string;
  fileName: string;
  rawText?: string;
  title?: string;
}): SyntheticMedicalReport {
  const ocr = runSharedOcrPipeline({
    fileName: params.fileName,
    rawText: params.rawText,
  });
  const report: SyntheticMedicalReport = {
    reportId: `rpt-${Date.now().toString(36)}`,
    ownerUserId: params.ownerUserId,
    title: params.title?.trim() || params.fileName,
    reportType: ocr.documentType === "prescription" ? "Prescription" : "Lipid Profile",
    facilityName: "Uploaded Document (Demo OCR Pipeline)",
    reportDate: new Date().toISOString().slice(0, 10),
    patientDisplayName: "Authorised Demo Patient",
    qualityNote: `OCR confidence ${Math.round(ocr.overallConfidence * 100)}% · ${ocr.uncertainFieldCount} uncertain field(s)`,
    isSynthetic: true,
    syntheticStamp: SYNTHETIC_REPORT_BANNER,
    parameters: ocr.parameters,
    missingFields: ocr.uncertainFieldCount > 0 ? ["Verify flagged OCR values against original scan."] : [],
    rawText: ocr.rawTextSnippet,
  };
  getMedicalReportsStore().unshift(report);
  return report;
}

export type ComparisonChangeStatus =
  | "increased"
  | "decreased"
  | "stable"
  | "newly_abnormal"
  | "normalized"
  | "newly_reported"
  | "missing_in_new"
  | "unit_mismatch"
  | "non_numeric";

export interface EnhancedComparisonRow {
  key: string;
  parameter: string;
  previousValue: string;
  previousUnit: string;
  previousRefRange: string;
  previousStatus: string;
  newValue: string;
  newUnit: string;
  newRefRange: string;
  newStatus: string;
  delta: string;
  refRangeChanged: boolean;
  changeStatus: ComparisonChangeStatus;
  explanation: string;
}

export function compareMedicalReportsEnhanced(
  baseReport: SyntheticMedicalReport,
  newReport: SyntheticMedicalReport
): {
  baseReportId: string;
  newReportId: string;
  baseDate: string;
  newDate: string;
  baseFacility: string;
  newFacility: string;
  rows: EnhancedComparisonRow[];
  summaryCounts: Record<ComparisonChangeStatus, number>;
  disclaimer: string;
} {
  const baseByKey = new Map(baseReport.parameters.map((p) => [p.key, p]));
  const newByKey = new Map(newReport.parameters.map((p) => [p.key, p]));
  const allKeys = Array.from(new Set([...baseByKey.keys(), ...newByKey.keys()]));

  const summaryCounts: Record<ComparisonChangeStatus, number> = {
    increased: 0,
    decreased: 0,
    stable: 0,
    newly_abnormal: 0,
    normalized: 0,
    newly_reported: 0,
    missing_in_new: 0,
    unit_mismatch: 0,
    non_numeric: 0,
  };

  const rows: EnhancedComparisonRow[] = allKeys.map((key) => {
    const bp = baseByKey.get(key);
    const np = newByKey.get(key);
    if (!bp && np) {
      summaryCounts.newly_reported += 1;
      return {
        key,
        parameter: np.name,
        previousValue: "Not reported",
        previousUnit: "",
        previousRefRange: "n/a",
        previousStatus: "n/a",
        newValue: np.value,
        newUnit: np.unit ?? "",
        newRefRange: np.referenceRange ?? "n/a",
        newStatus: np.sourceReportedStatus ?? "unspecified",
        delta: "n/a",
        refRangeChanged: false,
        changeStatus: "newly_reported",
        explanation: "Present only in the newer report; cannot compute historical delta.",
      };
    }
    if (bp && !np) {
      summaryCounts.missing_in_new += 1;
      return {
        key,
        parameter: bp.name,
        previousValue: bp.value,
        previousUnit: bp.unit ?? "",
        previousRefRange: bp.referenceRange ?? "n/a",
        previousStatus: bp.sourceReportedStatus ?? "unspecified",
        newValue: "Not reported",
        newUnit: "",
        newRefRange: "n/a",
        newStatus: "n/a",
        delta: "n/a",
        refRangeChanged: false,
        changeStatus: "missing_in_new",
        explanation: "Missing from the newer report.",
      };
    }

    const baseP = bp!;
    const newP = np!;
    const refRangeChanged =
      Boolean(baseP.referenceRange && newP.referenceRange) &&
      baseP.referenceRange?.replace(/\s+/g, "") !== newP.referenceRange?.replace(/\s+/g, "");

    if ((baseP.unit ?? "").trim().toLowerCase() !== (newP.unit ?? "").trim().toLowerCase()) {
      summaryCounts.unit_mismatch += 1;
      return {
        key,
        parameter: newP.name,
        previousValue: baseP.value,
        previousUnit: baseP.unit ?? "",
        previousRefRange: baseP.referenceRange ?? "n/a",
        previousStatus: baseP.sourceReportedStatus ?? "unspecified",
        newValue: newP.value,
        newUnit: newP.unit ?? "",
        newRefRange: newP.referenceRange ?? "n/a",
        newStatus: newP.sourceReportedStatus ?? "unspecified",
        delta: "Incompatible units",
        refRangeChanged,
        changeStatus: "unit_mismatch",
        explanation: "Original units differ — values are NOT subtracted to avoid invalid comparison.",
      };
    }

    if (typeof baseP.numericValue !== "number" || typeof newP.numericValue !== "number") {
      summaryCounts.non_numeric += 1;
      return {
        key,
        parameter: newP.name,
        previousValue: baseP.value,
        previousUnit: baseP.unit ?? "",
        previousRefRange: baseP.referenceRange ?? "n/a",
        previousStatus: baseP.sourceReportedStatus ?? "unspecified",
        newValue: newP.value,
        newUnit: newP.unit ?? "",
        newRefRange: newP.referenceRange ?? "n/a",
        newStatus: newP.sourceReportedStatus ?? "unspecified",
        delta: "n/a",
        refRangeChanged,
        changeStatus: "non_numeric",
        explanation: "Qualitative/non-numeric finding — inspect original text directly.",
      };
    }

    const diff = Number((newP.numericValue - baseP.numericValue).toFixed(2));
    const wasAbn = baseP.sourceReportedStatus === "high" || baseP.sourceReportedStatus === "low" || baseP.sourceReportedStatus === "abnormal";
    const isAbn = newP.sourceReportedStatus === "high" || newP.sourceReportedStatus === "low" || newP.sourceReportedStatus === "abnormal";

    let changeStatus: ComparisonChangeStatus = diff === 0 ? "stable" : diff > 0 ? "increased" : "decreased";
    if (!wasAbn && isAbn) changeStatus = "newly_abnormal";
    else if (wasAbn && !isAbn && newP.sourceReportedStatus === "normal") changeStatus = "normalized";

    summaryCounts[changeStatus] += 1;
    const explanation =
      changeStatus === "newly_abnormal"
        ? "Moved outside the lab's printed reference range in the newer report."
        : changeStatus === "normalized"
        ? "Previously outside reference range; now within the newer lab's printed range."
        : changeStatus === "stable"
        ? "No numerical change between these two reports."
        : refRangeChanged
        ? `Numeric change of ${diff > 0 ? "+" : ""}${diff}. Note: lab reference ranges differ between reports.`
        : `Numeric change of ${diff > 0 ? "+" : ""}${diff} (interpret with a doctor; trend alone is not a diagnosis).`;

    return {
      key,
      parameter: newP.name,
      previousValue: baseP.value,
      previousUnit: baseP.unit ?? "",
      previousRefRange: baseP.referenceRange ?? "n/a",
      previousStatus: baseP.sourceReportedStatus ?? "unspecified",
      newValue: newP.value,
      newUnit: newP.unit ?? "",
      newRefRange: newP.referenceRange ?? "n/a",
      newStatus: newP.sourceReportedStatus ?? "unspecified",
      delta: diff > 0 ? `+${diff}` : `${diff}`,
      refRangeChanged,
      changeStatus,
      explanation,
    };
  });

  return {
    baseReportId: baseReport.reportId,
    newReportId: newReport.reportId,
    baseDate: baseReport.reportDate,
    newDate: newReport.reportDate,
    baseFacility: baseReport.facilityName,
    newFacility: newReport.facilityName,
    rows,
    summaryCounts,
    disclaimer:
      "Comparison preserves original laboratory values, units, and printed reference intervals. A numerical trend alone does NOT establish disease progression or improvement.",
  };
}

export function getReportTrends(ownerUserId: string) {
  const reports = getMedicalReportsStore()
    .filter((r) => r.ownerUserId === ownerUserId)
    .sort((a, b) => a.reportDate.localeCompare(b.reportDate));

  const series: Record<string, { name: string; unit: string; points: { reportId: string; date: string; value: number; refRange: string; status: string }[] }> = {};
  for (const r of reports) {
    for (const p of r.parameters) {
      if (typeof p.numericValue !== "number") continue;
      if (!series[p.key]) {
        series[p.key] = { name: p.name, unit: p.unit ?? "", points: [] };
      }
      if (series[p.key].unit === (p.unit ?? "")) {
        series[p.key].points.push({
          reportId: r.reportId,
          date: r.reportDate,
          value: p.numericValue,
          refRange: p.referenceRange ?? "n/a",
          status: p.sourceReportedStatus ?? "unspecified",
        });
      }
    }
  }
  return { reportCount: reports.length, series };
}

export function getPatientMedicalContext(ownerUserId: string) {
  const reports = getMedicalReportsStore()
    .filter((r) => r.ownerUserId === ownerUserId)
    .sort((a, b) => b.reportDate.localeCompare(a.reportDate));

  return {
    totalReportsInNiropath: reports.length,
    latestReportDate: reports[0]?.reportDate ?? null,
    reportSummaries: reports.map((r) => ({
      reportId: r.reportId,
      title: r.title,
      reportType: r.reportType,
      reportDate: r.reportDate,
      facilityName: r.facilityName,
      abnormalCount: r.parameters.filter(
        (p) => p.sourceReportedStatus === "high" || p.sourceReportedStatus === "low" || p.sourceReportedStatus === "abnormal"
      ).length,
      uncertainCount: r.parameters.filter((p) => p.flaggedUncertain).length,
      isSynthetic: r.isSynthetic,
    })),
    completenessWarning:
      "Missing external records do NOT mean absence of medical history. Only documents uploaded to NIROPATH are included.",
  };
}
