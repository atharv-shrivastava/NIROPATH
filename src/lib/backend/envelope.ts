import { NextResponse } from "next/server";
import { randomUUID } from "crypto";

export type StandardErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "CONSENT_REQUIRED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "STATE_CONFLICT"
  | "INSUFFICIENT_DATA"
  | "RATE_LIMITED"
  | "DEPENDENCY_UNAVAILABLE";

export interface ApiV1Meta {
  request_id: string;
  api_version: "v1";
  generated_at: string;
  locale: string;
  idempotency_replayed?: boolean;
}

export interface ApiV1Envelope<T> {
  data: T;
  meta: ApiV1Meta;
  warnings: string[];
  errors: Array<{ code: StandardErrorCode; message: string; field?: string }>;
}

export function makeRequestId(): string {
  return `req_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

export function envelopeOk<T>(
  data: T,
  options?: {
    locale?: string;
    warnings?: string[];
    status?: number;
    requestId?: string;
    idempotencyReplayed?: boolean;
  }
) {
  const body: ApiV1Envelope<T> = {
    data,
    meta: {
      request_id: options?.requestId ?? makeRequestId(),
      api_version: "v1",
      generated_at: new Date().toISOString(),
      locale: options?.locale ?? "en-IN",
      ...(options?.idempotencyReplayed ? { idempotency_replayed: true } : {}),
    },
    warnings: options?.warnings ?? [],
    errors: [],
  };
  return NextResponse.json(body, { status: options?.status ?? 200 });
}

export function envelopeError(
  status: number,
  code: StandardErrorCode,
  message: string,
  options?: { locale?: string; warnings?: string[]; field?: string; requestId?: string }
) {
  const body: ApiV1Envelope<null> = {
    data: null,
    meta: {
      request_id: options?.requestId ?? makeRequestId(),
      api_version: "v1",
      generated_at: new Date().toISOString(),
      locale: options?.locale ?? "en-IN",
    },
    warnings: options?.warnings ?? [],
    errors: [{ code, message, ...(options?.field ? { field: options.field } : {}) }],
  };
  return NextResponse.json(body, { status });
}
