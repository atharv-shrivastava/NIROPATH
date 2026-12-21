"use client";

import React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  formatAmountTypeLabel,
  formatINR,
  formatShortDate,
  formatSourceTypeLabel,
  formatVerificationLabel,
} from "@/lib/format";
import type { AmountType, ApiErrorContract, ProvenanceMeta, SourceType, VerificationStatus } from "@/lib/types";

export type ChipTone = "teal" | "sage" | "amber" | "danger" | "neutral";

export function StatusChip({
  label,
  tone = "neutral",
  icon,
  className = "",
}: {
  label: string;
  tone?: ChipTone;
  icon?: React.ReactNode;
  className?: string;
}) {
  const toneClasses: Record<ChipTone, string> = {
    teal: "bg-[#E3F5F3] text-[#064A45] border-[#4E8F8A]",
    sage: "bg-[#E4EFF1] text-[#214247] border-[#59777B]",
    amber: "bg-[#FDF4E3] text-[#7A4605] border-[#B27A27]",
    danger: "bg-[#FDEDEF] text-[#8C1F2A] border-[#B8505B]",
    neutral: "bg-[var(--np-surface-solid)] text-[var(--np-text-muted)] border-[var(--np-border-strong)]",
  };

  const defaultIcon =
    tone === "teal" ? (
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    ) : tone === "amber" ? (
      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    ) : tone === "danger" ? (
      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    ) : (
      <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    );

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${toneClasses[tone]} ${className}`}
    >
      {icon ?? defaultIcon}
      <span>{label}</span>
    </span>
  );
}

export function ProvenanceBadge({
  provenance,
  compact = false,
}: {
  provenance: ProvenanceMeta;
  compact?: boolean;
}) {
  const toneMap: Record<VerificationStatus, ChipTone> = {
    verified: "teal",
    provisional: "amber",
    unverified: "neutral",
    stale: "amber",
  };
  const sourceTone: Record<SourceType, ChipTone> = {
    official: "teal",
    provider_supplied: "sage",
    user_uploaded: "neutral",
    model_inferred: "amber",
    synthetic: "amber",
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#475E5B]">
      <StatusChip
        label={formatVerificationLabel(provenance.verificationStatus)}
        tone={toneMap[provenance.verificationStatus]}
      />
      <StatusChip
        label={formatSourceTypeLabel(provenance.sourceType)}
        tone={sourceTone[provenance.sourceType]}
        icon={provenance.isSynthetic ? <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      />
      {!compact && (
        <span className="text-[11px] text-[#475E5B]">
          {provenance.sourceName} · Updated {formatShortDate(provenance.retrievedAt)}
        </span>
      )}
    </div>
  );
}

export function AmountDisplay({
  amount,
  amountType,
  size = "md",
}: {
  amount: number;
  amountType: AmountType;
  size?: "sm" | "md" | "lg";
}) {
  const sizeClass =
    size === "lg"
      ? "text-2xl font-bold"
      : size === "sm"
      ? "text-sm font-semibold"
      : "text-lg font-bold";

  return (
    <div className="inline-flex flex-col">
      <span className={`tabular-nums text-[var(--np-text)] ${sizeClass}`}>
        {formatINR(amount)}
      </span>
      <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--np-text-muted)]">
        {formatAmountTypeLabel(amountType)}
      </span>
    </div>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`cf-glass rounded-3xl p-4 text-[var(--np-text)] sm:p-5 ${className}`}
    >
      {children}
    </div>
  );
}

export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  return (
    <div
      className="cf-glass animate-pulse rounded-3xl p-5"
      aria-busy="true"
      aria-label="Loading content"
    >
      <div className="h-5 w-1/3 rounded bg-[#D5E3E3]/70" />
      <div className="mt-4 space-y-2.5">
        {Array.from({ length: lines }).map((_, idx) => (
          <div key={idx} className="h-3.5 w-full rounded bg-[#E7EEEE]/80" />
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[var(--np-border)] bg-[var(--np-surface)] px-6 py-10 text-center backdrop-blur">
      <Info className="h-8 w-8 text-[#23AFA5]" aria-hidden="true" />
      <h3 className="mt-3 text-base font-semibold text-[var(--np-text)]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[var(--np-text-muted)]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBanner({
  error,
  onRetry,
}: {
  error: ApiErrorContract | string;
  onRetry?: () => void;
}) {
  const errObj: ApiErrorContract =
    typeof error === "string"
      ? { code: "CLIENT_ERROR", message: error, retriable: Boolean(onRetry), traceId: "local" }
      : error;

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-[#E7B7B7] bg-[#FCEEEE] p-4 text-sm text-[#8E2323] sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-semibold">{errObj.message}</p>
          <p className="mt-0.5 font-mono text-xs opacity-80">
            Code: {errObj.code} · Ref: {errObj.traceId}
          </p>
        </div>
      </div>
      {errObj.retriable && onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#B83B3B] bg-white px-3 py-1.5 text-xs font-semibold text-[#8E2323] hover:bg-[#FCEEEE]"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </button>
      )}
    </div>
  );
}
