import { describe, expect, it, vi } from "vitest";
import { runAssistantQuery } from "@/lib/assistant-engine";
import {
  buildSpeechStyleInstruction,
  buildSpeechTranscript,
  createGeminiClient,
  DEFAULT_GEMINI_CHAT_MODEL,
  DEFAULT_GEMINI_TTS_MODEL,
  DEFAULT_GEMINI_VOICE,
  detectMessageLanguage,
  ensurePlayableWavBuffer,
  GEMINI_INTERACTIONS_ENDPOINT,
  GeminiServiceError,
  generateMultilingualCompanionText,
  synthesizeSpeechWithGemini,
} from "@/lib/gemini/client";
import { TRANSLATIONS } from "@/lib/i18n";
import type { GoogleGenAI } from "@google/genai";

function makeFakeRiffWavBase64(): string {
  const buf = Buffer.alloc(48);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(40, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(24000, 24);
  buf.writeUInt32LE(48000, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(4, 40);
  return buf.toString("base64");
}

describe("Gemini Multilingual AI, Language Detection, i18n & Direct TTS", () => {
  it("detects per-message language accurately across Hindi, Hinglish, and English regardless of UI language", () => {
    expect(detectMessageLanguage("मुझे भोपाल में नजदीकी अस्पताल ढूंढना है।", "en")).toBe("hi");
    expect(detectMessageLanguage("Mujhe cataract surgery ka estimated cost batao.", "en")).toBe(
      "hinglish"
    );
    expect(detectMessageLanguage("Find affordable cardiology hospitals near me.", "hi")).toBe(
      "en"
    );
    expect(
      detectMessageLanguage("क्या आयुष्मान भारत योजना में यह इलाज कवर हो सकता है?", "en")
    ).toBe("hi");
  });

  it("prepares Hinglish speechTranscript with Devanagari Hindi phrasing while preserving medical & hospital terms", () => {
    const transcript = buildSpeechTranscript(
      "Mujhe cataract surgery ka ₹25,000 estimated cost batao.",
      "hinglish"
    );
    expect(transcript).toContain("cataract surgery");
    expect(transcript).toContain("25,000 rupees");
    expect(transcript).toContain("मुझे");
    expect(transcript).toContain("बताओ");
    expect(buildSpeechStyleInstruction("hi")).toContain("Indian Hindi");
  });

  it("preserves existing RIFF/WAVE headers cleanly without re-wrapping", () => {
    const wavBytes = Buffer.from(makeFakeRiffWavBase64(), "base64");
    const out = ensurePlayableWavBuffer(wavBytes, "audio/wav");
    expect(out.mimeType).toBe("audio/wav");
    expect(out.buffer.toString("ascii", 0, 4)).toBe("RIFF");
    expect(out.buffer.toString("ascii", 8, 12)).toBe("WAVE");
    expect(out.buffer.length).toBe(wavBytes.length);
  });

  it("calls Gemini v1beta Interactions API schema with gemini-3.8-flash-lite-tts and returns WAV bytes", async () => {
    const createMock = vi.fn().mockResolvedValue({
      output_audio: {
        data: makeFakeRiffWavBase64(),
        mime_type: "audio/wav",
      },
    });
    const fakeClient = {
      interactions: { create: createMock },
    } as unknown as GoogleGenAI;

    const result = await synthesizeSpeechWithGemini({
      text: "भोपाल के पास वास्तविक अस्पताल मिले हैं।",
      language: "hi",
      clientOverride: fakeClient,
    });

    expect(GEMINI_INTERACTIONS_ENDPOINT).toBe(
      "https://generativelanguage.googleapis.com/v1beta/interactions"
    );
    expect(result.modelUsed).toBe(DEFAULT_GEMINI_TTS_MODEL);
    expect(result.mimeType).toBe("audio/wav");
    expect(result.audioBuffer.toString("ascii", 0, 4)).toBe("RIFF");
    expect(createMock).toHaveBeenCalledTimes(1);
    const callArg = createMock.mock.calls[0][0] as Record<string, unknown>;
    expect(callArg.model).toBe("gemini-3.8-flash-lite-tts");
    expect(callArg.store).toBe(false);
    expect(callArg.response_format).toEqual({ type: "audio", mime_type: "audio/wav" });
    expect(callArg.generation_config).toEqual({
      speech_config: [{ voice: DEFAULT_GEMINI_VOICE, language: "hi-IN" }],
    });
  });

  it("configures Gemini Developer API client with vertexai:false and requires GEMINI_API_KEY", () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      expect(() => createGeminiClient()).toThrowError(GeminiServiceError);
      const client = createGeminiClient("fake-key-for-unit-test");
      expect(client).toBeDefined();
      expect((client as unknown as { vertexai?: boolean }).vertexai).toBe(false);
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it("calls gemini-4-hydrogen chat companion with low thinking and generous token cap", async () => {
    const createMock = vi.fn().mockResolvedValue({
      output_text: JSON.stringify({
        detectedLanguage: "hinglish",
        displayText: "Cataract surgery ka indicative estimate ₹22,000 – ₹38,000 hai.",
        speechText: "Cataract surgery का indicative estimate 22,000 से 38,000 रुपये है।",
      }),
    });
    const fakeClient = {
      interactions: { create: createMock },
    } as unknown as GoogleGenAI;

    const out = await generateMultilingualCompanionText({
      userQuery: "Mujhe cataract surgery ka estimated cost batao.",
      detectedLanguage: "hinglish",
      toolName: "estimate_cost",
      toolSummary: "Cataract range ₹22,000 – ₹38,000",
      factualDraft: "Cataract range ₹22,000 – ₹38,000",
      clientOverride: fakeClient,
    });

    expect(out?.modelUsed).toBe(DEFAULT_GEMINI_CHAT_MODEL);
    expect(out?.displayText).toContain("₹22,000");
    expect(out?.speechText).toContain("रुपये");
    const callArg = createMock.mock.calls[0][0] as Record<string, unknown>;
    expect(callArg.model).toBe("gemini-4-hydrogen");
    expect(callArg.generation_config).toEqual({
      thinking_level: "low",
      max_output_tokens: 2048,
    });
  });

  it("synthesizes English, Hindi, and Hinglish through the Interactions API schema with Kore voice", async () => {
    const createMock = vi.fn().mockResolvedValue({
      output_audio: {
        data: makeFakeRiffWavBase64(),
        mime_type: "audio/wav",
      },
    });
    const fakeClient = {
      interactions: { create: createMock },
    } as unknown as GoogleGenAI;

    for (const sample of [
      { lang: "en" as const, text: "Find affordable hospitals near me.", code: "en-IN" },
      { lang: "hi" as const, text: "भोपाल में नजदीकी अस्पताल।", code: "hi-IN" },
      { lang: "hinglish" as const, text: "Mujhe hospital batao.", code: "hi-IN" },
    ]) {
      const res = await synthesizeSpeechWithGemini({
        text: sample.text,
        language: sample.lang,
        clientOverride: fakeClient,
      });
      expect(res.voiceUsed).toBe("Kore");
      expect(res.mimeType).toBe("audio/wav");
      const lastCall = createMock.mock.calls.at(-1)?.[0] as {
        generation_config: { speech_config: Array<{ voice: string; language: string }> };
      };
      expect(lastCall.generation_config.speech_config[0]).toEqual({
        voice: "Kore",
        language: sample.code,
      });
    }
  });

  it("maps Gemini invalid API key and rate-limit errors cleanly without falling back to English", async () => {
    const authClient = {
      interactions: {
        create: vi.fn().mockRejectedValue(Object.assign(new Error("API_KEY_INVALID"), { status: 401 })),
      },
    } as unknown as GoogleGenAI;

    await expect(
      synthesizeSpeechWithGemini({
        text: "नमस्ते",
        language: "hi",
        clientOverride: authClient,
      })
    ).rejects.toMatchObject({
      code: "GEMINI_AUTH_ERROR",
      status: 401,
    } satisfies Partial<GeminiServiceError>);

    const rateClient = {
      interactions: {
        create: vi.fn().mockRejectedValue(Object.assign(new Error("RESOURCE_EXHAUSTED"), { status: 429 })),
      },
    } as unknown as GoogleGenAI;

    await expect(
      synthesizeSpeechWithGemini({
        text: "नमस्ते",
        language: "hi",
        clientOverride: rateClient,
      })
    ).rejects.toMatchObject({
      code: "GEMINI_RATE_LIMIT",
      status: 429,
    } satisfies Partial<GeminiServiceError>);
  });

  it("handles Hindi scheme question with official eligibility qualification and Hinglish cost estimate", () => {
    const schemeRes = runAssistantQuery({
      query: "क्या आयुष्मान भारत योजना में यह इलाज कवर हो सकता है?",
      preferredLanguage: "en",
    });
    expect(schemeRes.language).toBe("hi");
    expect(schemeRes.action.toolName).toBe("check_schemes");
    expect(schemeRes.text).toMatch(/सत्यापन|गारंटी/);

    const costRes = runAssistantQuery({
      query: "Mujhe cataract surgery ka estimated cost batao.",
      preferredLanguage: "en",
    });
    expect(costRes.language).toBe("hinglish");
    expect(costRes.action.toolName).toBe("estimate_cost");
    expect(costRes.text).toContain("₹");
  });

  it("provides full static translation dictionaries for English, Hindi, and Hinglish", () => {
    for (const lang of ["en", "hi", "hinglish"] as const) {
      const s = TRANSLATIONS[lang];
      expect(s.nav.links.home.length).toBeGreaterThan(0);
      expect(s.nav.links.healthmap.length).toBeGreaterThan(0);
      expect(s.pages.home.heroTitle.length).toBeGreaterThan(0);
      expect(s.pages.login.heading.length).toBeGreaterThan(0);
      expect(s.pages.settings.title.length).toBeGreaterThan(0);
      expect(s.pages.emergency.call108.length).toBeGreaterThan(0);
      expect(s.assistant.welcome.length).toBeGreaterThan(0);
    }
  });
});
