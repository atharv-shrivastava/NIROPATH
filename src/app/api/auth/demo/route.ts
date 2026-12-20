import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  DEMO_AUTH_COOKIE,
  authenticateDemoCredentials,
  getDemoAccountById,
  toPublicDemoUser,
} from "@/lib/auth/demo-auth";
import { getStore } from "@/lib/store";

export async function GET() {
  const cookieStore = await cookies();
  const id = cookieStore.get(DEMO_AUTH_COOKIE)?.value;
  if (!id) {
    return NextResponse.json({ authenticated: false, user: null });
  }
  const account = getDemoAccountById(id);
  if (!account) {
    return NextResponse.json({ authenticated: false, user: null });
  }
  return NextResponse.json({
    authenticated: true,
    user: toPublicDemoUser(account),
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
      demoAccountId?: string;
    };

    let account = null;
    if (body.demoAccountId) {
      account = getDemoAccountById(body.demoAccountId) ?? null;
    } else if (body.email && body.password) {
      account = authenticateDemoCredentials(body.email, body.password);
    }

    if (!account) {
      return NextResponse.json(
        {
          authenticated: false,
          code: "INVALID_CREDENTIALS",
          message:
            "Incorrect email or password. Use one of the 7 fictional demo accounts listed below.",
        },
        { status: 401 }
      );
    }

    // Keep legacy session store aligned for existing modules (/api/admin, /api/assistant, etc.)
    const legacyStore = getStore();
    legacyStore.session.role = account.legacyRole;
    legacyStore.session.userId = account.id;
    legacyStore.session.userName = account.displayName;
    legacyStore.session.actingOnBehalfOf = undefined;

    const safeUser = toPublicDemoUser(account);
    const res = NextResponse.json({
      authenticated: true,
      user: safeUser,
      redirectTo: account.redirectTo,
      notice: "Authenticated with fictional demo credentials (not production security).",
    });

    res.cookies.set(DEMO_AUTH_COOKIE, account.id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json(
      {
        authenticated: false,
        code: "AUTH_ERROR",
        message: "Unable to process demo login right now.",
      },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const legacyStore = getStore();
  legacyStore.session.role = "patient";
  legacyStore.session.actingOnBehalfOf = undefined;

  const res = NextResponse.json({ authenticated: false, signedOut: true });
  res.cookies.delete(DEMO_AUTH_COOKIE);
  return res;
}
