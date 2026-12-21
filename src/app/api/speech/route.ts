import { NextResponse } from "next/server";
import {
  GeminiServiceError,
  getGeminiServerConfig,
  synthesizeSpeechWithGemini,
} from "@/lib/gemini/client";
import type { AppLanguage } from "@/lib/types";

export async function GET() {
  const cfg = getGeminiServerConfig();
  return NextResponse.json(
    {
      configured: cfg.configured,
      provider: cfg.provider,
      vertexai: cfg.vertexai,
      endpoint: cfg.endpoint,
      ttsModel: cfg.ttsModel,
      chatModel: cfg.chatModel,
      defaultVoice: cfg.defaultVoice,
      apiVersion: cfg.apiVersion,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      text?: string;
      language?: AppLanguage;
      voice?: string;
      mood?: string;
      model?: string;
    };

    const text = body.text?.trim();
    if (!text) {
      return NextResponse.json(
        {
          code: "EMPTY_SPEECH_TEXT",
          message: "Speech transcript text is required.",
          retriable: false,
        },
        { status: 400 }
      );
    }

    const language: AppLanguage =
      body.language === "hi" || body.language === "hinglish" || body.language === "en"
        ? body.language
        : /[\u0900-\u097F]/.test(text)
        ? "hi"
        : "en";

    const result = await synthesizeSpeechWithGemini({
      text,
      language,
      voice: body.voice,
      mood: body.mood,
      modelOverride: body.model,
    });

    return new NextResponse(new Uint8Array(result.audioBuffer), {
      status: 200,
      headers: {
        "Content-Type": result.mimeType,
        "Content-Length": String(result.audioBuffer.byteLength),
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Gemini-TTS-Model": result.modelUsed,
        "X-Gemini-TTS-Voice": result.voiceUsed,
        "X-NIROPATH-Speech-Lang": language,
      },
    });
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

    return NextResponse.json(
      {
        code: "GEMINI_UPSTREAM_ERROR",
        message: "Unable to synthesize speech through Gemini Developer API right now.",
        retriable: true,
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
