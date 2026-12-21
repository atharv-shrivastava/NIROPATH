import { GoogleGenAI } from "@google/genai";
import type { AppLanguage } from "@/lib/types";

export const GEMINI_INTERACTIONS_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/interactions";
export const DEFAULT_GEMINI_TTS_MODEL = "gemini-3.8-flash-lite-tts";
export const HIGH_QUALITY_GEMINI_TTS_MODEL = "gemini-3.8-flash-tts";
export const DEFAULT_GEMINI_CHAT_MODEL = "gemini-4-hydrogen";
export const DEFAULT_GEMINI_LIVE_MODEL = "gemini-3.8-live";
export const DEFAULT_GEMINI_VOICE = "Kore";

export type SpokenResponsePolicy = "always" | "voice_only" | "text_only";

/**
 * Normalizes legacy spokenResponseMode values ("same_as_input" / "preferred_language")
 * into the unified 3-option Spoken Responses policy. Default is "always" (ON).
 */
export function resolveSpokenResponsePolicy(mode?: string | null): SpokenResponsePolicy {
  if (mode === "text_only") return "text_only";
  if (mode === "voice_only") return "voice_only";
  return "always";
}

export function shouldSpeakForInput(params: {
  mode?: string | null;
  inputKind: "text" | "voice";
  isMuted?: boolean;
  sharedDeviceMode?: boolean;
}): boolean {
  if (params.isMuted || params.sharedDeviceMode) return false;
  const policy = resolveSpokenResponsePolicy(params.mode);
  if (policy === "text_only") return false;
  if (policy === "voice_only") return params.inputKind === "voice";
  return true;
}

export type SpeechErrorCode =
  | "GEMINI_API_KEY_MISSING"
  | "GEMINI_AUTH_ERROR"
  | "GEMINI_RATE_LIMIT"
  | "GEMINI_TIMEOUT"
  | "GEMINI_BAD_REQUEST"
  | "GEMINI_UPSTREAM_ERROR";

export class GeminiServiceError extends Error {
  readonly code: SpeechErrorCode;
  readonly status: number;
  readonly retriable: boolean;

  constructor(code: SpeechErrorCode, message: string, status: number, retriable = false) {
    super(message);
    this.name = "GeminiServiceError";
    this.code = code;
    this.status = status;
    this.retriable = retriable;
  }
}

export function getGeminiServerConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || "";
  const rawTtsModel = process.env.GEMINI_TTS_MODEL?.trim() || DEFAULT_GEMINI_TTS_MODEL;
  const ttsModel =
    rawTtsModel === HIGH_QUALITY_GEMINI_TTS_MODEL
      ? HIGH_QUALITY_GEMINI_TTS_MODEL
      : rawTtsModel || DEFAULT_GEMINI_TTS_MODEL;
  const chatModel = process.env.GEMINI_CHAT_MODEL?.trim() || DEFAULT_GEMINI_CHAT_MODEL;
  const liveModel = process.env.GEMINI_LIVE_MODEL?.trim() || DEFAULT_GEMINI_LIVE_MODEL;
  const defaultVoice = process.env.GEMINI_TTS_VOICE?.trim() || DEFAULT_GEMINI_VOICE;

  return {
    configured: Boolean(apiKey),
    apiKey,
    provider: "gemini-developer-api" as const,
    vertexai: false as const,
    apiVersion: "v1beta" as const,
    ttsModel,
    chatModel,
    liveModel,
    defaultVoice,
    endpoint: GEMINI_INTERACTIONS_ENDPOINT,
  };
}

/**
 * Creates a server-side client targeting ONLY the Gemini Developer API.
 * Explicitly sets `vertexai: false` so Cloud/Vertex env vars can never hijack requests.
 */
export function createGeminiClient(apiKey?: string, apiVersion: "v1beta" | "v1alpha" = "v1beta"): GoogleGenAI {
  const key = apiKey?.trim() || getGeminiServerConfig().apiKey;
  if (!key) {
    throw new GeminiServiceError(
      "GEMINI_API_KEY_MISSING",
      "Server GEMINI_API_KEY is not configured. Add a free Google AI Studio GEMINI_API_KEY to .env.local to enable Gemini speech & multilingual AI.",
      503,
      false
    );
  }
  return new GoogleGenAI({
    apiKey: key,
    vertexai: false,
    httpOptions: {
      apiVersion,
    },
  });
}

/**
 * Creates a v1alpha client specifically for issuing short-lived Gemini Live ephemeral tokens.
 * Gemini Developer API supports `authTokens.create()` on `v1alpha`.
 */
export function createGeminiLiveTokenClient(apiKey?: string): GoogleGenAI {
  return createGeminiClient(apiKey, "v1alpha");
}

export function buildLiveSystemInstruction(params: {
  preferredLanguage: AppLanguage;
  userName?: string;
  role?: string;
}): string {
  const langHint =
    params.preferredLanguage === "hi"
      ? "The user's interface language is Hindi (Devanagari), but ALWAYS match the language of each individual message."
      : params.preferredLanguage === "hinglish"
      ? "The user's interface language is Hinglish (natural Roman Hindi mixed with English), but ALWAYS match the language of each individual message."
      : "The user's interface language is English (en-IN), but ALWAYS match the language of each individual message.";

  return [
    "You are NIROPATH Bot, a warm, calm, charming, and medically responsible AI healthcare navigation companion for India.",
    params.userName ? `Active user: ${params.userName}${params.role ? ` (${params.role})` : ""}.` : "",
    langHint,
    "MULTILINGUAL & VOICE RULES:",
    "- Automatically detect the language of EACH user turn (Hindi, Hinglish, or English) and respond in that SAME language naturally.",
    "- Never speak Hindi words with an English accent; speak natural Indian Hindi/Hinglish/English.",
    "- Keep spoken replies concise, warm, clear, and conversational (2-4 sentences unless the user asks for detail).",
    "- Handle casual greetings, small talk, humor, and thanks naturally without forcing a medical lecture.",
    "- Preserve medical terms, facility names, numbers, INR amounts, and official scheme names accurately.",
    "TOOL & SAFETY RULES:",
    "- Always use the registered NIROPATH function tools to fetch hospitals, HealthMap results, cost estimates, scheme info, CareCost Guardian checks, medical reports, report comparisons, care pathways, appointments, and QR medical-history sharing sessions.",
    "- After calling a tool, summarize the REAL returned tool data clearly. Never invent hospital availability, bed counts, doctor slots, prices, or scheme approvals.",
    "- Never diagnose diseases, prescribe medicines, or accuse providers of fraud.",
    "- For emergency symptoms (chest pain, breathing trouble, unconsciousness, severe bleeding, stroke signs), prioritize calling 108 / 112 immediately and remain calm and direct.",
    "- Consequential actions (booking appointments, saving care plans, creating QR medical shares) require explicit user confirmation—never claim they succeeded before the user confirms.",
    "- Do not ask for or store real sensitive patient records in this free-tier development setup; remind users to use synthetic test data when appropriate.",
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Detects language per message across Devanagari Hindi, Roman Hinglish, and English.
 */
export function detectMessageLanguage(query: string, fallback: AppLanguage): AppLanguage {
  const q = query.trim();
  if (!q) return fallback;

  // 1. Any Devanagari script -> Hindi
  if (/[\u0900-\u097F]/.test(q)) return "hi";

  // 2. Romanized Hindi / Hinglish markers (whole-word matching so English words aren't misclassified)
  const hinglishPattern =
    /\b(mujhe|mujhko|mera|meri|mere|aap|aapka|aapki|tum|hum|kya|kaise|kaisa|kaisi|kitna|kitni|kitne|kharch|kharcha|batao|bataye|bataiye|aspataal|aspatal|ilaaj|ilaj|dawai|dawa|karna|karni|karne|karo|chahiye|yojana|samjhao|samjha|dikhao|dikhaiye|dhundhna|dhundho|dhoondh|paas|nazdeek|nazdeeki|najdeek|najdeeki|sasta|saste|sasti|kam|behtar|shukriya|dhanyavaad|namaste|namaskar|yaar|bhai|theek|thik|accha|achha|acha|nahi|nhi|haan|han|kal|aaj|abhi|mein|main|hun|hoon|hai|hain|ho|sakta|sakti|sakte|ke|ka|ki|ko|se|par|pe|aur|ya|lekin|magar|kyunki|isliye|kahan|kidhar|kab|kaun|kisko|madad|jaan|bachao|dard|saans|behosh|bukhar)\b/i;

  if (hinglishPattern.test(q)) {
    return "hinglish";
  }

  return "en";
}

const HINGLISH_TTS_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bnamaste\b/gi, "नमस्ते"],
  [/\bmain\b/gi, "मैं"],
  [/\bmujhe\b/gi, "मुझे"],
  [/\bmera\b/gi, "मेरा"],
  [/\bmeri\b/gi, "मेरी"],
  [/\bmere\b/gi, "मेरे"],
  [/\baap\b/gi, "आप"],
  [/\baapka\b/gi, "आपका"],
  [/\baapki\b/gi, "आपकी"],
  [/\baapke\b/gi, "आपके"],
  [/\bhum\b/gi, "हम"],
  [/\byeh\b/gi, "यह"],
  [/\byah\b/gi, "यह"],
  [/\bwoh\b/gi, "वह"],
  [/\bkya\b/gi, "क्या"],
  [/\bkaise\b/gi, "कैसे"],
  [/\bkitna\b/gi, "कितना"],
  [/\bkitni\b/gi, "कितनी"],
  [/\bkharch\b/gi, "खर्च"],
  [/\bkharcha\b/gi, "खर्च"],
  [/\bbatao\b/gi, "बताओ"],
  [/\bbataye\b/gi, "बताएं"],
  [/\baspataal\b/gi, "अस्पताल"],
  [/\bilaaj\b/gi, "इलाज"],
  [/\bdawai\b/gi, "दवाई"],
  [/\bkarna\b/gi, "करना"],
  [/\bkar sakte hain\b/gi, "कर सकते हैं"],
  [/\bkar sakti hain\b/gi, "कर सकती हैं"],
  [/\bsakte hain\b/gi, "सकते हैं"],
  [/\bsakta hoon\b/gi, "सकता हूँ"],
  [/\bchahiye\b/gi, "चाहिए"],
  [/\byojana\b/gi, "योजना"],
  [/\bsamjhao\b/gi, "समझाओ"],
  [/\bdikhao\b/gi, "दिखाओ"],
  [/\bdhundhna\b/gi, "ढूंढना"],
  [/\bdhundh\b/gi, "ढूंढ"],
  [/\bnazdeeki\b/gi, "नज़दीकी"],
  [/\bnazdeek\b/gi, "नज़दीक"],
  [/\bnajdeeki\b/gi, "नज़दीकी"],
  [/\bpaas\b/gi, "पास"],
  [/\bsasta\b/gi, "सस्ता"],
  [/\bshukriya\b/gi, "शुक्रिया"],
  [/\btheek\b/gi, "ठीक"],
  [/\bachha\b/gi, "अच्छा"],
  [/\bnahi\b/gi, "नहीं"],
  [/\bhaan\b/gi, "हाँ"],
  [/\bmein\b/gi, "में"],
  [/\bhoon\b/gi, "हूँ"],
  [/\bhain\b/gi, "हैं"],
  [/\bhai\b/gi, "है"],
  [/\bke\b/gi, "के"],
  [/\bka\b/gi, "का"],
  [/\bki\b/gi, "की"],
  [/\bko\b/gi, "को"],
  [/\bse\b/gi, "से"],
  [/\bpar\b/gi, "पर"],
  [/\baur\b/gi, "और"],
  [/\blekin\b/gi, "लेकिन"],
  [/\bkahan\b/gi, "कहाँ"],
  [/\bmadad\b/gi, "मदद"],
  [/\bzaroor\b/gi, "ज़रूर"],
  [/\bzaroori\b/gi, "ज़रूरी"],
  [/\bkripya\b/gi, "कृपया"],
  [/\bturant\b/gi, "तुरंत"],
  [/\bpata\b/gi, "पता"],
  [/\bsabse\b/gi, "सबसे"],
  [/\bneeche\b/gi, "नीचे"],
  [/\bpehle\b/gi, "पहले"],
  [/\bbaad\b/gi, "बाद"],
  [/\bjaankari\b/gi, "जानकारी"],
  [/\bjankari\b/gi, "जानकारी"],
  [/\bpatrata\b/gi, "पात्रता"],
  [/\banuman\b/gi, "अनुमान"],
  [/\bpushti\b/gi, "पुष्टि"],
  [/\bhoga\b/gi, "होगा"],
  [/\bhogi\b/gi, "होगी"],
  [/\brahta\b/gi, "रहता"],
  [/\bmila\b/gi, "मिला"],
  [/\bmili\b/gi, "मिली"],
  [/\bmilen\b/gi, "मिलें"],
  [/\blagega\b/gi, "लगेगा"],
  [/\bsambhavit\b/gi, "संभावित"],
  [/\bdekhein\b/gi, "देखें"],
  [/\bpoochein\b/gi, "पूछें"],
  [/\bbhejein\b/gi, "भेजें"],
  [/\blagbhag\b/gi, "लगभग"],
  [/\btak\b/gi, "तक"],
  [/\bhota\b/gi, "होता"],
  [/\bhoti\b/gi, "होती"],
  [/\bjo\b/gi, "जो"],
  [/\blein\b/gi, "लें"],
  [/\bkar\b/gi, "कर"],
];

/**
 * Prepares a clean speech transcript for Gemini TTS:
 * - Strips markdown punctuation artifacts (*, #, backticks) and turns underscores into spaces
 * - Expands ₹ into spoken rupees / रुपये
 * - For Hinglish, converts Hindi function/conversational words into Devanagari while
 *   keeping English medical terms, facility names, and numbers intact for authentic Indian pronunciation.
 */
export function buildSpeechTranscript(displayText: string, language: AppLanguage): string {
  let clean = displayText
    .replace(/[*`#]+/g, "")
    .replace(/_/g, " ")
    .replace(/\s*\|\s*/g, ", ")
    .replace(/\s*·\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();

  // Read ₹ cleanly in the target language
  if (language === "hi") {
    clean = clean.replace(/₹\s*([\d,]+)/g, "$1 रुपये");
  } else {
    clean = clean.replace(/₹\s*([\d,]+)/g, "$1 rupees");
  }

  if (language === "hinglish") {
    for (const [pattern, dev] of HINGLISH_TTS_REPLACEMENTS) {
      clean = clean.replace(pattern, dev);
    }
  }

  return clean;
}

export function buildSpeechStyleInstruction(language: AppLanguage, mood?: string): string {
  const baseMood =
    mood === "emergency"
      ? "calm, focused, urgent, and clear"
      : mood === "concerned"
      ? "empathetic, gentle, calm, and reassuring"
      : "warm, friendly, calm, and natural healthcare companion";

  if (language === "hi") {
    return `Speak in natural Indian Hindi with authentic Devanagari pronunciation, gentle pacing, and a ${baseMood} tone. Never read Hindi with an English accent.`;
  }
  if (language === "hinglish") {
    return `Speak in natural Indian Hinglish (bilingual Hindi-English conversational flow with Indian pronunciation on both Hindi and English medical terms) with a ${baseMood} tone.`;
  }
  return `Speak in clear, natural Indian English with a ${baseMood} tone.`;
}

function classifyGeminiError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) return err;

  const message = err instanceof Error ? err.message : String(err);
  const statusCandidate =
    typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status?: unknown }).status)
      : NaN;

  if (err instanceof Error && err.name === "AbortError") {
    return new GeminiServiceError(
      "GEMINI_TIMEOUT",
      "Gemini request timed out. Please retry.",
      504,
      true
    );
  }

  if (
    statusCandidate === 401 ||
    statusCandidate === 403 ||
    /API_KEY_INVALID|API key not valid|PERMISSION_DENIED|UNAUTHENTICATED|401|403/i.test(message)
  ) {
    return new GeminiServiceError(
      "GEMINI_AUTH_ERROR",
      "Gemini API key was rejected or lacks permission. Verify GEMINI_API_KEY in .env.local.",
      401,
      false
    );
  }

  if (statusCandidate === 429 || /RESOURCE_EXHAUSTED|RATE_LIMIT|quota|429/i.test(message)) {
    return new GeminiServiceError(
      "GEMINI_RATE_LIMIT",
      "Gemini API rate limit or quota reached. Please wait a moment and retry.",
      429,
      true
    );
  }

  if (statusCandidate === 400 || /INVALID_ARGUMENT|400/i.test(message)) {
    return new GeminiServiceError(
      "GEMINI_BAD_REQUEST",
      `Gemini rejected speech parameters: ${message}`,
      400,
      false
    );
  }

  return new GeminiServiceError(
    "GEMINI_UPSTREAM_ERROR",
    `Gemini service error: ${message}`,
    502,
    true
  );
}

/**
 * Wraps raw L16 PCM bytes in a minimal WAV RIFF container ONLY if upstream returns headerless L16.
 * Gemini 3.8 unary TTS defaults to `audio/wav` with an existing RIFF header, which we preserve untouched.
 */
export function ensurePlayableWavBuffer(bytes: Buffer, mimeType?: string): {
  buffer: Buffer;
  mimeType: string;
} {
  const hasRiffHeader =
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WAVE";

  if (hasRiffHeader || mimeType === "audio/wav" || mimeType === "audio/x-wav") {
    return { buffer: bytes, mimeType: "audio/wav" };
  }

  // Fallback only if raw PCM (audio/l16) was returned unexpectedly
  if (mimeType?.startsWith("audio/l16")) {
    const rateMatch = mimeType.match(/rate=(\d+)/i);
    const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
    const channels = 1;
    const bitsPerSample = 16;
    const byteRate = (sampleRate * channels * bitsPerSample) / 8;
    const blockAlign = (channels * bitsPerSample) / 8;

    const header = Buffer.alloc(44);
    header.write("RIFF", 0);
    header.writeUInt32LE(36 + bytes.length, 4);
    header.write("WAVE", 8);
    header.write("fmt ", 12);
    header.writeUInt32LE(16, 16); // PCM chunk size
    header.writeUInt16LE(1, 20); // PCM format
    header.writeUInt16LE(channels, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(byteRate, 28);
    header.writeUInt16LE(blockAlign, 32);
    header.writeUInt16LE(bitsPerSample, 34);
    header.write("data", 36);
    header.writeUInt32LE(bytes.length, 40);
    return { buffer: Buffer.concat([header, bytes]), mimeType: "audio/wav" };
  }

  return { buffer: bytes, mimeType: mimeType || "audio/wav" };
}

export async function synthesizeSpeechWithGemini(params: {
  text: string;
  language: AppLanguage;
  voice?: string;
  mood?: string;
  modelOverride?: string;
  timeoutMs?: number;
  clientOverride?: GoogleGenAI;
}): Promise<{
  audioBuffer: Buffer;
  mimeType: string;
  modelUsed: string;
  voiceUsed: string;
  speechText: string;
}> {
  const cfg = getGeminiServerConfig();
  const client = params.clientOverride ?? createGeminiClient(cfg.apiKey);
  const modelUsed = params.modelOverride?.trim() || cfg.ttsModel;
  const voiceUsed = params.voice?.trim() || cfg.defaultVoice;
  const speechText = buildSpeechTranscript(params.text, params.language).slice(0, 2200);
  const style = buildSpeechStyleInstruction(params.language, params.mood);
  const languageCode = params.language === "en" ? "en-IN" : "hi-IN";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? 20000);

  try {
    const interaction = await client.interactions.create(
      {
        model: modelUsed,
        store: false,
        input: [
          {
            type: "user_input",
            content: [
              {
                type: "text",
                text: speechText,
                annotations: [
                  {
                    type: "speech_metadata",
                    style,
                  },
                ],
              },
            ],
          },
        ],
        response_format: {
          type: "audio",
          mime_type: "audio/wav",
        },
        generation_config: {
          speech_config: [
            {
              voice: voiceUsed,
              language: languageCode,
            },
          ],
        },
      },
      { signal: controller.signal }
    );

    const audioPart = interaction.output_audio;
    if (!audioPart?.data) {
      throw new GeminiServiceError(
        "GEMINI_UPSTREAM_ERROR",
        "Gemini Interactions API completed without returning audio data.",
        502,
        true
      );
    }

    const rawBytes = Buffer.from(audioPart.data, "base64");
    if (rawBytes.length === 0) {
      throw new GeminiServiceError(
        "GEMINI_UPSTREAM_ERROR",
        "Gemini Interactions API returned empty audio bytes.",
        502,
        true
      );
    }
    const playable = ensurePlayableWavBuffer(rawBytes, audioPart.mime_type);

    return {
      audioBuffer: playable.buffer,
      mimeType: playable.mimeType,
      modelUsed,
      voiceUsed,
      speechText,
    };
  } catch (err) {
    throw classifyGeminiError(err);
  } finally {
    clearTimeout(timer);
  }
}

export async function generateMultilingualCompanionText(params: {
  userQuery: string;
  detectedLanguage: AppLanguage;
  toolName: string;
  toolSummary: string;
  factualDraft: string;
  emergencyDetected?: boolean;
  clientOverride?: GoogleGenAI;
  timeoutMs?: number;
}): Promise<{
  detectedLanguage: AppLanguage;
  displayText: string;
  speechText: string;
  modelUsed: string;
} | null> {
  const cfg = getGeminiServerConfig();
  if (!cfg.configured && !params.clientOverride) {
    return null;
  }

  const client = params.clientOverride ?? createGeminiClient(cfg.apiKey);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? 8500);

  const langDirective =
    params.detectedLanguage === "hi"
      ? "Respond strictly in natural, conversational Indian Hindi (Devanagari script). Keep hospital names, units, numbers, and official scheme names accurate."
      : params.detectedLanguage === "hinglish"
      ? "Respond in natural, warm Indian Hinglish (mixed Hindi-English written in Roman script for displayText, using natural Indian phrasing). In speechText, keep English medical terms and proper nouns as English, and write Hindi conversational words in Devanagari so Indian TTS pronounces every word naturally."
      : "Respond in warm, natural, clear Indian English.";

  try {
    const interaction = await client.interactions.create(
      {
        model: cfg.chatModel,
        store: false,
        system_instruction: [
          "You are NIROPATH Bot, a friendly, calm, medically responsible AI healthcare navigation companion in India.",
          "CRITICAL SAFETY & ACCURACY RULES:",
          "1. Preserve ALL factual outputs from our healthcare tools (facility names, counts, INR numbers, distances, PM-JAY caveats, non-diagnostic boundaries, and 'Price not published' statements) verbatim in meaning.",
          "2. Never diagnose diseases, prescribe medicines, accuse providers of fraud, guarantee PM-JAY approval, or invent prices, bed counts, or doctor slots.",
          "3. Keep responses concise (2-4 sentences) and natural.",
          langDirective,
        ].join("\n"),
        input: JSON.stringify({
          userQuery: params.userQuery,
          targetLanguage: params.detectedLanguage,
          toolName: params.toolName,
          toolSummary: params.toolSummary,
          factualToolDraft: params.factualDraft,
          emergencyDetected: Boolean(params.emergencyDetected),
        }),
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              detectedLanguage: { type: "string", enum: ["en", "hi", "hinglish"] },
              displayText: { type: "string" },
              speechText: { type: "string" },
            },
            required: ["detectedLanguage", "displayText", "speechText"],
          },
        },
        generation_config: {
          // On gemini-4-hydrogen, input/thinking/output share the token budget.
          // Keep thinking low and max_output_tokens generous so JSON is never truncated.
          thinking_level: "low",
          max_output_tokens: 2048,
        },
      },
      { signal: controller.signal }
    );

    const raw = interaction.output_text?.trim();
    if (!raw) return null;

    const jsonText = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(jsonText) as {
      detectedLanguage?: AppLanguage;
      displayText?: string;
      speechText?: string;
    };

    if (!parsed.displayText?.trim()) return null;

    const lang = parsed.detectedLanguage ?? params.detectedLanguage;
    return {
      detectedLanguage: lang,
      displayText: parsed.displayText.trim(),
      speechText: (parsed.speechText?.trim() || buildSpeechTranscript(parsed.displayText, lang)),
      modelUsed: cfg.chatModel,
    };
  } catch {
    // Graceful fallback to deterministic multilingual response so chat never breaks
    return null;
  } finally {
    clearTimeout(timer);
  }
}
