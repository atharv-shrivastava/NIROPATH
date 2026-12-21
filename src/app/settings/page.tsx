"use client";

import React, { useState } from "react";
import { CheckCircle2, LogOut, Moon, ShieldCheck, Sun } from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";
import { Card, SkeletonCard, StatusChip } from "@/components/ui/Primitives";
import { formatShortDate } from "@/lib/format";
import { getStrings } from "@/lib/i18n";
import { setAppTheme, useAppTheme } from "@/lib/theme";
import type { AppLanguage } from "@/lib/types";

export default function SettingsPage() {
  const { session, loading, updateSession } = useSession();
  const theme = useAppTheme();
  const [onboardingStep, setOnboardingStep] = useState(1);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (loading || !session) return <SkeletonCard lines={6} />;
  const t = getStrings(session.language).pages.settings;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#132624]">
          {t.title}
        </h1>
        <p className="mt-1 text-sm text-[#475E5B]">
          {t.subtitle}
        </p>
      </div>

      {statusMsg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#B2D3CE] bg-[#E6F2F0] px-4 py-2.5 text-xs font-semibold text-[#0B4640]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          {statusMsg}
        </div>
      )}

      {/* Session & Sign-in Surface (PRD 3.2 & 8.1) */}
      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-[#132624]">{t.sessionTitle}</h2>
            <p className="mt-1 text-xs text-[#475E5B]">
              Signed in as <strong>{session.userName}</strong> · Role: <strong>{session.role}</strong> · Session expires:{" "}
              <strong>{formatShortDate(session.sessionExpiresAt)}</strong>
            </p>
            <p className="mt-0.5 text-[11px] text-[#475E5B]">
              Same-site HttpOnly cookie pattern active; no long-lived tokens stored in localStorage.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void updateSession({ signOut: true });
              setStatusMsg("Signed out of delegated session and reset to baseline onboarding state.");
            }}
            className="inline-flex items-center gap-1.5 self-start rounded-xl border border-[#E7B7B7] bg-[#FCEEEE] px-3 py-2 text-xs font-semibold text-[#8E2323]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            {t.signOutBtn}
          </button>
        </div>
      </Card>

      {/* Optional Progressive Onboarding (PRD 8.1) */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#132624]">
              {t.onboardingTitle}
            </h2>
            <p className="text-xs text-[#475E5B]">
              Health profile fields are optional unless needed for a requested scheme or estimate. AI provides navigation support, not clinical diagnosis.
            </p>
          </div>
          <StatusChip
            label={session.onboardingCompleted ? "Onboarding Complete" : "Skipped / Pending"}
            tone={session.onboardingCompleted ? "teal" : "amber"}
          />
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
          <div className="rounded-xl bg-[#FAF9F6] p-3">
            <p className="font-bold text-[#132624]">1. Language & Accessibility</p>
            <p className="mt-1 text-[#475E5B]">Configured for {session.language.toUpperCase()}</p>
          </div>
          <div className="rounded-xl bg-[#FAF9F6] p-3">
            <p className="font-bold text-[#132624]">2. Optional Health Context</p>
            <p className="mt-1 text-[#475E5B]">Needed only for scheme/cost tuning; skippable anytime.</p>
          </div>
          <div className="rounded-xl bg-[#FAF9F6] p-3">
            <p className="font-bold text-[#132624]">3. Caregiver Setup</p>
            <p className="mt-1 text-[#475E5B]">Explicit permission scope (Priya Sharma active in Care Plan).</p>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => {
              setOnboardingStep((s) => (s >= 3 ? 1 : s + 1));
              void updateSession({ onboardingCompleted: true });
              setStatusMsg(`Onboarding step ${onboardingStep} verified.`);
            }}
            className="rounded-xl bg-[#0F5C54] px-3 py-1.5 text-xs font-semibold text-white"
          >
            Mark Onboarding Complete
          </button>
          <button
            type="button"
            onClick={() => {
              void updateSession({ onboardingCompleted: false });
              setStatusMsg("Optional onboarding deferred.");
            }}
            className="rounded-xl border border-[#D4DFDC] px-3 py-1.5 text-xs font-semibold"
          >
            Skip Nonessential Fields
          </button>
        </div>
      </Card>

      {/* Language & Voice Preferences (PRD 7.6 & 13.3) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <h2 className="text-base font-bold text-[#132624]">{t.langVoiceTitle}</h2>
          <div className="mt-3 space-y-3 text-xs">
            <div>
              <label htmlFor="pref-lang" className="block font-semibold text-[#475E5B]">
                {t.mvpLangLabel}
              </label>
              <select
                id="pref-lang"
                value={session.language}
                onChange={(e) => void updateSession({ language: e.target.value as AppLanguage })}
                className="mt-1 w-full rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] px-3 py-2 text-sm font-semibold"
              >
                <option value="en">English (en-IN)</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="hinglish">Hinglish (Code-switching)</option>
              </select>
              <p className="mt-1 text-[11px] text-[#475E5B]">
                Architecture is locale-extensible; Marathi, Gujarati, Bengali, Tamil, Telugu, Kannada, Malayalam, Punjabi & Urdu are planned expansion languages.
              </p>
            </div>

            <div>
              <label htmlFor="spoken-mode" className="block font-semibold text-[#365257]">
                {t.spokenModeLabel}
              </label>
              <select
                id="spoken-mode"
                value={
                  session.spokenResponseMode === "text_only"
                    ? "text_only"
                    : session.spokenResponseMode === "voice_only"
                    ? "voice_only"
                    : "always"
                }
                onChange={(e) =>
                  void updateSession({
                    spokenResponseMode: e.target.value as typeof session.spokenResponseMode,
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#59777B] bg-[#F8F7F3] px-3 py-2 text-sm font-semibold text-[#132624]"
              >
                <option value="always">Always speak responses (default ON — voice & text)</option>
                <option value="voice_only">Speak only when the user uses voice input</option>
                <option value="text_only">Text only</option>
              </select>
              <p className="mt-1 text-[11px] text-[#365257]">
                In Gemini Live mode, spoken responses include live synchronized written transcripts and automatic audio playback.
              </p>
            </div>

            <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#132624]">
              <input
                type="checkbox"
                checked={session.codeSwitchingEnabled}
                onChange={(e) => void updateSession({ codeSwitchingEnabled: e.target.checked })}
                className="h-4 w-4 accent-[#0F5C54]"
              />
              {t.codeSwitchLabel}
            </label>

            <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#132624]">
              <input
                type="checkbox"
                checked={session.sharedDeviceMode}
                onChange={(e) => void updateSession({ sharedDeviceMode: e.target.checked })}
                className="h-4 w-4 accent-[#0F5C54]"
              />
              {t.sharedDeviceLabel}
            </label>
          </div>
        </Card>

        {/* Accessibility Settings (PRD 13.2) */}
        <Card>
          <h2 className="text-base font-bold text-[#132624]">{t.accessibilityTitle}</h2>
          <div className="mt-3 space-y-3 text-xs">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E4ECEA] p-3 font-semibold">
              <span>{t.orbit2DLabel}</span>
              <input
                type="checkbox"
                checked={session.orbit2DMode}
                onChange={(e) => void updateSession({ orbit2DMode: e.target.checked })}
                className="h-4 w-4 accent-[#0F5C54]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E4ECEA] p-3 font-semibold">
              <span>{t.reducedMotionLabel}</span>
              <input
                type="checkbox"
                checked={session.reducedMotionOverride}
                onChange={(e) => void updateSession({ reducedMotionOverride: e.target.checked })}
                className="h-4 w-4 accent-[#0F5C54]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E4ECEA] p-3 font-semibold">
              <span>{t.highContrastLabel}</span>
              <input
                type="checkbox"
                checked={session.highContrast}
                onChange={(e) => void updateSession({ highContrast: e.target.checked })}
                className="h-4 w-4 accent-[#0F5C54]"
              />
            </label>

            <div className="flex items-center justify-between rounded-xl border border-[var(--np-border)] p-3 font-semibold">
              <span className="flex items-center gap-2">
                {theme === "dark" ? (
                  <Moon className="h-4 w-4 text-[#42C9BA]" aria-hidden="true" />
                ) : (
                  <Sun className="h-4 w-4 text-[#C98620]" aria-hidden="true" />
                )}
                Clinical Futurism Theme
              </span>
              <div className="flex rounded-lg border border-[var(--np-border)] bg-[var(--np-surface-warm)] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setAppTheme("light")}
                  className={`rounded-md px-2.5 py-1 font-bold transition ${
                    theme === "light" ? "bg-[#082F35] text-white" : "text-[var(--np-text-muted)]"
                  }`}
                >
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => setAppTheme("dark")}
                  className={`rounded-md px-2.5 py-1 font-bold transition ${
                    theme === "dark" ? "bg-[#42C9BA] text-[#082F35]" : "text-[var(--np-text-muted)]"
                  }`}
                >
                  Dark
                </button>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Consent Receipts & Withdrawal (PRD 14 & 15.1) */}
      <Card>
        <h2 className="flex items-center gap-1.5 text-base font-bold text-[#132624]">
          <ShieldCheck className="h-4 w-4 text-[#0F5C54]" aria-hidden="true" />
          {t.consentsTitle}
        </h2>
        <div className="mt-3 space-y-2.5">
          {session.consents.map((c) => {
            const revoked = Boolean(c.revokedAt);
            return (
              <div
                key={c.consentId}
                className="flex flex-col gap-2 rounded-xl border border-[#D4DFDC] bg-[#FAF9F6] p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusChip label={c.consentId} tone="sage" />
                    <StatusChip
                      label={revoked ? "Withdrawn" : "Active"}
                      tone={revoked ? "danger" : "teal"}
                    />
                  </div>
                  <p className="mt-1 font-bold text-[#132624]">{c.purpose}</p>
                  <p className="text-[#475E5B]">
                    Categories: {c.dataCategories.join(", ")} · Recipient: {c.recipient} · Expires:{" "}
                    {formatShortDate(c.expiresAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void updateSession({
                      consentAction: {
                        type: revoked ? "grant" : "revoke",
                        consentId: c.consentId,
                      },
                    });
                    setStatusMsg(
                      revoked
                        ? `Re-granted consent ${c.consentId}.`
                        : `Withdrew consent ${c.consentId}; AI processing for that scope is now stopped.`
                    );
                  }}
                  className={`self-start rounded-xl border px-3 py-1.5 font-semibold ${
                    revoked
                      ? "border-[#0F5C54] bg-[#0F5C54] text-white"
                      : "border-[#E7B7B7] bg-[#FCEEEE] text-[#8E2323]"
                  }`}
                >
                  {revoked ? "Re-grant Consent" : "Withdraw Consent"}
                </button>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
