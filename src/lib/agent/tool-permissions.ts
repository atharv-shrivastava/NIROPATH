import type { SessionState, UserRole } from "@/lib/types";

export type ToolPermissionScope =
  | "public"
  | "patient_read"
  | "patient_write"
  | "records_sensitive"
  | "share_manage"
  | "provider_ops"
  | "admin_ops";

const ROLE_SCOPES: Record<UserRole, ReadonlySet<ToolPermissionScope>> = {
  patient: new Set([
    "public",
    "patient_read",
    "patient_write",
    "records_sensitive",
    "share_manage",
  ]),
  caregiver: new Set([
    "public",
    "patient_read",
    "patient_write",
    "records_sensitive",
  ]),
  provider_staff: new Set(["public", "provider_ops"]),
  provider_admin: new Set(["public", "provider_ops"]),
  platform_reviewer: new Set(["public", "admin_ops"]),
  platform_admin: new Set(["public", "provider_ops", "admin_ops"]),
};

export interface AuthContext {
  userId: string;
  userName: string;
  role: UserRole;
  consents: SessionState["consents"];
}

export function resolveAuthContextFromSession(session: SessionState): AuthContext {
  const userId =
    session.role === "patient" || session.role === "caregiver"
      ? session.actingOnBehalfOf?.patientId || "patient"
      : session.role;
  return {
    userId,
    userName: session.userName,
    role: session.role,
    consents: session.consents,
  };
}

export function checkToolAuthorization(params: {
  ctx: AuthContext;
  requiredScope: ToolPermissionScope;
  requiredConsentId?: string;
}): { allowed: boolean; reason?: string } {
  const scopes = ROLE_SCOPES[params.ctx.role];
  if (!scopes || !scopes.has(params.requiredScope)) {
    return {
      allowed: false,
      reason: `Role "${params.ctx.role}" does not have permission scope "${params.requiredScope}".`,
    };
  }

  if (params.requiredConsentId) {
    const consent = params.ctx.consents.find(
      (c) => c.consentId === params.requiredConsentId
    );
    if (!consent || Boolean(consent.revokedAt)) {
      return {
        allowed: false,
        reason: `Required consent "${params.requiredConsentId}" is inactive or withdrawn. Re-grant it in Settings.`,
      };
    }
  }

  return { allowed: true };
}

export function canAccessRecordOwner(ctx: AuthContext, ownerUserId: string): boolean {
  if (ctx.role === "platform_admin" || ctx.role === "platform_reviewer") {
    return false; // Admins never browse raw patient reports via chat tool
  }
  return ctx.userId === ownerUserId || (ownerUserId === "patient" && (ctx.role === "patient" || ctx.role === "caregiver"));
}
