"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, FileCheck2, ShieldAlert } from "lucide-react";
import { trackEvent } from "@/lib/analytics-client";
import { formatINR, formatShortDate } from "@/lib/format";
import type { SchemeEligibilityStatus, SchemeStatusCard } from "@/lib/types";
import { Card, ProvenanceBadge, SkeletonCard, StatusChip } from "@/components/ui/Primitives";

function eligibilityLabel(status: SchemeEligibilityStatus) {
  switch (status) {
    case "likely_match":
      return { label: "Likely Match (Unconfirmed)", tone: "teal" as const };
    case "more_information_required":
      return { label: "More Information Required", tone: "amber" as const };
    case "not_matched_by_entered_criteria":
      return { label: "Not Matched by Entered Criteria", tone: "neutral" as const };
    case "official_confirmation_required":
      return { label: "Official Confirmation Required", tone: "amber" as const };
  }
}

export default function SchemesPage() {
  const [schemes, setSchemes] = useState<SchemeStatusCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasAyushmanCard, setHasAyushmanCard] = useState(false);
  const [hasRationCard, setHasRationCard] = useState(true);
  const [hasCghsCard, setHasCghsCard] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/schemes");
        if (res.ok) {
          const data = (await res.json()) as { schemes: SchemeStatusCard[] };
          setSchemes(data.schemes);
          void trackEvent({ name: "scheme_status_viewed", route: "/schemes" });
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const recheckCriteria = async () => {
    const res = await fetch("/api/schemes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hasAyushmanCard, hasRationCard, hasCghsCard }),
    });
    if (res.ok) {
      const data = (await res.json()) as { schemes: SchemeStatusCard[] };
      setSchemes(data.schemes);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#132624]">Scheme Navigator</h1>
        <p className="mt-1 text-sm text-[#475E5B]">
          Discover potentially relevant health schemes with explicit separation between <strong>scheme eligibility</strong>, <strong>provider empanelment</strong>, and <strong>ABDM digital connectivity</strong>. NIROPATH never displays an unsupported &ldquo;Approved&rdquo; badge or submits claims without confirmation.
        </p>
      </div>

      {/* Declared User Criteria */}
      <Card>
        <h2 className="text-sm font-bold text-[#132624]">Declared Household Criteria (Demo Rules)</h2>
        <div className="mt-3 flex flex-wrap gap-4 text-xs font-semibold text-[#132624]">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={hasAyushmanCard}
              onChange={(e) => setHasAyushmanCard(e.target.checked)}
              className="h-4 w-4 accent-[#0F5C54]"
            />
            Holds Ayushman PM-JAY Card
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={hasRationCard}
              onChange={(e) => setHasRationCard(e.target.checked)}
              className="h-4 w-4 accent-[#0F5C54]"
            />
            Maharashtra Yellow/Orange Ration Card
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={hasCghsCard}
              onChange={(e) => setHasCghsCard(e.target.checked)}
              className="h-4 w-4 accent-[#0F5C54]"
            />
            CGHS Beneficiary Card
          </label>
          <button
            type="button"
            onClick={() => void recheckCriteria()}
            className="rounded-xl bg-[#0F5C54] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0B4640]"
          >
            Update Scheme Guidance
          </button>
        </div>
      </Card>

      {loading ? (
        <SkeletonCard lines={5} />
      ) : (
        <div className="space-y-4">
          {schemes.map((s) => {
            const elig = eligibilityLabel(s.eligibilityStatus);
            return (
              <Card key={s.schemeId}>
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusChip label={elig.label} tone={elig.tone} />
                      <StatusChip
                        label={
                          s.providerEmpanelmentStatus === "empanelled_verified"
                            ? "Facility Empanelled (Verified)"
                            : s.providerEmpanelmentStatus === "pending_verification"
                            ? "Empanelment Pending Verification"
                            : "Facility Not Empanelled"
                        }
                        tone={s.providerEmpanelmentStatus === "empanelled_verified" ? "sage" : "neutral"}
                      />
                      <StatusChip
                        label={`ABDM: ${s.abdmStatus.replace("_", " ")} (${s.abdmStatusDate})`}
                        tone="neutral"
                      />
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-[#132624]">{s.schemeName}</h2>
                    <p className="text-xs text-[#475E5B]">
                      Rule version: {s.ruleVersion} · Package: <strong>{s.packageCode}</strong> ({s.packageName}) · Official reference rate: <strong className="tabular-nums">{formatINR(s.officialRate)}</strong> (effective {s.effectiveVersionDate})
                    </p>
                  </div>

                  {/* OOP Scenario Comparison */}
                  <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E4ECEA] bg-[#F8F7F3] p-3 text-xs">
                    <div>
                      <span className="text-[#475E5B]">Private Estimate</span>
                      <p className="tabular-nums text-base font-bold text-[#132624]">
                        {formatINR(s.oopPrivateEstimate)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[#0F5C54]">Possible Scheme OOP</span>
                      <p className="tabular-nums text-base font-bold text-[#0F5C54]">
                        {formatINR(s.oopSchemeScenario)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-3">
                  <ProvenanceBadge provenance={s.evidenceSource} />
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#E4ECEA] pt-3 text-xs md:grid-cols-3">
                  <div>
                    <h3 className="flex items-center gap-1 font-bold text-[#132624]">
                      <AlertCircle className="h-3.5 w-3.5 text-[#C8821A]" aria-hidden="true" />
                      Assumptions & Exclusions
                    </h3>
                    <ul className="mt-1.5 space-y-1 text-[#475E5B]">
                      {s.assumptions.map((a) => (
                        <li key={a}>• {a}</li>
                      ))}
                      {s.exclusions.map((e) => (
                        <li key={e} className="text-[#855207]">✕ {e}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="flex items-center gap-1 font-bold text-[#132624]">
                      <FileCheck2 className="h-3.5 w-3.5 text-[#0F5C54]" aria-hidden="true" />
                      Documents Required
                    </h3>
                    <ul className="mt-1.5 space-y-1 text-[#475E5B]">
                      {s.documentsRequired.map((d) => (
                        <li key={d}>• {d}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="flex items-center gap-1 font-bold text-[#132624]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#0F5C54]" aria-hidden="true" />
                      Verification Questions & Next Steps
                    </h3>
                    <ul className="mt-1.5 space-y-1 text-[#475E5B]">
                      {s.verificationQuestions.map((q) => (
                        <li key={q}>? {q}</li>
                      ))}
                      {s.userActions.map((act) => (
                        <li key={act} className="font-semibold text-[#0F5C54]">→ {act}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[#475E5B]">
                  <ShieldAlert className="h-3.5 w-3.5 text-[#C8821A]" aria-hidden="true" />
                  Verified at {formatShortDate(s.verifiedAt)} · NIROPATH displays eligibility guidance only and never submits claims automatically.
                </p>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
