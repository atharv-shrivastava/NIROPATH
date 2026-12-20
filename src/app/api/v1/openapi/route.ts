import { NextResponse } from "next/server";

/**
 * Machine-readable OpenAPI 3.1 contract specification for NIROPATH /api/v1.
 * PRD Sections 18 & 26.2 evaluator evidence pack.
 */
export async function GET() {
  const spec = {
    openapi: "3.1.0",
    info: {
      title: "NIROPATH Backend API",
      version: "2.0.0",
      description:
        "Full-coverage healthcare navigation, explainable cost intelligence, CareCost Guardian integer-paise reconciliation, governed AI tool registry, and tamper-evident audit ledger.",
    },
    servers: [{ url: "/api/v1" }],
    paths: {
      "/tools": {
        get: { summary: "List all 16 governed AI tools, risk tiers, and policy rules" },
      },
      "/cost-estimates": {
        post: {
          summary: "Compute hierarchical cost estimate (paise totals, confidence semantics, drivers, or 422 INSUFFICIENT_DATA)",
        },
      },
      "/comparisons": {
        post: {
          summary: "Explainable neutral provider ranking (zero commercial/sponsored score weight)",
        },
      },
      "/guardian/reconcile": {
        post: {
          summary: "Deterministic integer-paise quote-to-bill reconciliation with consent check and Idempotency-Key support",
        },
      },
      "/care-plans/optimise": {
        post: {
          summary: "DAG topological care-pathway optimiser with missing-prerequisite & duplicate-test similarity flags",
        },
      },
      "/providers/reliability": {
        get: {
          summary: "Sample-threshold-gated provider quotation reliability report (withholds score if sampleSize < 10)",
        },
      },
      "/admin/sources": {
        get: { summary: "Source Trust Registry (URLs, versions, checksums, freshness) & neutral anomaly signals" },
      },
      "/admin/audit": {
        get: { summary: "SHA-256 hash-chained audit ledger integrity verification & outbox events" },
      },
      "/consents/receipts": {
        get: { summary: "Immutable consent receipt ledger" },
      },
      "/emergency/search": {
        get: { summary: "Emergency-first facility lookup (no login/consent wall; cost comparison suppressed)" },
      },
      "/voice/sessions": {
        post: { summary: "Open multilingual voice session with codecs, locale, and cancellation token" },
      },
      "/assistant/turns": {
        post: { summary: "Execute governed Universal AI Navigator turn & issue confirmation tokens for R2/R3 actions" },
      },
      "/assistant/actions/confirm": {
        post: { summary: "Consume single-use confirmation token and commit authorized action" },
      },
      "/openapi": {
        get: { summary: "Retrieve this OpenAPI 3.1 specification JSON" },
      },
    },
  };

  return NextResponse.json(spec);
}
