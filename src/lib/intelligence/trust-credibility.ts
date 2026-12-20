/**
 * NIROPATH Healthcare Information Credibility Engine (Requirement 8)
 * ------------------------------------------------------------------
 * Extracts factual claims from user text / ads / URLs / documents and checks them
 * against a controlled reputable public-health reference corpus (WHO, ICMR, MoHFW,
 * CDSCO, NHA). Applies an 8-class classification framework with anti-defamation
 * safeguards and mandatory human-review escalation for ambiguous/fraud flags.
 */

export type CredibilityClass =
  | "supported_by_evidence"
  | "partially_supported"
  | "unsupported"
  | "contradicted_by_evidence"
  | "potentially_misleading"
  | "outdated"
  | "insufficient_evidence"
  | "suspicious_potentially_fraudulent";

export interface EvidenceCitation {
  sourceName: string;
  organisation: string;
  url: string;
  publicationDate: string;
  excerpt: string;
  stance: "supports" | "contradicts" | "context";
}

export interface CredibilityReport {
  reportId: string;
  submittedInput: string;
  inputType: "text_claim" | "advertisement" | "url" | "document";
  extractedClaims: string[];
  classification: CredibilityClass;
  confidenceLabel: "high" | "moderate" | "low";
  explanation: string;
  evidenceFound: EvidenceCitation[];
  recommendedSteps: string[];
  requiresHumanReview: boolean;
  humanReviewStatus: "pending" | "confirmed" | "overridden" | "not_required";
  humanReviewNote?: string;
  antiDefamationNotice: string;
  createdAt: string;
}

const REFERENCE_CORPUS = [
  {
    match: /(cure(?:s|d)?\s+diabetes|permanent(?:ly)?\s+cure\s+diabetes|throw\s+away\s+insulin|sugar\s+cure\s+in\s+\d+\s*days)/i,
    classification: "contradicted_by_evidence" as CredibilityClass,
    confidence: "high" as const,
    explanation:
      "Claims of permanently curing diabetes in days or replacing prescribed insulin with an unverified product are contradicted by established clinical guidance. Diabetes management requires individualized care with a qualified doctor.",
    evidence: [
      {
        sourceName: "ICMR Guidelines for Management of Type 2 Diabetes",
        organisation: "Indian Council of Medical Research (ICMR)",
        url: "https://main.icmr.nic.in/",
        publicationDate: "2024-05-01",
        excerpt: "Management focuses on long-term glycaemic control, lifestyle measures, and physician-supervised therapy rather than one-time cures.",
        stance: "contradicts" as const,
      },
      {
        sourceName: "WHO Diabetes Fact Sheet",
        organisation: "World Health Organization",
        url: "https://www.who.int/news-room/fact-sheets/detail/diabetes",
        publicationDate: "2025-11-14",
        excerpt: "Type 1 diabetes requires insulin; Type 2 management combines evidence-based medication and ongoing monitoring.",
        stance: "contradicts" as const,
      },
    ],
    requiresHumanReview: true,
  },
  {
    match: /(100%\s+guaranteed\s+cure|miracle\s+cure|cures?\s+cancer\s+permanently|secret\s+formula\s+doctors\s+hide)/i,
    classification: "potentially_misleading" as CredibilityClass,
    confidence: "high" as const,
    explanation:
      "Absolute wording such as '100% guaranteed cure' or 'miracle cure' is a strong red flag for misleading healthcare marketing. Under India's Drugs and Magic Remedies (Objectionable Advertisements) framework, exaggerated cure promises warrant regulatory and medical scrutiny.",
    evidence: [
      {
        sourceName: "CDSCO Regulatory Reference",
        organisation: "Central Drugs Standard Control Organisation (India)",
        url: "https://cdsco.gov.in/",
        publicationDate: "2025-01-10",
        excerpt: "Claims purporting guaranteed cures for scheduled serious conditions require substantiated statutory approval.",
        stance: "contradicts" as const,
      },
    ],
    requiresHumanReview: true,
  },
  {
    match: /(pay\s+fee\s+for\s+ayushman|whatsapp\s+to\s+activate\s+pm-?jay|send\s+otp\s+for\s+free\s+card|guaranteed\s+pm-?jay\s+approval)/i,
    classification: "suspicious_potentially_fraudulent" as CredibilityClass,
    confidence: "high" as const,
    explanation:
      "Official Ayushman Bharat PM-JAY eligibility verification and card issuance do not operate via private WhatsApp OTP requests or paid third-party guarantee fees. Verify strictly through official NHA channels.",
    evidence: [
      {
        sourceName: "NHA Official PM-JAY Portal Guidance",
        organisation: "National Health Authority (India)",
        url: "https://pmjay.gov.in/",
        publicationDate: "2026-01-15",
        excerpt: "Beneficiary verification should be completed only via official NHA portals, authorised ASHA/CSC desks, or empanelled hospital counters.",
        stance: "contradicts" as const,
      },
    ],
    requiresHumanReview: true,
  },
  {
    match: /(walk(?:ing)?|exercise|blood\s+pressure\s+monitor|balanced\s+diet|annual\s+eye\s+check|preventive\s+screening)/i,
    classification: "supported_by_evidence" as CredibilityClass,
    confidence: "moderate" as const,
    explanation:
      "General preventive lifestyle habits and routine screenings are broadly supported by public-health guidance as part of overall wellness (individual clinical advice should still come from a physician).",
    evidence: [
      {
        sourceName: "MoHFW Preventive Health & NPCDCS Guidance",
        organisation: "Ministry of Health & Family Welfare (India)",
        url: "https://www.mohfw.gov.in/",
        publicationDate: "2025-06-01",
        excerpt: "Regular physical activity, balanced nutrition, and periodic screenings support early risk identification.",
        stance: "supports" as const,
      },
    ],
    requiresHumanReview: false,
  },
];

const trustGlobal = globalThis as unknown as {
  __niropathTrustReports?: Map<string, CredibilityReport>;
};

function getTrustMap() {
  if (!trustGlobal.__niropathTrustReports) {
    trustGlobal.__niropathTrustReports = new Map();
  }
  return trustGlobal.__niropathTrustReports;
}

export function extractClaimsFromText(text: string): string[] {
  return text
    .split(/[.!?\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12)
    .slice(0, 5);
}

export function assessHealthcareClaim(params: {
  text: string;
  inputType?: CredibilityReport["inputType"];
}): CredibilityReport {
  const clean = params.text.trim();
  const extractedClaims = extractClaimsFromText(clean);
  const matchedRule = REFERENCE_CORPUS.find((r) => r.match.test(clean));

  const report: CredibilityReport = matchedRule
    ? {
        reportId: `trst-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        submittedInput: clean,
        inputType: params.inputType ?? "text_claim",
        extractedClaims: extractedClaims.length ? extractedClaims : [clean],
        classification: matchedRule.classification,
        confidenceLabel: matchedRule.confidence,
        explanation: matchedRule.explanation,
        evidenceFound: matchedRule.evidence,
        recommendedSteps: [
          "Inspect the linked official public-health source before acting on the claim.",
          "Never stop or alter prescribed medicines based on an advertisement or forwarded message.",
          "If this appeared in a sponsored ad, flag it for Admin human review.",
        ],
        requiresHumanReview: matchedRule.requiresHumanReview,
        humanReviewStatus: matchedRule.requiresHumanReview ? "pending" : "not_required",
        antiDefamationNotice:
          "Automated evidence-alignment check — NOT a legal finding or fraud verdict. Ambiguous or high-risk cases are escalated for human review.",
        createdAt: new Date().toISOString(),
      }
    : {
        reportId: `trst-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        submittedInput: clean,
        inputType: params.inputType ?? "text_claim",
        extractedClaims: extractedClaims.length ? extractedClaims : [clean],
        classification: "insufficient_evidence",
        confidenceLabel: "low",
        explanation:
          "Our controlled offline reference corpus does not hold enough direct evidence to confirm or refute this specific statement. Lack of evidence does NOT mean the statement is fraudulent.",
        evidenceFound: [],
        recommendedSteps: [
          "Ask a qualified doctor or pharmacist for context.",
          "Check official publications from ICMR, WHO, MoHFW, or CDSCO.",
          "Request human review inside NIROPATH Control Centre if this is an advertisement.",
        ],
        requiresHumanReview: true,
        humanReviewStatus: "pending",
        antiDefamationNotice:
          "Automated evidence-alignment check — insufficient evidence is never treated as proof of fraud.",
        createdAt: new Date().toISOString(),
      };

  getTrustMap().set(report.reportId, report);
  return report;
}

export function listTrustReports(): CredibilityReport[] {
  return Array.from(getTrustMap().values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

export function getTrustReportById(id: string): CredibilityReport | null {
  return getTrustMap().get(id) ?? null;
}

export function recordHumanTrustReview(params: {
  reportId: string;
  decision: "confirmed" | "overridden";
  note: string;
}): CredibilityReport | null {
  const report = getTrustMap().get(params.reportId);
  if (!report) return null;
  report.humanReviewStatus = params.decision;
  report.humanReviewNote = params.note;
  return report;
}
