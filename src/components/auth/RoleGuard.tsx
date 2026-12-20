"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, LogOut, ShieldAlert } from "lucide-react";
import { useDemoAuth } from "@/components/auth/DemoAuthProvider";
import type { PrimaryDashboard } from "@/lib/auth/demo-auth";

const DASHBOARD_LABEL: Record<PrimaryDashboard, string> = {
  admin: "NIROPATH Control Centre (Administrator)",
  patient: "NIROPATH Care Portal (Patient / Family)",
  partner: "NIROPATH Partner Hub (Healthcare & Commercial Organisations)",
};

export function RoleGuard({
  requiredDashboard,
  children,
}: {
  requiredDashboard: PrimaryDashboard;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { demoUser, loading, logoutDemo } = useDemoAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div
          className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-t-transparent"
          style={{ borderColor: "var(--np-primary)", borderTopColor: "transparent" }}
        />
        <p className="mt-4 text-sm font-medium" style={{ color: "var(--np-text-muted)" }}>
          Verifying workspace session…
        </p>
      </div>
    );
  }

  if (!demoUser) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div
          className="rounded-3xl border p-8 text-center"
          style={{
            borderColor: "var(--np-border)",
            backgroundColor: "var(--np-surface)",
          }}
        >
          <span
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: "var(--np-primary-soft)",
              color: "var(--np-primary)",
            }}
          >
            <Lock className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="font-editorial mt-4 text-2xl" style={{ color: "var(--np-text)" }}>
            Sign in required
          </h1>
          <p className="mt-2 text-sm" style={{ color: "var(--np-text-muted)" }}>
            This protected workspace belongs to <strong>{DASHBOARD_LABEL[requiredDashboard]}</strong>. Sign in on the unified NIROPATH login page to continue.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-flex items-center justify-center rounded-full px-6 py-2.5 text-sm font-semibold text-white"
            style={{ backgroundColor: "var(--np-primary)" }}
          >
            Go to Unified Login (/login)
          </Link>
        </div>
      </div>
    );
  }

  if (demoUser.primaryDashboard !== requiredDashboard) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div
          role="alert"
          className="rounded-3xl border border-[#E7B7B7] bg-[#FCEEEE] p-8 text-center text-[#142321]"
        >
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#B33A3A]">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="font-editorial mt-4 text-2xl text-[#7F1D1D]">
            Access Restricted by Role
          </h1>
          <p className="mt-2 text-sm text-[#6B2121]">
            You are signed in as <strong>{demoUser.label}</strong> (<code>{demoUser.email}</code>), which cannot access{" "}
            <strong>{DASHBOARD_LABEL[requiredDashboard]}</strong>. URL navigation does not bypass role isolation.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <Link
              href={demoUser.redirectTo}
              className="rounded-full bg-[#0F4C45] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Return to My Dashboard
            </Link>
            <button
              type="button"
              onClick={() => {
                void logoutDemo().then(() => router.push("/login"));
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C99B9B] bg-white px-5 py-2.5 text-sm font-semibold text-[#7F1D1D]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
