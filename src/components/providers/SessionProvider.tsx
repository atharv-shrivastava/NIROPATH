"use client";

import React, { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { trackEvent } from "@/lib/analytics-client";
import type { AppLanguage, SessionState, UserRole } from "@/lib/types";

function subscribeReducedMotion(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getReducedMotionSnapshot() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getReducedMotionServerSnapshot() {
  return false;
}

interface SessionContextValue {
  session: SessionState | null;
  loading: boolean;
  assistantOpen: boolean;
  setAssistantOpen: (open: boolean) => void;
  highlightedModules: string[];
  setHighlightedModules: (modules: string[]) => void;
  activeAiOperation: string | null;
  setActiveAiOperation: (op: string | null) => void;
  prefersReducedMotion: boolean;
  refreshSession: () => Promise<void>;
  updateSession: (patch: {
    role?: UserRole;
    language?: AppLanguage;
    spokenResponseMode?: "same_as_input" | "preferred_language" | "text_only";
    codeSwitchingEnabled?: boolean;
    sharedDeviceMode?: boolean;
    reducedMotionOverride?: boolean;
    highContrast?: boolean;
    orbit2DMode?: boolean;
    onboardingCompleted?: boolean;
    consentAction?: { type: "grant" | "revoke"; consentId: string };
    signOut?: boolean;
  }) => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<SessionState | null>(null);
  const [loading, setLoading] = useState(true);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [highlightedModules, setHighlightedModules] = useState<string[]>([]);
  const [activeAiOperation, setActiveAiOperation] = useState<string | null>(null);
  const systemReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/session", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { session: SessionState };
        setSession(data.session);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const updateSession = useCallback(
    async (patch: Parameters<SessionContextValue["updateSession"]>[0]) => {
      const res = await fetch("/api/session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const data = (await res.json()) as { session: SessionState };
        setSession(data.session);
        if (patch.language) {
          void trackEvent({
            name: "language_switched",
            route: typeof window !== "undefined" ? window.location.pathname : "/",
            role: data.session.role,
            meta: { language: patch.language },
          });
        }
        if (patch.consentAction) {
          void trackEvent({
            name: patch.consentAction.type === "grant" ? "consent_granted" : "consent_revoked",
            route: typeof window !== "undefined" ? window.location.pathname : "/",
            role: data.session.role,
            meta: { consentId: patch.consentAction.consentId },
          });
        }
      }
    },
    []
  );

  const prefersReducedMotion = Boolean(systemReducedMotion || session?.reducedMotionOverride);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.dataset.contrast = session?.highContrast ? "high" : "normal";
    document.documentElement.dataset.reducedMotion = prefersReducedMotion ? "true" : "false";
    document.documentElement.lang = session?.language === "hi" ? "hi" : "en";
  }, [session?.highContrast, session?.language, prefersReducedMotion]);

  return (
    <SessionContext.Provider
      value={{
        session,
        loading,
        assistantOpen,
        setAssistantOpen,
        highlightedModules,
        setHighlightedModules,
        activeAiOperation,
        setActiveAiOperation,
        prefersReducedMotion,
        refreshSession,
        updateSession,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession must be used within SessionProvider");
  }
  return ctx;
}
