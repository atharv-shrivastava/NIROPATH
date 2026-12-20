import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";

export async function GET() {
  const store = getStore();
  return NextResponse.json({
    providers: store.providers,
    documents: store.documents,
    featureFlags: store.featureFlags,
    auditLog: store.auditLog,
    consents: store.session.consents,
    analyticsCount: store.analytics.length,
  });
}

export async function PATCH(request: Request) {
  const store = getStore();
  const body = (await request.json()) as {
    action: "toggle_flag" | "verify_provider";
    flagKey?: keyof typeof store.featureFlags;
    providerId?: string;
    reason?: string;
  };

  if (store.session.role !== "platform_admin" && store.session.role !== "platform_reviewer") {
    return NextResponse.json(
      {
        code: "FORBIDDEN_ADMIN_ACTION",
        message: "Switch to Platform Admin or Reviewer role to perform privileged governance actions.",
        retriable: false,
        traceId: `tr_${Date.now()}`,
      },
      { status: 403 }
    );
  }

  if (!body.reason || body.reason.trim().length < 4) {
    return NextResponse.json(
      {
        code: "REASON_REQUIRED",
        message: "Privileged admin actions require an audit reason (min 4 characters).",
        retriable: false,
        traceId: `tr_${Date.now()}`,
      },
      { status: 400 }
    );
  }

  if (body.action === "toggle_flag" && body.flagKey) {
    store.featureFlags[body.flagKey] = !store.featureFlags[body.flagKey];
    store.auditLog.unshift({
      auditId: `aud-${Date.now().toString(36)}`,
      timestamp: new Date().toISOString(),
      actor: store.session.userName,
      action: `FEATURE_FLAG_TOGGLED:${body.flagKey}=${String(store.featureFlags[body.flagKey])}`,
      target: body.flagKey,
      reason: body.reason,
    });
  } else if (body.action === "verify_provider" && body.providerId) {
    const prov = store.providers.find((p) => p.providerId === body.providerId);
    if (prov) {
      prov.verificationStatus = "verified";
      prov.sourceUpdatedAt = new Date().toISOString();
      prov.provenance.verificationStatus = "verified";
      prov.provenance.retrievedAt = new Date().toISOString();
      store.auditLog.unshift({
        auditId: `aud-${Date.now().toString(36)}`,
        timestamp: new Date().toISOString(),
        actor: store.session.userName,
        action: "PROVIDER_VERIFIED",
        target: prov.providerId,
        reason: body.reason,
      });
    }
  }

  return NextResponse.json({
    featureFlags: store.featureFlags,
    auditLog: store.auditLog,
    providers: store.providers,
  });
}
