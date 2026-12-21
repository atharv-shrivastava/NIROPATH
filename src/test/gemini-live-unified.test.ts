import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  DEFAULT_GEMINI_LIVE_MODEL,
  buildLiveSystemInstruction,
  resolveSpokenResponsePolicy,
  shouldSpeakForInput,
} from "@/lib/gemini/client";
import {
  LIVE_OUTPUT_SAMPLE_RATE,
  decodePcm16Base64ToFloat32,
  encodeFloat32ToPcm16Base64,
  pcmFloat32ChunksToWavBlob,
  resampleFloat32,
} from "@/lib/gemini/live-client";
import { POST as liveTokenPost } from "@/app/api/live/token/route";
import { POST as liveToolPost } from "@/app/api/live/tool/route";
import { getStore } from "@/lib/store";

describe("Unified Spoken Responses Policy", () => {
  it("defaults legacy and empty modes to always speak (ON)", () => {
    expect(resolveSpokenResponsePolicy(undefined)).toBe("always");
    expect(resolveSpokenResponsePolicy(null)).toBe("always");
    expect(resolveSpokenResponsePolicy("same_as_input")).toBe("always");
    expect(resolveSpokenResponsePolicy("preferred_language")).toBe("always");
    expect(resolveSpokenResponsePolicy("always")).toBe("always");
  });

  it("speaks both typed and voiced messages when policy is always", () => {
    expect(shouldSpeakForInput({ mode: "always", inputKind: "text" })).toBe(true);
    expect(shouldSpeakForInput({ mode: "always", inputKind: "voice" })).toBe(true);
  });

  it("speaks only voice input when policy is voice_only", () => {
    expect(shouldSpeakForInput({ mode: "voice_only", inputKind: "text" })).toBe(false);
    expect(shouldSpeakForInput({ mode: "voice_only", inputKind: "voice" })).toBe(true);
  });

  it("suppresses speech when text_only, muted, or sharedDeviceMode is enabled", () => {
    expect(shouldSpeakForInput({ mode: "text_only", inputKind: "voice" })).toBe(false);
    expect(shouldSpeakForInput({ mode: "text_only", inputKind: "text" })).toBe(false);
    expect(shouldSpeakForInput({ mode: "always", inputKind: "text", isMuted: true })).toBe(false);
    expect(shouldSpeakForInput({ mode: "always", inputKind: "voice", sharedDeviceMode: true })).toBe(
      false
    );
  });
});

describe("Gemini Live PCM Audio & WAV Replay Helpers", () => {
  it("round-trips Float32 samples through 16-bit LE PCM base64", () => {
    const input = new Float32Array([0, 0.25, -0.25, 0.5, -0.5, 0.99]);
    const b64 = encodeFloat32ToPcm16Base64(input);
    const decoded = decodePcm16Base64ToFloat32(b64);

    expect(decoded.length).toBe(input.length);
    for (let i = 0; i < input.length; i += 1) {
      expect(Math.abs(decoded[i] - input[i])).toBeLessThan(0.001);
    }
  });

  it("resamples 48kHz mic audio down to 16kHz correctly", () => {
    const src = new Float32Array(480);
    for (let i = 0; i < src.length; i += 1) src[i] = Math.sin(i * 0.05);
    const out = resampleFloat32(src, 48000, 16000);
    expect(out.length).toBe(160);
  });

  it("wraps accumulated 24kHz PCM chunks into a valid RIFF WAVE blob for replay", async () => {
    const chunkA = new Float32Array([0, 0.1, 0.2, 0.1, 0]);
    const chunkB = new Float32Array([-0.1, -0.2, -0.1, 0]);
    const wav = pcmFloat32ChunksToWavBlob([chunkA, chunkB], LIVE_OUTPUT_SAMPLE_RATE);

    expect(wav.type).toBe("audio/wav");
    const bytes = new Uint8Array(await wav.arrayBuffer());
    const header = Buffer.from(bytes.subarray(0, 4)).toString("ascii");
    const format = Buffer.from(bytes.subarray(8, 12)).toString("ascii");
    expect(header).toBe("RIFF");
    expect(format).toBe("WAVE");
    expect(bytes.byteLength).toBe(44 + (chunkA.length + chunkB.length) * 2);
  });

  it("builds multilingual Live system instructions enforcing safety & tool grounding", () => {
    const prompt = buildLiveSystemInstruction({
      preferredLanguage: "hi",
      userName: "Ramesh Sharma",
      role: "patient",
    });
    expect(prompt).toContain("Hindi");
    expect(prompt).toContain("Hinglish");
    expect(prompt).toContain("English");
    expect(prompt).toContain("108 / 112");
    expect(prompt).toContain("Never invent hospital availability");
    expect(DEFAULT_GEMINI_LIVE_MODEL).toBe("gemini-3.8-live");
  });
});

describe("Gemini Live Token & Tool Bridge Routes", () => {
  const originalEnvKey = process.env.GEMINI_API_KEY;
  const originalRole = getStore().session.role;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    if (originalEnvKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalEnvKey;
    }
    getStore().session.role = originalRole;
  });

  it("returns 503 GEMINI_API_KEY_MISSING and never leaks secrets when key is unset", async () => {
    delete process.env.GEMINI_API_KEY;
    const req = new Request("http://localhost:3000/api/live/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferredLanguage: "hi" }),
    });
    const res = await liveTokenPost(req);
    expect(res.status).toBe(503);
    const json = (await res.json()) as { code?: string; token?: string };
    expect(json.code).toBe("GEMINI_API_KEY_MISSING");
    expect(json.token).toBeUndefined();
  });

  it("blocks unauthorized admin tool execution via /api/live/tool for patient role", async () => {
    getStore().session.role = "patient";
    const req = new Request("http://localhost:3000/api/live/tool", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        callId: "call-1",
        name: "get_admin_platform_overview",
        args: {},
      }),
    });
    const res = await liveToolPost(req);
    expect(res.status).toBe(403);
    const json = (await res.json()) as { ok: boolean; blocked?: boolean; callId?: string };
    expect(json.ok).toBe(false);
    expect(json.blocked).toBe(true);
    expect(json.callId).toBe("call-1");
  });

  it("rejects unregistered tool names in /api/live/tool", async () => {
    const req = new Request("http://localhost:3000/api/live/tool", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        callId: "call-2",
        name: "execute_arbitrary_sql",
        args: { query: "DROP TABLE patients" },
      }),
    });
    const res = await liveToolPost(req);
    expect(res.status).toBe(400);
    const json = (await res.json()) as { ok: boolean; error?: string };
    expect(json.ok).toBe(false);
    expect(json.error).toContain("not registered");
  });

  it("allows registered public tool execution and preserves callId", async () => {
    getStore().session.role = "patient";
    const req = new Request("http://localhost:3000/api/live/tool", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        callId: "call-3",
        name: "compare_providers",
        args: {},
      }),
    });
    const res = await liveToolPost(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { ok: boolean; callId?: string; toolName?: string };
    expect(json.ok).toBe(true);
    expect(json.callId).toBe("call-3");
    expect(json.toolName).toBe("compare_providers");
  });
});
