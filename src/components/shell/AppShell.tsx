"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Calculator,
  Calendar,
  Compass,
  FileText,
  Globe,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Orbit,
  Scale,
  Settings,
  ShieldAlert,
  Sparkles,
  Sun,
  UserCheck,
  X,
} from "lucide-react";
import { useDemoAuth } from "@/components/auth/DemoAuthProvider";
import { useSession } from "@/components/providers/SessionProvider";
import { getStrings } from "@/lib/i18n";
import type { AppLanguage, UserRole } from "@/lib/types";
import { UniversalAssistant } from "@/components/assistant/UniversalAssistant";

const PATIENT_NAV_LINKS = [
  { href: "/user/dashboard", label: "Care Portal Home", icon: Orbit },
  { href: "/intelligence", label: "Intelligence Hub (9 Reqs)", icon: Sparkles },
  { href: "/assistant", label: "AI Navigator", icon: Sparkles },
  { href: "/healthmap", label: "HealthMap", icon: MapPin },
  { href: "/discover", label: "Discover Care", icon: Compass },
  { href: "/cost-intelligence", label: "Cost Intelligence", icon: Calculator },
  { href: "/schemes", label: "Scheme Navigator", icon: Scale },
  { href: "/compare", label: "Compare Providers", icon: Scale },
  { href: "/care-plan", label: "Care Journey", icon: Activity },
  { href: "/records", label: "Medical Records", icon: FileText },
  { href: "/guardian", label: "Fair-Bill AI / Guardian", icon: ShieldAlert },
  { href: "/appointments", label: "Appointments", icon: Calendar },
  { href: "/business", label: "Business Model", icon: FileText },
  { href: "/settings", label: "Settings & Consent", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { demoUser, logoutDemo } = useDemoAuth();
  const { session, assistantOpen, setAssistantOpen, updateSession } = useSession();
  const [drawerMenuOpen, setDrawerMenuOpen] = useState(false);
  const [darkTheme, setDarkTheme] = useState(false);

  const toggleTheme = () => {
    const next = !darkTheme;
    setDarkTheme(next);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = next ? "dark" : "light";
    }
  };

  // Dedicated standalone shells: Unified /login, Admin Control Centre, and Partner Hub
  if (
    pathname === "/login" ||
    pathname.startsWith("/admin/dashboard") ||
    pathname.startsWith("/partner/dashboard")
  ) {
    return <>{children}</>;
  }

  const lang = session?.language ?? "en";
  const strings = getStrings(lang);
  const isHome = pathname === "/" || pathname === "/home" || pathname === "/user/dashboard";

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F7F3] text-[#132624]">
      {/* Skip to main content for keyboard/screen-reader users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-[#0F5C54] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[#D4DFDC] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4DFDC] bg-white text-[#132624] hover:bg-[#EDF2EF]"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <Link href="/home" className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F5C54] text-white">
                <Orbit className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="leading-tight">
                <span className="block text-sm font-extrabold tracking-tight text-[#132624] sm:text-base">
                  {strings.appName}
                </span>
                <span className="hidden text-[11px] text-[#475E5B] sm:block">
                  {strings.tagline}
                </span>
              </span>
            </Link>
          </div>

          {/* Right Global Controls: Role, Language, Emergency, Ask AI */}
          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            <label htmlFor="global-role-select" className="sr-only">
              Active User Role
            </label>
            <select
              id="global-role-select"
              value={session?.role ?? "patient"}
              onChange={(e) => void updateSession({ role: e.target.value as UserRole })}
              className="max-w-[130px] rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] px-2 py-1.5 text-xs font-semibold text-[#132624] sm:max-w-none"
            >
              <option value="patient">Role: Patient</option>
              <option value="caregiver">Role: Caregiver Delegate</option>
              <option value="provider_staff">Role: Provider Staff</option>
              <option value="provider_admin">Role: Provider Admin</option>
              <option value="platform_reviewer">Role: Platform Reviewer</option>
              <option value="platform_admin">Role: Platform Admin</option>
            </select>

            <label htmlFor="global-lang-select" className="sr-only">
              Display Language
            </label>
            <div className="hidden items-center gap-1 rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] px-2 py-1 sm:flex">
              <Globe className="h-3.5 w-3.5 text-[#0F5C54]" aria-hidden="true" />
              <select
                id="global-lang-select"
                value={lang}
                onChange={(e) => void updateSession({ language: e.target.value as AppLanguage })}
                className="bg-transparent text-xs font-semibold text-[#132624] focus:outline-none"
              >
                <option value="en">EN</option>
                <option value="hi">हिन्दी</option>
                <option value="hinglish">Hinglish</option>
              </select>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={darkTheme ? "Switch to light theme" : "Switch to dark theme"}
              title={darkTheme ? "Light theme" : "Dark theme"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] text-[#132624] hover:bg-[#EDF2EF]"
            >
              {darkTheme ? (
                <Sun className="h-3.5 w-3.5 text-[#B87A1E]" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-[#0F4C45]" aria-hidden="true" />
              )}
            </button>

            <Link
              href="/emergency"
              className="inline-flex items-center gap-1 rounded-xl border border-[#E7B7B7] bg-[#FCEEEE] px-2.5 py-1.5 text-xs font-bold text-[#8E2323] hover:bg-[#F9DADA]"
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{strings.emergencyCta}</span>
            </Link>

            {demoUser ? (
              <button
                type="button"
                onClick={() => {
                  void logoutDemo().then(() => router.push("/login"));
                }}
                title="Sign out"
                className="inline-flex items-center gap-1 rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] px-2.5 py-1.5 text-xs font-semibold text-[#132624] hover:bg-[#EDF2EF]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1 rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] px-2.5 py-1.5 text-xs font-semibold text-[#132624] hover:bg-[#EDF2EF]"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Login</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F5C54] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B4640]"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{strings.askNiropath}</span>
              <span className="sm:hidden">AI</span>
            </button>
          </div>
        </div>

        {/* Synthetic Data & Non-Diagnosis Disclosure Strip */}
        <div className="border-t border-[#E4ECEA] bg-[#EDF2EF] px-3 py-1 text-center text-[11px] font-medium text-[#354E47]">
          {strings.syntheticBanner}
        </div>

        {/* Caregiver Delegation Banner (PRD Section 3.1) */}
        {session?.actingOnBehalfOf && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-center gap-2 border-t border-[#E8CC99] bg-[#FDF5E6] px-3 py-1.5 text-xs font-semibold text-[#855207]"
          >
            <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {strings.delegationPrefix}{" "}
              <strong>{session.actingOnBehalfOf.patientName}</strong> · Acting user:{" "}
              <strong>{session.userName}</strong> · Permissions:{" "}
              {session.actingOnBehalfOf.permittedTasks.join(", ")}
            </span>
          </div>
        )}
      </header>

      {/* Breadcrumbs / Return to Orbit on module screens */}
      {!isHome && (
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-3 pt-4 sm:px-6">
          <Link
            href="/home"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4DFDC] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F5C54] hover:bg-[#E6F2F0]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {strings.returnToOrbit}
          </Link>
          <span className="font-mono text-xs text-[#475E5B]">{pathname}</span>
        </div>
      )}

      {/* Main Content */}
      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl flex-1 px-3 py-5 pb-24 sm:px-6 md:pb-10"
      >
        {children}
      </main>

      {/* Phone Bottom Navigation Bar (<768px) */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-[#D4DFDC] bg-white/95 backdrop-blur md:hidden"
      >
        <Link
          href="/home"
          className={`flex flex-col items-center justify-center py-2 text-[11px] font-semibold ${
            isHome ? "text-[#0F5C54]" : "text-[#475E5B]"
          }`}
        >
          <Orbit className="h-5 w-5" aria-hidden="true" />
          <span>{strings.nav.orbit}</span>
        </Link>
        <button
          type="button"
          onClick={() => setAssistantOpen(true)}
          className="flex flex-col items-center justify-center py-2 text-[11px] font-semibold text-[#0F5C54]"
        >
          <Sparkles className="h-5 w-5" aria-hidden="true" />
          <span>{strings.nav.assistant}</span>
        </button>
        <Link
          href="/discover"
          className={`flex flex-col items-center justify-center py-2 text-[11px] font-semibold ${
            pathname.startsWith("/discover") ? "text-[#0F5C54]" : "text-[#475E5B]"
          }`}
        >
          <Compass className="h-5 w-5" aria-hidden="true" />
          <span>{strings.nav.discover}</span>
        </Link>
        <Link
          href="/care-plan"
          className={`flex flex-col items-center justify-center py-2 text-[11px] font-semibold ${
            pathname.startsWith("/care-plan") ? "text-[#0F5C54]" : "text-[#475E5B]"
          }`}
        >
          <Activity className="h-5 w-5" aria-hidden="true" />
          <span>{strings.nav.carePlan}</span>
        </Link>
        <button
          type="button"
          onClick={() => setDrawerMenuOpen(true)}
          className="flex flex-col items-center justify-center py-2 text-[11px] font-semibold text-[#475E5B]"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
          <span>{strings.nav.more}</span>
        </button>
      </nav>

      {/* Slide-over Module Navigation Drawer */}
      {drawerMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="NIROPATH Navigation Menu"
        >
          <div
            className="fixed inset-0 bg-[#132624]/40"
            onClick={() => setDrawerMenuOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col border-r border-[#D4DFDC] bg-white p-4">
            <div className="flex items-center justify-between border-b border-[#E4ECEA] pb-3">
              <span className="text-base font-extrabold text-[#0F5C54]">
                NIROPATH Modules
              </span>
              <button
                type="button"
                onClick={() => setDrawerMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg border border-[#D4DFDC] p-1.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex items-center gap-2 sm:hidden">
              <span className="text-xs font-semibold text-[#475E5B]">Language:</span>
              {(["en", "hi", "hinglish"] as AppLanguage[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => void updateSession({ language: code })}
                  className={`rounded-lg border px-2 py-1 text-xs font-semibold ${
                    lang === code
                      ? "border-[#0F5C54] bg-[#E6F2F0] text-[#0F5C54]"
                      : "border-[#D4DFDC] text-[#475E5B]"
                  }`}
                >
                  {code === "hi" ? "हिन्दी" : code.toUpperCase()}
                </button>
              ))}
            </div>

            <nav className="mt-3 flex-1 space-y-1 overflow-y-auto">
              {PATIENT_NAV_LINKS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerMenuOpen(false)}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                      active
                        ? "bg-[#E6F2F0] text-[#0F5C54]"
                        : "text-[#132624] hover:bg-[#F8F7F3]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="border-t border-[#E4ECEA] pt-3 text-xs text-[#475E5B]">
              Signed in as <strong>{session?.userName ?? "Ramesh Sharma"}</strong> ({session?.role})
            </div>
          </aside>
        </div>
      )}

      {/* Full-Screen Universal AI Navigator Overlay */}
      {assistantOpen && (
        <div
          className="fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col"
          role="dialog"
          aria-modal="true"
          aria-label="Ask NIROPATH Assistant"
        >
          <UniversalAssistant
            variant="drawer"
            onClose={() => setAssistantOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
