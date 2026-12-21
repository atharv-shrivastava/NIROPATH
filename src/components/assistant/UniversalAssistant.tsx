"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  MapPin,
  Mic,
  MicOff,
  Navigation,
  Orbit,
  Paperclip,
  Pause,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { setAppTheme } from "@/lib/theme";
import { useSession } from "@/components/providers/SessionProvider";
import { trackEvent } from "@/lib/analytics-client";
import type {
  AssistantResponsePayload,
  HealthMapFilterState,
  HealthMapRouteInfo,
} from "@/lib/assistant-engine";
import { formatINR } from "@/lib/format";
import { getStrings } from "@/lib/i18n";
import type { AppLanguage, ProviderCard } from "@/lib/types";
import {
  detectMessageLanguage,
  resolveSpokenResponsePolicy,
  shouldSpeakForInput,
} from "@/lib/gemini/client";
import {
  GeminiLiveClient,
  type LiveToolBridgeResult,
} from "@/lib/gemini/live-client";
import { wordToVisemes, type VisemeId } from "@/lib/visemes";
import { HealthMapView } from "@/components/healthmap/HealthMapView";
import { AmountDisplay, ErrorBanner, StatusChip } from "@/components/ui/Primitives";
import { RobotCompanionAvatar, type AvatarState } from "./RobotCompanionAvatar";

interface ChatTurn {
  id: string;
  speaker: "user" | "assistant";
  timestamp: string;
  language: AppLanguage;
  text: string;
  speechText?: string;
  mood?: string;
  isLive?: boolean;
  streaming?: boolean;
  liveToolName?: string;
  liveConfirmation?: {
    toolName: string;
    summary: string;
    payload: unknown;
  };
  response?: AssistantResponsePayload;
  receipt?: { objectId: string; message: string; deepLink?: string };
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function makeTurnId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function createUserTurn(language: AppLanguage, text: string): ChatTurn {
  return {
    id: makeTurnId("user"),
    speaker: "user",
    timestamp: new Date().toISOString(),
    language,
    text,
  };
}

const MAX_AUDIO_CACHE = 12;
/** Automatic silence delay before finalizing & submitting a continuous voice transcript. */
export const VOICE_AUTO_SEND_DELAY_MS = 2000;

export function UniversalAssistant({
  variant = "page",
  onClose,
}: {
  variant?: "page" | "drawer";
  onClose?: () => void;
}) {
  const router = useRouter();
  const {
    session,
    prefersReducedMotion,
    setHighlightedModules,
    setActiveAiOperation,
    updateSession,
  } = useSession();

  const lang = session?.language ?? "en";
  const strings = getStrings(lang);

  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      id: "welcome-1",
      speaker: "assistant",
      timestamp: "2026-12-20T09:00:00+05:30",
      language: lang,
      text: strings.assistant.welcome,
    },
  ]);

  const [inputText, setInputText] = useState("");
  const [attachedDocId, setAttachedDocId] = useState<string | undefined>("doc-lab-01");
  const [busy, setBusy] = useState(false);
  const [toolStatus, setToolStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [voiceLang, setVoiceLang] = useState<"auto" | AppLanguage>("auto");
  const [listening, setListening] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [draftTranscript, setDraftTranscript] = useState("");
  const [avatarState, setAvatarState] = useState<AvatarState>("idle");
  const [avatarCollapsed, setAvatarCollapsed] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechLoading, setSpeechLoading] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);
  const [activeCaption, setActiveCaption] = useState<string>("");
  const [targetViseme, setTargetViseme] = useState<VisemeId>("neutral");
  const [activeToken, setActiveToken] = useState<string>("—");

  // HealthMap conversation context & expand-to-fullscreen state
  const [lastMapFilters, setLastMapFilters] = useState<HealthMapFilterState | undefined>(undefined);
  const [lastMapProviderIds, setLastMapProviderIds] = useState<string[]>([]);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationStatus, setLocationStatus] = useState<"idle" | "locating" | "granted" | "denied">("idle");
  const [expandedMap, setExpandedMap] = useState<{
    providers: ProviderCard[];
    selectedId?: string;
    routeInfo?: HealthMapRouteInfo;
    title: string;
  } | null>(null);
  const [selectedMapProviderId, setSelectedMapProviderId] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const levelTimerRef = useRef<number | null>(null);
  const autoSendTimerRef = useRef<number | null>(null);
  const autoSendCountdownRef = useRef<number | null>(null);
  const latestTranscriptRef = useRef<string>("");
  const lastAutoSubmittedRef = useRef<string>("");
  const [autoSendSecLeft, setAutoSendSecLeft] = useState<number | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafSyncRef = useRef<number | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const audioCacheRef = useRef<Map<string, Blob>>(new Map());
  const liveClientRef = useRef<GeminiLiveClient | null>(null);
  const liveActiveTurnIdRef = useRef<string | null>(null);
  const liveUserTurnIdRef = useRef<string | null>(null);
  const liveOutputBufferRef = useRef<string>("");
  const liveLastUserLangRef = useRef<AppLanguage>(lang);
  const [liveStatus, setLiveStatus] = useState<"idle" | "connecting" | "connected" | "fallback" | "error">("idle");
  const [liveMicActive, setLiveMicActive] = useState(false);
  const liveMicActiveRef = useRef(false);
  const [audioProgress, setAudioProgress] = useState<{ currentSec: number; totalSec: number }>({
    currentSec: 0,
    totalSec: 0,
  });
  const spokenPolicy = resolveSpokenResponsePolicy(session?.spokenResponseMode);

  const lastSpokenRef = useRef<{
    displayText: string;
    speechText: string;
    language: AppLanguage;
    mood?: string;
    source?: "live" | "tts";
  } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const applyLiveToolResult = (res: LiveToolBridgeResult) => {
    const targetTurnId = liveActiveTurnIdRef.current;
    if (res.uiAction) {
      if (res.uiAction.type === "set_theme" && (res.uiAction.value === "dark" || res.uiAction.value === "light")) {
        setAppTheme(res.uiAction.value);
      } else if (
        res.uiAction.type === "set_language" &&
        (res.uiAction.value === "en" || res.uiAction.value === "hi" || res.uiAction.value === "hinglish")
      ) {
        void updateSession({ language: res.uiAction.value });
      } else if (res.uiAction.type === "navigate" && res.uiAction.value.startsWith("/")) {
        router.push(res.uiAction.value);
      }
    }

    if (res.uiPayloadKey === "providers" && Array.isArray(res.uiPayloadValue)) {
      const providers = res.uiPayloadValue as ProviderCard[];
      setLastMapProviderIds(providers.map((p) => p.providerId));
      if (providers[0]) setSelectedMapProviderId(providers[0].providerId);
      setTurns((prev) =>
        prev.map((t) =>
          t.id === targetTurnId
            ? {
                ...t,
                liveToolName: res.toolName,
                response: {
                  replyId: t.id,
                  language: t.language,
                  responseType: "search_results",
                  text: t.text,
                  captions: t.text ? [t.text] : [],
                  highlightedModules: ["discover"],
                  action: {
                    actionId: res.callId || `live-${Date.now()}`,
                    toolName: res.toolName,
                    summary: `${providers.length} healthcare facilities found`,
                    status: res.ok ? "success" : "failed",
                    riskLevel: "read_only",
                    permissionState: res.blocked ? "denied" : "granted",
                    confirmationRequired: false,
                    dataDisclosure: "Public directory lookup",
                    irreversibleEffects: "None",
                  },
                  data: {
                    providers,
                    showHealthMap: true,
                  },
                },
              }
            : t
        )
      );
      setExpandedMap((prev) =>
        prev
          ? {
              providers,
              selectedId: providers[0]?.providerId,
              title: `${providers.length} healthcare facilities found`,
            }
          : null
      );
    }

    if (res.confirmationPreview && targetTurnId) {
      setAvatarState("confirmation");
      setTurns((prev) =>
        prev.map((t) =>
          t.id === targetTurnId
            ? {
                ...t,
                liveToolName: res.toolName,
                liveConfirmation: res.confirmationPreview,
              }
            : t
        )
      );
    } else if (targetTurnId) {
      setTurns((prev) =>
        prev.map((t) => (t.id === targetTurnId ? { ...t, liveToolName: res.toolName } : t))
      );
    }

    setToolStatus(null);
    void trackEvent({
      name: res.ok ? "ai_tool_completed" : "ai_tool_failed",
      route: "/assistant",
      role: session?.role,
      meta: { tool: res.toolName, status: res.ok ? "success" : "failed", mode: "live" },
    });
  };

  const getOrCreateLiveClient = () => {
    if (!liveClientRef.current) {
      liveClientRef.current = new GeminiLiveClient({
        onConnectionState: (state) => {
          if (state === "connecting") setLiveStatus("connecting");
          else if (state === "connected") setLiveStatus("connected");
          else if (state === "error") setLiveStatus("error");
          else if (state === "closed") {
            liveMicActiveRef.current = false;
            setLiveMicActive(false);
            setListening(false);
            setLiveStatus((prev) => (prev === "fallback" ? "fallback" : "idle"));
          }
        },
        onInputTranscript: (text, isFinal) => {
          const clean = text.trim();
          if (!clean) return;
          setDraftTranscript(isFinal ? "" : clean);
          const detected = detectMessageLanguage(clean, session?.language ?? "en");
          liveLastUserLangRef.current = detected;
          if (!liveUserTurnIdRef.current) {
            const newId = makeTurnId("live-user");
            liveUserTurnIdRef.current = newId;
            setTurns((prev) => [
              ...prev,
              {
                id: newId,
                speaker: "user",
                timestamp: new Date().toISOString(),
                language: detected,
                text: clean,
                isLive: true,
              },
            ]);
          } else {
            const uid = liveUserTurnIdRef.current;
            setTurns((prev) =>
              prev.map((t) => (t.id === uid ? { ...t, text: clean, language: detected } : t))
            );
          }
          if (isFinal) {
            liveUserTurnIdRef.current = null;
          }
        },
        onOutputTranscript: (_delta, fullText) => {
          liveOutputBufferRef.current = fullText;
          setActiveCaption(fullText);
          const detected = detectMessageLanguage(fullText, liveLastUserLangRef.current);
          if (!liveActiveTurnIdRef.current) {
            const newId = makeTurnId("live-assistant");
            liveActiveTurnIdRef.current = newId;
            setTurns((prev) => [
              ...prev,
              {
                id: newId,
                speaker: "assistant",
                timestamp: new Date().toISOString(),
                language: detected,
                text: fullText,
                isLive: true,
                streaming: true,
              },
            ]);
          } else {
            const aid = liveActiveTurnIdRef.current;
            setTurns((prev) =>
              prev.map((t) =>
                t.id === aid ? { ...t, text: fullText, language: detected, streaming: true } : t
              )
            );
          }
        },
        onSpeakingStart: () => {
          setSpeechLoading(false);
          setIsSpeaking(true);
          setIsPaused(false);
          setSpeechError(null);
          setAvatarState("speaking");
        },
        onAudioProgress: ({ currentSec, totalSec, rms }) => {
          setAudioProgress({ currentSec, totalSec });
          const text = liveOutputBufferRef.current || "";
          const tokens = text.split(/\s+/).filter(Boolean);
          if (tokens.length > 0 && totalSec > 0) {
            const ratio = Math.min(0.999, Math.max(0, currentSec / totalSec));
            const word = tokens[Math.min(tokens.length - 1, Math.floor(ratio * tokens.length))] ?? "";
            setActiveToken(word || "—");
            if (rms < 0.015) {
              setTargetViseme("neutral");
            } else {
              const seq = wordToVisemes(word);
              const sub = ratio * tokens.length - Math.floor(ratio * tokens.length);
              let baseViseme: VisemeId = seq[Math.min(seq.length - 1, Math.floor(sub * seq.length))] ?? "slight";
              if (rms > 0.14 && baseViseme === "slight") baseViseme = "open";
              else if (rms > 0.22 && (baseViseme === "open" || baseViseme === "slight")) baseViseme = "wide";
              setTargetViseme(baseViseme);
            }
          } else if (rms >= 0.018) {
            setTargetViseme(rms > 0.18 ? "wide" : rms > 0.09 ? "open" : "slight");
          } else {
            setTargetViseme("neutral");
          }
        },
        onSpeakingEnd: () => {
          setIsSpeaking(false);
          setIsPaused(false);
          setTargetViseme("neutral");
          setActiveToken("—");
          setAvatarState((prev) =>
            prev === "emergency" ? "emergency" : liveMicActiveRef.current ? "listening" : "idle"
          );
        },
        onInterrupted: () => {
          setIsSpeaking(false);
          setIsPaused(false);
          setTargetViseme("neutral");
          setActiveToken("—");
          setAvatarState("interrupted");
        },
        onMicLevel: (level) => {
          setAudioLevel(level);
        },
        onTurnComplete: (finalOutputText) => {
          const aid = liveActiveTurnIdRef.current;
          const finalText = (finalOutputText || liveOutputBufferRef.current).trim();
          const finalLang = detectMessageLanguage(finalText, liveLastUserLangRef.current);
          if (aid) {
            setTurns((prev) =>
              prev.map((t) =>
                t.id === aid
                  ? {
                      ...t,
                      text: finalText || t.text || "Response completed.",
                      language: finalLang,
                      streaming: false,
                    }
                  : t
              )
            );
          }
          if (finalText) {
            lastSpokenRef.current = {
              displayText: finalText,
              speechText: finalText,
              language: finalLang,
              source: "live",
            };
          }
          liveActiveTurnIdRef.current = null;
          liveOutputBufferRef.current = "";
          setBusy(false);
          setToolStatus(null);
          setSpeechLoading(false);
        },
        onToolCallStarted: (name) => {
          setToolStatus(`Running NIROPATH tool: ${name}…`);
          setAvatarState("thinking");
        },
        onToolResult: (res) => {
          applyLiveToolResult(res);
        },
        onError: (msg) => {
          setSpeechError(`${msg} Falling back to standard text/TTS if needed.`);
        },
      });
    }
    return liveClientRef.current;
  };

  const cancelLipSyncLoop = () => {
    if (rafSyncRef.current !== null && typeof window !== "undefined") {
      window.cancelAnimationFrame(rafSyncRef.current);
      rafSyncRef.current = null;
    }
  };

  const cleanupAudioElement = () => {
    cancelLipSyncLoop();
    if (audioElRef.current) {
      audioElRef.current.onplay = null;
      audioElRef.current.onpause = null;
      audioElRef.current.onended = null;
      audioElRef.current.onerror = null;
      try {
        audioElRef.current.pause();
        audioElRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      audioElRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "end",
    });
  }, [turns.length, toolStatus, prefersReducedMotion]);

  useEffect(() => {
    liveClientRef.current?.setMuted(isMuted);
  }, [isMuted]);

  useEffect(() => {
    liveClientRef.current?.setPlaybackRate(speechRate);
  }, [speechRate]);

  useEffect(() => {
    const cache = audioCacheRef.current;
    return () => {
      if (levelTimerRef.current) window.clearInterval(levelTimerRef.current);
      ttsAbortRef.current?.abort();
      liveClientRef.current?.disconnect();
      liveClientRef.current = null;
      cleanupAudioElement();
      cache.clear();
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopSpeaking = (interrupted = false) => {
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    liveClientRef.current?.clearAudioQueue(interrupted);
    cleanupAudioElement();
    setSpeechLoading(false);
    setIsSpeaking(false);
    setIsPaused(false);
    setAudioProgress({ currentSec: 0, totalSec: 0 });
    setTargetViseme("neutral");
    setActiveToken("—");
    setAvatarState(interrupted ? "interrupted" : "idle");
  };

  const startWaveformLipSync = (audio: HTMLAudioElement, speechText: string) => {
    cancelLipSyncLoop();
    const tokens = speechText.split(/\s+/).filter(Boolean);
    const analyser = analyserRef.current;
    const sampleBuf = analyser ? new Uint8Array(analyser.fftSize) : null;

    const tick = () => {
      if (!audioElRef.current || audio.paused || audio.ended) {
        rafSyncRef.current = null;
        return;
      }

      const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : Math.max(1, tokens.length * 0.35);
      const progress = Math.min(0.999, Math.max(0, audio.currentTime / duration));
      const tokenIdx = tokens.length > 0 ? Math.min(tokens.length - 1, Math.floor(progress * tokens.length)) : 0;
      const word = tokens[tokenIdx] ?? "";
      setActiveToken(word || "—");

      let rms = 0.08; // sensible fallback if AudioContext wasn't attached
      if (analyser && sampleBuf) {
        analyser.getByteTimeDomainData(sampleBuf);
        let sumSq = 0;
        for (let i = 0; i < sampleBuf.length; i += 1) {
          const norm = (sampleBuf[i] - 128) / 128;
          sumSq += norm * norm;
        }
        rms = Math.sqrt(sumSq / sampleBuf.length);
      }

      if (rms < 0.018) {
        setTargetViseme("neutral");
      } else {
        const seq = wordToVisemes(word);
        const subProgress = progress * tokens.length - tokenIdx;
        const visIdx = seq.length > 0 ? Math.min(seq.length - 1, Math.floor(subProgress * seq.length)) : 0;
        let baseViseme: VisemeId = seq[visIdx] ?? "slight";
        if (rms > 0.14 && baseViseme === "slight") {
          baseViseme = "open";
        } else if (rms > 0.22 && (baseViseme === "open" || baseViseme === "slight")) {
          baseViseme = "wide";
        }
        setTargetViseme(baseViseme);
      }

      rafSyncRef.current = window.requestAnimationFrame(tick);
    };

    rafSyncRef.current = window.requestAnimationFrame(tick);
  };

  const playWavBlob = async (blob: Blob, displayText: string, speechText: string, mood?: string) => {
    cleanupAudioElement();
    const url = URL.createObjectURL(blob);
    audioUrlRef.current = url;
    const audio = new Audio(url);
    audio.playbackRate = speechRate;
    audioElRef.current = audio;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
          audioCtxRef.current = new AudioCtx();
        }
        if (audioCtxRef.current.state === "suspended") {
          await audioCtxRef.current.resume().catch(() => {});
        }
        const source = audioCtxRef.current.createMediaElementSource(audio);
        const analyser = audioCtxRef.current.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        analyser.connect(audioCtxRef.current.destination);
        analyserRef.current = analyser;
      }
    } catch {
      analyserRef.current = null;
    }

    audio.onplay = () => {
      setSpeechLoading(false);
      setIsSpeaking(true);
      setIsPaused(false);
      setAvatarState("speaking");
      startWaveformLipSync(audio, speechText);
    };

    audio.onpause = () => {
      if (!audio.ended) {
        cancelLipSyncLoop();
        setIsPaused(true);
        setTargetViseme("neutral");
      }
    };

    audio.onended = () => {
      cleanupAudioElement();
      setIsSpeaking(false);
      setIsPaused(false);
      setTargetViseme("neutral");
      setActiveToken("—");
      setAvatarState(mood === "emergency" ? "emergency" : "idle");
    };

    audio.onerror = () => {
      cleanupAudioElement();
      setIsSpeaking(false);
      setSpeechLoading(false);
      setIsPaused(false);
      setTargetViseme("neutral");
      setActiveToken("—");
      setSpeechError("Generated Gemini audio could not be decoded by this browser.");
      setAvatarState("idle");
    };

    setActiveCaption(displayText);
    try {
      await audio.play();
    } catch {
      // Mobile Safari/Chrome autoplay restriction before gesture: keep blob loaded and allow tap-to-play
      setSpeechLoading(false);
      setIsSpeaking(true);
      setIsPaused(true);
      setVoiceNotice("Tap Play above to play Gemini voice response on this device.");
    }
  };

  const speakResponse = async (
    displayText: string,
    respLang: AppLanguage,
    speechTextOverride?: string,
    mood?: string
  ) => {
    const cleanSpeech = (speechTextOverride?.trim() || displayText).trim();
    setActiveCaption(displayText);
    setSpeechError(null);
    lastSpokenRef.current = {
      displayText,
      speechText: cleanSpeech,
      language: respLang,
      mood,
    };

    if (
      isMuted ||
      session?.spokenResponseMode === "text_only" ||
      session?.sharedDeviceMode
    ) {
      setTargetViseme("neutral");
      setActiveToken("—");
      setAvatarState(mood === "emergency" ? "emergency" : "idle");
      return;
    }

    stopSpeaking(false);
    setSpeechLoading(true);
    setAvatarState("thinking");

    const cacheKey = `${respLang}:${cleanSpeech}`;
    const cachedBlob = audioCacheRef.current.get(cacheKey);
    if (cachedBlob) {
      await playWavBlob(cachedBlob, displayText, cleanSpeech, mood);
      return;
    }

    const controller = new AbortController();
    ttsAbortRef.current = controller;

    try {
      const res = await fetch("/api/speech", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: cleanSpeech,
          language: respLang,
          mood,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => null)) as {
          code?: string;
          message?: string;
        } | null;
        setSpeechLoading(false);
        setAvatarState(mood === "emergency" ? "emergency" : "idle");
        setSpeechError(
          errBody?.message || `Gemini TTS failed (HTTP ${res.status}). Captions remain visible.`
        );
        return;
      }

      const wavBlob = await res.blob();
      if (ttsAbortRef.current !== controller) return; // stopped while fetching

      if (audioCacheRef.current.size >= MAX_AUDIO_CACHE) {
        const firstKey = audioCacheRef.current.keys().next().value;
        if (firstKey) audioCacheRef.current.delete(firstKey);
      }
      audioCacheRef.current.set(cacheKey, wavBlob);

      await playWavBlob(wavBlob, displayText, cleanSpeech, mood);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setSpeechLoading(false);
      setTargetViseme("neutral");
      setActiveToken("—");
      setAvatarState(mood === "emergency" ? "emergency" : "idle");
      setSpeechError("Network interruption while calling Gemini speech API; captions remain visible.");
    }
  };

  const startVoiceInput = async () => {
    setVoiceNotice(null);
    if (isSpeaking || speechLoading) {
      stopSpeaking(true);
    }

    void trackEvent({
      name: "voice_input_started",
      route: typeof window !== "undefined" ? window.location.pathname : "/assistant",
      role: session?.role,
      meta: { voiceLang },
    });

    // Primary path: Gemini Live 16kHz PCM streaming with native VAD & barge-in
    if (
      spokenPolicy !== "text_only" &&
      !session?.sharedDeviceMode &&
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia)
    ) {
      try {
        const client = getOrCreateLiveClient();
        const history = turns.slice(-8).map((t) => ({ speaker: t.speaker, text: t.text }));
        const prefLang = voiceLang === "auto" ? (session?.language ?? "en") : voiceLang;
        setLiveStatus("connecting");
        await client.startMicStream(prefLang, history);
        liveMicActiveRef.current = true;
        setLiveMicActive(true);
        setListening(true);
        setAvatarState("listening");
        setVoiceNotice(
          "Gemini Live voice active — speak naturally in Hindi, Hinglish, or English. Native VAD responds with synchronized text + voice."
        );
        return;
      } catch (err) {
        liveMicActiveRef.current = false;
        setLiveMicActive(false);
        setLiveStatus("fallback");
        const reason = err instanceof Error ? err.message : "Live voice unavailable.";
        setVoiceNotice(`${reason} Using browser transcription fallback (auto-sends after 2s silence).`);
      }
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    };
    const SpeechRec = w.SpeechRecognition ?? w.webkitSpeechRecognition;

    if (!SpeechRec) {
      setListening(true);
      setAvatarState("listening");
      setVoiceNotice(
        "Live browser SpeechRecognition API is unavailable here. Edit the sample Hindi/Hinglish voice transcript below and press Send, or type directly."
      );
      setDraftTranscript("मुझे नजदीकी कार्डियोलॉजी अस्पताल बताएं");
      setAudioLevel(35);
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang =
        voiceLang === "hi"
          ? "hi-IN"
          : voiceLang === "en"
          ? "en-IN"
          : lang === "hi"
          ? "hi-IN"
          : "en-IN";
      rec.interimResults = true;
      rec.continuous = true;

      const clearAutoSendTimers = () => {
        if (autoSendTimerRef.current) {
          window.clearTimeout(autoSendTimerRef.current);
          autoSendTimerRef.current = null;
        }
        if (autoSendCountdownRef.current) {
          window.clearInterval(autoSendCountdownRef.current);
          autoSendCountdownRef.current = null;
        }
        setAutoSendSecLeft(null);
      };

      rec.onresult = (ev) => {
        let combined = "";
        for (let i = 0; i < ev.results.length; i += 1) {
          combined += ev.results[i][0].transcript + " ";
        }
        const trimmed = combined.trim();
        if (!trimmed) return;

        latestTranscriptRef.current = trimmed;
        setDraftTranscript(trimmed);
        setInputText(trimmed);

        // Reset 2000ms silence countdown on every new speech result
        clearAutoSendTimers();
        const deadline = Date.now() + VOICE_AUTO_SEND_DELAY_MS;
        setAutoSendSecLeft(Math.ceil(VOICE_AUTO_SEND_DELAY_MS / 1000));
        autoSendCountdownRef.current = window.setInterval(() => {
          const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
          setAutoSendSecLeft(left > 0 ? left : null);
        }, 250);

        autoSendTimerRef.current = window.setTimeout(() => {
          clearAutoSendTimers();
          const finalText = latestTranscriptRef.current.trim();
          if (!finalText || finalText === lastAutoSubmittedRef.current) return;
          lastAutoSubmittedRef.current = finalText;
          try {
            rec.stop();
          } catch {
            // ignore
          }
          setVoiceNotice(null);
          void submitQuery(finalText, "voice");
        }, VOICE_AUTO_SEND_DELAY_MS);
      };

      rec.onerror = (ev) => {
        clearAutoSendTimers();
        setListening(false);
        setAudioLevel(0);
        setAvatarState("error");
        void trackEvent({
          name: "voice_input_failed",
          route: "/assistant",
          role: session?.role,
          meta: { error: ev.error },
        });
        setVoiceNotice(
          ev.error === "not-allowed"
            ? "Microphone permission was denied. You can type below or edit a sample transcript."
            : `Voice recognition paused (${ev.error}). You can edit or type your request below.`
        );
      };

      rec.onend = () => {
        // NOTE: Do NOT submit merely on onend — only the explicit 2000ms silence timer auto-submits!
        setListening(false);
        setAudioLevel(0);
        if (levelTimerRef.current) window.clearInterval(levelTimerRef.current);
        void trackEvent({
          name: "voice_input_completed",
          route: "/assistant",
          role: session?.role,
          meta: { voiceLang },
        });
      };

      lastAutoSubmittedRef.current = "";
      latestTranscriptRef.current = "";
      clearAutoSendTimers();
      recognitionRef.current = rec;
      rec.start();
      setListening(true);
      setAvatarState("listening");
      setVoiceNotice(
        `Listening continuously… speak naturally; message auto-sends after ${VOICE_AUTO_SEND_DELAY_MS / 1000}s of silence.`
      );
      levelTimerRef.current = window.setInterval(() => {
        setAudioLevel(Math.floor(25 + Math.random() * 65));
      }, 220);
    } catch {
      setListening(false);
      setAvatarState("error");
      setVoiceNotice("Could not start microphone. Text input remains fully available.");
    }
  };

  const stopVoiceInput = () => {
    if (autoSendTimerRef.current) {
      window.clearTimeout(autoSendTimerRef.current);
      autoSendTimerRef.current = null;
    }
    if (autoSendCountdownRef.current) {
      window.clearInterval(autoSendCountdownRef.current);
      autoSendCountdownRef.current = null;
    }
    setAutoSendSecLeft(null);
    if (liveMicActiveRef.current) {
      liveClientRef.current?.stopMicStream(true);
      liveMicActiveRef.current = false;
      setLiveMicActive(false);
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    if (levelTimerRef.current) window.clearInterval(levelTimerRef.current);
    setListening(false);
    setAudioLevel(0);
    setAvatarState((prev) => (prev === "speaking" ? "speaking" : "idle"));
  };

  const requestUserLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationStatus("denied");
      setVoiceNotice("Browser geolocation is unavailable; using Pune city reference for map distances.");
      return;
    }
    setLocationStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
        setLocationStatus("granted");
      },
      () => {
        setLocationStatus("denied");
        setVoiceNotice("Location permission declined; using Pune city reference for map distances.");
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  };

  const submitQuery = async (overrideText?: string, inputKind: "text" | "voice" = "text") => {
    const query = (overrideText ?? (draftTranscript || inputText)).trim();
    if (!query || busy) return;

    setErrorMsg(null);
    setSpeechError(null);
    setInputText("");
    setDraftTranscript("");
    if (listening) stopVoiceInput();
    if (isSpeaking || speechLoading) {
      stopSpeaking(true);
    }

    const preferredLang: AppLanguage =
      voiceLang === "auto"
        ? detectMessageLanguage(query, session?.language ?? "en")
        : voiceLang;
    liveLastUserLangRef.current = preferredLang;

    const userTurn = createUserTurn(preferredLang, query);
    const shouldSpeak = shouldSpeakForInput({
      mode: session?.spokenResponseMode,
      inputKind,
      isMuted,
      sharedDeviceMode: session?.sharedDeviceMode,
    });

    setTurns((prev) => [...prev, userTurn]);
    setBusy(true);
    setAvatarState("thinking");
    setToolStatus(
      shouldSpeak
        ? "Connecting to Gemini Live (synchronized voice + text)…"
        : "Understanding request & checking authorized tools…"
    );
    setActiveAiOperation("Evaluating request…");

    void trackEvent({
      name: "assistant_message_submitted",
      route: typeof window !== "undefined" ? window.location.pathname : "/assistant",
      role: session?.role,
      meta: { lang: preferredLang, inputKind, shouldSpeak },
    });

    const conversationHistory = turns.slice(-10).map((t) => ({
      speaker: t.speaker,
      text: t.text,
    }));

    // Unified Gemini Live path for BOTH typed and voiced messages when spoken responses are ON
    if (shouldSpeak) {
      const placeholderId = makeTurnId("live-assistant");
      try {
        liveActiveTurnIdRef.current = placeholderId;
        liveOutputBufferRef.current = "";
        setTurns((prev) => [
          ...prev,
          {
            id: placeholderId,
            speaker: "assistant",
            timestamp: new Date().toISOString(),
            language: preferredLang,
            text: "",
            isLive: true,
            streaming: true,
          },
        ]);
        const client = getOrCreateLiveClient();
        setLiveStatus("connecting");
        await client.sendText(query, preferredLang, conversationHistory);
        setLiveStatus("connected");
        setToolStatus("Gemini Live responding with audio + transcript…");
        setActiveAiOperation("Live audio + transcript active");
        return;
      } catch (err) {
        liveActiveTurnIdRef.current = null;
        liveOutputBufferRef.current = "";
        setTurns((prev) => prev.filter((t) => t.id !== placeholderId));
        setLiveStatus("fallback");
        const reason = err instanceof Error ? err.message : "Live session unavailable";
        setSpeechError(`${reason} Using standard assistant + TTS fallback.`);
      }
    }

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          preferredLanguage: preferredLang,
          attachedDocumentId: attachedDocId,
          conversationHistory,
          mapContext: {
            lastFilters: lastMapFilters,
            lastProviderIds: lastMapProviderIds,
            userLocation,
          },
        }),
      });

      if (!res.ok) {
        setErrorMsg("Assistant request failed. Your input has been preserved—please retry.");
        setInputText(query);
        setAvatarState("error");
        return;
      }

      const data = (await res.json()) as AssistantResponsePayload & {
        uiActions?: Array<{ type: string; value: string }>;
        extraPayloads?: Record<string, unknown>;
      };

      // Execute safe structured UI actions returned by Gemini tool orchestration
      if (Array.isArray(data.uiActions)) {
        for (const act of data.uiActions) {
          if (act.type === "set_theme" && (act.value === "dark" || act.value === "light")) {
            setAppTheme(act.value);
          } else if (
            act.type === "set_language" &&
            (act.value === "en" || act.value === "hi" || act.value === "hinglish")
          ) {
            void updateSession({ language: act.value });
          } else if (act.type === "navigate" && act.value.startsWith("/")) {
            router.push(act.value);
          }
        }
      }
      setHighlightedModules(data.highlightedModules);
      setActiveAiOperation(data.action.summary);

      if (data.data?.providers && data.data.showHealthMap) {
        setLastMapFilters(data.data.mapFilters);
        setLastMapProviderIds(data.data.providers.map((p) => p.providerId));
        if (data.data.routeInfo) {
          setSelectedMapProviderId(data.data.routeInfo.providerId);
        } else if (data.data.providers[0]) {
          setSelectedMapProviderId(data.data.providers[0].providerId);
        }
        // Keep expanded map view live-synced if user refined filters while map is expanded
        setExpandedMap((prev) =>
          prev
            ? {
                providers: data.data?.providers ?? [],
                selectedId: data.data?.routeInfo?.providerId ?? data.data?.providers?.[0]?.providerId,
                routeInfo: data.data?.routeInfo,
                title: data.action.summary,
              }
            : null
        );
      }

      void trackEvent({
        name: data.action.status === "failed" ? "ai_tool_failed" : "ai_tool_completed",
        route: "/assistant",
        role: session?.role,
        meta: { tool: data.action.toolName, status: data.action.status },
      });

      const assistantTurn: ChatTurn = {
        id: makeTurnId(data.replyId || "assistant"),
        speaker: "assistant",
        timestamp: new Date().toISOString(),
        language: data.language,
        text: data.text,
        speechText: data.speechText,
        mood: data.companionMood,
        response: data,
      };
      setTurns((prev) => [...prev, assistantTurn]);

      if (data.emergencyDetected) {
        setAvatarState("emergency");
        setActiveCaption(data.text);
        if (shouldSpeak) {
          void speakResponse(data.text, data.language, data.speechText, "emergency");
        }
        void trackEvent({
          name: "emergency_mode_opened",
          route: "/assistant",
          role: session?.role,
          meta: { source: "assistant" },
        });
      } else if (data.action.confirmationRequired) {
        setAvatarState("confirmation");
        if (shouldSpeak) {
          void speakResponse(data.text, data.language, data.speechText, "confirmation");
        }
      } else if (data.action.status === "failed" || data.action.status === "blocked") {
        setAvatarState("concerned");
        if (shouldSpeak) {
          void speakResponse(data.text, data.language, data.speechText, "concerned");
        }
      } else {
        setAvatarState(shouldSpeak ? data.companionMood ?? "explaining" : "idle");
        if (shouldSpeak) {
          void speakResponse(data.text, data.language, data.speechText, data.companionMood);
        }
      }
    } catch {
      setErrorMsg("Network interruption while calling assistant. Please retry.");
      setInputText(query);
      setAvatarState("error");
    } finally {
      setBusy(false);
      setToolStatus(null);
      window.setTimeout(() => setActiveAiOperation(null), 5000);
    }
  };

  const confirmAction = async (turnId: string, toolName: string, payload: unknown) => {
    setBusy(true);
    setToolStatus(`Executing confirmed action: ${toolName}…`);
    try {
      const res = await fetch("/api/assistant", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toolName, payload }),
      });
      if (!res.ok) {
        setErrorMsg("Backend confirmation failed. No external booking or save occurred.");
        setAvatarState("error");
        return;
      }
      const receipt = (await res.json()) as {
        status: string;
        objectId: string;
        message: string;
        deepLink?: string;
      };
      setTurns((prev) =>
        prev.map((t) => (t.id === turnId ? { ...t, receipt } : t))
      );
      setAvatarState("acknowledgement");
      void speakResponse(receipt.message, lang);
    } finally {
      setBusy(false);
      setToolStatus(null);
    }
  };

  const handleClose = () => {
    stopSpeaking(false);
    if (onClose) {
      onClose();
    } else {
      router.push("/home");
    }
  };

  return (
    <div
      className="flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: "var(--np-bg)", color: "var(--np-text)" }}
    >
      {/* 1. Compact Top Header */}
      <header
        className="shrink-0 border-b px-3 py-2 sm:px-6"
        style={{
          borderColor: "var(--np-border)",
          backgroundColor: "var(--np-surface)",
        }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: "var(--np-primary)" }}
            >
              <Orbit className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold tracking-wide" style={{ color: "var(--np-primary)" }}>
                  {strings.appName}
                </span>
                <span style={{ color: "var(--np-border)" }}>/</span>
                <h1 className="text-sm font-bold" style={{ color: "var(--np-text)" }}>
                  {strings.assistant.title}
                </h1>
              </div>
              <p className="hidden text-[11px] sm:block" style={{ color: "var(--np-text-muted)" }}>
                {strings.assistant.subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <label className="sr-only" htmlFor="voice-lang-select">
              Conversation language
            </label>
            <select
              id="voice-lang-select"
              value={voiceLang}
              onChange={(e) => {
                const val = e.target.value as "auto" | AppLanguage;
                setVoiceLang(val);
                if (val !== "auto") void updateSession({ language: val });
              }}
              className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
              style={{
                borderColor: "var(--np-border)",
                backgroundColor: "var(--np-bg)",
                color: "var(--np-text)",
              }}
            >
              <option value="auto">{strings.assistant.langAutoLabel} ({lang.toUpperCase()})</option>
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="hinglish">Hinglish</option>
            </select>

            <button
              type="button"
              onClick={() => setAvatarCollapsed((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:opacity-90"
              style={{
                borderColor: "var(--np-border)",
                backgroundColor: "var(--np-surface)",
                color: "var(--np-text)",
              }}
            >
              {avatarCollapsed ? (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{strings.assistant.showRobot}</span>
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{strings.assistant.hideRobot}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                stopSpeaking(false);
                audioCacheRef.current.clear();
                setTurns((prev) => prev.slice(0, 1));
              }}
              title={strings.assistant.clearChat}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:opacity-90"
              style={{
                borderColor: "var(--np-border)",
                backgroundColor: "var(--np-surface)",
                color: "var(--np-text-muted)",
              }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{strings.assistant.clearChat}</span>
            </button>

            <button
              type="button"
              onClick={handleClose}
              aria-label={variant === "drawer" ? strings.assistant.close : strings.returnToOrbit}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold hover:opacity-90"
              style={{
                borderColor: "var(--np-border)",
                backgroundColor: "var(--np-surface-warm)",
                color: "var(--np-text)",
              }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{strings.assistant.close}</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. Prominent Centered Robot Section (temporarily minimized into a pill ONLY when HealthMap is expanded) */}
      {expandedMap ? (
        <section
          aria-label="Minimized companion bar during expanded HealthMap"
          className="shrink-0 border-b px-3 py-2 sm:px-6"
          style={{
            borderColor: "var(--np-border)",
            backgroundColor: "var(--np-surface-warm)",
          }}
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: "var(--np-primary)" }}
              >
                <Bot className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="leading-tight">
                <p className="text-xs font-bold" style={{ color: "var(--np-text)" }}>
                  NIROPATH Bot · {avatarState.toUpperCase()}
                </p>
                <p className="text-[11px]" style={{ color: "var(--np-text-muted)" }}>
                  {expandedMap.title}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => void submitQuery("Show affordable hospitals only")}
                className="rounded-lg border px-2.5 py-1 text-[11px] font-semibold"
                style={{
                  borderColor: "var(--np-border)",
                  backgroundColor: "var(--np-surface)",
                  color: "var(--np-text)",
                }}
              >
                Affordable Only
              </button>
              <button
                type="button"
                onClick={() => void submitQuery("Give me directions to the closest one")}
                className="rounded-lg border px-2.5 py-1 text-[11px] font-semibold"
                style={{
                  borderColor: "var(--np-border)",
                  backgroundColor: "var(--np-surface)",
                  color: "var(--np-text)",
                }}
              >
                Closest Route
              </button>
              <button
                type="button"
                onClick={() => setExpandedMap(null)}
                className="inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-semibold text-white"
                style={{ backgroundColor: "var(--np-primary)" }}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {strings.assistant.returnToChat}
              </button>
            </div>
          </div>
        </section>
      ) : (
        !avatarCollapsed && (
          <section aria-label="NIROPATH Robot Companion Stage" className="shrink-0">
          <RobotCompanionAvatar
            variant="immersive"
            state={avatarState}
            targetViseme={targetViseme}
            activeToken={activeToken}
            reducedMotion={prefersReducedMotion}
            isMuted={isMuted}
            enableTester
          />

          {/* Compact Audio Playback, Spoken Responses Policy, Progress & Context Strip */}
          <div
            className="border-b px-4 py-2 text-xs"
            style={{
              borderColor: "var(--np-border)",
              backgroundColor: "var(--np-surface)",
            }}
          >
            <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const live = liveClientRef.current;
                    if (isSpeaking && lastSpokenRef.current?.source !== "tts" && live) {
                      if (!isPaused) {
                        void live.pausePlayback();
                        setIsPaused(true);
                      } else {
                        setIsPaused(false);
                        void live.resumePlayback();
                      }
                      return;
                    }
                    const audio = audioElRef.current;
                    if (audio && !audio.ended) {
                      if (!audio.paused) {
                        audio.pause();
                        setIsPaused(true);
                      } else {
                        setIsPaused(false);
                        void audio.play();
                      }
                    } else if (live?.getLastTurnText()) {
                      void live.replayLast();
                    } else if (lastSpokenRef.current) {
                      const last = lastSpokenRef.current;
                      void speakResponse(last.displayText, last.language, last.speechText, last.mood);
                    } else if (activeCaption) {
                      void speakResponse(activeCaption, lang);
                    }
                  }}
                  aria-label={isSpeaking && !isPaused ? "Pause speech" : "Play or resume speech"}
                  className="rounded-lg border p-1.5"
                  style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
                >
                  {isSpeaking && !isPaused ? (
                    <Pause className="h-3.5 w-3.5" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => stopSpeaking(false)}
                  aria-label="Stop speech"
                  className="rounded-lg border p-1.5"
                  style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
                >
                  <Square className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const live = liveClientRef.current;
                    if (lastSpokenRef.current?.source === "live" && live) {
                      void live.replayLast().then((replayed) => {
                        if (!replayed && lastSpokenRef.current) {
                          const last = lastSpokenRef.current;
                          void speakResponse(last.displayText, last.language, last.speechText, last.mood);
                        }
                      });
                    } else if (lastSpokenRef.current) {
                      const last = lastSpokenRef.current;
                      void speakResponse(last.displayText, last.language, last.speechText, last.mood);
                    } else if (activeCaption) {
                      void speakResponse(activeCaption, lang);
                    }
                  }}
                  aria-label="Replay last response"
                  className="rounded-lg border p-1.5"
                  style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!isMuted) stopSpeaking(false);
                    setIsMuted((m) => !m);
                  }}
                  aria-label={isMuted ? "Unmute voice output" : "Mute voice output"}
                  className="rounded-lg border p-1.5"
                  style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
                >
                  {isMuted ? (
                    <VolumeX className="h-3.5 w-3.5 text-[#B33A3A]" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" style={{ color: "var(--np-primary)" }} />
                  )}
                </button>
                <label htmlFor="tts-speed" className="ml-1 text-[11px]" style={{ color: "var(--np-text-muted)" }}>
                  {speechRate}x
                </label>
                <input
                  id="tts-speed"
                  type="range"
                  min={0.85}
                  max={1.4}
                  step={0.15}
                  value={speechRate}
                  onChange={(e) => {
                    const nextRate = Number(e.target.value);
                    setSpeechRate(nextRate);
                    if (audioElRef.current) audioElRef.current.playbackRate = nextRate;
                  }}
                  className="w-16 accent-[#0F4C45]"
                />
                <label className="sr-only" htmlFor="spoken-responses-select">
                  Spoken Responses
                </label>
                <select
                  id="spoken-responses-select"
                  value={spokenPolicy}
                  onChange={(e) => {
                    const val = e.target.value as "always" | "voice_only" | "text_only";
                    if (val === "text_only") stopSpeaking(false);
                    void updateSession({ spokenResponseMode: val });
                  }}
                  title="Spoken Responses setting"
                  className="rounded-lg border px-2 py-1 text-[11px] font-semibold"
                  style={{
                    borderColor: "var(--np-border)",
                    backgroundColor: "var(--np-bg)",
                    color: "var(--np-text)",
                  }}
                >
                  <option value="always">Spoken: Always ON</option>
                  <option value="voice_only">Spoken: Voice input only</option>
                  <option value="text_only">Spoken: Text only</option>
                </select>
                <span
                  className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                  style={{
                    borderColor: "var(--np-border)",
                    backgroundColor:
                      liveStatus === "connected" ? "var(--np-primary-soft)" : "var(--np-bg)",
                    color:
                      liveStatus === "connected" ? "var(--np-primary)" : "var(--np-text-muted)",
                  }}
                >
                  {liveStatus === "connected"
                    ? "Gemini Live"
                    : liveStatus === "connecting"
                    ? "Connecting…"
                    : liveStatus === "fallback"
                    ? "TTS Fallback"
                    : spokenPolicy === "text_only"
                    ? "Text Only"
                    : "Live Ready"}
                </span>
                {speechLoading && (
                  <span className="ml-1 inline-flex items-center gap-1 text-[11px] font-semibold" style={{ color: "var(--np-primary)" }}>
                    <Sparkles className="h-3 w-3 animate-spin" aria-hidden="true" />
                    {strings.assistant.speechLoading}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px]" style={{ color: "var(--np-text-muted)" }}>
                <span>
                  {strings.assistant.profileLabel}{" "}
                  <strong style={{ color: "var(--np-text)" }}>
                    {session?.actingOnBehalfOf
                      ? `${session.actingOnBehalfOf.patientName} (via ${session.userName})`
                      : session?.userName ?? "Ramesh Sharma"}
                  </strong>
                </span>
                {attachedDocId ? (
                  <button
                    type="button"
                    onClick={() => setAttachedDocId(undefined)}
                    className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium"
                    style={{
                      borderColor: "var(--np-border)",
                      backgroundColor: "var(--np-primary-soft)",
                      color: "var(--np-primary)",
                    }}
                    title="Click to detach report context"
                  >
                    <FileText className="h-3 w-3" aria-hidden="true" />
                    ramesh_lipid_hba1c_dec2026.pdf ×
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAttachedDocId("doc-lab-01")}
                    className="font-semibold hover:underline"
                    style={{ color: "var(--np-primary)" }}
                  >
                    {strings.assistant.attachReport}
                  </button>
                )}
              </div>
            </div>

            {(isSpeaking || audioProgress.totalSec > 0) && (
              <div className="mx-auto mt-2 flex max-w-3xl items-center gap-2 text-[10px]" style={{ color: "var(--np-text-muted)" }}>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#DCE6E4]">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${
                        audioProgress.totalSec > 0
                          ? Math.min(100, Math.round((audioProgress.currentSec / audioProgress.totalSec) * 100))
                          : 0
                      }%`,
                      backgroundColor: "var(--np-primary)",
                    }}
                  />
                </div>
                <span className="font-mono tabular-nums">
                  {audioProgress.currentSec.toFixed(1)}s / {audioProgress.totalSec.toFixed(1)}s
                </span>
              </div>
            )}

            {isSpeaking && activeCaption && (
              <p
                className="mx-auto mt-1.5 max-w-3xl truncate rounded-lg border px-2.5 py-1 text-[11px]"
                style={{
                  borderColor: "var(--np-border)",
                  backgroundColor: "var(--np-bg)",
                  color: "var(--np-text)",
                }}
                aria-live="polite"
              >
                <strong className="mr-1.5" style={{ color: "var(--np-primary)" }}>
                  Live Caption:
                </strong>
                {activeCaption}
              </p>
            )}

            {session?.sharedDeviceMode && (
              <p className="mx-auto mt-1.5 max-w-3xl rounded-lg bg-[#FDF5E7] px-2.5 py-1 text-[11px] text-[#855207]">
                {strings.assistant.sharedDevicePaused}
              </p>
            )}

            {speechError && (
              <div className="mx-auto mt-1.5 flex max-w-3xl flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E7B7B7] bg-[#FCEEEE] px-2.5 py-1 text-[11px] text-[#8E2323]">
                <span>{speechError}</span>
                {activeCaption && (
                  <button
                    type="button"
                    onClick={() => {
                      const last = lastSpokenRef.current;
                      if (last) {
                        void speakResponse(last.displayText, last.language, last.speechText, last.mood);
                      } else {
                        void speakResponse(activeCaption, lang);
                      }
                    }}
                    className="rounded border border-[#B83B3B] bg-white px-2 py-0.5 font-semibold"
                  >
                    {strings.assistant.retrySpeech}
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
        )
      )}

      {/* 3. Expanded HealthMap Mode OR Scrollable Conversation Area Directly Underneath the Robot */}
      {expandedMap ? (
        <section
          aria-label="Expanded Interactive HealthMap"
          className="min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-6"
        >
          <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-3">
            <HealthMapView
              providers={expandedMap.providers}
              selectedId={selectedMapProviderId ?? expandedMap.selectedId}
              onSelect={(id) => setSelectedMapProviderId(id)}
              userLocation={userLocation}
              onRequestLocation={requestUserLocation}
              locationStatus={locationStatus}
              routeTargetId={expandedMap.routeInfo?.providerId ?? selectedMapProviderId}
              heightClassName="h-[54dvh] min-h-[360px]"
            />

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {expandedMap.providers.map((prov) => (
                <button
                  key={prov.providerId}
                  type="button"
                  onClick={() => setSelectedMapProviderId(prov.providerId)}
                  className="rounded-xl border p-3 text-left transition"
                  style={{
                    borderColor:
                      (selectedMapProviderId ?? expandedMap.selectedId) === prov.providerId
                        ? "var(--np-primary)"
                        : "var(--np-border)",
                    backgroundColor: "var(--np-surface)",
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold" style={{ color: "var(--np-text)" }}>
                      {prov.name}
                    </span>
                    {prov.isSponsored && <StatusChip label="Sponsored" tone="amber" />}
                  </div>
                  <p className="mt-0.5 text-[11px]" style={{ color: "var(--np-text-muted)" }}>
                    {prov.distance} km · {prov.providerType}
                  </p>
                  <p className="mt-1 text-xs font-semibold" style={{ color: "var(--np-primary)" }}>
                    {formatINR(prov.priceRange.low)} – {formatINR(prov.priceRange.high)}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </section>
      ) : (
      <section
        aria-label="Conversation history"
        className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-6"
      >
        <div className="mx-auto flex w-full max-w-3xl flex-col space-y-3">
          {/* Quick Suggested Prompts */}
          <div className="flex flex-wrap gap-1.5">
            {Object.values(strings.assistant.prompts).map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => void submitQuery(p.query)}
                className="rounded-full border px-3 py-1 text-xs font-medium transition hover:opacity-90"
                style={{
                  borderColor: "var(--np-border)",
                  backgroundColor: "var(--np-surface)",
                  color: "var(--np-text)",
                }}
              >
                {p.label}
              </button>
            ))}
          </div>

          {errorMsg && <ErrorBanner error={errorMsg} onRetry={() => void submitQuery()} />}

          {toolStatus && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold"
              style={{
                borderColor: "var(--np-border)",
                backgroundColor: "var(--np-primary-soft)",
                color: "var(--np-primary)",
              }}
            >
              <Sparkles className="h-4 w-4 animate-spin" aria-hidden="true" />
              {toolStatus}
            </div>
          )}

          {/* Chronological Messages */}
          {turns.map((turn) => {
            const turnText = turn.id === "welcome-1" ? strings.assistant.welcome : turn.text;
            const turnLang = turn.id === "welcome-1" ? lang : turn.language;
            return (
            <div
              key={turn.id}
              className={`rounded-2xl border p-4 text-sm ${
                turn.speaker === "user" ? "ml-auto max-w-[88%]" : "w-full"
              }`}
              style={{
                borderColor: "var(--np-border)",
                backgroundColor:
                  turn.speaker === "user" ? "var(--np-primary-soft)" : "var(--np-surface)",
                color: "var(--np-text)",
              }}
            >
              <div
                className="mb-1 flex items-center justify-between gap-2 text-[11px]"
                style={{ color: "var(--np-text-muted)" }}
              >
                <span className="font-bold uppercase tracking-wide">
                  {turn.speaker === "user" ? "You" : "NIROPATH Bot"} · {turnLang.toUpperCase()}
                  {turn.isLive ? " · LIVE" : ""}
                </span>
                <div className="flex items-center gap-2">
                  {turn.speaker === "assistant" && (
                    <button
                      type="button"
                      onClick={() => void speakResponse(turnText, turnLang, turn.speechText, turn.mood)}
                      aria-label="Speak this response"
                      className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold hover:opacity-90"
                      style={{ borderColor: "var(--np-border)", color: "var(--np-primary)" }}
                    >
                      <Volume2 className="h-3 w-3" aria-hidden="true" />
                      Listen
                    </button>
                  )}
                  <span>
                    {new Date(turn.timestamp).toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              </div>

              {turn.response?.contextUsed && (
                <p className="mb-1.5 text-xs font-medium" style={{ color: "var(--np-primary)" }}>
                  {turn.response.contextUsed}
                </p>
              )}

              <p className="leading-relaxed">
                {turnText || (turn.streaming ? "Listening & responding with voice + text…" : "")}
                {turn.streaming && (
                  <span
                    className="ml-1 inline-block h-3 w-1.5 animate-pulse rounded-sm align-middle"
                    style={{ backgroundColor: "var(--np-primary)" }}
                    aria-hidden="true"
                  />
                )}
              </p>

              {turn.liveToolName && !turn.response && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <StatusChip label={`Live Tool: ${turn.liveToolName}`} tone="teal" />
                </div>
              )}

              {turn.liveConfirmation && !turn.receipt && (
                <div className="mt-3 rounded-xl border border-[#E8CC99] bg-[#FDF5E6] p-3 text-xs text-[#142321]">
                  <p className="font-bold">Confirmation Required ({turn.liveConfirmation.toolName})</p>
                  <p className="mt-1 text-[#4A5E5A]">{turn.liveConfirmation.summary}</p>
                  <button
                    type="button"
                    onClick={() =>
                      void confirmAction(
                        turn.id,
                        turn.liveConfirmation!.toolName,
                        turn.liveConfirmation!.payload
                      )
                    }
                    className="mt-2 rounded-lg bg-[#0F4C45] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    {strings.assistant.confirmAction}
                  </button>
                </div>
              )}

              {turn.response && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <StatusChip
                    label={`Tool: ${turn.response.action.toolName} (${turn.response.action.status})`}
                    tone={
                      turn.response.action.status === "success"
                        ? "teal"
                        : turn.response.action.status === "awaiting_confirmation"
                        ? "amber"
                        : "danger"
                    }
                  />
                  {turn.response.provenanceNote && (
                    <span className="text-[11px]" style={{ color: "var(--np-text-muted)" }}>
                      {turn.response.provenanceNote}
                    </span>
                  )}
                </div>
              )}

              {turn.response?.data?.routeInfo && (
                <div
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-xs"
                  style={{
                    borderColor: "var(--np-primary)",
                    backgroundColor: "var(--np-primary-soft)",
                  }}
                >
                  <div className="space-y-0.5">
                    <p className="flex items-center gap-1.5 font-bold" style={{ color: "var(--np-primary)" }}>
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      Route Ready: {turn.response.data.routeInfo.providerName} ({turn.response.data.routeInfo.distanceKm} km)
                    </p>
                    <p style={{ color: "var(--np-text-muted)" }}>
                      {turn.response.data.routeInfo.address}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <a
                      href={turn.response.data.routeInfo.osmUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-white"
                      style={{ backgroundColor: "var(--np-primary)" }}
                    >
                      <Navigation className="h-3 w-3" aria-hidden="true" />
                      OpenStreetMap
                    </a>
                    <a
                      href={turn.response.data.routeInfo.googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold"
                      style={{
                        borderColor: "var(--np-border)",
                        backgroundColor: "var(--np-surface)",
                        color: "var(--np-text)",
                      }}
                    >
                      Google Maps
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              )}

              {turn.response?.data?.providers && turn.response.data.providers.length > 0 && (
                <div className="mt-3 space-y-2.5">
                  {turn.response.data.showHealthMap && (
                    <HealthMapView
                      compact
                      providers={turn.response.data.providers}
                      selectedId={selectedMapProviderId ?? turn.response.data.routeInfo?.providerId}
                      onSelect={(id) => setSelectedMapProviderId(id)}
                      userLocation={userLocation}
                      onRequestLocation={requestUserLocation}
                      locationStatus={locationStatus}
                      routeTargetId={turn.response.data.routeInfo?.providerId}
                      onExpand={() =>
                        setExpandedMap({
                          providers: turn.response?.data?.providers ?? [],
                          selectedId:
                            selectedMapProviderId ??
                            turn.response?.data?.routeInfo?.providerId ??
                            turn.response?.data?.providers?.[0]?.providerId,
                          routeInfo: turn.response?.data?.routeInfo,
                          title: turn.response?.action.summary ?? "HealthMap results",
                        })
                      }
                    />
                  )}

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {turn.response.data.providers.slice(0, 4).map((prov) => (
                      <div
                        key={prov.providerId}
                        className="rounded-xl border p-3"
                        style={{
                          borderColor:
                            selectedMapProviderId === prov.providerId
                              ? "var(--np-primary)"
                              : "var(--np-border)",
                          backgroundColor: "var(--np-bg)",
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-xs font-bold">{prov.name}</h4>
                          {prov.isSponsored && <StatusChip label="Sponsored" tone="amber" />}
                        </div>
                        <p className="mt-0.5 text-[11px]" style={{ color: "var(--np-text-muted)" }}>
                          {prov.distance} km · {prov.address}
                        </p>
                        <p className="mt-1.5 text-xs font-semibold" style={{ color: "var(--np-primary)" }}>
                          {formatINR(prov.priceRange.low)} – {formatINR(prov.priceRange.high)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {turn.response?.data?.estimate && (
                <div
                  className="mt-3 rounded-xl border p-3"
                  style={{
                    borderColor: "var(--np-border)",
                    backgroundColor: "var(--np-bg)",
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold">{turn.response.data.estimate.procedure}</p>
                      <p className="text-[11px]" style={{ color: "var(--np-text-muted)" }}>
                        {turn.response.data.estimate.facility} · {turn.response.data.estimate.roomCategory}
                      </p>
                    </div>
                    <AmountDisplay
                      amount={turn.response.data.estimate.expected}
                      amountType="estimate"
                      size="sm"
                    />
                  </div>
                  <p className="mt-2 text-xs" style={{ color: "var(--np-text-muted)" }}>
                    Range: {formatINR(turn.response.data.estimate.low)} –{" "}
                    {formatINR(turn.response.data.estimate.high)} ·{" "}
                    {turn.response.data.estimate.confidenceLabel}
                  </p>
                </div>
              )}

              {turn.response?.data?.planPreview && !turn.receipt && (
                <div className="mt-3 rounded-xl border border-[#E8CC99] bg-[#FDF5E6] p-3 text-[#142321]">
                  <p className="text-xs font-bold">
                    Plan Preview: {turn.response.data.planPreview.treatmentService}
                  </p>
                  <ul className="mt-2 space-y-1 text-xs text-[#4A5E5A]">
                    {turn.response.data.planPreview.milestones.map((m, idx) => (
                      <li key={idx}>
                        • {m.title} ({m.type}, target {m.targetDate})
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() =>
                      void confirmAction(
                        turn.id,
                        "create_care_plan",
                        turn.response?.data?.planPreview
                      )
                    }
                    className="mt-3 rounded-lg bg-[#0F4C45] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Confirm & Save Plan
                  </button>
                </div>
              )}

              {turn.response?.data?.bookingDraft && !turn.receipt && (
                <div className="mt-3 rounded-xl border border-[#E8CC99] bg-[#FDF5E6] p-3 text-xs text-[#142321]">
                  <p className="font-bold">Explicit Booking Confirmation Required</p>
                  <p className="mt-1 text-[#4A5E5A]">
                    Facility: <strong>{turn.response.data.bookingDraft.providerName}</strong> · Slot:{" "}
                    <strong>{turn.response.data.bookingDraft.slot}</strong> · Est. Fee:{" "}
                    <strong>{formatINR(turn.response.data.bookingDraft.feeEstimate)}</strong>
                  </p>
                  <p className="mt-1 text-[#4A5E5A]">
                    Data disclosed: {turn.response.action.dataDisclosure}
                  </p>
                  <p className="mt-1 text-[#855207]">
                    Effect: {turn.response.action.irreversibleEffects}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      void confirmAction(
                        turn.id,
                        "book_appointment",
                        turn.response?.data?.bookingDraft
                      )
                    }
                    className="mt-2.5 rounded-lg bg-[#0F4C45] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    {strings.assistant.confirmAction}
                  </button>
                </div>
              )}

              {turn.response?.data?.reminderDraft && !turn.receipt && (
                <div className="mt-3 rounded-xl border border-[#E8CC99] bg-[#FDF5E6] p-3 text-xs text-[#142321]">
                  <p className="font-bold">
                    Reminder Preview: {turn.response.data.reminderDraft.title}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      void confirmAction(
                        turn.id,
                        "add_reminder",
                        turn.response?.data?.reminderDraft
                      )
                    }
                    className="mt-2 rounded-lg bg-[#0F4C45] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Save Reminder
                  </button>
                </div>
              )}

              {turn.receipt && (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#B2D3CE] bg-[#E6F2F0] p-3 text-xs font-semibold text-[#0B4640]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{turn.receipt.message}</span>
                </div>
              )}

              {turn.response?.emergencyDetected && (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => {
                      onClose?.();
                      router.push("/emergency");
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#B33A3A] px-4 py-2 text-xs font-bold text-white"
                  >
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    Open Emergency-First Screen Now
                  </button>
                </div>
              )}

              {turn.response?.data?.deepLink && !turn.response.emergencyDetected && (
                <div className="mt-3">
                  <Link
                    href={turn.response.data.deepLink}
                    onClick={() => onClose?.()}
                    className="inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
                    style={{ color: "var(--np-primary)" }}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Open full workspace ({turn.response.data.deepLink})
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              )}
            </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>
      </section>
      )}

      {/* 4. Fixed / Sticky Bottom Message Composer */}
      <footer
        className="shrink-0 border-t px-3 py-3 sm:px-6"
        style={{
          borderColor: "var(--np-border)",
          backgroundColor: "var(--np-surface)",
        }}
      >
        <div className="mx-auto w-full max-w-3xl">
          {voiceNotice && (
            <p className="mb-2 rounded-xl border border-[#E8CC99] bg-[#FDF5E6] px-3 py-1.5 text-xs text-[#855207]">
              {voiceNotice}
            </p>
          )}

          {(listening || draftTranscript) && (
            <div
              className="mb-2.5 flex flex-col gap-2 rounded-xl border p-2.5 sm:flex-row sm:items-center"
              style={{
                borderColor: "var(--np-primary)",
                backgroundColor: "var(--np-bg)",
              }}
            >
              <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: "var(--np-primary)" }}>
                <Mic className="h-4 w-4" aria-hidden="true" />
                <span>
                  {listening
                    ? liveMicActive
                      ? `Gemini Live Mic · ${audioLevel}% (native VAD)`
                      : autoSendSecLeft !== null
                      ? `Listening · Auto-sending in ${autoSendSecLeft}s…`
                      : `Listening (${audioLevel}%)`
                    : "Edit voice transcript:"}
                </span>
              </div>
              <input
                type="text"
                value={draftTranscript}
                onChange={(e) => setDraftTranscript(e.target.value)}
                aria-label="Recognized voice transcript (editable before sending)"
                className="flex-1 rounded-lg border px-2.5 py-1.5 text-sm"
                style={{
                  borderColor: "var(--np-border)",
                  backgroundColor: "var(--np-surface)",
                  color: "var(--np-text)",
                }}
              />
              <div className="flex gap-1.5">
                {listening && (
                  <button
                    type="button"
                    onClick={stopVoiceInput}
                    className="rounded-lg border border-[#B33A3A] px-2.5 py-1.5 text-xs font-semibold text-[#B33A3A]"
                  >
                    {strings.assistant.micStop}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void submitQuery(draftTranscript)}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                  style={{ backgroundColor: "var(--np-primary)" }}
                >
                  {strings.assistant.sendTranscript}
                </button>
              </div>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitQuery();
            }}
            className="flex items-end gap-2"
          >
            <div
              className="flex flex-1 items-end gap-2 rounded-2xl border px-3 py-2"
              style={{
                borderColor: "var(--np-border)",
                backgroundColor: "var(--np-bg)",
              }}
            >
              <button
                type="button"
                onClick={() => setAttachedDocId((prev) => (prev ? undefined : "doc-lab-01"))}
                title="Toggle attached lab report context"
                aria-label="Toggle attached document context"
                className="mb-0.5 rounded-lg p-1.5"
                style={{
                  backgroundColor: attachedDocId ? "var(--np-primary-soft)" : "transparent",
                  color: attachedDocId ? "var(--np-primary)" : "var(--np-text-muted)",
                }}
              >
                <Paperclip className="h-4 w-4" aria-hidden="true" />
              </button>

              <textarea
                rows={1}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void submitQuery();
                  }
                }}
                placeholder={`${strings.assistant.placeholder} (Enter to send, Shift+Enter for new line)`}
                aria-label="Ask NIROPATH"
                className="max-h-28 w-full resize-none bg-transparent py-1 text-sm focus:outline-none"
                style={{ color: "var(--np-text)" }}
              />
            </div>

            <button
              type="button"
              onClick={() => {
                if (listening) stopVoiceInput();
                else void startVoiceInput();
              }}
              aria-label={listening ? strings.assistant.micStop : strings.assistant.micStart}
              className="inline-flex h-11 items-center gap-1.5 rounded-2xl border px-3.5 text-xs font-semibold"
              style={{
                borderColor: listening ? "var(--np-danger)" : "var(--np-border)",
                backgroundColor: listening ? "var(--np-danger-soft)" : "var(--np-surface)",
                color: listening ? "var(--np-danger)" : "var(--np-text)",
              }}
            >
              {listening ? (
                <>
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{strings.assistant.stopBtn}</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" style={{ color: "var(--np-primary)" }} aria-hidden="true" />
                  <span className="hidden sm:inline">{strings.assistant.voiceBtn}</span>
                </>
              )}
            </button>

            <button
              type="submit"
              disabled={busy || (!inputText.trim() && !draftTranscript.trim())}
              className="inline-flex h-11 items-center gap-1.5 rounded-2xl px-4 text-xs font-semibold text-white disabled:opacity-50"
              style={{ backgroundColor: "var(--np-primary)" }}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{strings.assistant.send}</span>
            </button>
          </form>
        </div>
      </footer>
    </div>
  );
}
