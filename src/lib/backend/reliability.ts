/**
 * Provider Quotation Reliability & Neutrality Intelligence (PRD Section 14).
 * Never publishes a comparative reliability score below minimum sample threshold.
 */

export interface ProviderReliabilityReport {
  provider_id: string;
  sample_size: number;
  minimum_sample_threshold: number;
  public_score_withheld: boolean;
  reason: string;
  operational_metrics?: {
    median_abs_variance_percent: number;
    itemized_match_rate: number;
    new_charge_frequency: number;
    explicit_inclusion_rate: number;
    avg_response_hours: number;
  };
  dispute_workflow_available: true;
  neutrality_policy: {
    version: string;
    commercial_account_excluded: true;
    paid_placement_separate: true;
  };
}

export const MINIMUM_RELIABILITY_SAMPLE = 10;

export function evaluateProviderReliability(params: {
  providerId: string;
  sampleSize: number;
  medianAbsVariancePercent?: number;
  itemizedMatchRate?: number;
  newChargeFrequency?: number;
  explicitInclusionRate?: number;
  avgResponseHours?: number;
}): ProviderReliabilityReport {
  const withheld = params.sampleSize < MINIMUM_RELIABILITY_SAMPLE;

  if (withheld) {
    return {
      provider_id: params.providerId,
      sample_size: params.sampleSize,
      minimum_sample_threshold: MINIMUM_RELIABILITY_SAMPLE,
      public_score_withheld: true,
      reason: `Withheld comparative reliability score: sample size (${params.sampleSize}) is below minimum threshold (${MINIMUM_RELIABILITY_SAMPLE}) for fair case-mix comparison.`,
      dispute_workflow_available: true,
      neutrality_policy: {
        version: "neutrality-policy-v2.0",
        commercial_account_excluded: true,
        paid_placement_separate: true,
      },
    };
  }

  return {
    provider_id: params.providerId,
    sample_size: params.sampleSize,
    minimum_sample_threshold: MINIMUM_RELIABILITY_SAMPLE,
    public_score_withheld: false,
    reason: "Meets minimum sample threshold (synthetic demo cohort).",
    operational_metrics: {
      median_abs_variance_percent: params.medianAbsVariancePercent ?? 6.4,
      itemized_match_rate: params.itemizedMatchRate ?? 0.88,
      new_charge_frequency: params.newChargeFrequency ?? 0.14,
      explicit_inclusion_rate: params.explicitInclusionRate ?? 0.91,
      avg_response_hours: params.avgResponseHours ?? 11.5,
    },
    dispute_workflow_available: true,
    neutrality_policy: {
      version: "neutrality-policy-v2.0",
      commercial_account_excluded: true,
      paid_placement_separate: true,
    },
  };
}
