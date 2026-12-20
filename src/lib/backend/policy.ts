import type { SessionState, UserRole } from "@/lib/types";
import { appendAuditEvent } from "./events";

/**
 * RBAC + ABAC Authorization Policy Gate (PRD Sections 4, 7.3, 16.1-16.2).
 * Evaluates tenant_id, acting_user_id, subject_patient_id, role, risk_tier,
 * consent status, and delegated scope before any sensitive read/write/tool call.
 */

export type RiskTier = "R0" | "R1" | "R2" | "R3" | "BLOCKED";

export interface PolicyEvaluationInput {
  session: SessionState;
  action: string;
  resource: string;
  riskTier: RiskTier;
  requiredConsentId?: string;
  requiredRoles?: UserRole[];
  requiredDelegateTask?: string;
  resourceTenantId?: string;
  actorTenantId?: string;
  requestId: string;
}

export interface PolicyDecision {
  allowed: boolean;
  code?: "FORBIDDEN" | "CONSENT_REQUIRED" | "STATE_CONFLICT";
  reason: string;
  requiresConfirmation: boolean;
}

export function evaluatePolicy(input: PolicyEvaluationInput): PolicyDecision {
  const { session, riskTier, requestId } = input;

  if (riskTier === "BLOCKED") {
    appendAuditEvent({
      actorId: session.userId,
      actorRole: session.role,
      action: input.action,
      resource: input.resource,
      outcome: "blocked",
      reason: "Blocked by safety & risk policy (R-tier BLOCKED).",
      requestId,
    });
    return {
      allowed: false,
      code: "FORBIDDEN",
      reason: "This action is blocked by NIROPATH safety policy.",
      requiresConfirmation: false,
    };
  }

  // Tenant isolation check (PRD 16.2 & AC-CORE-F-01)
  if (
    input.resourceTenantId &&
    input.actorTenantId &&
    input.resourceTenantId !== input.actorTenantId &&
    session.role !== "platform_admin"
  ) {
    appendAuditEvent({
      actorId: session.userId,
      actorRole: session.role,
      action: input.action,
      resource: input.resource,
      outcome: "denied",
      reason: `Cross-tenant isolation denied (${input.actorTenantId} != ${input.resourceTenantId}).`,
      requestId,
    });
    return {
      allowed: false,
      code: "FORBIDDEN",
      reason: "Cross-tenant access denied by isolation policy.",
      requiresConfirmation: false,
    };
  }

  // Role check
  if (input.requiredRoles && !input.requiredRoles.includes(session.role)) {
    appendAuditEvent({
      actorId: session.userId,
      actorRole: session.role,
      action: input.action,
      resource: input.resource,
      outcome: "denied",
      reason: `Role ${session.role} not permitted (requires ${input.requiredRoles.join("|")}).`,
      requestId,
    });
    return {
      allowed: false,
      code: "FORBIDDEN",
      reason: `Role '${session.role}' is not authorized for '${input.action}'.`,
      requiresConfirmation: false,
    };
  }

  // Caregiver delegation scope check
  if (session.role === "caregiver" && input.requiredDelegateTask) {
    const allowedTasks = session.actingOnBehalfOf?.permittedTasks ?? [];
    if (!allowedTasks.includes(input.requiredDelegateTask)) {
      appendAuditEvent({
        actorId: session.userId,
        actorRole: session.role,
        action: input.action,
        resource: input.resource,
        outcome: "denied",
        reason: `Delegated caregiver lacks scope '${input.requiredDelegateTask}'.`,
        requestId,
      });
      return {
        allowed: false,
        code: "FORBIDDEN",
        reason: `Delegated caregiver scope does not include '${input.requiredDelegateTask}'.`,
        requiresConfirmation: false,
      };
    }
  }

  // Consent ledger check
  if (input.requiredConsentId) {
    const consent = session.consents.find(
      (c) => c.consentId === input.requiredConsentId && !c.revokedAt
    );
    if (!consent) {
      appendAuditEvent({
        actorId: session.userId,
        actorRole: session.role,
        action: input.action,
        resource: input.resource,
        outcome: "denied",
        reason: `Missing or revoked consent '${input.requiredConsentId}'.`,
        requestId,
      });
      return {
        allowed: false,
        code: "CONSENT_REQUIRED",
        reason: `Active consent '${input.requiredConsentId}' is required before processing.`,
        requiresConfirmation: false,
      };
    }
  }

  return {
    allowed: true,
    reason: "Authorized by RBAC/ABAC policy gate.",
    requiresConfirmation: riskTier === "R2" || riskTier === "R3",
  };
}
