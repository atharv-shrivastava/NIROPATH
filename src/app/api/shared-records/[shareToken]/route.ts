import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getAuthorizedSharedHistory,
  getShareLandingMeta,
  SHARE_SESSION_COOKIE,
  verifySharePinAndIssueSession,
} from "@/lib/sharing/share-store";

const SECURITY_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function GET(
  request: Request,
  context: { params: Promise<{ shareToken: string }> }
) {
  const { shareToken } = await context.params;
  const url = new URL(request.url);

  if (url.searchParams.get("view") === "records") {
    const cookieStore = await cookies();
    const redeemed = cookieStore.get(SHARE_SESSION_COOKIE)?.value ?? "";
    const result = getAuthorizedSharedHistory({
      shareToken,
      redeemedSessionToken: redeemed,
    });
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error },
        { status: result.status ?? 401, headers: SECURITY_HEADERS }
      );
    }
    return NextResponse.json(
      { ok: true, ...result.data },
      { headers: SECURITY_HEADERS }
    );
  }

  // Landing metadata ONLY — ZERO patient name, diagnoses, or report contents!
  const meta = getShareLandingMeta(shareToken);
  return NextResponse.json(meta, {
    status: meta.valid ? 200 : meta.status === "not_found" ? 404 : 403,
    headers: SECURITY_HEADERS,
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ shareToken: string }> }
) {
  const { shareToken } = await context.params;
  const body = (await request.json().catch(() => ({}))) as {
    pin?: string;
    clinicianLabel?: string;
  };

  const pin = String(body.pin ?? "").trim();
  if (!/^\d{6}$/.test(pin)) {
    return NextResponse.json(
      { ok: false, error: "Enter the 6-digit access PIN provided by the patient." },
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  const verified = verifySharePinAndIssueSession({
    shareToken,
    pin,
    clinicianLabel: body.clinicianLabel,
  });

  if (!verified.ok || !verified.redeemedToken) {
    const status =
      verified.code === "NOT_FOUND"
        ? 404
        : verified.code === "LOCKED"
        ? 429
        : verified.code === "REVOKED" || verified.code === "EXPIRED"
        ? 403
        : 401;
    return NextResponse.json(verified, { status, headers: SECURITY_HEADERS });
  }

  const res = NextResponse.json(
    { ok: true, verified: true },
    { headers: SECURITY_HEADERS }
  );
  res.cookies.set(SHARE_SESSION_COOKIE, verified.redeemedToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 1800, // 30 minutes max
  });
  return res;
}
