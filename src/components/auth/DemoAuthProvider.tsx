"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { DemoAccountKey, PublicDemoUser } from "@/lib/auth/demo-auth";

interface DemoAuthResult {
  ok: boolean;
  user?: PublicDemoUser;
  redirectTo?: string;
  error?: string;
}

interface DemoAuthContextValue {
  demoUser: PublicDemoUser | null;
  loading: boolean;
  refreshDemoAuth: () => Promise<void>;
  loginWithCredentials: (email: string, password: string) => Promise<DemoAuthResult>;
  quickDemoLogin: (accountId: DemoAccountKey) => Promise<DemoAuthResult>;
  logoutDemo: () => Promise<void>;
}

const DemoAuthContext = createContext<DemoAuthContextValue | null>(null);

export function DemoAuthProvider({ children }: { children: React.ReactNode }) {
  const [demoUser, setDemoUser] = useState<PublicDemoUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshDemoAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/demo", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          authenticated: boolean;
          user: PublicDemoUser | null;
        };
        setDemoUser(data.authenticated ? data.user : null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshDemoAuth();
  }, [refreshDemoAuth]);

  const loginWithCredentials = useCallback(
    async (email: string, password: string): Promise<DemoAuthResult> => {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as {
        authenticated: boolean;
        user?: PublicDemoUser;
        redirectTo?: string;
        message?: string;
      };
      if (!res.ok || !data.authenticated || !data.user) {
        return {
          ok: false,
          error: data.message ?? "Invalid email or password.",
        };
      }
      setDemoUser(data.user);
      return { ok: true, user: data.user, redirectTo: data.redirectTo };
    },
    []
  );

  const quickDemoLogin = useCallback(
    async (accountId: DemoAccountKey): Promise<DemoAuthResult> => {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoAccountId: accountId }),
      });
      const data = (await res.json()) as {
        authenticated: boolean;
        user?: PublicDemoUser;
        redirectTo?: string;
        message?: string;
      };
      if (!res.ok || !data.authenticated || !data.user) {
        return { ok: false, error: data.message ?? "Demo sign-in failed." };
      }
      setDemoUser(data.user);
      return { ok: true, user: data.user, redirectTo: data.redirectTo };
    },
    []
  );

  const logoutDemo = useCallback(async () => {
    await fetch("/api/auth/demo", { method: "DELETE" });
    setDemoUser(null);
  }, []);

  return (
    <DemoAuthContext.Provider
      value={{
        demoUser,
        loading,
        refreshDemoAuth,
        loginWithCredentials,
        quickDemoLogin,
        logoutDemo,
      }}
    >
      {children}
    </DemoAuthContext.Provider>
  );
}

export function useDemoAuth() {
  const ctx = useContext(DemoAuthContext);
  if (!ctx) {
    throw new Error("useDemoAuth must be used within DemoAuthProvider");
  }
  return ctx;
}
