"use client";

import { GoogleGenAI, Modality, type FunctionDeclaration, type LiveServerMessage, type Session } from "@google/genai";
import type { AppLanguage } from "@/lib/types";

export const LIVE_INPUT_SAMPLE_RATE = 16000;
export const LIVE_OUTPUT_SAMPLE_RATE = 24000;

export interface LiveTokenResponse {
  token: string;
  model: string;
  voice: string;
  apiVersion: "v1alpha";
  expiresAt: string;
  newSessionExpiresAt: string;
  preferredLanguage: AppLanguage;
  systemInstruction: string;
  functionDeclarations: FunctionDeclaration[];
  allowedToolCount: number;
}

export interface LiveToolBridgeResult {
  callId?: string | null;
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
  durationMs?: number;
}

export interface LiveHistoryTurn {
  speaker: "user" | "assistant";
  text: string;
}

export interface LiveClientCallbacks {
  onConnectionState?: (state: "idle" | "connecting" | "connected" | "error" | "closed", detail?: string) => void;
  onInputTranscript?: (text: string, isFinal: boolean) => void;
  onOutputTranscript?: (deltaText: string, fullTurnText: string) => void;
  onSpeakingStart?: () => void;
  onSpeakingEnd?: () => void;
  onInterrupted?: () => void;
  onAudioProgress?: (info: { currentSec: number; totalSec: number; rms: number }) => void;
  onMicLevel?: (levelPercent: number) => void;
  onTurnComplete?: (finalOutputText: string) => void;
  onToolCallStarted?: (name: string) => void;
  onToolResult?: (result: LiveToolBridgeResult) => void;
  onError?: (message: string, code?: string) => void;
}

/** Decode base64 16-bit little-endian signed mono PCM into Web Audio Float32 [-1, 1]. */
export function decodePcm16Base64ToFloat32(base64: string): Float32Array {
  const binary =
    typeof atob === "function"
      ? atob(base64)
      : Buffer.from(base64, "base64").toString("binary");
  const byteLen = binary.length;
  const sampleCount = Math.floor(byteLen / 2);
  const out = new Float32Array(sampleCount);

  for (let i = 0; i < sampleCount; i += 1) {
    const lo = binary.charCodeAt(i * 2);
    const hi = binary.charCodeAt(i * 2 + 1);
    let sample = (hi << 8) | lo;
    if (sample >= 0x8000) sample -= 0x10000;
    out[i] = sample / 32768;
  }
  return out;
}

/** Encode Float32 [-1, 1] mono samples into base64 16-bit little-endian PCM. */
export function encodeFloat32ToPcm16Base64(samples: Float32Array): string {
  const buffer = new Uint8Array(samples.length * 2);
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const int16 = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
    const unsigned = int16 < 0 ? int16 + 0x10000 : int16;
    buffer[i * 2] = unsigned & 0xff;
    buffer[i * 2 + 1] = (unsigned >> 8) & 0xff;
  }

  if (typeof btoa === "function") {
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < buffer.length; i += chunk) {
      bin += String.fromCharCode(...buffer.subarray(i, i + chunk));
    }
    return btoa(bin);
  }
  return Buffer.from(buffer).toString("base64");
}

/** Linear resampler for browser mic audio (e.g. 48kHz -> 16kHz). */
export function resampleFloat32(
  input: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  if (fromRate === toRate || input.length === 0) return input;
  const ratio = fromRate / toRate;
  const outputLength = Math.max(1, Math.round(input.length / ratio));
  const out = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i += 1) {
    const srcPos = i * ratio;
    const idx = Math.floor(srcPos);
    const frac = srcPos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[Math.min(input.length - 1, idx + 1)] ?? s0;
    out[i] = s0 + (s1 - s0) * frac;
  }
  return out;
}

/** Wraps accumulated 24kHz Float32 PCM chunks into a standard WAV Blob for instant zero-cost replay. */
export function pcmFloat32ChunksToWavBlob(
  chunks: Float32Array[],
  sampleRate = LIVE_OUTPUT_SAMPLE_RATE
): Blob {
  const totalSamples = chunks.reduce((sum, c) => sum + c.length, 0);
  const dataByteLen = totalSamples * 2;
  const wav = new ArrayBuffer(44 + dataByteLen);
  const view = new DataView(wav);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataByteLen, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, dataByteLen, true);

  let offset = 44;
  for (const chunk of chunks) {
    for (let i = 0; i < chunk.length; i += 1) {
      const s = Math.max(-1, Math.min(1, chunk[i]));
      view.setInt16(offset, s < 0 ? s * 32768 : s * 32767, true);
      offset += 2;
    }
  }

  return new Blob([wav], { type: "audio/wav" });
}

export class GeminiLiveClient {
  private callbacks: LiveClientCallbacks;
  private session: Session | null = null;
  private connectPromise: Promise<Session> | null = null;
  private tokenMeta: LiveTokenResponse | null = null;
  private contextSeeded = false;

  // Output audio queue (24kHz PCM)
  private outCtx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private activeSources = new Set<AudioBufferSourceNode>();
  private nextStartTime = 0;
  private turnStartTime = 0;
  private turnScheduledSec = 0;
  private speakingActive = false;
  private isPaused = false;
  private isMuted = false;
  private playbackRate = 1;
  private currentTurnOutputText = "";
  private currentTurnAudioChunks: Float32Array[] = [];
  private lastTurnAudioChunks: Float32Array[] = [];
  private lastTurnOutputText = "";
  private rafProgressId: number | null = null;

  // Mic capture (16kHz PCM)
  private micStream: MediaStream | null = null;
  private micCtx: AudioContext | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micProcessor: ScriptProcessorNode | null = null;
  private micActive = false;

  // In-flight tool cancellation support
  private cancelledCallIds = new Set<string>();

  constructor(callbacks: LiveClientCallbacks) {
    this.callbacks = callbacks;
  }

  updateCallbacks(callbacks: Partial<LiveClientCallbacks>) {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  isConnected(): boolean {
    return this.session !== null;
  }

  isMicActive(): boolean {
    return this.micActive;
  }

  getLastTurnText(): string {
    return this.lastTurnOutputText;
  }

  getLastReplayWavBlob(): Blob | null {
    if (this.lastTurnAudioChunks.length === 0) return null;
    return pcmFloat32ChunksToWavBlob(this.lastTurnAudioChunks, LIVE_OUTPUT_SAMPLE_RATE);
  }

  setMuted(muted: boolean) {
    this.isMuted = muted;
    if (this.gainNode) {
      this.gainNode.gain.value = muted ? 0 : 1;
    }
  }

  setPlaybackRate(rate: number) {
    this.playbackRate = Math.max(0.75, Math.min(1.5, rate));
  }

  private ensureOutputAudioContext(): AudioContext {
    if (!this.outCtx || this.outCtx.state === "closed") {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.outCtx = new AudioCtxCtor({ sampleRate: LIVE_OUTPUT_SAMPLE_RATE });
      this.gainNode = this.outCtx.createGain();
      this.gainNode.gain.value = this.isMuted ? 0 : 1;
      this.analyser = this.outCtx.createAnalyser();
      this.analyser.fftSize = 512;
      this.gainNode.connect(this.analyser);
      this.analyser.connect(this.outCtx.destination);
    }
    if (this.outCtx.state === "suspended" && !this.isPaused) {
      void this.outCtx.resume().catch(() => {
        // Autoplay restriction handled gracefully
      });
    }
    return this.outCtx;
  }

  private startProgressLoop() {
    if (this.rafProgressId !== null || typeof window === "undefined") return;
    const sampleBuf = this.analyser ? new Uint8Array(this.analyser.fftSize) : null;

    const tick = () => {
      if (!this.speakingActive || !this.outCtx) {
        this.rafProgressId = null;
        return;
      }

      let rms = 0;
      if (this.analyser && sampleBuf && !this.isPaused && !this.isMuted) {
        this.analyser.getByteTimeDomainData(sampleBuf);
        let sumSq = 0;
        for (let i = 0; i < sampleBuf.length; i += 1) {
          const norm = (sampleBuf[i] - 128) / 128;
          sumSq += norm * norm;
        }
        rms = Math.sqrt(sumSq / sampleBuf.length);
      }

      const elapsed = Math.max(0, this.outCtx.currentTime - this.turnStartTime);
      const total = Math.max(0.1, this.turnScheduledSec);
      this.callbacks.onAudioProgress?.({
        currentSec: Math.min(total, elapsed),
        totalSec: total,
        rms,
      });

      this.rafProgressId = window.requestAnimationFrame(tick);
    };

    this.rafProgressId = window.requestAnimationFrame(tick);
  }

  private stopProgressLoop() {
    if (this.rafProgressId !== null && typeof window !== "undefined") {
      window.cancelAnimationFrame(this.rafProgressId);
      this.rafProgressId = null;
    }
  }

  private schedulePcmChunk(base64: string) {
    const ctx = this.ensureOutputAudioContext();
    const floats = decodePcm16Base64ToFloat32(base64);
    if (floats.length === 0) return;

    this.currentTurnAudioChunks.push(floats);

    const buffer = ctx.createBuffer(1, floats.length, LIVE_OUTPUT_SAMPLE_RATE);
    buffer.copyToChannel(new Float32Array(floats), 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = this.playbackRate;
    source.connect(this.gainNode ?? ctx.destination);

    const now = ctx.currentTime;
    if (!this.speakingActive || this.nextStartTime < now) {
      this.turnStartTime = now;
      this.nextStartTime = now + 0.02;
      this.turnScheduledSec = 0;
    }

    const startAt = this.nextStartTime;
    const chunkDuration = buffer.duration / this.playbackRate;
    this.nextStartTime = startAt + chunkDuration;
    this.turnScheduledSec += chunkDuration;

    if (!this.speakingActive) {
      this.speakingActive = true;
      this.callbacks.onSpeakingStart?.();
      this.startProgressLoop();
    }

    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0 && this.speakingActive && !this.isPaused) {
        this.speakingActive = false;
        this.stopProgressLoop();
        if (this.currentTurnAudioChunks.length > 0) {
          this.lastTurnAudioChunks = [...this.currentTurnAudioChunks];
        }
        this.callbacks.onAudioProgress?.({
          currentSec: this.turnScheduledSec,
          totalSec: this.turnScheduledSec,
          rms: 0,
        });
        this.callbacks.onSpeakingEnd?.();
      }
    };

    try {
      source.start(startAt);
    } catch {
      this.activeSources.delete(source);
    }
  }

  /** Clear queued audio buffers immediately (used on barge-in, Stop, or interruption). */
  clearAudioQueue(interrupted = false) {
    this.stopProgressLoop();
    for (const src of Array.from(this.activeSources)) {
      try {
        src.onended = null;
        src.stop();
      } catch {
        // ignore already-stopped sources
      }
      this.activeSources.delete(src);
    }
    this.nextStartTime = 0;
    this.turnScheduledSec = 0;
    if (this.speakingActive || interrupted) {
      this.speakingActive = false;
      this.isPaused = false;
      if (interrupted) {
        this.callbacks.onInterrupted?.();
      } else {
        this.callbacks.onSpeakingEnd?.();
      }
    }
  }

  async pausePlayback() {
    if (!this.outCtx || this.outCtx.state === "closed") return;
    this.isPaused = true;
    this.stopProgressLoop();
    await this.outCtx.suspend().catch(() => {});
  }

  async resumePlayback() {
    if (!this.outCtx || this.outCtx.state === "closed") return;
    this.isPaused = false;
    await this.outCtx.resume().catch(() => {});
    if (this.activeSources.size > 0) {
      this.speakingActive = true;
      this.startProgressLoop();
    }
  }

  async replayLast() {
    if (this.lastTurnAudioChunks.length === 0) return false;
    this.clearAudioQueue(false);
    const ctx = this.ensureOutputAudioContext();
    await ctx.resume().catch(() => {});
    this.currentTurnAudioChunks = [];
    for (const chunk of this.lastTurnAudioChunks) {
      const b64 = encodeFloat32ToPcm16Base64(chunk);
      this.schedulePcmChunk(b64);
    }
    return true;
  }

  private isTokenExpired(): boolean {
    if (!this.tokenMeta) return true;
    return Date.now() > Date.parse(this.tokenMeta.expiresAt) - 15_000;
  }

  async ensureConnected(
    preferredLanguage: AppLanguage,
    history?: LiveHistoryTurn[]
  ): Promise<Session> {
    if (this.session && !this.isTokenExpired()) {
      return this.session;
    }
    if (this.connectPromise) {
      return this.connectPromise;
    }

    this.connectPromise = (async () => {
      this.callbacks.onConnectionState?.("connecting");
      const tokenRes = await fetch("/api/live/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredLanguage }),
      });

      if (!tokenRes.ok) {
        const err = (await tokenRes.json().catch(() => null)) as {
          code?: string;
          message?: string;
        } | null;
        const message = err?.message || `Live token request failed (HTTP ${tokenRes.status}).`;
        this.callbacks.onConnectionState?.("error", message);
        this.callbacks.onError?.(message, err?.code);
        throw new Error(message);
      }

      const tokenData = (await tokenRes.json()) as LiveTokenResponse;
      this.tokenMeta = tokenData;
      this.contextSeeded = false;

      // Client uses ONLY the short-lived ephemeral token (v1alpha required for ephemeral authTokens)
      const ai = new GoogleGenAI({
        apiKey: tokenData.token,
        vertexai: false,
        httpOptions: { apiVersion: "v1alpha" },
      });

      const session = await ai.live.connect({
        model: tokenData.model,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: tokenData.voice,
              },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: {
            parts: [{ text: tokenData.systemInstruction }],
          },
          tools: [{ functionDeclarations: tokenData.functionDeclarations }],
        },
        callbacks: {
          onopen: () => {
            this.callbacks.onConnectionState?.("connected");
          },
          onmessage: (msg: LiveServerMessage) => {
            this.handleServerMessage(msg);
          },
          onerror: (ev: ErrorEvent) => {
            const msg = ev?.message || "Gemini Live WebSocket error.";
            this.callbacks.onConnectionState?.("error", msg);
            this.callbacks.onError?.(msg, "LIVE_WS_ERROR");
          },
          onclose: () => {
            this.session = null;
            this.connectPromise = null;
            this.stopMicStream(false);
            this.callbacks.onConnectionState?.("closed");
          },
        },
      });

      this.session = session;

      // Seed compact rolling conversation context once per fresh Live session
      if (history && history.length > 0 && !this.contextSeeded) {
        this.contextSeeded = true;
        try {
          session.sendClientContent({
            turns: history.slice(-8).map((h) => ({
              role: h.speaker === "user" ? "user" : "model",
              parts: [{ text: h.text }],
            })),
            turnComplete: false,
          });
        } catch {
          // non-fatal context seed error
        }
      }

      return session;
    })();

    try {
      return await this.connectPromise;
    } catch (err) {
      this.connectPromise = null;
      this.session = null;
      throw err;
    }
  }

  private handleServerMessage(msg: LiveServerMessage) {
    // 1. Handle tool call cancellation
    if (msg.toolCallCancellation?.ids) {
      for (const id of msg.toolCallCancellation.ids) {
        this.cancelledCallIds.add(id);
      }
    }

    // 2. Handle server content (audio chunks + transcriptions + interruption + turnComplete)
    const content = msg.serverContent;
    if (content) {
      if (content.interrupted === true) {
        this.clearAudioQueue(true);
      }

      if (content.interimInputTranscription?.text) {
        this.callbacks.onInputTranscript?.(content.interimInputTranscription.text, false);
      }
      if (content.inputTranscription?.text) {
        this.callbacks.onInputTranscript?.(content.inputTranscription.text, true);
      }

      if (content.outputTranscription?.text) {
        this.currentTurnOutputText += content.outputTranscription.text;
        this.callbacks.onOutputTranscript?.(
          content.outputTranscription.text,
          this.currentTurnOutputText
        );
      }

      // Process ALL parts in modelTurn so audio chunks are never dropped
      if (content.modelTurn?.parts) {
        for (const part of content.modelTurn.parts) {
          if (part.inlineData?.data) {
            this.schedulePcmChunk(part.inlineData.data);
          }
        }
      }

      if (content.turnComplete === true) {
        const finalized = this.currentTurnOutputText.trim();
        if (finalized) {
          this.lastTurnOutputText = finalized;
        }
        if (this.currentTurnAudioChunks.length > 0) {
          this.lastTurnAudioChunks = [...this.currentTurnAudioChunks];
        }
        this.callbacks.onTurnComplete?.(finalized);
        this.currentTurnOutputText = "";
        this.currentTurnAudioChunks = [];
      }
    }

    // 3. Handle GoAway signal (graceful refresh notice)
    if (msg.goAway) {
      this.callbacks.onConnectionState?.(
        "connected",
        `Live session refreshing soon (${msg.goAway.timeLeft ?? "shortly"}).`
      );
    }

    // 4. Handle native Gemini Live function calling through trusted backend bridge
    if (msg.toolCall?.functionCalls && msg.toolCall.functionCalls.length > 0) {
      void this.executeToolCalls(msg.toolCall.functionCalls);
    }
  }

  private async executeToolCalls(
    calls: Array<{ id?: string; name?: string; args?: Record<string, unknown> }>
  ) {
    const activeSession = this.session;
    if (!activeSession) return;

    const functionResponses: Array<{
      id?: string;
      name?: string;
      response: Record<string, unknown>;
    }> = [];

    for (const call of calls) {
      if (call.id && this.cancelledCallIds.has(call.id)) {
        this.cancelledCallIds.delete(call.id);
        continue;
      }
      const name = call.name || "";
      if (!name) continue;
      this.callbacks.onToolCallStarted?.(name);

      try {
        const res = await fetch("/api/live/tool", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            callId: call.id,
            name,
            args: call.args ?? {},
          }),
        });
        const payload = (await res.json()) as LiveToolBridgeResult;
        this.callbacks.onToolResult?.(payload);

        functionResponses.push({
          id: call.id,
          name,
          response: {
            ok: payload.ok,
            blocked: Boolean(payload.blocked),
            error: payload.error ?? null,
            result: payload.data,
            confirmationRequired: Boolean(payload.confirmationPreview),
          },
        });
      } catch {
        functionResponses.push({
          id: call.id,
          name,
          response: {
            ok: false,
            error: "Failed to reach NIROPATH backend tool executor.",
          },
        });
      }
    }

    if (functionResponses.length > 0 && this.session) {
      try {
        this.session.sendToolResponse({ functionResponses });
      } catch {
        // Session may have closed while tool executed
      }
    }
  }

  /** Sends a typed message into Gemini Live so it responds with BOTH native audio AND output transcript. */
  async sendText(
    text: string,
    preferredLanguage: AppLanguage,
    history?: LiveHistoryTurn[]
  ): Promise<void> {
    const trimmed = text.trim();
    if (!trimmed) return;
    this.ensureOutputAudioContext();
    this.clearAudioQueue(false);
    this.currentTurnOutputText = "";
    this.currentTurnAudioChunks = [];

    const session = await this.ensureConnected(preferredLanguage, history);
    session.sendRealtimeInput({ text: trimmed });
  }

  /** Starts 16kHz PCM mono microphone streaming with native server VAD & barge-in. */
  async startMicStream(
    preferredLanguage: AppLanguage,
    history?: LiveHistoryTurn[]
  ): Promise<void> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("Microphone streaming is unavailable in this browser.");
    }
    this.ensureOutputAudioContext();
    const session = await this.ensureConnected(preferredLanguage, history);

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });
    this.micStream = stream;

    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const micCtx = new AudioCtxCtor();
    this.micCtx = micCtx;
    const source = micCtx.createMediaStreamSource(stream);
    this.micSource = source;
    const processor = micCtx.createScriptProcessor(4096, 1, 1);
    this.micProcessor = processor;

    processor.onaudioprocess = (event) => {
      if (!this.micActive || !this.session) return;
      const inputData = event.inputBuffer.getChannelData(0);

      // Compute mic RMS level for UI meter
      let sumSq = 0;
      for (let i = 0; i < inputData.length; i += 1) {
        sumSq += inputData[i] * inputData[i];
      }
      const rms = Math.sqrt(sumSq / Math.max(1, inputData.length));
      this.callbacks.onMicLevel?.(Math.min(100, Math.round(rms * 280)));

      const resampled = resampleFloat32(inputData, micCtx.sampleRate, LIVE_INPUT_SAMPLE_RATE);
      const base64Pcm = encodeFloat32ToPcm16Base64(resampled);
      try {
        session.sendRealtimeInput({
          audio: {
            data: base64Pcm,
            mimeType: `audio/pcm;rate=${LIVE_INPUT_SAMPLE_RATE}`,
          },
        });
      } catch {
        // Ignore transient write errors while closing
      }
    };

    source.connect(processor);
    processor.connect(micCtx.destination);
    this.micActive = true;
  }

  /** Stops mic streaming and notifies Gemini Live via Hybrid VAD `audioStreamEnd`. */
  stopMicStream(sendEndSignal = true) {
    if (!this.micActive && !this.micStream) return;
    this.micActive = false;
    this.callbacks.onMicLevel?.(0);

    try {
      this.micProcessor?.disconnect();
      this.micSource?.disconnect();
    } catch {
      // ignore
    }
    if (this.micStream) {
      for (const track of this.micStream.getTracks()) {
        track.stop();
      }
    }
    if (this.micCtx && this.micCtx.state !== "closed") {
      void this.micCtx.close().catch(() => {});
    }
    this.micProcessor = null;
    this.micSource = null;
    this.micStream = null;
    this.micCtx = null;

    if (sendEndSignal && this.session) {
      try {
        this.session.sendRealtimeInput({ audioStreamEnd: true });
      } catch {
        // ignore
      }
    }
  }

  disconnect() {
    this.stopMicStream(false);
    this.clearAudioQueue(false);
    try {
      this.session?.close();
    } catch {
      // ignore
    }
    this.session = null;
    this.connectPromise = null;
    this.tokenMeta = null;
    if (this.outCtx && this.outCtx.state !== "closed") {
      void this.outCtx.close().catch(() => {});
    }
    this.outCtx = null;
    this.gainNode = null;
    this.analyser = null;
  }
}
