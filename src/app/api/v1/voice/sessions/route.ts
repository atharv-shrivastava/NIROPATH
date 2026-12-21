import { randomUUID } from "crypto";
import { envelopeOk, makeRequestId } from "@/lib/backend/envelope";
import { emitOutboxEvent } from "@/lib/backend/events";

export async function POST(request: Request) {
  const requestId = makeRequestId();
  let locale = "en-IN";
  try {
    const body = (await request.json()) as { locale?: string };
    if (body.locale) locale = body.locale;
  } catch {
    // default locale
  }

  const sessionId = `vs_${randomUUID().slice(0, 12)}`;
  const cancellationToken = `cancel_${randomUUID().slice(0, 10)}`;

  emitOutboxEvent({
    type: "voice.transcript.finalized",
    correlationId: requestId,
    payload: { voice_session_id: sessionId, locale },
  });

  return envelopeOk(
    {
      voice_session_id: sessionId,
      locale,
      supported_locales: ["en-IN", "hi-IN", "hinglish"],
      supported_codecs: ["audio/wav", "audio/webm;codecs=opus"],
      max_duration_seconds: 90,
      cancellation_token: cancellationToken,
      tts_events_supported: ["speaking", "listening", "thinking", "action_complete"],
      tts_provider: "gemini_developer_api_v1beta_interactions",
      tts_models: ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"],
      viseme_sync_mode: "gemini_wav_web_audio_analyser_with_caption_fallback",
    },
    { requestId, locale }
  );
}
