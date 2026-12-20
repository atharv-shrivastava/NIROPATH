"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  FlaskConical,
  HeartPulse,
  Hospital,
  KeyRound,
  Orbit,
  Pill,
  ShieldCheck,
  Stethoscope,
  TestTube2,
} from "lucide-react";
import { useDemoAuth } from "@/components/auth/DemoAuthProvider";
import { DEMO_ACCOUNTS, type DemoAccount, type DemoAccountKey } from "@/lib/auth/demo-auth";

const ACCOUNT_ICON: Record<DemoAccountKey, React.ReactNode> = {
  admin: <ShieldCheck className="h-4 w-4" aria-hidden="true" />,
  patient: <HeartPulse className="h-4 w-4" aria-hidden="true" />,
  hospital: <Hospital className="h-4 w-4" aria-hidden="true" />,
  clinic: <Stethoscope className="h-4 w-4" aria-hidden="true" />,
  diagnostics: <TestTube2 className="h-4 w-4" aria-hidden="true" />,
  pharmacy: <Pill className="h-4 w-4" aria-hidden="true" />,
  pharma: <FlaskConical className="h-4 w-4" aria-hidden="true" />,
};

export default function UnifiedLoginPage() {
  const router = useRouter();
  const { demoUser, loginWithCredentials, quickDemoLogin } = useDemoAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [activeQuickId, setActiveQuickId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!password || password.length < 6) {
      setError("Please enter your password.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await loginWithCredentials(email, password);
      if (!result.ok || !result.redirectTo) {
        setError(result.error ?? "Incorrect email or password.");
        return;
      }
      router.push(result.redirectTo);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUseDemoAccount = (acc: DemoAccount) => {
    setEmail(acc.email);
    setPassword(acc.password);
    setError(null);
  };

  const handleQuickLogin = async (acc: DemoAccount) => {
    setError(null);
    setActiveQuickId(acc.id);
    try {
      const result = await quickDemoLogin(acc.id);
      if (result.ok && result.redirectTo) {
        router.push(result.redirectTo);
      } else {
        setError(result.error ?? "Unable to sign into demo account.");
      }
    } finally {
      setActiveQuickId(null);
    }
  };

  return (
    <div
      className="min-h-screen px-4 py-8 sm:px-6 lg:px-8"
      style={{ backgroundColor: "var(--np-bg)", color: "var(--np-text)" }}
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Top Minimal Brand Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-2xl text-white"
              style={{ backgroundColor: "var(--np-primary)" }}
            >
              <Orbit className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="leading-tight">
              <span className="block text-base font-extrabold tracking-tight">NIROPATH</span>
              <span className="block text-xs" style={{ color: "var(--np-text-muted)" }}>
                Unified Multi-Role Healthcare Ecosystem
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            {demoUser && (
              <Link
                href={demoUser.redirectTo}
                className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold"
                style={{
                  borderColor: "var(--np-primary)",
                  backgroundColor: "var(--np-primary-soft)",
                  color: "var(--np-primary)",
                }}
              >
                Signed in as {demoUser.shortLabel} → Open Dashboard
              </Link>
            )}
            <Link
              href="/healthmap"
              className="rounded-full border px-3.5 py-1.5 text-xs font-semibold"
              style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface)" }}
            >
              Public HealthMap
            </Link>
          </div>
        </header>

        {/* Main Split Login + Architecture Context */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Unified Credential Form */}
          <section
            aria-label="Sign in to NIROPATH"
            className="rounded-3xl border p-6 sm:p-8 lg:col-span-5"
            style={{
              borderColor: "var(--np-border)",
              backgroundColor: "var(--np-surface)",
            }}
          >
            <p
              className="text-xs font-semibold uppercase tracking-[0.14em]"
              style={{ color: "var(--np-terracotta)" }}
            >
              Single Unified Login
            </p>
            <h1 className="font-editorial mt-2 text-3xl leading-tight" style={{ color: "var(--np-text)" }}>
              One login. Three tailored workspaces.
            </h1>
            <p className="mt-2 text-sm" style={{ color: "var(--np-text-muted)" }}>
              NIROPATH detects your role automatically and routes you to the{" "}
              <strong>Control Centre</strong>, <strong>Care Portal</strong>, or{" "}
              <strong>Partner Hub</strong>.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wide"
                  style={{ color: "var(--np-text-muted)" }}
                >
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="niropath.patient.demo@gmail.com"
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C45]"
                  style={{
                    borderColor: "var(--np-border)",
                    backgroundColor: "var(--np-bg)",
                    color: "var(--np-text)",
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wide"
                  style={{ color: "var(--np-text-muted)" }}
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full rounded-xl border px-3.5 py-2.5 pr-11 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C45]"
                    style={{
                      borderColor: "var(--np-border)",
                      backgroundColor: "var(--np-bg)",
                      color: "var(--np-text)",
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5"
                    style={{ color: "var(--np-text-muted)" }}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#E7B7B7] bg-[#FCEEEE] px-3.5 py-2.5 text-xs font-semibold text-[#8E2323]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
                style={{ backgroundColor: "var(--np-primary)" }}
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                {submitting ? "Signing in…" : "Sign in to NIROPATH"}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            {/* Three-Dashboard Summary */}
            <div
              className="mt-6 grid grid-cols-3 gap-2 border-t pt-5 text-center text-[11px]"
              style={{ borderColor: "var(--np-border)" }}
            >
              <div className="rounded-xl p-2" style={{ backgroundColor: "var(--np-surface-warm)" }}>
                <ShieldCheck className="mx-auto h-4 w-4" style={{ color: "#142321" }} aria-hidden="true" />
                <p className="mt-1 font-bold">Control Centre</p>
                <p style={{ color: "var(--np-text-muted)" }}>1 Admin Role</p>
              </div>
              <div className="rounded-xl p-2" style={{ backgroundColor: "var(--np-primary-soft)" }}>
                <HeartPulse className="mx-auto h-4 w-4" style={{ color: "var(--np-primary)" }} aria-hidden="true" />
                <p className="mt-1 font-bold">Care Portal</p>
                <p style={{ color: "var(--np-text-muted)" }}>Patient & Family</p>
              </div>
              <div className="rounded-xl p-2" style={{ backgroundColor: "var(--np-secondary-surface)" }}>
                <Building2 className="mx-auto h-4 w-4" style={{ color: "#1D5E6B" }} aria-hidden="true" />
                <p className="mt-1 font-bold">Partner Hub</p>
                <p style={{ color: "var(--np-text-muted)" }}>5 Org Types</p>
              </div>
            </div>

            <p className="mt-4 text-[11px] leading-relaxed" style={{ color: "var(--np-text-muted)" }}>
              <strong>Demo notice:</strong> All 7 accounts are fictional hackathon demonstration credentials stored locally — no real Gmail accounts, OAuth, or emails are used. Not production security.
            </p>
          </section>

          {/* Right: Demo Accounts Quick Access Panel */}
          <section
            aria-label="Demo Accounts"
            className="rounded-3xl border p-6 sm:p-8 lg:col-span-7"
            style={{
              borderColor: "var(--np-border)",
              backgroundColor: "var(--np-surface-warm)",
            }}
          >
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="font-editorial text-2xl" style={{ color: "var(--np-text)" }}>
                  Demo Accounts
                </h2>
                <p className="mt-1 text-xs" style={{ color: "var(--np-text-muted)" }}>
                  Fill the form to test credential validation, or use One-Click Demo Login for instant evaluation.
                </p>
              </div>
              <span
                className="rounded-full border px-2.5 py-1 text-[11px] font-semibold"
                style={{
                  borderColor: "var(--np-border)",
                  backgroundColor: "var(--np-surface)",
                  color: "var(--np-text)",
                }}
              >
                7 Fictional Identities
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const isQuickBusy = activeQuickId === acc.id;
                return (
                  <div
                    key={acc.id}
                    className="flex flex-col justify-between rounded-2xl border p-4 transition"
                    style={{
                      borderColor: "var(--np-border)",
                      backgroundColor: "var(--np-surface)",
                    }}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white"
                            style={{ backgroundColor: acc.badgeColor }}
                          >
                            {ACCOUNT_ICON[acc.id]}
                          </span>
                          <div>
                            <h3 className="text-sm font-bold leading-tight">{acc.label}</h3>
                            <span
                              className="text-[10px] font-semibold uppercase tracking-wide"
                              style={{ color: "var(--np-text-muted)" }}
                            >
                              → {acc.redirectTo}
                            </span>
                          </div>
                        </div>
                      </div>

                      <p className="mt-2 text-[11px] leading-relaxed" style={{ color: "var(--np-text-muted)" }}>
                        {acc.description}
                      </p>

                      <div
                        className="mt-2.5 rounded-xl px-2.5 py-1.5 font-mono text-[11px]"
                        style={{ backgroundColor: "var(--np-bg)", color: "var(--np-text)" }}
                      >
                        <div className="truncate">{acc.email}</div>
                        <div className="text-[10px]" style={{ color: "var(--np-text-muted)" }}>
                          Pass: {acc.password}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleUseDemoAccount(acc)}
                        className="flex-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold hover:opacity-90"
                        style={{
                          borderColor: "var(--np-border)",
                          backgroundColor: "var(--np-bg)",
                          color: "var(--np-text)",
                        }}
                      >
                        Use Demo Account
                      </button>
                      <button
                        type="button"
                        disabled={isQuickBusy}
                        onClick={() => void handleQuickLogin(acc)}
                        className="flex-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-white hover:opacity-95 disabled:opacity-60"
                        style={{ backgroundColor: acc.badgeColor }}
                      >
                        {isQuickBusy ? "Entering…" : "One-Click Login"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
