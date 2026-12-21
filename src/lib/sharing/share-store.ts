import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getStore } from "@/lib/store";
import {
  compareMedicalReports,
  getMedicalReportsStore,
  summariseMedicalReport,
  type ReportComparisonResult,
  type SyntheticMedicalReport,
} from "@/lib/intelligence/medical-reports";
import { generateQrSvg } from "./qr-svg";

export type ShareHistoryRangePreset = "7d" | "30d" | "6m" | "1y" | "3y" | "custom" | "all";
export type ShareAccessDuration = "15m" | "30m" | "1h" | "6h" | "24h";

export type ShareCategory =
  | "medical_reports"
  | "blood_tests"
  | "diagnostic_reports"
  | "prescriptions"
  | "documented_diagnoses"
  | "discharge_summaries"
  | "medication_history"
  | "recorded_allergies"
  | "procedures"
  | "care_journey"
  | "report_comparisons";

export const ALL_SHARE_CATEGORIES: ShareCategory[] = [
  "medical_reports",
  "blood_tests",
  "diagnostic_reports",
  "prescriptions",
  "documented_diagnoses",
  "discharge_summaries",
  "medication_history",
  "recorded_allergies",
  "procedures",
  "care_journey",
  "report_comparisons",
];

export interface ShareAuditEvent {
  eventId: string;
  timestamp: string;
  eventType:
    | "created"
    | "landing_opened"
    | "pin_verified"
    | "pin_failed"
    | "pin_locked"
    | "history_viewed"
    | "document_viewed"
    | "revoked"
    | "expired_denied";
  actorLabel: string;
  accessedDocIds?: string[];
  outcome: "allowed" | "denied";
  note: string;
}

export interface MedicalShareSession {
  shareId: string;
  tokenHash: string; // SHA-256 hex ONLY — raw bearer token is NEVER stored!
  pinSalt: string;
  pinHash: string; // SHA-256(salt:pin) ONLY — raw PIN is NEVER stored!
  patientUserId: string;
  patientDisplayName: string;
  sharePatientName: boolean;
  shareAgeLabel?: string;
  historyRangePreset: ShareHistoryRangePreset;
  fromDate: string; // YYYY-MM-DD
  toDate: string; // YYYY-MM-DD
  categories: ShareCategory[];
  includedDocIds: string[];
  accessDuration: ShareAccessDuration;
  recipientLabel?: string;
  allowDownloadPrint: boolean;
  consentVersion: string;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string;
  pinAttempts: number;
  maxPinAttempts: number;
  lockedUntil?: string;
  redeemedSessionHashes: { hash: string; expiresAt: string; clinicianLabel: string }[];
  auditEvents: ShareAuditEvent[];
}

export interface ShareSessionPublicSummary {
  shareId: string;
  patientDisplayName: string;
  fromDate: string;
  toDate: string;
  historyRangePreset: ShareHistoryRangePreset;
  categories: ShareCategory[];
  includedDocCount: number;
  accessDuration: ShareAccessDuration;
  recipientLabel?: string;
  allowDownloadPrint: boolean;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string;
  status: "active" | "expired" | "revoked";
  auditEvents: ShareAuditEvent[];
}

export const SHARE_SESSION_COOKIE = "np_share_sess";
const MAX_PIN_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const REDEEMED_SESSION_MS = 30 * 60 * 1000;

const DATA_DIR = path.join(process.cwd(), ".niropath-data");
const STORE_FILE = path.join(DATA_DIR, "medical-shares.json");

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

function constantTimeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const shareGlobal = globalThis as unknown as {
  __niropathShareSessions?: MedicalShareSession[];
};

function loadSessionsFromDisk(): MedicalShareSession[] {
  if (shareGlobal.__niropathShareSessions) {
    return shareGlobal.__niropathShareSessions;
  }
  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, "utf8")) as MedicalShareSession[];
      if (Array.isArray(parsed)) {
        shareGlobal.__niropathShareSessions = parsed;
        return parsed;
      }
    }
  } catch {
    // start empty if file missing/corrupted
  }
  shareGlobal.__niropathShareSessions = [];
  return shareGlobal.__niropathShareSessions;
}

function persistSessions(sessions: MedicalShareSession[]) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${STORE_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(sessions, null, 2), "utf8");
    fs.renameSync(tmp, STORE_FILE);
  } catch {
    // In read-only sandboxes keep in memory without crashing request
  }
}

export function resolveDateRange(
  preset: ShareHistoryRangePreset,
  customFrom?: string,
  customTo?: string
): { fromDate: string; toDate: string } {
  const now = new Date();
  const toIso = (d: Date) => d.toISOString().slice(0, 10);
  const toDate = customTo && /^\d{4}-\d{2}-\d{2}$/.test(customTo) ? customTo : toIso(now);

  if (preset === "all") return { fromDate: "2000-01-01", toDate: "2099-12-31" };
  if (preset === "custom" && customFrom && /^\d{4}-\d{2}-\d{2}$/.test(customFrom)) {
    return { fromDate: customFrom, toDate };
  }

  const start = new Date(now);
  switch (preset) {
    case "7d":
      start.setDate(start.getDate() - 7);
      break;
    case "30d":
      start.setDate(start.getDate() - 30);
      break;
    case "6m":
      start.setMonth(start.getMonth() - 6);
      break;
    case "1y":
      start.setFullYear(start.getFullYear() - 1);
      break;
    case "3y":
      start.setFullYear(start.getFullYear() - 3);
      break;
    default:
      start.setFullYear(start.getFullYear() - 1);
  }
  return { fromDate: toIso(start), toDate };
}

function durationToMs(duration: ShareAccessDuration): number {
  switch (duration) {
    case "15m": return 15 * 60 * 1000;
    case "30m": return 30 * 60 * 1000;
    case "1h": return 60 * 60 * 1000;
    case "6h": return 6 * 60 * 60 * 1000;
    case "24h": return 24 * 60 * 60 * 1000;
  }
}

function reportMatchesCategory(report: SyntheticMedicalReport, categories: ShareCategory[]): boolean {
  const type = report.reportType.toLowerCase();
  if (categories.includes("medical_reports")) return true;
  if (
    categories.includes("blood_tests") &&
    /(cbc|glucose|lipid|liver|kidney|thyroid|blood)/.test(type)
  ) {
    return true;
  }
  if (categories.includes("diagnostic_reports") && /(urine|diagnostic|lipid|cbc|thyroid|liver|kidney)/.test(type)) {
    return true;
  }
  if (categories.includes("prescriptions") && type.includes("prescription")) return true;
  if (categories.includes("discharge_summaries") && type.includes("discharge")) return true;
  return false;
}

export function computeSessionStatus(s: MedicalShareSession): "active" | "expired" | "revoked" {
  if (s.revokedAt) return "revoked";
  if (Date.now() > new Date(s.expiresAt).getTime()) return "expired";
  return "active";
}

export function toPublicSummary(s: MedicalShareSession): ShareSessionPublicSummary {
  return {
    shareId: s.shareId,
    patientDisplayName: s.patientDisplayName,
    fromDate: s.fromDate,
    toDate: s.toDate,
    historyRangePreset: s.historyRangePreset,
    categories: s.categories,
    includedDocCount: s.includedDocIds.length,
    accessDuration: s.accessDuration,
    recipientLabel: s.recipientLabel,
    allowDownloadPrint: s.allowDownloadPrint,
    createdAt: s.createdAt,
    expiresAt: s.expiresAt,
    revokedAt: s.revokedAt,
    status: computeSessionStatus(s),
    auditEvents: s.auditEvents,
  };
}

export function createMedicalShareSession(params: {
  patientUserId: string;
  patientDisplayName: string;
  sharePatientName?: boolean;
  shareAgeLabel?: string;
  historyRangePreset: ShareHistoryRangePreset;
  customFrom?: string;
  customTo?: string;
  categories: ShareCategory[];
  accessDuration: ShareAccessDuration;
  recipientLabel?: string;
  allowDownloadPrint?: boolean;
  originUrl?: string;
}): {
  session: ShareSessionPublicSummary;
  shareToken: string; // Returned ONLY once at creation
  accessPin: string; // Returned ONLY once at creation; NEVER encoded in QR!
  shareUrl: string;
  qrSvg: string;
} {
  const { fromDate, toDate } = resolveDateRange(
    params.historyRangePreset,
    params.customFrom,
    params.customTo
  );
  const categories: ShareCategory[] =
    params.categories.length > 0 ? params.categories : ["medical_reports", "blood_tests"];

  const reports = getMedicalReportsStore().filter(
    (r) =>
      r.ownerUserId === params.patientUserId &&
      r.reportDate >= fromDate &&
      r.reportDate <= toDate &&
      reportMatchesCategory(r, categories)
  );

  // High-entropy opaque bearer token (256 bits) — NEVER contains PHI or DB IDs!
  const shareToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = sha256(shareToken);

  // Separate 6-digit patient-presented PIN (never placed inside QR!)
  const accessPin = String(crypto.randomInt(100000, 999999));
  const pinSalt = crypto.randomBytes(16).toString("hex");
  const pinHash = sha256(`${pinSalt}:${accessPin}`);

  const createdAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + durationToMs(params.accessDuration)).toISOString();
  const shareId = `shr-${crypto.randomBytes(6).toString("hex")}`;

  const record: MedicalShareSession = {
    shareId,
    tokenHash,
    pinSalt,
    pinHash,
    patientUserId: params.patientUserId,
    patientDisplayName: params.sharePatientName === false ? "Authorised Patient" : params.patientDisplayName,
    sharePatientName: params.sharePatientName !== false,
    shareAgeLabel: params.shareAgeLabel,
    historyRangePreset: params.historyRangePreset,
    fromDate,
    toDate,
    categories,
    includedDocIds: reports.map((r) => r.reportId),
    accessDuration: params.accessDuration,
    recipientLabel: params.recipientLabel?.trim() || undefined,
    allowDownloadPrint: Boolean(params.allowDownloadPrint),
    consentVersion: "DPDP-QR-2026-v1",
    createdAt,
    expiresAt,
    pinAttempts: 0,
    maxPinAttempts: MAX_PIN_ATTEMPTS,
    redeemedSessionHashes: [],
    auditEvents: [
      {
        eventId: `ev-${crypto.randomBytes(4).toString("hex")}`,
        timestamp: createdAt,
        eventType: "created",
        actorLabel: params.patientDisplayName,
        accessedDocIds: reports.map((r) => r.reportId),
        outcome: "allowed",
        note: `Created temporary QR share (${fromDate} to ${toDate}) expiring ${expiresAt}.`,
      },
    ],
  };

  const sessions = loadSessionsFromDisk();
  sessions.unshift(record);
  persistSessions(sessions);

  const safeOrigin = (params.originUrl || "http://localhost:3000").replace(/\/+$/, "");
  const shareUrl = `${safeOrigin}/shared-records/${shareToken}`;
  const qrSvg = generateQrSvg(shareUrl, { sizePx: 240, quietZone: 4 });

  return {
    session: toPublicSummary(record),
    shareToken,
    accessPin,
    shareUrl,
    qrSvg,
  };
}

export function listPatientShareSessions(patientUserId: string): ShareSessionPublicSummary[] {
  return loadSessionsFromDisk()
    .filter((s) => s.patientUserId === patientUserId)
    .map(toPublicSummary);
}

export function getPatientShareSessionById(
  patientUserId: string,
  shareId: string
): ShareSessionPublicSummary | null {
  const found = loadSessionsFromDisk().find(
    (s) => s.shareId === shareId && s.patientUserId === patientUserId
  );
  return found ? toPublicSummary(found) : null;
}

export function revokeShareSession(patientUserId: string, shareId: string): ShareSessionPublicSummary | null {
  const sessions = loadSessionsFromDisk();
  const target = sessions.find((s) => s.shareId === shareId && s.patientUserId === patientUserId);
  if (!target) return null;
  target.revokedAt = new Date().toISOString();
  target.redeemedSessionHashes = [];
  target.auditEvents.unshift({
    eventId: `ev-${crypto.randomBytes(4).toString("hex")}`,
    timestamp: target.revokedAt,
    eventType: "revoked",
    actorLabel: target.patientDisplayName,
    outcome: "allowed",
    note: "Access immediately revoked by patient. All redeemed clinician sessions invalidated.",
  });
  persistSessions(sessions);
  return toPublicSummary(target);
}

export function findSessionByToken(shareToken: string): MedicalShareSession | null {
  if (!shareToken || shareToken.length < 20) return null;
  const hash = sha256(shareToken);
  const sessions = loadSessionsFromDisk();
  return sessions.find((s) => constantTimeHexEqual(s.tokenHash, hash)) ?? null;
}

export function getShareLandingMeta(shareToken: string): {
  valid: boolean;
  status: "active" | "expired" | "revoked" | "not_found";
  fromDate?: string;
  toDate?: string;
  expiresAt?: string;
  categories?: ShareCategory[];
  includedDocCount?: number;
  recipientLabel?: string;
  allowDownloadPrint?: boolean;
  locked?: boolean;
  remainingAttempts?: number;
} {
  const sessions = loadSessionsFromDisk();
  const s = findSessionByToken(shareToken);
  if (!s) return { valid: false, status: "not_found" };

  const status = computeSessionStatus(s);
  if (status !== "active") {
    s.auditEvents.unshift({
      eventId: `ev-${crypto.randomBytes(4).toString("hex")}`,
      timestamp: new Date().toISOString(),
      eventType: "expired_denied",
      actorLabel: "Browser Visitor",
      outcome: "denied",
      note: `Landing blocked: session is ${status}.`,
    });
    persistSessions(sessions);
    return { valid: false, status, expiresAt: s.expiresAt };
  }

  const locked = Boolean(s.lockedUntil && Date.now() < new Date(s.lockedUntil).getTime());
  return {
    valid: true,
    status: "active",
    fromDate: s.fromDate,
    toDate: s.toDate,
    expiresAt: s.expiresAt,
    categories: s.categories,
    includedDocCount: s.includedDocIds.length,
    recipientLabel: s.recipientLabel,
    allowDownloadPrint: s.allowDownloadPrint,
    locked,
    remainingAttempts: Math.max(0, s.maxPinAttempts - s.pinAttempts),
  };
}

export function verifySharePinAndIssueSession(params: {
  shareToken: string;
  pin: string;
  clinicianLabel?: string;
}): {
  ok: boolean;
  error?: string;
  code?: "NOT_FOUND" | "EXPIRED" | "REVOKED" | "LOCKED" | "INVALID_PIN";
  redeemedToken?: string;
  remainingAttempts?: number;
} {
  const sessions = loadSessionsFromDisk();
  const s = findSessionByToken(params.shareToken);
  if (!s) return { ok: false, code: "NOT_FOUND", error: "Invalid or unknown sharing link." };

  const status = computeSessionStatus(s);
  if (status === "revoked") {
    return { ok: false, code: "REVOKED", error: "This sharing session was revoked by the patient." };
  }
  if (status === "expired") {
    return { ok: false, code: "EXPIRED", error: "This sharing session has expired." };
  }
  if (s.lockedUntil && Date.now() < new Date(s.lockedUntil).getTime()) {
    return {
      ok: false,
      code: "LOCKED",
      error: "Too many failed PIN attempts. Access is temporarily locked for 15 minutes.",
      remainingAttempts: 0,
    };
  }

  const actor = params.clinicianLabel?.trim() || "Visiting Doctor (PIN-Verified Browser)";
  const candidateHash = sha256(`${s.pinSalt}:${params.pin.trim()}`);
  if (!constantTimeHexEqual(s.pinHash, candidateHash)) {
    s.pinAttempts += 1;
    const nowLocked = s.pinAttempts >= s.maxPinAttempts;
    if (nowLocked) {
      s.lockedUntil = new Date(Date.now() + LOCKOUT_MS).toISOString();
    }
    s.auditEvents.unshift({
      eventId: `ev-${crypto.randomBytes(4).toString("hex")}`,
      timestamp: new Date().toISOString(),
      eventType: nowLocked ? "pin_locked" : "pin_failed",
      actorLabel: actor,
      outcome: "denied",
      note: nowLocked
        ? "PIN locked after maximum failed attempts."
        : `Invalid PIN attempt (${s.pinAttempts}/${s.maxPinAttempts}).`,
    });
    persistSessions(sessions);
    return {
      ok: false,
      code: nowLocked ? "LOCKED" : "INVALID_PIN",
      error: nowLocked
        ? "Too many failed PIN attempts. Session locked for 15 minutes."
        : `Incorrect access PIN. ${Math.max(0, s.maxPinAttempts - s.pinAttempts)} attempt(s) remaining.`,
      remainingAttempts: Math.max(0, s.maxPinAttempts - s.pinAttempts),
    };
  }

  // Exchange bearer token + PIN for a short-lived redeemed session token
  const redeemedToken = crypto.randomBytes(24).toString("base64url");
  const sessionExpiresAt = new Date(
    Math.min(new Date(s.expiresAt).getTime(), Date.now() + REDEEMED_SESSION_MS)
  ).toISOString();
  s.pinAttempts = 0;
  s.lockedUntil = undefined;
  s.redeemedSessionHashes.push({
    hash: sha256(redeemedToken),
    expiresAt: sessionExpiresAt,
    clinicianLabel: actor,
  });
  s.auditEvents.unshift({
    eventId: `ev-${crypto.randomBytes(4).toString("hex")}`,
    timestamp: new Date().toISOString(),
    eventType: "pin_verified",
    actorLabel: actor,
    outcome: "allowed",
    note: "Temporary PIN verified; short-lived read-only browser session issued.",
  });
  persistSessions(sessions);
  return { ok: true, redeemedToken };
}

export function getAuthorizedSharedHistory(params: {
  shareToken: string;
  redeemedSessionToken: string;
}): {
  ok: boolean;
  error?: string;
  status?: number;
  data?: {
    shareId: string;
    patientOverview: {
      displayName: string;
      ageLabel?: string;
      fromDate: string;
      toDate: string;
      expiresAt: string;
      categories: ShareCategory[];
      allowDownloadPrint: boolean;
      completenessNotice: string;
    };
    reports: Array<SyntheticMedicalReport & { summary: ReturnType<typeof summariseMedicalReport> }>;
    comparisons: ReportComparisonResult[];
    careJourneySummary?: {
      treatmentService: string;
      status: string;
      milestones: { title: string; type: string; targetDate: string; status: string }[];
    };
    aiNotice: string;
  };
} {
  const sessions = loadSessionsFromDisk();
  const s = findSessionByToken(params.shareToken);
  if (!s) return { ok: false, status: 404, error: "Sharing session not found." };
  const state = computeSessionStatus(s);
  if (state !== "active") {
    return { ok: false, status: 403, error: `Access denied: session is ${state}.` };
  }

  if (!params.redeemedSessionToken) {
    return { ok: false, status: 401, error: "PIN verification required before viewing medical records." };
  }
  const sessHash = sha256(params.redeemedSessionToken);
  const validSess = s.redeemedSessionHashes.find(
    (item) =>
      constantTimeHexEqual(item.hash, sessHash) &&
      Date.now() <= new Date(item.expiresAt).getTime()
  );
  if (!validSess) {
    return { ok: false, status: 401, error: "Doctor verification session expired or invalid. Re-enter PIN." };
  }

  // Strictly enforce stored date range & document IDs — never trust query overrides!
  const allowedIds = new Set(s.includedDocIds);
  const reports = getMedicalReportsStore()
    .filter(
      (r) =>
        r.ownerUserId === s.patientUserId &&
        allowedIds.has(r.reportId) &&
        r.reportDate >= s.fromDate &&
        r.reportDate <= s.toDate
    )
    .sort((a, b) => b.reportDate.localeCompare(a.reportDate));

  const comparisons: ReportComparisonResult[] = [];
  if (s.categories.includes("report_comparisons") && reports.length >= 2) {
    const newest = reports[0];
    const earlier = reports.find((r) => r.reportId !== newest.reportId && r.reportType === newest.reportType);
    if (earlier) {
      comparisons.push(compareMedicalReports(earlier, newest));
    }
  }

  const careJourneySummary = s.categories.includes("care_journey")
    ? {
        treatmentService: getStore().carePlan.treatmentService,
        status: getStore().carePlan.status,
        milestones: getStore().carePlan.milestones.map((m) => ({
          title: m.title,
          type: m.type,
          targetDate: m.targetDate,
          status: m.status,
        })),
      }
    : undefined;

  s.auditEvents.unshift({
    eventId: `ev-${crypto.randomBytes(4).toString("hex")}`,
    timestamp: new Date().toISOString(),
    eventType: "history_viewed",
    actorLabel: validSess.clinicianLabel,
    accessedDocIds: reports.map((r) => r.reportId),
    outcome: "allowed",
    note: `Read-only history accessed (${reports.length} authorized document(s)).`,
  });
  persistSessions(sessions);

  return {
    ok: true,
    data: {
      shareId: s.shareId,
      patientOverview: {
        displayName: s.patientDisplayName,
        ageLabel: s.shareAgeLabel,
        fromDate: s.fromDate,
        toDate: s.toDate,
        expiresAt: s.expiresAt,
        categories: s.categories,
        allowDownloadPrint: s.allowDownloadPrint,
        completenessNotice:
          "Only documents uploaded to NIROPATH and explicitly authorized by the patient are shown. External hospital/ABDM records are not automatically connected.",
      },
      reports: reports.map((r) => ({ ...r, summary: summariseMedicalReport(r) })),
      comparisons,
      careJourneySummary,
      aiNotice:
        "AI-generated summaries are clearly separated from source-extracted values and original documentation. Clinical interpretation rests solely with the treating doctor.",
    },
  };
}
