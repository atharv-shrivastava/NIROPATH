import { logPrivacyEvent } from "@/lib/intelligence/privacy";
import { findAgentTool } from "./tool-registry";
import { checkToolAuthorization, type AuthContext } from "./tool-permissions";

export interface ExecutedToolResult {
  toolName: string;
  ok: boolean;
  blocked?: boolean;
  error?: string;
  data: unknown;
  uiPayloadKey?: string;
  uiPayloadValue?: unknown;
  confirmationPreview?: {
    toolName: string;
    summary: string;
    payload: unknown;
  };
  uiAction?: {
    type: "navigate" | "set_theme" | "set_language" | "open_map";
    value: string;
  };
  durationMs: number;
}

const TOOL_TIMEOUT_MS = 12000;

export async function executeAgentTool(params: {
  toolName: string;
  args: Record<string, unknown>;
  ctx: AuthContext;
}): Promise<ExecutedToolResult> {
  const started = Date.now();
  const tool = findAgentTool(params.toolName);

  if (!tool) {
    return {
      toolName: params.toolName,
      ok: false,
      error: `Tool "${params.toolName}" is not registered in the NIROPATH Universal Tool Registry.`,
      data: { error: "UNKNOWN_TOOL" },
      durationMs: Date.now() - started,
    };
  }

  const auth = checkToolAuthorization({
    ctx: params.ctx,
    requiredScope: tool.requiredScope,
    requiredConsentId: tool.requiredConsentId,
  });

  if (!auth.allowed) {
    logPrivacyEvent({
      actorId: params.ctx.userId,
      actorRole: params.ctx.role,
      resource: tool.name,
      action: "denied",
      outcome: "blocked",
      note: auth.reason ?? "Unauthorized tool call blocked by server permission layer.",
    });
    return {
      toolName: tool.name,
      ok: false,
      blocked: true,
      error: auth.reason,
      data: { error: "PERMISSION_DENIED", reason: auth.reason },
      durationMs: Date.now() - started,
    };
  }

  try {
    const out = await Promise.race([
      tool.execute(params.args ?? {}, params.ctx),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`Tool ${tool.name} timed out after ${TOOL_TIMEOUT_MS}ms`)), TOOL_TIMEOUT_MS)
      ),
    ]);

    logPrivacyEvent({
      actorId: params.ctx.userId,
      actorRole: params.ctx.role,
      resource: tool.name,
      action: tool.riskTier === "R0" || tool.riskTier === "R1" ? "read" : "write",
      outcome: "allowed",
      note: `Executed tool ${tool.name} via Universal Agent (no raw PHI logged).`,
    });

    return {
      toolName: tool.name,
      ok: true,
      data: out.data,
      uiPayloadKey: out.uiPayloadKey,
      uiPayloadValue: out.uiPayloadValue,
      confirmationPreview: out.confirmationPreview,
      uiAction: out.uiAction,
      durationMs: Date.now() - started,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Tool execution failed.";
    return {
      toolName: tool.name,
      ok: false,
      error: message,
      data: { error: "TOOL_EXECUTION_ERROR", message },
      durationMs: Date.now() - started,
    };
  }
}
