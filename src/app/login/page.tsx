"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  FlaskConical,
  HeartPulse,
  Hospital,
  KeyRound,
  Lock,
  Mail,
  Orbit,
  Pill,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  TestTube2,
} from "lucide-react";
import { useDemoAuth } from "@/components/auth/DemoAuthProvider";
import { useSession } from "@/components/providers/SessionProvider";
import { AuthHologramScene } from "@/components/three/AuthHologramScene";
import { DEMO_ACCOUNTS, type DemoAccount, type DemoAccountKey } from "@/lib/auth/demo-auth";
import { getStrings } from "@/lib/i18n";
import type { AppLanguage } from "@/lib/types";

const ACCOUNT_ICON: Record<DemoAccountKey, React.ReactNode> = {
  admin: <ShieldCheck className="h-4 w-4" aria-hidden="true" />,
  patient: <HeartPulse className="h-4 w-4" aria-hidden="true" />,
  hospital: <Hospital className="h-4 w-4" aria-hidden="true" />,
  clinic: <Stethoscope className="h-4 w-4" aria-hidden="true" />,
  diagnostics: <TestTube2 className="h-4 w-4" aria-hidden="true" />,
  pharmacy: <Pill className="h-4 w-4" aria-hidden="true" />,
  pharma: <FlaskConical className="h-4 w-4" aria-hidden="true" />,
};

type AuthTab = "signin" | "register" | "recover";

export default function UnifiedLoginPage() {
  const router = useRouter();
  const { session, updateSession } = useSession();
  const { demoUser, loginWithCredentials, quickDemoLogin } = useDemoAuth();
  const lang = session?.language ?? "en";
  const t = getStrings(lang).pages.login;

  const [tab, setTab] = useState<AuthTab>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [activeQuickId, setActiveQuickId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoNotice(null);

    if (tab === "recover") {
      if (!email.trim() || !email.includes("@")) {
        setError("Enter a valid email address to simulate password recovery.");
        return;
      }
      setInfoNotice(
        "Demo mode: Password reset emails are disabled. Please select one of the 7 verified demo accounts below to sign in instantly."
      );
      return;
    }

    if (tab === "register") {
      setInfoNotice(
        "Demo mode: Self-registration is disabled for this showcase. Choose any of the 7 fictional demo identities below (Patient, Admin, Hospital, Clinic, Diagnostics, Pharmacy, or Pharma)."
      );
      return;
    }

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
    setTab("signin");
    setEmail(acc.email);
    setPassword(acc.password);
    setError(null);
    setInfoNotice(null);
  };

  const handleQuickLogin = async (acc: DemoAccount) => {
    setError(null);
    setInfoNotice(null);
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
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-12">
      {/* LEFT: Cinematic Midnight-Teal 3D Hero (Reference 1) */}
      <aside className="cf-chamber cf-grid-overlay relative flex flex-col justify-between overflow-hidden px-6 py-8 text-white sm:px-10 lg:col-span-6 lg:px-12 lg:py-10">
        {/* Background 3D Hologram Layer */}
        <div className="pointer-events-none absolute inset-0 opacity-85">
          <AuthHologramScene />
        </div>
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#06252A]/95 via-[#082F35]/45 to-[#06252A]/60"
          aria-hidden="true"
        />

        {/* Brand Header */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#65D6CC]/40 bg-gradient-to-br from-[#23AFA5] to-[#63B7DC] text-white shadow-[0_0_24px_rgba(35,175,165,0.45)]">
              <Orbit className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="leading-tight">
              <span className="block text-lg font-extrabold tracking-tight text-white">
                NIROPATH
              </span>
              <span className="block text-[11px] font-medium text-[#9ED8D2]">
                Clinical Futurism · Multi-Role Healthcare
              </span>
            </span>
          </Link>

          <Link
            href="/healthmap"
            className="rounded-full border border-[#65D6CC]/75 bg-[#0B3C42]/90 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:border-[#8FE7DF] hover:bg-[#135159]"
          >
            {t.publicHealthMap}
          </Link>
        </div>

        {/* Center Hero Statement */}
        <div className="relative z-10 my-10 max-w-lg lg:my-0">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#65D6CC]/55 bg-[#082F35]/90 px-3 py-1 text-[11px] font-semibold tracking-wide text-[#8FE7DF]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {t.eyebrow}
          </span>
          <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
            Your AI-Powered{" "}
            <span className="bg-gradient-to-r from-[#8FE7DF] to-[#87D2F0] bg-clip-text text-transparent">
              Healthcare Companion
            </span>
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#E2F2F0] sm:text-base">
            Navigate hospitals on real OpenStreetMap data, compare quotations against final bills,
            summarize synthetic lab reports, and converse naturally in English, Hindi, or Hinglish.
          </p>

          <ul className="mt-6 space-y-2.5 text-xs text-[#DCF0EE] sm:text-sm">
            {[
              "Real location-based HealthMap with OpenStreetMap ODbL attribution",
              "Multilingual AI Navigator with Gemini Developer API & WAV voice",
              "CareCost Guardian quote-to-final-bill reconciliation engine",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#65D6CC]" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Bottom Honest Architecture Proof-Points (zero fabricated clinical metrics) */}
        <div className="relative z-10 grid grid-cols-3 gap-4 border-t border-white/15 pt-5">
          <div>
            <p className="tabular-nums text-2xl font-extrabold text-white">7</p>
            <p className="text-[11px] uppercase tracking-wider text-[#9ED8D2]">Demo Roles</p>
          </div>
          <div>
            <p className="tabular-nums text-2xl font-extrabold text-[#65D6CC]">3</p>
            <p className="text-[11px] uppercase tracking-wider text-[#9ED8D2]">Dashboards</p>
          </div>
          <div>
            <p className="tabular-nums text-2xl font-extrabold text-[#63B7DC]">EN/HI</p>
            <p className="text-[11px] uppercase tracking-wider text-[#9ED8D2]">+ Hinglish</p>
          </div>
        </div>
      </aside>

      {/* RIGHT: Clean Light Authentication Panel + 7 Demo Accounts */}
      <main className="flex flex-col justify-center bg-[#F7FAFA] px-5 py-8 text-[#082F35] sm:px-10 lg:col-span-6 lg:px-12">
        <div className="mx-auto w-full max-w-xl space-y-6">
          {/* Language & Current Session Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-full border border-[#D5E3E3] bg-white p-1 text-[11px] font-semibold">
              {(["en", "hi", "hinglish"] as AppLanguage[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => void updateSession({ language: code })}
                  className={`rounded-full px-3 py-1 transition ${
                    lang === code
                      ? "bg-[#082F35] text-white"
                      : "text-[#46666B] hover:bg-[#E7EEEE]"
                  }`}
                >
                  {code === "hi" ? "हिन्दी" : code === "hinglish" ? "Hinglish" : "EN"}
                </button>
              ))}
            </div>
            {demoUser && (
              <Link
                href={demoUser.redirectTo}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#23AFA5] bg-[#E3F5F3] px-3 py-1 text-xs font-semibold text-[#08514C]"
              >
                {demoUser.shortLabel} → Open Dashboard
              </Link>
            )}
          </div>

          {/* Auth Card */}
          <section
            aria-label="Sign in to NIROPATH"
            className="rounded-3xl border border-[#D5E3E3] bg-white p-6 shadow-[0_18px_45px_rgba(8,47,53,0.08)] sm:p-8"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E7EEEE] pb-4">
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight text-[#082F35]">
                  {tab === "signin"
                    ? t.heading
                    : tab === "register"
                    ? "Create Account"
                    : "Recover Password"}
                </h2>
                <p className="mt-0.5 text-xs text-[#46666B]">
                  {tab === "signin"
                    ? t.subtext
                    : tab === "register"
                    ? "Demo showcase uses pre-seeded role identities."
                    : "Enter your account email for demo recovery guidance."}
                </p>
              </div>
              <div className="flex gap-1 rounded-xl bg-[#E7EEEE] p-1 text-[11px] font-bold">
                {(["signin", "register", "recover"] as AuthTab[]).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setTab(item);
                      setError(null);
                      setInfoNotice(null);
                    }}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      tab === item ? "bg-white text-[#082F35] shadow-sm" : "text-[#46666B]"
                    }`}
                  >
                    {item === "signin" ? "Sign In" : item === "register" ? "Sign Up" : "Reset"}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#46666B]"
                >
                  {t.emailLabel}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#46666B]" aria-hidden="true" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="niropath.patient.demo@gmail.com"
                    className="w-full rounded-xl border border-[#D5E3E3] bg-[#F7FAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#082F35] focus:border-[#23AFA5] focus:outline-none focus:ring-2 focus:ring-[#23AFA5]/25"
                  />
                </div>
              </div>

              {tab !== "recover" && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="login-password"
                      className="text-xs font-bold uppercase tracking-wide text-[#46666B]"
                    >
                      {t.passwordLabel}
                    </label>
                    {tab === "signin" && (
                      <button
                        type="button"
                        onClick={() => setTab("recover")}
                        className="text-[11px] font-semibold text-[#0C6B78] hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#46666B]" aria-hidden="true" />
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full rounded-xl border border-[#D5E3E3] bg-[#F7FAFA] py-2.5 pl-10 pr-11 text-sm text-[#082F35] focus:border-[#23AFA5] focus:outline-none focus:ring-2 focus:ring-[#23AFA5]/25"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#46666B]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#EAB6BC] bg-[#FDEDEF] px-3.5 py-2.5 text-xs font-semibold text-[#A62D38]"
                >
                  {error}
                </div>
              )}

              {infoNotice && (
                <div
                  role="status"
                  className="rounded-xl border border-[#9AD8D2] bg-[#E3F5F3] px-3.5 py-2.5 text-xs font-medium text-[#08514C]"
                >
                  {infoNotice}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="cf-gradient-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                {tab === "signin"
                  ? submitting
                    ? t.signingIn
                    : t.signInBtn
                  : tab === "register"
                  ? "View Demo Access Options"
                  : "Send Reset Guidance"}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            {/* Three-Dashboard Summary */}
            <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[#E7EEEE] pt-4 text-center text-[11px]">
              <div className="rounded-xl bg-[#EBF3F3] p-2">
                <ShieldCheck className="mx-auto h-4 w-4 text-[#082F35]" aria-hidden="true" />
                <p className="mt-1 font-bold">Control Centre</p>
                <p className="text-[#46666B]">1 Admin</p>
              </div>
              <div className="rounded-xl bg-[#E3F5F3] p-2">
                <HeartPulse className="mx-auto h-4 w-4 text-[#0F6F6A]" aria-hidden="true" />
                <p className="mt-1 font-bold">Care Portal</p>
                <p className="text-[#46666B]">Patient & Family</p>
              </div>
              <div className="rounded-xl bg-[#E6F4F7] p-2">
                <Building2 className="mx-auto h-4 w-4 text-[#0C6B78]" aria-hidden="true" />
                <p className="mt-1 font-bold">Partner Hub</p>
                <p className="text-[#46666B]">5 Org Types</p>
              </div>
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-[#46666B]">{t.demoNotice}</p>
          </section>

          {/* Compact Demo Accounts Quick Access Grid */}
          <section aria-label="Demo Accounts" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-[#082F35]">{t.demoAccountsTitle}</h3>
                <p className="text-[11px] text-[#46666B]">{t.demoAccountsDesc}</p>
              </div>
              <span className="rounded-full border border-[#D5E3E3] bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#082F35]">
                7 Demo Identities
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const isQuickBusy = activeQuickId === acc.id;
                return (
                  <div
                    key={acc.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#D5E3E3] bg-white/95 p-3 shadow-sm transition hover:border-[#23AFA5]"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: acc.badgeColor }}
                      >
                        {ACCOUNT_ICON[acc.id]}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#082F35]">{acc.label}</p>
                        <p className="truncate font-mono text-[10px] text-[#46666B]">{acc.email}</p>
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleUseDemoAccount(acc)}
                        className="flex-1 rounded-lg border border-[#59777B] bg-white px-2 py-1 text-[10px] font-bold text-[#082F35] transition hover:border-[#0B5F5B] hover:bg-[#E3F5F3]"
                      >
                        {t.useDemoBtn}
                      </button>
                      <button
                        type="button"
                        disabled={isQuickBusy}
                        onClick={() => void handleQuickLogin(acc)}
                        className="flex-1 rounded-lg px-2 py-1 text-[10px] font-bold text-white hover:opacity-95 disabled:opacity-60"
                        style={{ backgroundColor: acc.badgeColor }}
                      >
                        {isQuickBusy ? t.signingIn : t.quickLoginBtn}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
