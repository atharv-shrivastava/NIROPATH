import { NextResponse } from "next/server";
import { resolveAuthContextFromSession } from "@/lib/agent/tool-permissions";
import { revokeShareSession } from "@/lib/sharing/share-store";
import { getStore } from "@/lib/store";

export async function POST(
  _request: Request,
  context: { params: Promise<{ shareId: string }> }
) {
  const { shareId } = await context.params;
  const ctx = resolveAuthContextFromSession(getStore().session);
  const revoked = revokeShareSession(ctx.userId, shareId);
  if (!revoked) {
    return NextResponse.json(
      { code: "NOT_FOUND", message: "Sharing session not found or not owned by this patient." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }
  return NextResponse.json(
    { status: "revoked", session: revoked },
    { headers: { "Cache-Control": "no-store" } }
  );
}
