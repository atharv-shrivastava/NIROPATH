import { createHash, randomUUID } from "crypto";

/**
 * Outbox events, tamper-evident hash-chained audit ledger, PII redaction,
 * and idempotency key store (PRD Sections 5.2, 16.2, 17.1, 19).
 */

export type OutboxEventType =
  | "document.uploaded"
  | "document.extraction.completed"
  | "cost.model.prediction.completed"
  | "scheme.source.updated"
  | "careplan.activity.due"
  | "guardian.reconciliation.completed"
  | "guardian.provider.response.received"
  | "assistant.tool.completed"
  | "voice.transcript.finalized"
  | "voice.tts.chunk.ready"
  | "consent.revoked"
  | "provider.tariff.changed"
  | "audit.export.requested";

export interface OutboxEventRecord {
  event_id: string;
  event_type: OutboxEventType;
  correlation_id: string;
  emitted_at: string;
  status: "pending" | "dispatched" | "dead_letter";
  attempts: number;
  payload_summary: Record<string, string | number | boolean>;
}

export interface HashChainedAuditEvent {
  audit_id: string;
  timestamp: string;
  actor_id: string;
  actor_role: string;
  action: string;
  resource: string;
  outcome: "allowed" | "denied" | "executed" | "blocked";
  reason: string;
  request_id: string;
  prev_hash: string;
  entry_hash: string;
}

const SENSITIVE_KEY_PATTERN = /(password|token|secret|aadhaar|pan|raw_?audio|raw_?text|card_?number|upi)/i;

export function redactSensitiveMetadata(
  input: Record<string, unknown>
): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(input)) {
    if (SENSITIVE_KEY_PATTERN.test(k)) {
      out[k] = "[REDACTED]";
    } else if (typeof v === "string") {
      out[k] = v.length > 120 ? `${v.slice(0, 117)}...` : v;
    } else if (typeof v === "number" || typeof v === "boolean") {
      out[k] = v;
    } else {
      out[k] = "[OBJECT]";
    }
  }
  return out;
}

function sha256(data: string): string {
  return createHash("sha256").update(data).digest("hex");
}

interface BackendLedgerState {
  outbox: OutboxEventRecord[];
  auditChain: HashChainedAuditEvent[];
  idempotencyCache: Map<string, { response: unknown; storedAt: string }>;
  confirmationTokens: Map<
    string,
    {
      token: string;
      toolName: string;
      actingUserId: string;
      payloadHash: string;
      payload: unknown;
      expiresAt: number;
      used: boolean;
    }
  >;
}

declare global {
  var __niropathBackendLedger: BackendLedgerState | undefined;
}

export function getLedger(): BackendLedgerState {
  if (!globalThis.__niropathBackendLedger) {
    const genesisHash = sha256("NIROPATH_GENESIS_AUDIT_V2");
    globalThis.__niropathBackendLedger = {
      outbox: [],
      auditChain: [
        {
          audit_id: "aud_genesis",
          timestamp: "2026-12-20T00:00:00.000Z",
          actor_id: "system",
          actor_role: "platform_admin",
          action: "LEDGER_INITIALIZED",
          resource: "audit_events",
          outcome: "executed",
          reason: "Initial genesis anchor for tamper-evident audit chain.",
          request_id: "req_genesis",
          prev_hash: "0".repeat(64),
          entry_hash: genesisHash,
        },
      ],
      idempotencyCache: new Map(),
      confirmationTokens: new Map(),
    };
  }
  return globalThis.__niropathBackendLedger;
}

export function appendAuditEvent(params: {
  actorId: string;
  actorRole: string;
  action: string;
  resource: string;
  outcome: HashChainedAuditEvent["outcome"];
  reason: string;
  requestId: string;
}): HashChainedAuditEvent {
  const ledger = getLedger();
  const prev = ledger.auditChain[ledger.auditChain.length - 1];
  const prevHash = prev?.entry_hash ?? "0".repeat(64);
  const timestamp = new Date().toISOString();
  const auditId = `aud_${randomUUID().slice(0, 12)}`;
  const entryHash = sha256(
    `${prevHash}|${auditId}|${timestamp}|${params.actorId}|${params.action}|${params.resource}|${params.outcome}|${params.reason}`
  );
  const record: HashChainedAuditEvent = {
    audit_id: auditId,
    timestamp,
    actor_id: params.actorId,
    actor_role: params.actorRole,
    action: params.action,
    resource: params.resource,
    outcome: params.outcome,
    reason: params.reason,
    request_id: params.requestId,
    prev_hash: prevHash,
    entry_hash: entryHash,
  };
  ledger.auditChain.push(record);
  return record;
}

export function verifyAuditChainIntegrity(): { valid: boolean; brokenAt?: string; count: number } {
  const chain = getLedger().auditChain;
  for (let i = 1; i < chain.length; i += 1) {
    const prev = chain[i - 1];
    const cur = chain[i];
    if (cur.prev_hash !== prev.entry_hash) {
      return { valid: false, brokenAt: cur.audit_id, count: chain.length };
    }
    const recomputed = sha256(
      `${cur.prev_hash}|${cur.audit_id}|${cur.timestamp}|${cur.actor_id}|${cur.action}|${cur.resource}|${cur.outcome}|${cur.reason}`
    );
    if (cur.entry_hash !== recomputed) {
      return { valid: false, brokenAt: cur.audit_id, count: chain.length };
    }
  }
  return { valid: true, count: chain.length };
}

export function emitOutboxEvent(params: {
  type: OutboxEventType;
  correlationId: string;
  payload: Record<string, unknown>;
}): OutboxEventRecord {
  const ledger = getLedger();
  const record: OutboxEventRecord = {
    event_id: `evt_${randomUUID().slice(0, 12)}`,
    event_type: params.type,
    correlation_id: params.correlationId,
    emitted_at: new Date().toISOString(),
    status: "dispatched",
    attempts: 1,
    payload_summary: redactSensitiveMetadata(params.payload),
  };
  ledger.outbox.unshift(record);
  return record;
}

export function getIdempotent<T>(key: string | null): T | null {
  if (!key) return null;
  const hit = getLedger().idempotencyCache.get(key);
  return hit ? (hit.response as T) : null;
}

export function setIdempotent(key: string | null, response: unknown): void {
  if (!key) return;
  getLedger().idempotencyCache.set(key, {
    response,
    storedAt: new Date().toISOString(),
  });
}

export function hashPayload(payload: unknown): string {
  return sha256(JSON.stringify(payload ?? {}));
}

export function issueConfirmationToken(params: {
  toolName: string;
  actingUserId: string;
  payload: unknown;
  ttlMs?: number;
}): string {
  const token = `cfm_${randomUUID().replace(/-/g, "").slice(0, 20)}`;
  getLedger().confirmationTokens.set(token, {
    token,
    toolName: params.toolName,
    actingUserId: params.actingUserId,
    payloadHash: hashPayload(params.payload),
    payload: params.payload,
    expiresAt: Date.now() + (params.ttlMs ?? 5 * 60 * 1000),
    used: false,
  });
  return token;
}

export function consumeConfirmationToken(params: {
  token: string;
  actingUserId: string;
}): { ok: true; toolName: string; payload: unknown } | { ok: false; reason: string } {
  const record = getLedger().confirmationTokens.get(params.token);
  if (!record) return { ok: false, reason: "Confirmation token not found." };
  if (record.used) return { ok: false, reason: "Confirmation token already consumed." };
  if (Date.now() > record.expiresAt) return { ok: false, reason: "Confirmation token expired." };
  if (record.actingUserId !== params.actingUserId) {
    return { ok: false, reason: "Confirmation token belongs to a different acting user." };
  }
  record.used = true;
  return { ok: true, toolName: record.toolName, payload: record.payload };
}
