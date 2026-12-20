"use client";

import React, { useEffect, useState } from "react";
import { Bell, CheckCircle2, Clock, Plus, UserCheck, UserX } from "lucide-react";
import { formatINR, formatShortDate } from "@/lib/format";
import type { CarePlan, CarePlanMilestone } from "@/lib/types";
import { AmountDisplay, Card, SkeletonCard, StatusChip } from "@/components/ui/Primitives";

export default function CarePlanPage() {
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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#132624]">Care Plan & Journey Tracker</h1>
        <p className="mt-1 text-sm text-[#475E5B]">
          Track milestones, prerequisite dependencies, separated planned/quoted/actual expenses, reminders, and authorized caregiver access.
        </p>
      </div>

      {/* Plan Overview */}
      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip label={`Status: ${plan.status}`} tone="teal" />
              <StatusChip label={`Owner: ${plan.owner}`} tone="sage" />
            </div>
            <h2 className="mt-2 text-lg font-bold text-[#132624]">{plan.treatmentService}</h2>
            <p className="text-xs text-[#475E5B]">
              Target window: {plan.targetDates} · Source estimate: {plan.sourceEstimateId ?? "Manual"}
            </p>
          </div>
          <AmountDisplay
            amount={plan.totalIndicativeBudget}
            amountType="estimate"
            size="lg"
          />
        </div>
      </Card>

      {/* Milestones & Dependencies */}
      <Card>
        <h2 className="text-base font-bold text-[#132624]">Journey Milestones & Dependencies</h2>
        <div className="mt-3 space-y-2.5">
          {plan.milestones.map((m) => (
            <div
              key={m.id}
              className="flex flex-col gap-2 rounded-xl border border-[#E4ECEA] bg-[#FAF9F6] p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5">
                <button
                  type="button"
                  onClick={() => void postAction({ action: "toggle_milestone", milestoneId: m.id })}
                  aria-label={`Toggle completion for ${m.title}`}
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border ${
                    m.status === "completed"
                      ? "border-[#0F5C54] bg-[#0F5C54] text-white"
                      : "border-[#5D7A72] bg-white text-transparent"
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                </button>
                <div>
                  <p className="text-sm font-bold text-[#132624]">{m.title}</p>
                  <p className="text-xs text-[#475E5B]">
                    {m.type} · Target {m.targetDate} · Owner: {m.owner}
                    {m.prerequisiteIds?.length
                      ? ` · Depends on: ${m.prerequisiteIds.join(", ")}`
                      : ""}
                  </p>
                </div>
              </div>
              <StatusChip
                label={m.status}
                tone={
                  m.status === "completed"
                    ? "teal"
                    : m.status === "overdue"
                    ? "danger"
                    : "amber"
                }
              />
            </div>
          ))}
        </div>

        {/* Add Milestone */}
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
          className="mt-4 flex flex-col gap-2 border-t border-[#E4ECEA] pt-3 sm:flex-row"
        >
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Add milestone (e.g., Post-op refraction check)…"
            className="flex-1 rounded-xl border border-[#D4DFDC] px-3 py-2 text-xs"
          />
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value as CarePlanMilestone["type"])}
            className="rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] px-3 py-2 text-xs font-semibold"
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
            className="rounded-xl border border-[#D4DFDC] px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#0F5C54] px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </button>
        </form>
      </Card>

      {/* Expense Ledger: Planned vs Quoted vs Actual */}
      <Card>
        <h2 className="text-base font-bold text-[#132624]">
          Expense Ledger (Planned vs Quoted vs Actual Separated)
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] p-3">
            <span className="text-xs font-semibold text-[#475E5B]">Planned Budget</span>
            <p className="tabular-nums text-xl font-bold text-[#132624]">{formatINR(plannedTotal)}</p>
          </div>
          <div className="rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] p-3">
            <span className="text-xs font-semibold text-[#475E5B]">Provider Quoted</span>
            <p className="tabular-nums text-xl font-bold text-[#0F5C54]">{formatINR(quotedTotal)}</p>
          </div>
          <div className="rounded-xl border border-[#E8CC99] bg-[#FDF5E6] p-3">
            <span className="text-xs font-semibold text-[#855207]">Actual Billed / Paid</span>
            <p className="tabular-nums text-xl font-bold text-[#132624]">{formatINR(actualTotal)}</p>
          </div>
        </div>

        <div className="mt-3 space-y-2">
          {plan.expenses.map((exp) => (
            <div
              key={exp.id}
              className="flex flex-col gap-1 rounded-xl border border-[#E4ECEA] px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <span className="font-bold uppercase text-[#0F5C54]">[{exp.bucket}]</span>{" "}
                <strong className="text-[#132624]">{exp.title}</strong>
                <p className="text-[11px] text-[#475E5B]">
                  {exp.date} · {exp.source} · {exp.status}
                </p>
              </div>
              <span className="tabular-nums text-sm font-bold text-[#132624]">
                {formatINR(exp.amount)}
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* Reminders & Caregiver Collaboration */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#132624]">
            <Bell className="h-4 w-4 text-[#0F5C54]" aria-hidden="true" />
            Reminders (Asia/Kolkata)
          </h2>
          <div className="mt-2.5 space-y-2">
            {plan.reminders.map((r) => (
              <div key={r.id} className="rounded-xl bg-[#FAF9F6] p-2.5 text-xs">
                <p className="font-semibold text-[#132624]">{r.title}</p>
                <p className="text-[#475E5B]">
                  <Clock className="mr-1 inline h-3 w-3" aria-hidden="true" />
                  {formatShortDate(r.datetime)} · Channel: {r.channel} · Permission:{" "}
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
              className="flex-1 rounded-xl border border-[#D4DFDC] px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#0F5C54] px-3 py-1.5 text-xs font-semibold text-white"
            >
              Add
            </button>
          </form>
        </Card>

        <Card>
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#132624]">
            <UserCheck className="h-4 w-4 text-[#0F5C54]" aria-hidden="true" />
            Caregiver Collaboration
          </h2>
          <div className="mt-2.5 space-y-2">
            {plan.delegates.map((d) => (
              <div
                key={d.name}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#E4ECEA] p-2.5 text-xs"
              >
                <div>
                  <p className="font-bold text-[#132624]">
                    {d.name} ({d.relationship})
                  </p>
                  <p className="text-[#475E5B]">Scope: {d.scope.join(", ")}</p>
                </div>
                {d.active ? (
                  <button
                    type="button"
                    onClick={() => void postAction({ action: "revoke_delegate", delegateName: d.name })}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E7B7B7] px-2.5 py-1 text-xs font-semibold text-[#8E2323]"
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

          <h3 className="mt-4 text-xs font-bold uppercase text-[#475E5B]">Plan Change History</h3>
          <ul className="mt-1.5 max-h-28 space-y-1 overflow-y-auto text-[11px] text-[#475E5B]">
            {plan.history.map((h, i) => (
              <li key={i}>
                • <strong>{h.actor}:</strong> {h.change}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Financial Readiness & Staged Payments (PRD 8.7) */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <StatusChip label="Informational Illustration — Not an Approved Financing Offer" tone="amber" />
            <h2 className="mt-2 text-base font-bold text-[#132624]">
              Financial Readiness & Staged Payment Illustration
            </h2>
            <p className="mt-1 text-xs text-[#475E5B]">
              Illustrative 2-stage hospital payment split for {formatINR(28500)}: Admission deposit {formatINR(15000)} + Discharge settlement {formatINR(13500)}. NIROPATH does not recommend borrowing based on commission or inferred creditworthiness.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSavedIllustration(true)}
            className="rounded-xl border border-[#0F5C54] px-4 py-2 text-xs font-semibold text-[#0F5C54] hover:bg-[#E6F2F0]"
          >
            {savedIllustration ? "Illustration Saved (No Payment Authorized)" : "Save Illustration Without Paying"}
          </button>
        </div>
      </Card>
    </div>
  );
}
