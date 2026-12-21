import { NextResponse } from "next/server";
import { executeAgentTool } from "@/lib/agent/tool-executor";
import { resolveAuthContextFromSession } from "@/lib/agent/tool-permissions";
import { getStore } from "@/lib/store";

/**
 * Trusted server-side tool execution bridge for Gemini Live function calling.
 * Browser forwards model-requested function calls here; RBAC, consent, timeout,
 * privacy audit logging (no raw PHI), and confirmation previews are enforced on
 * the backend before returning results to the Live WebSocket session.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      callId?: string;
      name?: string;
      args?: Record<string, unknown>;
    };

    const toolName = typeof body.name === "string" ? body.name.trim() : "";
    if (!toolName) {
      return NextResponse.json(
        {
          callId: body.callId,
          ok: false,
          error: "Tool name is required.",
          data: { error: "MISSING_TOOL_NAME" },
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const args =
      body.args && typeof body.args === "object" && !Array.isArray(body.args)
        ? body.args
        : {};

    const store = getStore();
    const authCtx = resolveAuthContextFromSession(store.session);

    const result = await executeAgentTool({
      toolName,
      args,
      ctx: authCtx,
    });

    const status = result.blocked ? 403 : result.ok ? 200 : 400;
    return NextResponse.json(
      {
        callId: body.callId ?? null,
        ...result,
      },
      { status, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: "Unable to execute NIROPATH tool right now.",
        data: { error: "TOOL_BRIDGE_ERROR" },
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
