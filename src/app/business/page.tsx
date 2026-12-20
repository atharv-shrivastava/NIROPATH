"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  FileSpreadsheet,
  HeartHandshake,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Card, StatusChip } from "@/components/ui/Primitives";

const REVENUE_STREAMS = [
  {
    id: "01",
    title: "Healthcare SaaS",
    payer: "Hospitals & Clinics",
    desc: "Monthly subscriptions for digital quotations, document intelligence, care coordination, and billing analytics.",
    icon: Building2,
  },
  {
    id: "02",
    title: "Diagnostic Centre Plans",
    payer: "Labs & Imaging Centres",
    desc: "Subscription and usage-based charges for report digitisation and structured document processing.",
    icon: FileSpreadsheet,
  },
  {
    id: "03",
    title: "Enterprise Partnerships",
    payer: "Employers, Insurers & TPAs",
    desc: "Per-member contracts for healthcare navigation, cost readiness, and structured document workflows.",
    icon: ShieldCheck,
  },
  {
    id: "04",
    title: "Premium Family Plans",
    payer: "Patients & Families (Optional)",
    desc: "Optional subscriptions for advanced medical-record management, family profiles, and enhanced AI features.",
    icon: Users,
  },
  {
    id: "05",
    title: "Institutional Partnerships",
    payer: "NGOs, CSR & Public Health",
    desc: "Sponsored patient access financed through NGOs, CSR programmes, and public health initiatives.",
    icon: HeartHandshake,
  },
];

const CUSTOMER_VALUE = [
  {
    segment: "Patients & Caregivers",
    value: "Accessible healthcare navigation and greater pre-care cost transparency.",
  },
  {
    segment: "Hospitals & Clinics",
    value: "Improved digital quotation/clarification workflows and patient coordination.",
  },
  {
    segment: "Diagnostic Centres",
    value: "Reduced manual document-processing overhead and structured report outputs.",
  },
  {
    segment: "Employers & Insurers",
    value: "Improved healthcare service accessibility and claims/documentation readiness.",
  },
];

const ROLLOUT_PHASES = [
  {
    phase: "Phase 1 · Initial Pilot",
    region: "Bhopal",
    detail:
      "Validate digital quotations, report processing, and quote-to-bill reconciliation with initial healthcare providers.",
  },
  {
    phase: "Phase 2 · State Expansion",
    region: "Madhya Pradesh",
    detail:
      "Scale across hospitals, clinics, and diagnostic centres while measuring pilot willingness-to-pay and unit economics.",
  },
  {
    phase: "Phase 3 · Scale",
    region: "Regional & National",
    detail:
      "Pursue insurer, TPA, employer, NGO/CSR, and broader national healthcare ecosystem partnerships.",
  },
];

const AD_ADVERTISERS = [
  "Medical device manufacturers",
  "Healthcare technology companies",
  "Health insurance providers",
  "General wellness & preventive-care brands",
  "Eligible healthcare product companies",
];

const AD_MODELS = [
  "Fixed-fee advertising placements",
  "Sponsored healthcare education campaigns",
  "Approved display advertising partnerships",
];

const AD_SAFEGUARDS = [
  "Clearly labelled sponsored advertisements",
  "No health-record-based personalised advertising",
  "No paid manipulation of hospital rankings",
  "No advertisements inside sensitive medical workflows",
  "Advertiser verification & medical-claim review",
];

export default function BusinessModelPage() {
  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <section
        className="rounded-3xl border px-6 py-7 sm:px-8 sm:py-9"
        style={{
          borderColor: "var(--np-border)",
          backgroundColor: "var(--np-surface)",
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip label="B2B2C Freemium Ecosystem" tone="teal" />
          <StatusChip label="Neutrality-Preserving Revenue" tone="sage" />
        </div>
        <h1
          className="font-editorial mt-3 text-3xl leading-tight sm:text-4xl"
          style={{ color: "var(--np-text)" }}
        >
          Business Model &amp; Revenue Strategy
        </h1>
        <p
          className="mt-2 max-w-2xl text-sm leading-relaxed sm:text-base"
          style={{ color: "var(--np-text-muted)" }}
        >
          <strong>Core Principle:</strong> Essential healthcare navigation remains accessible to patients, families, and caregivers, while institutional customers finance the platform through software subscriptions and enterprise partnerships.
        </p>
        <p
          className="mt-3 rounded-xl border px-3.5 py-2 text-xs font-medium"
          style={{
            borderColor: "var(--np-border)",
            backgroundColor: "var(--np-surface-warm)",
            color: "var(--np-text-muted)",
          }}
        >
          Pilot pricing, willingness-to-pay, and unit economics are intentionally unfabricated and will be measured directly during the Bhopal provider pilot.
        </p>
      </section>

      {/* 5 Revenue Streams */}
      <section aria-labelledby="revenue-streams-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2
            id="revenue-streams-heading"
            className="font-editorial text-2xl"
            style={{ color: "var(--np-text)" }}
          >
            Five Revenue Streams
          </h2>
          <span className="text-xs font-medium" style={{ color: "var(--np-text-muted)" }}>
            Zero commercial influence on organic provider rankings
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {REVENUE_STREAMS.map((stream) => {
            const Icon = stream.icon;
            return (
              <Card key={stream.id}>
                <div className="flex items-start justify-between gap-3">
                  <span
                    className="flex h-10 w-10 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: "var(--np-primary-soft)",
                      color: "var(--np-primary)",
                    }}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span
                    className="font-mono text-xs font-bold"
                    style={{ color: "var(--np-terracotta)" }}
                  >
                    {stream.id}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-bold" style={{ color: "var(--np-text)" }}>
                  {stream.title}
                </h3>
                <p
                  className="mt-0.5 text-xs font-semibold"
                  style={{ color: "var(--np-primary)" }}
                >
                  {stream.payer}
                </p>
                <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--np-text-muted)" }}>
                  {stream.desc}
                </p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Customer Value & Market Entry Split */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div
          className="divide-y rounded-3xl border px-6 py-2 lg:col-span-5"
          style={{
            borderColor: "var(--np-border)",
            backgroundColor: "var(--np-surface)",
          }}
        >
          <div className="py-4">
            <h2 className="font-editorial text-xl" style={{ color: "var(--np-text)" }}>
              Customer Value
            </h2>
          </div>
          {CUSTOMER_VALUE.map((item) => (
            <div key={item.segment} className="py-4" style={{ borderColor: "var(--np-border)" }}>
              <p className="text-sm font-bold" style={{ color: "var(--np-text)" }}>
                {item.segment}
              </p>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--np-text-muted)" }}>
                {item.value}
              </p>
            </div>
          ))}
        </div>

        <div
          className="flex flex-col justify-between rounded-3xl border p-6 lg:col-span-7"
          style={{
            borderColor: "var(--np-border)",
            backgroundColor: "var(--np-surface-warm)",
          }}
        >
          <div>
            <div
              className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--np-terracotta)" }}
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              Market Entry Strategy
            </div>
            <h2 className="font-editorial mt-2 text-2xl" style={{ color: "var(--np-text)" }}>
              Bhopal → Madhya Pradesh → National
            </h2>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {ROLLOUT_PHASES.map((p) => (
                <div
                  key={p.region}
                  className="rounded-2xl border p-4"
                  style={{
                    borderColor: "var(--np-border)",
                    backgroundColor: "var(--np-surface)",
                  }}
                >
                  <p className="font-mono text-[10px] font-bold uppercase" style={{ color: "var(--np-secondary)" }}>
                    {p.phase}
                  </p>
                  <p className="mt-1 text-base font-bold" style={{ color: "var(--np-text)" }}>
                    {p.region}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--np-text-muted)" }}>
                    {p.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div
            className="mt-6 border-t pt-4"
            style={{ borderColor: "var(--np-border)" }}
          >
            <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--np-primary)" }}>
              Long-Term Competitive Advantage
            </p>
            <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--np-text)" }}>
              A growing, verified healthcare cost intelligence network combined with multimodal document understanding, multilingual AI navigation, and quotation-to-final-bill reconciliation.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link
                href="/provider"
                className="inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
                style={{ color: "var(--np-primary)" }}
              >
                Explore Provider SaaS Portal <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/guardian"
                className="inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
                style={{ color: "var(--np-primary)" }}
              >
                Explore CareCost Guardian <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Healthcare Advertising & Sponsored Partnerships */}
      <section
        aria-labelledby="advertising-heading"
        className="rounded-3xl border p-6 sm:p-8"
        style={{
          borderColor: "var(--np-border)",
          backgroundColor: "var(--np-surface)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <StatusChip label="Stream 06 · Controlled Ecosystem" tone="amber" />
            <h2
              id="advertising-heading"
              className="font-editorial mt-2 text-2xl"
              style={{ color: "var(--np-text)" }}
            >
              Healthcare Advertising &amp; Sponsored Partnerships
            </h2>
          </div>
        </div>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed" style={{ color: "var(--np-text-muted)" }}>
          Additional recurring advertising revenue without making essential patient services dependent on ads or compromising healthcare recommendations.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card>
            <h3 className="text-sm font-bold" style={{ color: "var(--np-text)" }}>
              Potential Advertisers
            </h3>
            <ul className="mt-2 space-y-1.5 text-xs" style={{ color: "var(--np-text-muted)" }}>
              {AD_ADVERTISERS.map((a) => (
                <li key={a}>• {a}</li>
              ))}
            </ul>
          </Card>

          <Card>
            <h3 className="text-sm font-bold" style={{ color: "var(--np-text)" }}>
              Monetisation Models
            </h3>
            <ul className="mt-2 space-y-1.5 text-xs" style={{ color: "var(--np-text-muted)" }}>
              {AD_MODELS.map((m) => (
                <li key={m}>• {m}</li>
              ))}
            </ul>
          </Card>

          <Card>
            <h3 className="text-sm font-bold" style={{ color: "var(--np-primary)" }}>
              Trust &amp; Privacy Framework
            </h3>
            <ul className="mt-2 space-y-1.5 text-xs" style={{ color: "var(--np-text)" }}>
              {AD_SAFEGUARDS.map((s) => (
                <li key={s}>✓ {s}</li>
              ))}
            </ul>
          </Card>
        </div>
      </section>
    </div>
  );
}
