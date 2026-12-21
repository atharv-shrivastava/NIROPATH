"use client";

import React, { useEffect, useState } from "react";
import { Bell, Clock, Plus, UserCheck, UserX } from "lucide-react";
import { MetricCard, TimelineNode } from "@/components/clinical-futurism/DesignSystem";
import { CareJourneyDepth3D } from "@/components/three/CareJourneyDepth3D";
import { useSession } from "@/components/providers/SessionProvider";
import { formatINR, formatShortDate } from "@/lib/format";
import { getStrings } from "@/lib/i18n";
import type { CarePlan, CarePlanMilestone } from "@/lib/types";
import { SkeletonCard, StatusChip } from "@/components/ui/Primitives";

export default function CarePlanPage() {
  const { session } = useSession();
  const t = getStrings(session?.language ?? "en").pages.carePlan;
  const [plan, setPlan] = useState<CarePlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [newTitle, setNewTitle] = useState("");
  const [newType, setNewType] = useState<CarePlanMilestone["type"]>("Follow-up");
  const [newDate, setNewDate] = useState("2027-01-10");
  const [remTitle, setRemTitle] = useState("");
  const [savedIllustration, setSavedIllustration] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/care-plan");
        if (res.ok) {
          const data = (await res.json()) as { carePlan: CarePlan };
          setPlan(data.carePlan);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const postAction = async (body: Record<string, unknown>) => {
    const res = await fetch("/api/care-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      const data = (await res.json()) as { carePlan: CarePlan };
      setPlan(data.carePlan);
    }
  };

  if (loading || !plan) {
    return <SkeletonCard lines={6} />;
  }

  const plannedTotal = plan.expenses
    .filter((e) => e.bucket === "planned")
    .reduce((s, e) => s + e.amount, 0);
  const quotedTotal = plan.expenses
    .filter((e) => e.bucket === "quoted")
    .reduce((s, e) => s + e.amount, 0);
  const actualTotal = plan.expenses
    .filter((e) => e.bucket === "actual")
    .reduce((s, e) => s + e.amount, 0);
  const completedCount = plan.milestones.filter((m) => m.status === "completed").length;

  return (
    <div className="cf-schedule-backdrop rounded-[28px] border border-white/70 p-4 shadow-[0_22px_55px_rgba(8,47,53,0.12)] sm:p-6">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip label={`Status: ${plan.status}`} tone="teal" />
              <StatusChip label={`Owner: ${plan.owner}`} tone="sage" />
            </div>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--np-text)] sm:text-3xl">
              {t.title}
            </h1>
            <p className="mt-1 text-sm text-[var(--np-text-muted)]">
              {plan.treatmentService} · Target window: {plan.targetDates}
            </p>
          </div>
          <div className="rounded-2xl border border-white/80 bg-white/85 px-4 py-2 text-right shadow-sm backdrop-blur">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#46666B]">
              Indicative Budget
            </span>
            <p className="tabular-nums text-2xl font-extrabold text-[#082F35]">
              {formatINR(plan.totalIndicativeBudget)}
            </p>
          </div>
        </div>

        {/* 3D Care Journey Path + Budget Metrics */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="overflow-hidden rounded-3xl border border-[#42C9BA]/25 bg-[#082F35] p-2 shadow-lg lg:col-span-6">
            <CareJourneyDepth3D
              completedCount={completedCount}
              totalCount={plan.milestones.length}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-6 lg:content-center">
            <MetricCard
              accent="sky"
              label="Planned Budget"
              value={formatINR(plannedTotal)}
              sublabel="Planning stage"
            />
            <MetricCard
              accent="teal"
              label="Provider Quoted"
              value={formatINR(quotedTotal)}
              sublabel="Written quotes"
            />
            <MetricCard
              accent="amber"
              label="Actual Billed"
              value={formatINR(actualTotal)}
              sublabel="Paid / invoiced"
            />
          </div>
        </div>

        {/* Connected Milestone Timeline */}
        <div className="cf-glass rounded-3xl p-5">
          <h2 className="text-base font-bold text-[var(--np-text)]">
            Journey Milestones & Dependencies ({completedCount}/{plan.milestones.length})
          </h2>
          <div className="relative mt-4 space-y-3 before:absolute before:bottom-4 before:left-3.5 before:top-4 before:w-0.5 before:bg-gradient-to-b before:from-[#23AFA5] before:to-[#63B7DC]">
            {plan.milestones.map((m) => (
              <TimelineNode
                key={m.id}
                title={m.title}
                meta={`${m.type} · Target ${m.targetDate} · Owner: ${m.owner}${
                  m.prerequisiteIds?.length
                    ? ` · Depends on: ${m.prerequisiteIds.join(", ")}`
                    : ""
                }`}
                done={m.status === "completed"}
                onToggle={() =>
                  void postAction({ action: "toggle_milestone", milestoneId: m.id })
                }
              />
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newTitle.trim()) return;
              void postAction({
                action: "add_milestone",
                milestone: { title: newTitle.trim(), type: newType, targetDate: newDate },
              });
              setNewTitle("");
            }}
            className="mt-4 flex flex-col gap-2 border-t border-[var(--np-border)] pt-4 sm:flex-row"
          >
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Add milestone (e.g., Post-op refraction check)…"
              className="flex-1 rounded-xl border border-[var(--np-border)] bg-white px-3 py-2 text-xs text-[#082F35]"
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as CarePlanMilestone["type"])}
              className="rounded-xl border border-[var(--np-border)] bg-white px-3 py-2 text-xs font-semibold text-[#082F35]"
            >
              <option value="Consultation">Consultation</option>
              <option value="Tests">Tests</option>
              <option value="Referral">Referral</option>
              <option value="Procedure">Procedure</option>
              <option value="Follow-up">Follow-up</option>
            </select>
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="rounded-xl border border-[var(--np-border)] bg-white px-3 py-2 text-xs text-[#082F35]"
            />
            <button
              type="submit"
              className="cf-gradient-btn inline-flex items-center justify-center gap-1 rounded-xl px-4 py-2 text-xs font-bold"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add
            </button>
          </form>
        </div>

        {/* Expense Ledger */}
        <div className="cf-glass rounded-3xl p-5">
          <h2 className="text-base font-bold text-[var(--np-text)]">
            Expense Ledger (Planned vs Quoted vs Actual Separated)
          </h2>
          <div className="mt-3 space-y-2">
            {plan.expenses.map((exp) => (
              <div
                key={exp.id}
                className="flex flex-col gap-1 rounded-2xl border border-white/80 bg-white/85 px-4 py-2.5 text-xs backdrop-blur sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <span className="font-bold uppercase text-[#0F6F6A]">[{exp.bucket}]</span>{" "}
                  <strong className="text-[#082F35]">{exp.title}</strong>
                  <p className="text-[11px] text-[#46666B]">
                    {exp.date} · {exp.source} · {exp.status}
                  </p>
                </div>
                <span className="tabular-nums text-sm font-bold text-[#082F35]">
                  {formatINR(exp.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Reminders & Caregiver Collaboration */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="cf-glass rounded-3xl p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--np-text)]">
              <Bell className="h-4 w-4 text-[#23AFA5]" aria-hidden="true" />
              Reminders (Asia/Kolkata)
            </h2>
            <div className="mt-2.5 space-y-2">
              {plan.reminders.map((r) => (
                <div key={r.id} className="rounded-xl bg-white/80 p-2.5 text-xs text-[#082F35]">
                  <p className="font-semibold">{r.title}</p>
                  <p className="text-[#46666B]">
                    <Clock className="mr-1 inline h-3 w-3" aria-hidden="true" />
                    {formatShortDate(r.datetime)} · Channel: {r.channel} ·{" "}
                    {r.permissionGranted ? "Authorized" : "Denied"}
                  </p>
                </div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!remTitle.trim()) return;
                void postAction({
                  action: "add_reminder",
                  reminder: {
                    title: remTitle.trim(),
                    datetime: "2026-12-26T08:30:00+05:30",
                    channel: "in-app",
                  },
                });
                setRemTitle("");
              }}
              className="mt-3 flex gap-2"
            >
              <input
                type="text"
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="New reminder…"
                className="flex-1 rounded-xl border border-[var(--np-border)] bg-white px-3 py-1.5 text-xs text-[#082F35]"
              />
              <button type="submit" className="rounded-xl bg-[#23AFA5] px-3 py-1.5 text-xs font-bold text-white">
                Add
              </button>
            </form>
          </div>

          <div className="cf-glass rounded-3xl p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--np-text)]">
              <UserCheck className="h-4 w-4 text-[#23AFA5]" aria-hidden="true" />
              Caregiver Collaboration
            </h2>
            <div className="mt-2.5 space-y-2">
              {plan.delegates.map((d) => (
                <div
                  key={d.name}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/80 bg-white/80 p-2.5 text-xs text-[#082F35]"
                >
                  <div>
                    <p className="font-bold">
                      {d.name} ({d.relationship})
                    </p>
                    <p className="text-[#46666B]">Scope: {d.scope.join(", ")}</p>
                  </div>
                  {d.active ? (
                    <button
                      type="button"
                      onClick={() =>
                        void postAction({ action: "revoke_delegate", delegateName: d.name })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#EAB6BC] px-2.5 py-1 text-xs font-semibold text-[#A62D38]"
                    >
                      <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                      Revoke
                    </button>
                  ) : (
                    <StatusChip label="Revoked" tone="neutral" />
                  )}
                </div>
              ))}
            </div>
            <h3 className="mt-4 text-xs font-bold uppercase text-[var(--np-text-muted)]">
              Plan Change History
            </h3>
            <ul className="mt-1.5 max-h-28 space-y-1 overflow-y-auto text-[11px] text-[var(--np-text-muted)]">
              {plan.history.map((h, i) => (
                <li key={i}>
                  • <strong className="text-[var(--np-text)]">{h.actor}:</strong> {h.change}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Financial Readiness Illustration */}
        <div className="cf-glass flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5">
          <div>
            <StatusChip label="Informational Illustration — Not an Approved Financing Offer" tone="amber" />
            <h2 className="mt-2 text-base font-bold text-[var(--np-text)]">
              Financial Readiness & Staged Payment Illustration
            </h2>
            <p className="mt-1 text-xs text-[var(--np-text-muted)]">
              Illustrative 2-stage hospital payment split for {formatINR(28500)}: Admission deposit{" "}
              {formatINR(15000)} + Discharge settlement {formatINR(13500)}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSavedIllustration(true)}
            className="rounded-xl border border-[#0B5F5B] bg-white px-4 py-2 text-xs font-bold text-[#0B5F5B] hover:bg-[#E3F5F3]"
          >
            {savedIllustration
              ? "Illustration Saved (No Payment Authorized)"
              : "Save Illustration Without Paying"}
          </button>
        </div>
      </div>
    </div>
  );
}
