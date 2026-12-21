"use client";

import React from "react";
import { X } from "lucide-react";

export function GlassPanel({
  children,
  variant = "light",
  className = "",
}: {
  children: React.ReactNode;
  variant?: "light" | "dark" | "chamber";
  className?: string;
}) {
  const base =
    variant === "dark"
      ? "cf-glass-dark"
      : variant === "chamber"
      ? "cf-chamber border border-[#65D6CC]/25 text-white shadow-2xl"
      : "cf-glass";
  return <div className={`rounded-3xl p-5 sm:p-6 ${base} ${className}`}>{children}</div>;
}

export function FloatingPanel({
  children,
  dark = false,
  className = "",
}: {
  children: React.ReactNode;
  dark?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 transition-all duration-200 hover:-translate-y-0.5 ${
        dark
          ? "border-[#42C9BA]/20 bg-[#18262B]/90 text-[#EFF7F7] shadow-[0_12px_30px_rgba(0,0,0,0.35)]"
          : "border-[#D5E3E3] bg-white/90 text-[#082F35] shadow-[0_8px_24px_rgba(8,47,53,0.06)] backdrop-blur-md"
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function GradientButton({
  children,
  onClick,
  type = "button",
  disabled = false,
  className = "",
  variant = "primary",
  ariaLabel,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  className?: string;
  variant?: "primary" | "ghost" | "darkOutline";
  ariaLabel?: string;
}) {
  const style =
    variant === "ghost"
      ? "border border-[#59777B] bg-white text-[#082F35] hover:border-[#0B5F5B] hover:bg-[#E3F5F3]"
      : variant === "darkOutline"
      ? "border border-[#65D6CC]/80 bg-[#0B3C42]/92 text-white hover:bg-[#135159]"
      : "cf-gradient-btn";

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      aria-label={ariaLabel}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold tracking-tight transition disabled:cursor-not-allowed disabled:opacity-65 ${style} ${className}`}
    >
      {children}
    </button>
  );
}

export function MetricCard({
  label,
  value,
  sublabel,
  accent = "teal",
  delta,
  dark = false,
  icon,
}: {
  label: string;
  value: string;
  sublabel?: string;
  accent?: "teal" | "aqua" | "sky" | "amber" | "danger";
  delta?: string;
  dark?: boolean;
  icon?: React.ReactNode;
}) {
  const dotColor: Record<typeof accent, string> = {
    teal: "#23AFA5",
    aqua: "#65D6CC",
    sky: "#63B7DC",
    amber: "#F0B44B",
    danger: "#E06C76",
  };
  return (
    <div
      className={`rounded-2xl border p-4 ${
        dark
          ? "border-[#65D6CC]/35 bg-[#18262B]/95 text-[#F3FAFA]"
          : "border-[#8FA8AB] bg-white/95 text-[#082F35] backdrop-blur"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider ${
            dark ? "text-[#B5CCD0]" : "text-[#365257]"
          }`}
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: dotColor[accent] }}
            aria-hidden="true"
          />
          {label}
        </span>
        {icon && (
          <span style={{ color: dotColor[accent] }} aria-hidden="true">
            {icon}
          </span>
        )}
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span className="tabular-nums text-2xl font-extrabold tracking-tight">{value}</span>
        {delta && (
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
              dark
                ? "border-[#65D6CC]/50 bg-[#0D3C42] text-[#8FE7DF]"
                : "border-[#59777B] bg-[#E3F5F3] text-[#082F35]"
            }`}
          >
            {delta}
          </span>
        )}
      </div>
      {sublabel && (
        <p className={`mt-1 text-[11px] ${dark ? "text-[#B5CCD0]" : "text-[#365257]"}`}>
          {sublabel}
        </p>
      )}
    </div>
  );
}

export function DataVisualizationCard({
  title,
  subtitle,
  dark = false,
  badge,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  dark?: boolean;
  badge?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-3xl border p-5 ${
        dark
          ? "border-[#42C9BA]/20 bg-[#18262B]/92 text-[#EFF7F7] shadow-[0_14px_38px_rgba(0,0,0,0.35)]"
          : "border-[#D5E3E3] bg-white/92 text-[#082F35] shadow-[0_10px_28px_rgba(8,47,53,0.06)]"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-3" style={{ borderColor: dark ? "rgba(101,214,204,0.14)" : "#E7EEEE" }}>
        <div>
          <h3 className="text-sm font-bold sm:text-base">{title}</h3>
          {subtitle && (
            <p className={`mt-0.5 text-xs ${dark ? "text-[#98B4B8]" : "text-[#46666B]"}`}>
              {subtitle}
            </p>
          )}
        </div>
        {badge}
      </div>
      <div className="mt-4">{children}</div>
      {footer && (
        <div className="mt-4 border-t pt-3 text-[11px]" style={{ borderColor: dark ? "rgba(101,214,204,0.12)" : "#E7EEEE" }}>
          {footer}
        </div>
      )}
    </div>
  );
}

export function MedicalStatusIndicator({
  status,
  label,
}: {
  status: "low" | "normal" | "high" | "verified" | "pending";
  label?: string;
}) {
  const map: Record<typeof status, { bg: string; text: string; dot: string; defaultLabel: string }> = {
    low: { bg: "bg-[#FDEDEF] border border-[#B8505B]", text: "text-[#8C1F2A]", dot: "#C63E4A", defaultLabel: "Low" },
    normal: { bg: "bg-[#E3F5F3] border border-[#4E8F8A]", text: "text-[#064A45]", dot: "#0B5F5B", defaultLabel: "Normal" },
    high: { bg: "bg-[#FDF4E3] border border-[#B27A27]", text: "text-[#7A4605]", dot: "#9C5B06", defaultLabel: "High" },
    verified: { bg: "bg-[#E3F5F3] border border-[#4E8F8A]", text: "text-[#064A45]", dot: "#0B5F5B", defaultLabel: "Verified" },
    pending: { bg: "bg-[#E4EFF1] border border-[#59777B]", text: "text-[#214247]", dot: "#2C5156", defaultLabel: "Pending" },
  };
  const cfg = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${cfg.bg} ${cfg.text}`}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: cfg.dot }} aria-hidden="true" />
      {label ?? cfg.defaultLabel}
    </span>
  );
}

/**
 * Precise 2D Reference-Range Horizontal Bar (Reference 3 style)
 * Never uses 3D distortion for clinical measurements.
 */
export function ClinicalRangeBar({
  name,
  value,
  unit,
  low,
  high,
  status,
}: {
  name: string;
  value: number;
  unit: string;
  low: number;
  high: number;
  status: "low" | "normal" | "high";
}) {
  const span = Math.max(1, high - low);
  const scaleMin = Math.max(0, low - span * 0.45);
  const scaleMax = high + span * 0.45;
  const totalSpan = Math.max(1, scaleMax - scaleMin);

  const lowEndPct = ((low - scaleMin) / totalSpan) * 100;
  const normalWidthPct = ((high - low) / totalSpan) * 100;
  const valPct = Math.max(2, Math.min(98, ((value - scaleMin) / totalSpan) * 100));

  return (
    <div className="grid grid-cols-12 items-center gap-2 text-xs">
      <div className="col-span-4 truncate font-semibold sm:col-span-3" title={name}>
        {name}
      </div>
      <div className="relative col-span-5 h-5 overflow-hidden rounded-full bg-[#E7EEEE] sm:col-span-6">
        <div
          className="absolute bottom-0 top-0 bg-[#F27983]/60"
          style={{ left: "0%", width: `${lowEndPct}%` }}
          aria-hidden="true"
        />
        <div
          className="absolute bottom-0 top-0 bg-[#32C2B6]/65"
          style={{ left: `${lowEndPct}%`, width: `${normalWidthPct}%` }}
          aria-hidden="true"
        />
        <div
          className="absolute bottom-0 top-0 bg-[#F2B54C]/65"
          style={{ left: `${lowEndPct + normalWidthPct}%`, right: "0%" }}
          aria-hidden="true"
        />
        <span
          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md"
          style={{
            left: `${valPct}%`,
            backgroundColor: status === "normal" ? "#082F35" : status === "low" ? "#C63E4A" : "#C98620",
          }}
          title={`${name}: ${value} ${unit}`}
        />
      </div>
      <div className="col-span-3 flex items-center justify-end gap-1.5 tabular-nums font-bold">
        <span>
          {value} <span className="text-[10px] font-medium text-[var(--np-text-muted)]">{unit}</span>
        </span>
        <MedicalStatusIndicator status={status} />
      </div>
    </div>
  );
}

/**
 * Precise 2D Concentric Donut Ring Visualization (Reference 4 style)
 */
export function DonutRingChart({
  segments,
  centerLabel,
  centerValue,
  dark = true,
}: {
  segments: { label: string; value: number; color: string }[];
  centerLabel: string;
  centerValue: string;
  dark?: boolean;
}) {
  const total = Math.max(1, segments.reduce((sum, s) => sum + Math.max(0, s.value), 0));
  const r = 46;
  const c = 2 * Math.PI * r;
  const arcs = segments.reduce<{ label: string; color: string; dash: number; offset: number }[]>(
    (acc, seg) => {
      const prevEnd = acc.length > 0 ? acc[acc.length - 1].offset + acc[acc.length - 1].dash : 0;
      const dash = (Math.max(0, seg.value) / total) * c;
      return [...acc, { label: seg.label, color: seg.color, dash, offset: prevEnd }];
    },
    []
  );

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" role="img" aria-label={centerLabel}>
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke={dark ? "rgba(255,255,255,0.12)" : "#D5E3E3"}
            strokeWidth="12"
          />
          {arcs.map((arc) => (
            <circle
              key={arc.label}
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke={arc.color}
              strokeWidth="12"
              strokeDasharray={`${arc.dash} ${c - arc.dash}`}
              strokeDashoffset={-arc.offset}
              strokeLinecap="round"
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className={`text-[10px] font-semibold uppercase tracking-wide ${dark ? "text-[#B5CCD0]" : "text-[#365257]"}`}>
            {centerLabel}
          </span>
          <span className="tabular-nums text-sm font-extrabold">{centerValue}</span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2 text-xs">
        {segments.map((seg) => {
          const pct = Math.round((Math.max(0, seg.value) / total) * 100);
          return (
            <div key={seg.label} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: seg.color }} aria-hidden="true" />
                <span className={dark ? "text-[#E6F2F3]" : "text-[#082F35]"}>{seg.label}</span>
              </span>
              <span className="tabular-nums font-bold">{pct}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AppointmentCard({
  title,
  provider,
  timeSlot,
  status,
  accentColor = "#23AFA5",
  onAction,
  actionLabel,
}: {
  title: string;
  provider: string;
  timeSlot: string;
  status: string;
  accentColor?: string;
  onAction?: () => void;
  actionLabel?: string;
}) {
  return (
    <div className="group flex flex-col justify-between rounded-2xl border border-[#8FA8AB] bg-white/95 p-3.5 shadow-[0_8px_22px_rgba(8,47,53,0.06)] backdrop-blur transition hover:-translate-y-0.5 hover:border-[#0B5F5B]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-[#082F35]">{title}</p>
          <p className="truncate text-xs text-[#365257]">{provider}</p>
        </div>
        <span
          className="h-3.5 w-3.5 shrink-0 rounded-full shadow-inner"
          style={{ background: `radial-gradient(circle at 30% 30%, #ffffff, ${accentColor})` }}
          aria-hidden="true"
        />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
        <span className="rounded-full border border-[#4E8F8A] bg-[#E3F5F3] px-2.5 py-0.5 font-semibold text-[#064A45]">
          {timeSlot}
        </span>
        {onAction && actionLabel ? (
          <button
            type="button"
            onClick={onAction}
            className="font-bold text-[#8C1F2A] hover:underline"
          >
            {actionLabel}
          </button>
        ) : (
          <span className="font-semibold capitalize text-[#214247]">{status}</span>
        )}
      </div>
    </div>
  );
}

export function TimelineNode({
  title,
  meta,
  done,
  onToggle,
}: {
  title: string;
  meta: string;
  done: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="relative flex items-start gap-3 pl-1">
      <button
        type="button"
        onClick={onToggle}
        aria-label={`Toggle ${title}`}
        className={`relative z-10 mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
          done
            ? "border-[#0B5F5B] bg-[#0B5F5B] text-white shadow-[0_0_12px_rgba(11,95,91,0.4)]"
            : "border-[#0B5F5B] bg-white text-transparent hover:bg-[#E3F5F3]"
        }`}
      >
        <span className="h-2 w-2 rounded-full bg-current" />
      </button>
      <div className="flex-1 rounded-2xl border border-[#8FA8AB] bg-white/95 px-4 py-3 shadow-sm backdrop-blur">
        <p className={`text-sm font-bold ${done ? "text-[#365257] line-through" : "text-[#082F35]"}`}>
          {title}
        </p>
        <p className="mt-0.5 text-xs text-[#365257]">{meta}</p>
      </div>
    </div>
  );
}

export function CostBreakdownCard({
  title,
  amount,
  caption,
  percent,
  color = "#42C9BA",
}: {
  title: string;
  amount: string;
  caption?: string;
  percent: number;
  color?: string;
}) {
  return (
    <div className="rounded-2xl border border-[#65D6CC]/32 bg-[#20343A]/90 p-4 text-[#F3FAFA]">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[#E6F2F3]">{title}</span>
        <span className="tabular-nums font-extrabold text-[#8FE7DF]">{amount}</span>
      </div>
      <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/15">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${Math.max(4, Math.min(100, percent))}%`, backgroundColor: color }}
        />
      </div>
      {caption && <p className="mt-1.5 text-[11px] text-[#B5CCD0]">{caption}</p>}
    </div>
  );
}

export function GlassModal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#082F35]/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="cf-glass relative w-full max-w-lg rounded-3xl p-6">
        <div className="flex items-center justify-between gap-2 border-b border-[#D5E3E3] pb-3">
          <h2 className="text-base font-bold text-[#082F35]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg border border-[#D5E3E3] p-1 text-[#082F35] hover:bg-[#E3F5F3]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
