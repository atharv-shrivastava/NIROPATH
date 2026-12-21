import {
  buildSpeechTranscript,
  createGeminiClient,
  detectMessageLanguage,
  getGeminiServerConfig,
} from "@/lib/gemini/client";
import { getStore } from "@/lib/store";
import { runAssistantQueryWithRealData, type AssistantResponsePayload } from "@/lib/assistant-engine";
import type {
  AppLanguage,
  CostEstimateCard,
  ProviderCard,
  ReconciliationReport,
} from "@/lib/types";
import { executeAgentTool } from "./tool-executor";
import {
  checkToolAuthorization,
  resolveAuthContextFromSession,
} from "./tool-permissions";
import {
  toGeminiFunctionTools,
  UNIVERSAL_AGENT_TOOLS,
} from "./tool-registry";

export interface ConversationMessageInput {
  speaker: "user" | "assistant";
  text: string;
}

export interface AgentUiAction {
  type: "navigate" | "set_theme" | "set_language" | "open_map";
  value: string;
}

export interface AgentOrchestratorResponse extends AssistantResponsePayload {
  engineUsed: "gemini_function_calling" | "fallback_deterministic";
  geminiModel?: string;
  uiActions: AgentUiAction[];
  executedTools: Array<{ name: string; ok: boolean; durationMs: number; blocked?: boolean }>;
  extraPayloads?: {
    reportSummary?: unknown;
    reportComparison?: unknown;
    carePathway?: unknown;
    shareSession?: unknown;
  };
}

const MAX_TOOL_ROUNDS = 5;

const SYSTEM_INSTRUCTION = [
  "You are NIROPATH, a warm, calm, medically responsible multilingual AI Healthcare Command Center in India.",
  "You have structured function-calling access to ALL NIROPATH modules the authenticated user is allowed to use:",
  "Discover Care / HealthMap, Cost Intelligence, Scheme Navigator, CareCost Guardian, Medical OCR & Report Summaries, Report Comparison, Care Pathway Options, Care Journey, Appointments, QR Temporary Medical History Sharing, Privacy/Consents, Trust/Claim Checks, and UI Navigation/Theme/Language actions.",
  "",
  "CRITICAL BEHAVIOR RULES:",
  "1. LANGUAGE: Respond naturally in the SAME language the user just used (Devanagari Hindi for Hindi, natural Roman Hinglish for Hinglish, English for English). Code-switch naturally when helpful. Never ask the user to manually switch language.",
  "2. CONTEXT: Track previously mentioned cities, specialties, budgets, selected hospitals, and uploaded reports across turns in the conversation history.",
  "3. TOOLS: Always call the relevant function tool(s) when real data, calculations, medical reports, comparisons, schemes, journeys, appointments, QR sharing, or UI actions are requested. Chain multiple tools when needed (e.g., search facilities -> estimate cost -> check schemes).",
  "4. SAFETY & HONESTY: Preserve real returned facts, INR numbers, distances, units, and caveats faithfully. NEVER fabricate prices, bed/doctor availability, hospital empanelment, diagnoses, prescriptions, or clinical outcomes. Never accuse providers of fraud.",
  "5. EMERGENCY: If the user describes life-threatening symptoms (chest pain, trouble breathing, stroke, fainting, severe bleeding), call search_emergency_facilities immediately and urge calling 108 / 112 first.",
  "6. AUTHORIZATION: Never bypass permission errors returned by tools. If a tool returns PERMISSION_DENIED, explain politely.",
  "7. CONCISENESS: Keep your final answer warm, clear, concise (2–5 short sentences), and easy to listen to when spoken aloud.",
].join("\n");

interface InteractionStepLike {
  type?: string;
  id?: string;
  name?: string;
  arguments?: Record<string, unknown>;
}

/**
 * Primary Gemini Developer API Agent Orchestrator using native Interactions API
 * multi-step function calling (`vertexai: false`, `httpOptions: { apiVersion: "v1beta" }`).
 */
export async function runUniversalAgentTurn(params: {
  query: string;
  preferredLanguage?: AppLanguage;
  conversationHistory?: ConversationMessageInput[];
  attachedDocumentId?: string;
  mapContext?: {
    lastFilters?: {
      specialty?: string;
      type?: string;
      maxPrice?: number;
      empanelledOnly?: boolean;
      emergencyOnly?: boolean;
    };
    lastProviderIds?: string[];
    userLocation?: { lat: number; lng: number } | null;
  };
}): Promise<AgentOrchestratorResponse> {
  const store = getStore();
  const ctx = resolveAuthContextFromSession(store.session);
  const cfg = getGeminiServerConfig();

  // If no Gemini API key is configured, honestly run deterministic fallback
  if (!cfg.configured) {
    const fallback = await runAssistantQueryWithRealData({
      query: params.query,
      preferredLanguage: params.preferredLanguage ?? store.session.language,
      attachedDocumentId: params.attachedDocumentId,
      mapContext: params.mapContext,
    });
    return {
      ...fallback,
      engineUsed: "fallback_deterministic",
      uiActions: [],
      executedTools: [{ name: fallback.action.toolName, ok: true, durationMs: 0 }],
    };
  }

  // Expose ONLY authorized tools for this server-side role
  const authorizedTools = UNIVERSAL_AGENT_TOOLS.filter(
    (t) => checkToolAuthorization({ ctx, requiredScope: t.requiredScope }).allowed
  );
  const geminiTools = toGeminiFunctionTools(authorizedTools);

  const client = createGeminiClient(cfg.apiKey);
  const recentHistory = (params.conversationHistory ?? []).slice(-10);
  const contextBlock = recentHistory
    .map((m) => `${m.speaker === "user" ? "User" : "Assistant"}: ${m.text}`)
    .join("\n");

  const initialPrompt = [
    contextBlock ? `Recent Conversation Context:\n${contextBlock}\n` : "",
    params.attachedDocumentId
      ? `User currently has attached document ID: ${params.attachedDocumentId}\n`
      : "",
    `Current User Message: ${params.query}`,
  ]
    .filter(Boolean)
    .join("\n");

  const uiActions: AgentUiAction[] = [];
  const executedTools: Array<{ name: string; ok: boolean; durationMs: number; blocked?: boolean }> = [];
  const extraPayloads: NonNullable<AgentOrchestratorResponse["extraPayloads"]> = {};
  let confirmationToolName = "";
  let confirmationSummary = "";
  let confirmationPayload: unknown;
  let lastProviders: ProviderCard[] | undefined;
  let lastCostEstimate: CostEstimateCard | undefined;
  let lastReconciliation: ReconciliationReport | undefined;

  try {
    let interaction = (await client.interactions.create({
      model: cfg.chatModel,
      store: true,
      system_instruction: SYSTEM_INSTRUCTION,
      input: initialPrompt,
      tools: geminiTools,
      generation_config: {
        thinking_level: "low",
        max_output_tokens: 2048,
      },
    })) as {
      id?: string;
      status?: string;
      output_text?: string | null;
      steps?: InteractionStepLike[];
    };

    for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
      const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
      const calls = steps.filter(
        (s): s is Required<Pick<InteractionStepLike, "id" | "name">> & InteractionStepLike =>
          s.type === "function_call" && Boolean(s.id) && Boolean(s.name)
      );

      if (calls.length === 0) break;

      const functionResults: Array<{
        type: "function_result";
        call_id: string;
        name: string;
        is_error?: boolean;
        result: string;
      }> = [];

      for (const call of calls) {
        const res = await executeAgentTool({
          toolName: call.name,
          args: (call.arguments ?? {}) as Record<string, unknown>,
          ctx,
        });

        executedTools.push({
          name: res.toolName,
          ok: res.ok,
          durationMs: res.durationMs,
          blocked: res.blocked,
        });

        if (res.uiAction) uiActions.push(res.uiAction);
        if (res.confirmationPreview) {
          confirmationToolName = res.confirmationPreview.toolName;
          confirmationSummary = res.confirmationPreview.summary;
          confirmationPayload = res.confirmationPreview.payload;
        }
        if (res.uiPayloadKey === "providers" && Array.isArray(res.uiPayloadValue)) {
          lastProviders = res.uiPayloadValue as ProviderCard[];
        }
        if (res.uiPayloadKey === "costEstimate") {
          lastCostEstimate = res.uiPayloadValue as CostEstimateCard;
        }
        if (res.uiPayloadKey === "reconciliation") {
          lastReconciliation = res.uiPayloadValue as ReconciliationReport;
        }
        if (res.uiPayloadKey === "reportSummary") extraPayloads.reportSummary = res.uiPayloadValue;
        if (res.uiPayloadKey === "reportComparison") extraPayloads.reportComparison = res.uiPayloadValue;
        if (res.uiPayloadKey === "carePathway") extraPayloads.carePathway = res.uiPayloadValue;
        if (res.uiPayloadKey === "shareSession") extraPayloads.shareSession = res.uiPayloadValue;

        functionResults.push({
          type: "function_result",
          call_id: call.id,
          name: call.name,
          is_error: !res.ok,
          result: JSON.stringify(res.data).slice(0, 12000),
        });
      }

      interaction = (await client.interactions.create({
        model: cfg.chatModel,
        store: true,
        previous_interaction_id: interaction.id,
        system_instruction: SYSTEM_INSTRUCTION,
        tools: geminiTools,
        input: functionResults,
        generation_config: {
          thinking_level: "low",
          max_output_tokens: 2048,
        },
      })) as typeof interaction;
    }

    const finalText = interaction.output_text?.trim();
    if (!finalText) {
      throw new Error("Gemini returned an empty final response.");
    }

    const inferredLang = detectMessageLanguage(
      finalText,
      detectMessageLanguage(params.query, params.preferredLanguage ?? store.session.language)
    );
    const speechText = buildSpeechTranscript(finalText, inferredLang);
    const isEmergency = executedTools.some((t) => t.name === "search_emergency_facilities");
    const hasBlocked = executedTools.some((t) => t.blocked);
    const hasFailed = executedTools.some((t) => !t.ok && !t.blocked);
    const needsConfirm = Boolean(confirmationToolName);

    const responseData: AssistantResponsePayload["data"] = {
      providers: lastProviders,
      showHealthMap: Boolean(lastProviders && lastProviders.length > 0),
      estimate: lastCostEstimate,
      reconciliation: lastReconciliation,
      planPreview:
        confirmationToolName === "create_care_plan"
          ? (confirmationPayload as NonNullable<AssistantResponsePayload["data"]>["planPreview"])
          : undefined,
      bookingDraft:
        confirmationToolName === "book_appointment"
          ? (confirmationPayload as NonNullable<AssistantResponsePayload["data"]>["bookingDraft"])
          : undefined,
      reminderDraft:
        confirmationToolName === "add_reminder"
          ? (confirmationPayload as NonNullable<AssistantResponsePayload["data"]>["reminderDraft"])
          : undefined,
    };

    return {
      replyId: `gem-${Date.now().toString(36)}`,
      language: inferredLang,
      detectedLanguage: inferredLang,
      aiModel: cfg.chatModel,
      responseType: isEmergency
        ? "emergency"
        : needsConfirm
        ? "action_confirmation"
        : lastReconciliation
        ? "reconciliation_result"
        : lastCostEstimate
        ? "estimate"
        : lastProviders
        ? "search_results"
        : "answer",
      text: finalText,
      displayText: finalText,
      speechText,
      captions: [finalText],
      emergencyDetected: isEmergency,
      companionMood: isEmergency ? "emergency" : needsConfirm ? "confirmation" : "explaining",
      highlightedModules:
        executedTools.length > 0 ? [executedTools[0].name.split("_")[0]] : [],
      action: {
        actionId: `act-${Date.now().toString(36)}`,
        toolName: confirmationToolName || executedTools[0]?.name || "gemini_conversation",
        summary:
          confirmationSummary ||
          (executedTools.length > 0
            ? `Executed ${executedTools.length} tool(s): ${executedTools.map((t) => t.name).join(", ")}`
            : `Gemini ${cfg.chatModel}`),
        status: needsConfirm ? "awaiting_confirmation" : hasBlocked ? "blocked" : hasFailed ? "failed" : "success",
        riskLevel: needsConfirm ? "external_consequential" : "read_only",
        permissionState: hasBlocked ? "denied" : needsConfirm ? "needs_confirmation" : "granted",
        confirmationRequired: needsConfirm,
      },
      data: responseData,
      engineUsed: "gemini_function_calling",
      geminiModel: cfg.chatModel,
      uiActions,
      executedTools,
      extraPayloads: Object.keys(extraPayloads).length > 0 ? extraPayloads : undefined,
    };
  } catch {
    const fallback = await runAssistantQueryWithRealData({
      query: params.query,
      preferredLanguage: params.preferredLanguage ?? store.session.language,
      attachedDocumentId: params.attachedDocumentId,
      mapContext: params.mapContext,
    });
    return {
      ...fallback,
      engineUsed: "fallback_deterministic",
      uiActions: [],
      executedTools: [{ name: fallback.action.toolName, ok: true, durationMs: 0 }],
    };
  }
}
