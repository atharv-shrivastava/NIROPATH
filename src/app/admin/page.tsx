"use client";

import React, { useEffect, useState } from "react";
import { Activity, CheckCircle2, Flag, ShieldCheck } from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";
import { formatShortDate } from "@/lib/format";
import type { AdminAuditEntry } from "@/lib/store";
import type { AnalyticsEvent, ApiErrorContract, ProviderCard } from "@/lib/types";
import { Card, ErrorBanner, SkeletonCard, StatusChip } from "@/components/ui/Primitives";

export default function AdminPortalPage() {
  const { session } = useSession();
  const [providers, setProviders] = useState<ProviderCard[]>([]);
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [auditLog, setAuditLog] = useState<AdminAuditEntry[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [reason, setReason] = useState("Hackathon QA verification");
  const [error, setError] = useState<ApiErrorContract | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const [admRes, anaRes] = await Promise.all([
        fetch("/api/admin"),
        fetch("/api/analytics"),
      ]);
      if (admRes.ok) {
        const data = (await admRes.json()) as {
          providers: ProviderCard[];
          featureFlags: Record<string, boolean>;
          auditLog: AdminAuditEntry[];
        };
        setProviders(data.providers);
        setFlags(data.featureFlags);
        setAuditLog(data.auditLog);
      }
      if (anaRes.ok) {
        const aData = (await anaRes.json()) as { events: AnalyticsEvent[] };
        setAnalytics(aData.events);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const runPrivilegedPatch = async (payload: Record<string, unknown>) => {
    setError(null);
    setNotice(null);
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, reason }),
    });
    if (!res.ok) {
      const err = (await res.json()) as ApiErrorContract;
      setError(err);
      return;
    }
    const data = (await res.json()) as {
      featureFlags: Record<string, boolean>;
      auditLog: AdminAuditEntry[];
      providers: ProviderCard[];
    };
    setFlags(data.featureFlags);
    setAuditLog(data.auditLog);
    setProviders(data.providers);
    setNotice("Privileged action recorded in audit log.");
  };

  if (loading) return <SkeletonCard lines={6} />;

  return (
    <div className="space-y-5">
      <div>
        <StatusChip label={`Governance Console · Current Role: ${session?.role}`} tone="sage" />
        <h1 className="mt-2 text-2xl font-bold text-[#132624]">
          Platform Administration & Governance
        </h1>
        <p className="mt-1 text-sm text-[#475E5B]">
          Provider verification, data-source freshness, feature flags, AI/model health, consent/audit trails, and minimized telemetry. Privileged mutations enforce backend role checks and require an audit reason.
        </p>
      </div>

      {error && <ErrorBanner error={error} />}
      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#B2D3CE] bg-[#E6F2F0] px-4 py-2.5 text-xs font-semibold text-[#0B4640]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          {notice}
        </div>
      )}

      {/* Audit Reason Bar */}
      <Card>
        <label htmlFor="admin-reason" className="block text-xs font-bold text-[#132624]">
          Required Audit Reason for Privileged Admin Actions (Switch role to Platform Admin in header to execute)
        </label>
        <input
          id="admin-reason"
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] px-3 py-2 text-xs"
        />
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Provider Verification Queue */}
        <Card>
          <h2 className="flex items-center gap-1.5 text-base font-bold text-[#132624]">
            <ShieldCheck className="h-4 w-4 text-[#0F5C54]" aria-hidden="true" />
            Provider Verification & Data Freshness
          </h2>
          <div className="mt-3 space-y-2.5">
            {providers.map((p) => (
              <div
                key={p.providerId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4ECEA] bg-[#FAF9F6] p-3 text-xs"
              >
                <div>
                  <p className="font-bold text-[#132624]">{p.name}</p>
                  <p className="text-[#475E5B]">
                    Status: <strong>{p.verificationStatus}</strong> · Updated{" "}
                    {formatShortDate(p.sourceUpdatedAt)}
                  </p>
                </div>
                {p.verificationStatus !== "verified" && (
                  <button
                    type="button"
                    onClick={() =>
                      void runPrivilegedPatch({
                        action: "verify_provider",
                        providerId: p.providerId,
                      })
                    }
                    className="rounded-lg bg-[#0F5C54] px-3 py-1.5 font-semibold text-white"
                  >
                    Mark Verified
                  </button>
                )}
              </div>
            ))}
          </div>
        </Card>

        {/* Feature Flags & AI Monitoring */}
        <Card>
          <h2 className="flex items-center gap-1.5 text-base font-bold text-[#132624]">
            <Flag className="h-4 w-4 text-[#C8821A]" aria-hidden="true" />
            Environment Feature Flags & Model Monitoring
          </h2>
          <div className="mt-3 space-y-2">
            {Object.entries(flags).map(([key, enabled]) => (
              <div
                key={key}
                className="flex items-center justify-between rounded-xl border border-[#E4ECEA] px-3 py-2 text-xs"
              >
                <span className="font-mono font-semibold text-[#132624]">{key}</span>
                <button
                  type="button"
                  onClick={() => void runPrivilegedPatch({ action: "toggle_flag", flagKey: key })}
                  className={`rounded-lg px-3 py-1 font-semibold ${
                    enabled ? "bg-[#E6F2F0] text-[#0B4640]" : "bg-[#EDF2EF] text-[#475E5B]"
                  }`}
                >
                  {enabled ? "Enabled" : "Disabled"}
                </button>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-xl bg-[#FAF9F6] p-3 text-xs text-[#475E5B]">
            <strong>AI/Model Monitor (Demo):</strong> Tool Router v1.0 · Deterministic Guardian Engine · Fallback rate: 0% · Anomaly queue items reviewed as data-quality signals only (never auto-fraud).
          </div>
        </Card>
      </div>

      {/* Audit Log & Sanitized Analytics */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-base font-bold text-[#132624]">Privileged Audit Log</h2>
          <ul className="mt-2.5 max-h-52 space-y-1.5 overflow-y-auto text-xs">
            {auditLog.map((a) => (
              <li key={a.auditId} className="rounded-xl bg-[#FAF9F6] p-2.5">
                <p className="font-bold text-[#132624]">
                  {a.action} → {a.target}
                </p>
                <p className="text-[#475E5B]">
                  By {a.actor} · Reason: {a.reason}
                </p>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <h2 className="flex items-center gap-1.5 text-base font-bold text-[#132624]">
            <Activity className="h-4 w-4 text-[#0F5C54]" aria-hidden="true" />
            Minimized Product Analytics (No Raw Health Text)
          </h2>
          <ul className="mt-2.5 max-h-52 space-y-1.5 overflow-y-auto font-mono text-[11px]">
            {analytics.map((ev) => (
              <li key={ev.eventId} className="rounded-xl bg-[#FAF9F6] p-2 text-[#132624]">
                <strong>{ev.name}</strong> · {ev.route} · role={ev.role} · {JSON.stringify(ev.meta)}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
