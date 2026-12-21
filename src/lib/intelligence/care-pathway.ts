/**
 * NIROPATH Evidence-Informed Care Pathway & Clinical Guidance Engine
 * ------------------------------------------------------------------
 * Provides structured, clinician-discussion pathway options backed strictly by
 * recognizable public health authority references. Never diagnoses diseases,
 * prescribes medications, or fabricates success rates/costs/outcomes.
 */

import type { SyntheticMedicalReport } from "./medical-reports";

export interface ClinicalGuidanceSource {
  sourceId: string;
  organization: string;
  title: string;
  topicTags: string[];
  sectionNote: string;
  officialUrl: string;
  lastChecked: string;
  limitationNote: string;
}

export interface PathwayStage {
  order: number;
  stageType:
    | "Initial consultation"
    | "Specialist consultation"
    | "Further diagnostic evaluation"
    | "Clinician assessment"
    | "Discussion of treatment options"
    | "Treatment planning"
    | "Treatment or procedure"
    | "Follow-up monitoring"
    | "Recovery and rehabilitation";
  title: string;
  description: string;
  specialistRole?: string;
  needsClinicianReview: boolean;
}

export interface CarePathwayOption {
  optionId: string;
  title: string;
  intendedObjective: string;
  potentialBenefits: string[];
  risksAndLimitations: string[];
  additionalAssessmentNeeded: string;
  costGuidanceNote: string;
  schemeNote: string;
  suggestedSpecialist: string;
  stages: PathwayStage[];
}

export interface CarePathwayResult {
  concern: string;
  urgencyLevel:
    | "general_information"
    | "routine_consultation"
    | "specialist_assessment"
    | "prompt_medical_evaluation"
    | "emergency_care";
  urgencyNote: string;
  missingInformation: string[];
  uncertainties: string[];
  options: CarePathwayOption[];
  evidenceSources: ClinicalGuidanceSource[];
  disclaimer: string;
}

export const OFFICIAL_CLINICAL_GUIDANCE: ClinicalGuidanceSource[] = [
  {
    sourceId: "guid-icmr-diabetes",
    organization: "Indian Council of Medical Research (ICMR)",
    title: "Guidelines for Management of Type 2 Diabetes",
    topicTags: ["diabetes", "hba1c", "glucose", "blood sugar", "metabolic"],
    sectionNote: "Diagnosis confirmation requires clinical context & repeat/standard lab testing.",
    officialUrl: "https://main.icmr.nic.in/content/guidelines",
    lastChecked: "2026-12-20",
    limitationNote: "General reference framework — individual targets must be set by the treating physician.",
  },
  {
    sourceId: "guid-mohfw-stgs",
    organization: "Ministry of Health & Family Welfare (MoHFW), India",
    title: "Standard Treatment Guidelines (STGs)",
    topicTags: ["cardiology", "lipid", "cholesterol", "hypertension", "thyroid", "general", "cataract", "knee", "ophthalmology", "orthopedics"],
    sectionNote: "Evidence-informed referral and tiered-care navigation framework for Indian settings.",
    officialUrl: "https://clinicalestablishments.gov.in/cms/StandardTreatmentGuidelines.aspx",
    lastChecked: "2026-12-20",
    limitationNote: "Clinical applicability depends on patient history, comorbidities, and physical examination.",
  },
  {
    sourceId: "guid-nha-pmjay",
    organization: "National Health Authority (NHA) — AB PM-JAY",
    title: "Hospital Engagement Module & Health Benefit Packages",
    topicTags: ["pmjay", "ayushman", "scheme", "cataract", "knee", "cardiology", "surgery", "cost"],
    sectionNote: "Official public portal for verifying empanelled hospitals and package inclusions.",
    officialUrl: "https://hem.nha.gov.in/search",
    lastChecked: "2026-12-20",
    limitationNote: "NIROPATH cannot guarantee individual eligibility or package approval; confirm directly at hospital desk/NHA.",
  },
  {
    sourceId: "guid-who-primary",
    organization: "World Health Organization (WHO)",
    title: "Noncommunicable Diseases & Patient Safety Guidance",
    topicTags: ["lipid", "cholesterol", "hba1c", "blood", "cbc", "thyroid", "kidney", "creatinine", "liver", "alt", "general"],
    sectionNote: "Emphasizes holistic risk assessment rather than single isolated laboratory values.",
    officialUrl: "https://www.who.int/health-topics/noncommunicable-diseases",
    lastChecked: "2026-12-20",
    limitationNote: "Population-level guidance; not a substitute for personalized clinical consultation.",
  },
];

export function retrieveClinicalGuidance(topic: string): ClinicalGuidanceSource[] {
  const q = topic.toLowerCase();
  const matches = OFFICIAL_CLINICAL_GUIDANCE.filter((g) =>
    g.topicTags.some((tag) => q.includes(tag))
  );
  return matches.length > 0 ? matches : OFFICIAL_CLINICAL_GUIDANCE.slice(1, 4);
}

export function generateCarePathwayOptions(params: {
  concern: string;
  reports?: SyntheticMedicalReport[];
  city?: string;
}): CarePathwayResult {
  const q = params.concern.toLowerCase();
  const reports = params.reports ?? [];

  const abnormalKeys = new Set<string>();
  for (const r of reports) {
    for (const p of r.parameters) {
      if (
        p.sourceReportedStatus === "high" ||
        p.sourceReportedStatus === "low" ||
        p.sourceReportedStatus === "abnormal"
      ) {
        abnormalKeys.add(p.key);
      }
    }
  }

  let suggestedSpecialist = "General Physician (Internal Medicine)";
  let optionTitleA = "Primary Clinician Review & Baseline Monitoring";
  let optionTitleB = "Specialist Evaluation & Targeted Workup";

  if (q.includes("cataract") || q.includes("eye") || q.includes("vision")) {
    suggestedSpecialist = "Ophthalmologist";
    optionTitleA = "Comprehensive Eye Exam & Lens Monitoring";
    optionTitleB = "Daycare Surgical Planning Consultation (Biometry & IOL)";
  } else if (q.includes("heart") || q.includes("cardio") || abnormalKeys.has("ldl") || abnormalKeys.has("triglycerides")) {
    suggestedSpecialist = "Cardiologist / Internal Medicine Physician";
    optionTitleA = "Preventive Metabolic & Lifestyle Review with Physician";
    optionTitleB = "Cardiovascular Risk Stratification & Specialist Consult";
  } else if (q.includes("knee") || q.includes("ortho") || q.includes("joint")) {
    suggestedSpecialist = "Orthopedic Specialist";
    optionTitleA = "Conservative Assessment & Physiotherapy Review";
    optionTitleB = "Imaging-Guided Orthopedic & Surgical Discussion";
  } else if (abnormalKeys.has("hba1c") || q.includes("sugar") || q.includes("diabetes")) {
    suggestedSpecialist = "Endocrinologist / General Physician";
    optionTitleA = "Glycemic Trend Review & Repeat Lab Confirmation";
    optionTitleB = "Endocrinology Consultation & Complication Screening";
  } else if (abnormalKeys.has("tsh") || q.includes("thyroid")) {
    suggestedSpecialist = "Endocrinologist / General Physician";
    optionTitleA = "Thyroid Panel Review & Follow-Up Testing";
    optionTitleB = "Endocrinology Assessment";
  }

  const evidenceSources = retrieveClinicalGuidance(
    `${params.concern} ${Array.from(abnormalKeys).join(" ")}`
  );

  const missingInformation = [
    "Current symptoms, duration, and severity (if any)",
    "Complete current medication list and documented allergies",
    "Relevant family history and blood pressure / vitals",
    "Previous diagnostic imaging or specialist notes not uploaded to NIROPATH",
  ];

  const uncertainties: string[] = [
    "Single or synthetic OCR lab values cannot establish a diagnosis without clinical examination.",
  ];
  if (reports.some((r) => r.parameters.some((p) => p.flaggedUncertain))) {
    uncertainties.push("One or more source reports contain low-confidence OCR values that must be verified against the original document.");
  }
  if (!params.city) {
    uncertainties.push("Exact city/location not specified — local specialist and pricing lookups depend on location.");
  }

  const options: CarePathwayOption[] = [
    {
      optionId: "path-opt-primary",
      title: optionTitleA,
      intendedObjective: "Review findings in full clinical context before deciding on advanced testing or procedures.",
      potentialBenefits: [
        "Avoids unnecessary specialist procedures when conservative monitoring is appropriate",
        "Establishes a documented baseline with a single coordinating clinician",
      ],
      risksAndLimitations: [
        "May still require referral to a specialist if examination or history warrants further evaluation",
      ],
      additionalAssessmentNeeded: "Physical examination, symptom review, and confirmation of printed lab values.",
      costGuidanceNote: "Use NIROPATH Cost Intelligence or provider-submitted quotes; never assume fixed pricing without a written quote.",
      schemeNote: "Ask the facility desk whether OPD/diagnostic services fall under applicable state schemes or insurance.",
      suggestedSpecialist: "General Physician (Internal Medicine)",
      stages: [
        {
          order: 1,
          stageType: "Initial consultation",
          title: "Discuss uploaded reports & symptoms with a physician",
          description: "Bring original lab copies and list of active medicines/allergies.",
          specialistRole: "General Physician",
          needsClinicianReview: true,
        },
        {
          order: 2,
          stageType: "Further diagnostic evaluation",
          title: "Clinician-ordered confirmation tests (only if indicated)",
          description: "Avoid ordering repeat labs independently before medical advice.",
          needsClinicianReview: true,
        },
        {
          order: 3,
          stageType: "Follow-up monitoring",
          title: "Scheduled review & Care Journey update",
          description: "Record clinician-agreed follow-up interval in NIROPATH Care Journey.",
          needsClinicianReview: false,
        },
      ],
    },
    {
      optionId: "path-opt-specialist",
      title: optionTitleB,
      intendedObjective: "Obtain focused evaluation and treatment-option comparison from the relevant specialty department.",
      potentialBenefits: [
        "Direct access to specialty-specific diagnostic standards and written procedure quotations",
        "Enables side-by-side comparison of conservative vs procedural options where applicable",
      ],
      risksAndLimitations: [
        "Specialist consultation fees and facility wait times vary; not every abnormal lab requires specialist intervention",
      ],
      additionalAssessmentNeeded: "Referral summary or original diagnostic reports, plus written cost estimate if a procedure is discussed.",
      costGuidanceNote: "Compare local verified provider quotes and check HealthMap for nearby specialty facilities.",
      schemeNote: "Check PM-JAY / MJPJAY / CGHS empanelment directly with NHA HEM before admission.",
      suggestedSpecialist,
      stages: [
        {
          order: 1,
          stageType: "Specialist consultation",
          title: `Consult ${suggestedSpecialist}`,
          description: "Share temporary QR medical history link or printed original reports.",
          specialistRole: suggestedSpecialist,
          needsClinicianReview: true,
        },
        {
          order: 2,
          stageType: "Clinician assessment",
          title: "Review diagnostic findings & risk-benefit discussion",
          description: "Document clinician-recommended options, inclusions, and exclusions.",
          needsClinicianReview: true,
        },
        {
          order: 3,
          stageType: "Treatment planning",
          title: "Request written quotation & verify scheme coverage",
          description: "Upload any quotation to CareCost Guardian before consenting to elective procedures.",
          needsClinicianReview: false,
        },
        {
          order: 4,
          stageType: "Follow-up monitoring",
          title: "Post-consultation follow-up & recovery tracking",
          description: "Track clinician-set milestones inside Care Journey.",
          needsClinicianReview: true,
        },
      ],
    },
  ];

  return {
    concern: params.concern,
    urgencyLevel: "routine_consultation",
    urgencyNote:
      "Routine / planned medical discussion guidance. If you experience chest pain, breathing trouble, fainting, severe bleeding, or sudden neurological symptoms, call 108 / 112 immediately.",
    missingInformation,
    uncertainties,
    options,
    evidenceSources,
    disclaimer:
      "Evidence-informed navigation options for discussion with a qualified healthcare professional — NOT a medical diagnosis, prescription, or guarantee of treatment outcomes.",
  };
}
