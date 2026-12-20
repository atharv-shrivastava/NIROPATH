import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import type { ApiErrorContract, AppLanguage, UserRole } from "@/lib/types";

function apiError(code: string, message: string, status = 400, retriable = false) {
  const payload: ApiErrorContract = {
    code,
    message,
    retriable,
    traceId: `tr_${Date.now().toString(36)}`,
  };
  return NextResponse.json(payload, { status });
}

export async function GET() {
  const store = getStore();
  const res = NextResponse.json({ session: store.session });
  res.cookies.set("niropath_session", store.session.sessionId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
  return res;
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as {
      role?: UserRole;
      language?: AppLanguage;
      spokenResponseMode?: "same_as_input" | "preferred_language" | "text_only";
      codeSwitchingEnabled?: boolean;
      sharedDeviceMode?: boolean;
      reducedMotionOverride?: boolean;
      highContrast?: boolean;
      orbit2DMode?: boolean;
      onboardingCompleted?: boolean;
      consentAction?: { type: "grant" | "revoke"; consentId: string };
      signOut?: boolean;
    };

    const store = getStore();

    if (body.signOut) {
      store.session.role = "patient";
      store.session.actingOnBehalfOf = undefined;
      store.session.onboardingCompleted = false;
      const res = NextResponse.json({ session: store.session, signedOut: true });
      res.cookies.delete("niropath_session");
      return res;
    }

    if (body.role) {
      store.session.role = body.role;
      if (body.role === "caregiver") {
        store.session.userId = "user-priya-02";
        store.session.userName = "Priya Sharma";
        store.session.actingOnBehalfOf = {
          patientId: "user-ramesh-01",
          patientName: "Ramesh Sharma",
          permittedTasks: [
            "view_estimates",
            "manage_appointments",
            "upload_records",
            "draft_clarifications",
          ],
        };
      } else if (body.role === "patient") {
        store.session.userId = "user-ramesh-01";
        store.session.userName = "Ramesh Sharma";
        store.session.actingOnBehalfOf = undefined;
      } else if (body.role === "provider_staff" || body.role === "provider_admin") {
        store.session.userId = "prov-staff-netra";
        store.session.userName = "Meera Deshmukh (NetraJyoti Desk)";
        store.session.actingOnBehalfOf = undefined;
      } else {
        store.session.userId = "admin-ananya";
        store.session.userName = "Ananya Joshi (Platform Governance)";
        store.session.actingOnBehalfOf = undefined;
      }
    }

    if (body.language) store.session.language = body.language;
    if (body.spokenResponseMode) store.session.spokenResponseMode = body.spokenResponseMode;
    if (typeof body.codeSwitchingEnabled === "boolean")
      store.session.codeSwitchingEnabled = body.codeSwitchingEnabled;
    if (typeof body.sharedDeviceMode === "boolean")
      store.session.sharedDeviceMode = body.sharedDeviceMode;
    if (typeof body.reducedMotionOverride === "boolean")
      store.session.reducedMotionOverride = body.reducedMotionOverride;
    if (typeof body.highContrast === "boolean")
      store.session.highContrast = body.highContrast;
    if (typeof body.orbit2DMode === "boolean")
      store.session.orbit2DMode = body.orbit2DMode;
    if (typeof body.onboardingCompleted === "boolean")
      store.session.onboardingCompleted = body.onboardingCompleted;

    if (body.consentAction) {
      const target = store.session.consents.find(
        (c) => c.consentId === body.consentAction?.consentId
      );
      if (!target) {
        return apiError("CONSENT_NOT_FOUND", "Consent receipt not found.", 404);
      }
      if (body.consentAction.type === "revoke") {
        target.revokedAt = new Date().toISOString();
      } else {
        target.revokedAt = undefined;
        target.grantedAt = new Date().toISOString();
      }
    }

    const res = NextResponse.json({ session: store.session });
    res.cookies.set("niropath_session", store.session.sessionId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
    return res;
  } catch {
    return apiError("INVALID_SESSION_PATCH", "Could not update session state.", 400, true);
  }
}
