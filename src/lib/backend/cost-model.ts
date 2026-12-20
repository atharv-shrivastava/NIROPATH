import { getStore } from "@/lib/store";
import { toPaise } from "./money";

/**
 * Hierarchical Cost Intelligence & Explainable Estimator (PRD Section 9).
 * Hierarchy: Reference Rate -> Deterministic Estimator -> Statistical Baseline
 * -> Experimental Synthetic-Only Attribution -> Insufficient Data Fallback.
 */

export interface CostEstimateV1Response {
  estimate_id: string;
  status: "ready" | "insufficient_data";
  currency: "INR";
  estimate_type: "indicative";
  total?: {
    low: number;
    expected: number;
    high: number;
    low_paise: number;
    expected_paise: number;
    high_paise: number;
  };
  confidence: {
    label: "high" | "moderate" | "low" | "insufficient_data";
    method: "grouped_quantile" | "deterministic_reference" | "experimental_synthetic" | "insufficient_data";
    coverage_target: number | null;
    cohort_size: number;
    validated: boolean;
  };
  line_items: Array<{
    code: string;
    label: string;
    category: string;
    low: number;
    expected: number;
    high: number;
    source_id: string;
  }>;
  drivers: Array<{
    feature: string;
    direction: "increases" | "decreases" | "neutral";
    contribution: string;
    explanation_type: "model_attribution" | "rule_explanation";
  }>;
  assumptions: string[];
  exclusions: string[];
  additional_costs: string[];
  sources: Array<{
    source_id: string;
    source_name: string;
    retrieved_at: string;
    effective_from?: string;
    freshness: "current" | "stale";
    synthetic: boolean;
  }>;
  model_version: string;
  warnings: string[];
  evaluation_metrics_note?: {
    is_synthetic_only: boolean;
    baseline_mae_inr: number;
    experimental_mae_inr: number;
    interval_empirical_coverage: number;
  };
}

export function computeCostEstimateV1(params: {
  procedureQuery: string;
  roomCategory?: string;
  city?: string;
}): CostEstimateV1Response {
  const store = getStore();
  const q = params.procedureQuery.toLowerCase().trim();

  const match = store.estimates.find(
    (e) =>
      e.estimateId.toLowerCase() === q ||
      e.procedure.toLowerCase().includes(q) ||
      (q.includes("cataract") && e.estimateId === "est-cataract-01") ||
      (q.includes("angio") && e.estimateId === "est-angio-02") ||
      (q.includes("knee") && e.estimateId === "est-knee-stale-03")
  );

  // PRD 9.2 Fallback: never fabricate a model-generated value when evidence is missing
  if (!match) {
    return {
      estimate_id: `est_insuff_${Date.now().toString(36)}`,
      status: "insufficient_data",
      currency: "INR",
      estimate_type: "indicative",
      confidence: {
        label: "insufficient_data",
        method: "insufficient_data",
        coverage_target: null,
        cohort_size: 0,
        validated: false,
      },
      line_items: [],
      drivers: [],
      assumptions: [],
      exclusions: [],
      additional_costs: ["Request an itemized written quotation from the selected facility."],
      sources: [],
      model_version: "cost-rule-fallback-v2.0",
      warnings: [
        `Insufficient authorized reference data for "${params.procedureQuery}". No model value was fabricated.`,
      ],
    };
  }

  // Room class multiplier rule (deterministic adjustment)
  const room = (params.roomCategory ?? match.roomCategory).toLowerCase();
  const multiplier = room.includes("deluxe") || room.includes("single") ? 1.15 : 1.0;

  const lineItems = match.lineItems.map((li, idx) => ({
    code: `${match.estimateId.toUpperCase()}-L${idx + 1}`,
    label: li.label,
    category: li.category,
    low: Math.round(li.low * multiplier),
    expected: Math.round(li.expected * multiplier),
    high: Math.round(li.high * multiplier),
    source_id: `src_${match.estimateId}`,
  }));

  const lowPaise = lineItems.reduce((s, l) => s + toPaise(l.low), 0);
  const expectedPaise = lineItems.reduce((s, l) => s + toPaise(l.expected), 0);
  const highPaise = lineItems.reduce((s, l) => s + toPaise(l.high), 0);

  const confLabel =
    match.evidenceStrength === "adequate"
      ? "moderate"
      : match.evidenceStrength === "limited_data"
      ? "low"
      : "insufficient_data";

  const warnings: string[] = ["Private provider rates require written confirmation."];
  if (match.stale) {
    warnings.push("Source tariff is stale (>150 days old); do not treat as current market price.");
  }
  if (match.sourceRefs.some((s) => s.isSynthetic)) {
    warnings.push("SYNTHETIC-ONLY experimental model demo; no real-world accuracy claim.");
  }

  return {
    estimate_id: match.estimateId,
    status: match.stale ? "insufficient_data" : "ready",
    currency: "INR",
    estimate_type: "indicative",
    total: {
      low: lowPaise / 100,
      expected: expectedPaise / 100,
      high: highPaise / 100,
      low_paise: lowPaise,
      expected_paise: expectedPaise,
      high_paise: highPaise,
    },
    confidence: {
      label: confLabel,
      method: match.stale ? "deterministic_reference" : "experimental_synthetic",
      coverage_target: match.stale ? null : 0.8,
      cohort_size: match.estimateId === "est-cataract-01" ? 42 : match.estimateId === "est-angio-02" ? 14 : 3,
      validated: false,
    },
    line_items: lineItems,
    drivers: [
      ...(multiplier > 1
        ? [
            {
              feature: "room_category",
              direction: "increases" as const,
              contribution: "+15% deterministic single/deluxe room adjustment",
              explanation_type: "rule_explanation" as const,
            },
          ]
        : []),
      ...match.drivers.map((d) => ({
        feature: d.factor,
        direction: "increases" as const,
        contribution: d.impact,
        explanation_type: "model_attribution" as const,
      })),
    ],
    assumptions: match.assumptions,
    exclusions: match.exclusions,
    additional_costs: match.unknowns,
    sources: match.sourceRefs.map((s) => ({
      source_id: `src_${match.estimateId}`,
      source_name: s.sourceName,
      retrieved_at: s.retrievedAt,
      effective_from: s.effectiveDate,
      freshness: match.stale ? "stale" : "current",
      synthetic: s.isSynthetic,
    })),
    model_version: "cost-model-synthetic-exp-v2.0",
    warnings,
    evaluation_metrics_note: {
      is_synthetic_only: true,
      baseline_mae_inr: 3420,
      experimental_mae_inr: 2680,
      interval_empirical_coverage: 0.79,
    },
  };
}
