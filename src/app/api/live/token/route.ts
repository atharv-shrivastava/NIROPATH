import { NextResponse } from "next/server";
import { Modality, type FunctionDeclaration } from "@google/genai";
import {
  GeminiServiceError,
  buildLiveSystemInstruction,
  createGeminiLiveTokenClient,
  getGeminiServerConfig,
} from "@/lib/gemini/client";
import {
  checkToolAuthorization,
  resolveAuthContextFromSession,
} from "@/lib/agent/tool-permissions";
import { UNIVERSAL_AGENT_TOOLS } from "@/lib/agent/tool-registry";
import { getStore } from "@/lib/store";
import type { AppLanguage } from "@/lib/types";

const TOKEN_TTL_MS = 10 * 60 * 1000; // 10 minutes
const NEW_SESSION_TTL_MS = 2 * 60 * 1000; // 2 minutes to open WebSocket

function toLiveFunctionDeclarations(
  tools: typeof UNIVERSAL_AGENT_TOOLS
): FunctionDeclaration[] {
  return tools.map((t) => ({
    name: t.name,
    description: t.description,
    parametersJsonSchema: t.parameters,
  }));
}

/**
 * Issues a short-lived ephemeral auth token for browser Gemini Live WebSocket sessions.
 * SECURITY:
 * - Permanent GEMINI_API_KEY NEVER leaves the server.
 * - Uses ONLY Gemini Developer API (`vertexai: false`, `httpOptions: { apiVersion: "v1alpha" }`).
 * - Locks model, audio-only response modality + output/input transcription, voice,
 *   system instruction, and role-authorized tools directly on the ephemeral token.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      preferredLanguage?: AppLanguage;
    };

    const cfg = getGeminiServerConfig();
    if (!cfg.configured) {
      return NextResponse.json(
        {
          code: "GEMINI_API_KEY_MISSING",
          message:
            "Server GEMINI_API_KEY is not configured. Add a free Google AI Studio GEMINI_API_KEY to .env.local to enable Gemini Live voice & text.",
          retriable: false,
        },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    const store = getStore();
    const session = store.session;
    const authCtx = resolveAuthContextFromSession(session);
    const preferredLanguage: AppLanguage =
      body.preferredLanguage === "hi" ||
      body.preferredLanguage === "hinglish" ||
      body.preferredLanguage === "en"
        ? body.preferredLanguage
        : session.language;

    const authorizedTools = UNIVERSAL_AGENT_TOOLS.filter((tool) =>
      checkToolAuthorization({
        ctx: authCtx,
        requiredScope: tool.requiredScope,
      }).allowed
    );

    const functionDeclarations = toLiveFunctionDeclarations(authorizedTools);
    const systemInstruction = buildLiveSystemInstruction({
      preferredLanguage,
      userName: session.userName,
      role: session.role,
    });

    const now = Date.now();
    const expireTime = new Date(now + TOKEN_TTL_MS).toISOString();
    const newSessionExpireTime = new Date(now + NEW_SESSION_TTL_MS).toISOString();

    const client = createGeminiLiveTokenClient(cfg.apiKey);
    const authToken = await client.authTokens.create({
      config: {
        uses: 2,
        expireTime,
        newSessionExpireTime,
        liveConnectConstraints: {
          model: cfg.liveModel,
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: cfg.defaultVoice,
                },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction: {
              parts: [{ text: systemInstruction }],
            },
            tools: [{ functionDeclarations }],
          },
        },
      },
    });

    if (!authToken?.name) {
      return NextResponse.json(
        {
          code: "LIVE_TOKEN_EMPTY",
          message: "Gemini Developer API did not return an ephemeral Live session token.",
          retriable: true,
        },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        token: authToken.name,
        model: cfg.liveModel,
        voice: cfg.defaultVoice,
        apiVersion: "v1alpha",
        expiresAt: expireTime,
        newSessionExpiresAt: newSessionExpireTime,
        preferredLanguage,
        systemInstruction,
        functionDeclarations,
        allowedToolCount: authorizedTools.length,
        provider: "gemini-developer-api",
        vertexai: false,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err instanceof GeminiServiceError) {
      return NextResponse.json(
        {
          code: err.code,
          message: err.message,
          retriable: err.retriable,
        },
        { status: err.status, headers: { "Cache-Control": "no-store" } }
      );
    }

    const message = err instanceof Error ? err.message : "Failed to create Gemini Live token.";
    const status = /RESOURCE_EXHAUSTED|quota|429/i.test(message)
      ? 429
      : /API_KEY_INVALID|API key not valid|PERMISSION_DENIED|UNAUTHENTICATED|401|403/i.test(
          message
        )
      ? 401
      : 502;
    const code =
      status === 429
        ? "GEMINI_RATE_LIMIT"
        : status === 401
        ? "GEMINI_AUTH_ERROR"
        : "LIVE_TOKEN_ERROR";

    return NextResponse.json(
      {
        code,
        message:
          status === 429
            ? "Gemini Live free-tier rate limit or quota reached. Falling back cleanly."
            : status === 401
            ? "Gemini API key rejected for Live ephemeral tokens. Verify GEMINI_API_KEY in .env.local."
            : `Could not start Gemini Live session: ${message}`,
        retriable: status !== 401,
      },
      { status, headers: { "Cache-Control": "no-store" } }
    );
  }
}
