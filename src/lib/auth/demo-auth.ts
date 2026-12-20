/**
 * NIROPATH Unified Fictional Demo Authentication System
 * ------------------------------------------------------------------
 * IMPORTANT: This module provides FICTIONAL demonstration credentials
 * strictly for hackathon/prototype evaluation. It is NOT production
 * security and must be replaced with server-side IdP/OAuth2/OIDC,
 * salted password hashing, CSRF protection, and RBAC/ABAC middleware
 * before any real deployment.
 */

import type { UserRole } from "@/lib/types";

export type DemoAccountKey =
  | "admin"
  | "patient"
  | "hospital"
  | "clinic"
  | "diagnostics"
  | "pharmacy"
  | "pharma";

export type PrimaryDashboard = "admin" | "patient" | "partner";

export type OrgSubtype =
  | "hospital"
  | "clinic"
  | "diagnostics"
  | "pharmacy"
  | "pharma";

export interface DemoAccount {
  id: DemoAccountKey;
  label: string;
  shortLabel: string;
  email: string;
  password: string; // Fictional demo credential only
  displayName: string;
  primaryDashboard: PrimaryDashboard;
  redirectTo: "/admin/dashboard" | "/user/dashboard" | "/partner/dashboard";
  orgSubtype?: OrgSubtype;
  orgId?: string;
  orgName?: string;
  legacyRole: UserRole;
  description: string;
  badgeColor: string;
}

export const DEMO_AUTH_COOKIE = "niropath_demo_auth";

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: "admin",
    label: "Platform Administrator",
    shortLabel: "Admin",
    email: "niropath.admin.demo@gmail.com",
    password: "Admin@2026",
    displayName: "Ananya Joshi",
    primaryDashboard: "admin",
    redirectTo: "/admin/dashboard",
    legacyRole: "platform_admin",
    description:
      "Full ecosystem governance: users, organisation verification, Advertisement Manager, compliance, audit logs, and revenue analytics.",
    badgeColor: "#142321",
  },
  {
    id: "patient",
    label: "Patient / Family Caregiver",
    shortLabel: "Patient",
    email: "niropath.patient.demo@gmail.com",
    password: "Patient@2026",
    displayName: "Ramesh Sharma",
    primaryDashboard: "patient",
    redirectTo: "/user/dashboard",
    legacyRole: "patient",
    description:
      "Care Portal: 3D Care Orbit, AI Navigator robot, HealthMap, Cost Intelligence, Fair-Bill AI, Out-of-Pocket Calculator, Records, and Family Profiles.",
    badgeColor: "#0F4C45",
  },
  {
    id: "hospital",
    label: "Hospital Partner",
    shortLabel: "Hospital",
    email: "niropath.hospital.demo@gmail.com",
    password: "Hospital@2026",
    displayName: "Dr. Meera Deshmukh",
    primaryDashboard: "partner",
    redirectTo: "/partner/dashboard",
    orgSubtype: "hospital",
    orgId: "prov-sahyadri-cardio",
    orgName: "Sahyadri Heart & Multispecialty Care",
    legacyRole: "provider_admin",
    description:
      "Partner Hub (Hospital): branches, departments, consultation & procedure pricing, digital quotations, coordination, and analytics.",
    badgeColor: "#1D5E6B",
  },
  {
    id: "clinic",
    label: "Clinic Partner",
    shortLabel: "Clinic",
    email: "niropath.clinic.demo@gmail.com",
    password: "Clinic@2026",
    displayName: "Dr. Rohan Kulkarni",
    primaryDashboard: "partner",
    redirectTo: "/partner/dashboard",
    orgSubtype: "clinic",
    orgId: "prov-lokmanya-clinic",
    orgName: "Lokmanya Neighborhood Polyclinic",
    legacyRole: "provider_staff",
    description:
      "Partner Hub (Clinic): simplified workspace for doctor profiles, specialities, operating hours, fees, appointments, and quotes.",
    badgeColor: "#4E6E5D",
  },
  {
    id: "diagnostics",
    label: "Diagnostic Centre Partner",
    shortLabel: "Diagnostics",
    email: "niropath.diagnostics.demo@gmail.com",
    password: "Diagnostics@2026",
    displayName: "Neha Patwardhan",
    primaryDashboard: "partner",
    redirectTo: "/partner/dashboard",
    orgSubtype: "diagnostics",
    orgId: "prov-aarogya-diag",
    orgName: "AarogyaPath Diagnostics & Imaging",
    legacyRole: "provider_staff",
    description:
      "Partner Hub (Diagnostics): test catalogue, package pricing, digital report uploads, OCR processing status, and delivery analytics.",
    badgeColor: "#2F5C75",
  },
  {
    id: "pharmacy",
    label: "Pharmacy Partner",
    shortLabel: "Pharmacy",
    email: "niropath.pharmacy.demo@gmail.com",
    password: "Pharmacy@2026",
    displayName: "Vikram Nair",
    primaryDashboard: "partner",
    redirectTo: "/partner/dashboard",
    orgSubtype: "pharmacy",
    orgId: "org-ayucare-pharmacy",
    orgName: "AyuCare Neighborhood Pharmacy",
    legacyRole: "provider_staff",
    description:
      "Partner Hub (Pharmacy): medicine catalogue, inventory availability, pricing updates, regulated Rx order workflows, and stock analytics.",
    badgeColor: "#3D6B53",
  },
  {
    id: "pharma",
    label: "Pharmaceutical Company Partner",
    shortLabel: "Pharma Co.",
    email: "niropath.pharma.demo@gmail.com",
    password: "Pharma@2026",
    displayName: "Siddharth Verma",
    primaryDashboard: "partner",
    redirectTo: "/partner/dashboard",
    orgSubtype: "pharma",
    orgId: "org-vedalife-pharma",
    orgName: "VedaLife Biopharma Demo Pvt. Ltd.",
    legacyRole: "provider_admin",
    description:
      "Partner Hub (Pharma): permitted product info, educational material, compliant campaign submissions to Admin approval queue, and billing.",
    badgeColor: "#8A5A2B",
  },
];

export type PublicDemoUser = Omit<DemoAccount, "password">;

export function toPublicDemoUser(account: DemoAccount): PublicDemoUser {
  const { password: _omit, ...safe } = account;
  void _omit;
  return safe;
}

export function getDemoAccountById(id: string): DemoAccount | undefined {
  return DEMO_ACCOUNTS.find((a) => a.id === id);
}

export function authenticateDemoCredentials(
  email: string,
  password: string
): DemoAccount | null {
  const normalizedEmail = email.trim().toLowerCase();
  const match = DEMO_ACCOUNTS.find(
    (acc) =>
      acc.email.toLowerCase() === normalizedEmail && acc.password === password
  );
  return match ?? null;
}

export function getRequiredDashboardForPath(
  pathname: string
): PrimaryDashboard | null {
  if (pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/partner")) return "partner";
  if (pathname.startsWith("/user")) return "patient";
  return null;
}

export function canAccessPath(
  user: PublicDemoUser | null,
  pathname: string
): boolean {
  const required = getRequiredDashboardForPath(pathname);
  if (!required) return true;
  if (!user) return false;
  return user.primaryDashboard === required;
}
