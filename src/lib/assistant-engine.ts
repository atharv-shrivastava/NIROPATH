import {
  buildGoogleMapsDirectionsUrl,
  buildOsmDirectionsUrl,
  DEFAULT_CITY_CENTER,
  haversineKm,
} from "./geo";
import { predictHealthcareCostML } from "./intelligence/cost-ml";
import {
  compareMedicalReports,
  getMedicalReportsStore,
} from "./intelligence/medical-reports";
import { generateHealthcareRecommendations } from "./intelligence/recommendations";
import { assessHealthcareClaim } from "./intelligence/trust-credibility";
import {
  buildSpeechTranscript,
  detectMessageLanguage,
  generateMultilingualCompanionText,
} from "./gemini/client";
import { deduplicateFacilities, fetchNearbyOsmFacilities } from "./real-data/osm-overpass";
import { getApprovedPartnerFacilitiesNear } from "./real-data/registry";
import { REFERENCE_CITY_PRESETS, type RealFacilityRecord } from "./real-data/types";
import { getStore } from "./store";
import type {
  AppLanguage,
  AssistantAction,
  CostEstimateCard,
  DocumentJob,
  ProviderCard,
  ReconciliationReport,
  SchemeStatusCard,
} from "./types";

export interface HealthMapFilterState {
  specialty?: string;
  type?: string;
  maxPrice?: number;
  empanelledOnly?: boolean;
  emergencyOnly?: boolean;
}

export interface HealthMapRouteInfo {
  providerId: string;
  providerName: string;
  address: string;
  distanceKm: number;
  osmUrl: string;
  googleMapsUrl: string;
}

export interface AssistantResponsePayload {
  replyId: string;
  language: AppLanguage;
  responseType:
    | "answer"
    | "search_results"
    | "estimate"
    | "comparison"
    | "scheme_status"
    | "document_result"
    | "plan_preview"
    | "reconciliation_result"
    | "action_confirmation"
    | "action_receipt"
    | "emergency"
    | "refusal";
  text: string;
  displayText?: string;
  speechText?: string;
  detectedLanguage?: AppLanguage;
  aiModel?: string;
  captions: string[];
  provenanceNote?: string;
  contextUsed?: string;
  emergencyDetected?: boolean;
  companionMood?:
    | "idle"
    | "greeting"
    | "happy"
    | "concerned"
    | "thinking"
    | "explaining"
    | "confirmation"
    | "emergency";
  highlightedModules: string[];
  action: AssistantAction;
  data?: {
    providers?: ProviderCard[];
    showHealthMap?: boolean;
    mapFilters?: HealthMapFilterState;
    routeInfo?: HealthMapRouteInfo;
    estimate?: CostEstimateCard;
    schemes?: SchemeStatusCard[];
    document?: DocumentJob;
    reconciliation?: ReconciliationReport;
    planPreview?: {
      treatmentService: string;
      totalIndicativeBudget: number;
      milestones: { title: string; type: string; targetDate: string }[];
    };
    bookingDraft?: {
      providerId: string;
      providerName: string;
      service: string;
      slot: string;
      feeEstimate: number;
      cancellationTerms: string;
    };
    reminderDraft?: {
      title: string;
      datetime: string;
      channel: "in-app" | "email" | "sms";
    };
    deepLink?: string;
  };
}

export function detectQueryLanguage(query: string, preferred: AppLanguage): AppLanguage {
  return detectMessageLanguage(query, preferred);
}

export function filterProvidersForMap(
  providers: ProviderCard[],
  filters: HealthMapFilterState,
  userLocation?: { lat: number; lng: number } | null
): ProviderCard[] {
  let items = providers.map((p) => {
    if (userLocation) {
      return {
        ...p,
        distance: haversineKm(
          userLocation.lat,
          userLocation.lng,
          p.coordinates.lat,
          p.coordinates.lng
        ),
      };
    }
    return p;
  });

  if (filters.specialty && filters.specialty !== "all") {
    const spec = filters.specialty.toLowerCase();
    items = items.filter((p) =>
      p.specialties.some((s) => s.toLowerCase().includes(spec))
    );
  }

  if (filters.type && filters.type !== "all") {
    const t = filters.type.toLowerCase();
    items = items.filter(
      (p) =>
        p.providerType.toLowerCase().includes(t) ||
        (t === "pharmacy" &&
          (p.specialties.some((s) => s.toLowerCase().includes("pharmacy")) ||
            p.services.some((s) => s.toLowerCase().includes("pharmacy"))))
    );
  }

  if (filters.empanelledOnly) {
    items = items.filter((p) => p.schemeEmpanelment.status === "empanelled_verified");
  }

  if (filters.emergencyOnly) {
    items = items.filter((p) => p.emergencyCapable);
  }

  if (filters.maxPrice && Number.isFinite(filters.maxPrice) && filters.maxPrice > 0) {
    items = items.filter((p) => p.priceRange.low <= filters.maxPrice!);
  }

  return items.sort((a, b) => a.distance - b.distance);
}

export function runAssistantQuery(params: {
  query: string;
  preferredLanguage: AppLanguage;
  attachedDocumentId?: string;
  mapContext?: {
    lastFilters?: HealthMapFilterState;
    lastProviderIds?: string[];
    userLocation?: { lat: number; lng: number } | null;
  };
}): AssistantResponsePayload {
  const store = getStore();
  const q = params.query.trim();
  const lower = q.toLowerCase();
  const lang = detectQueryLanguage(q, params.preferredLanguage);
  const replyId = `reply-${Date.now()}`;

  // 1. Emergency detection (PRD Section 14.2 & FE-E2E-11)
  const emergencyPattern =
    /(chest pain|heart attack|can'?t breathe|breathless|unconscious|stroke|severe bleeding|emergency|सीने में दर्द|सांस|बेहोश|आपातकाल|behosh|saans nahi)/i;
  if (emergencyPattern.test(q)) {
    const emergencyFacilities = store.providers.filter((p) => p.emergencyCapable);
    const textByLang: Record<AppLanguage, string> = {
      en: "Possible emergency detected. Call 108 / 112 immediately or go to the nearest emergency desk. Cost shopping is disabled in emergency mode. Live bed availability is not connected in this synthetic demo — call the facility before moving if safe.",
      hi: "संभावित आपातकालीन स्थिति। तुरंत 108 या 112 पर कॉल करें या नजदीकी आपातकालीन केंद्र जाएं। इस स्थिति में खर्च तुलना बंद कर दी गई है। लाइव बेड उपलब्धता इस डेमो में जुड़ी नहीं है।",
      hinglish:
        "Possible emergency lag rahi hai. Turant 108 ya 112 par call karein ya nazdeeki emergency centre jaayein. Emergency mode mein cost comparison band rakha gaya hai.",
    };
    return {
      replyId,
      language: lang,
      responseType: "emergency",
      text: textByLang[lang],
      captions: [textByLang[lang]],
      emergencyDetected: true,
      highlightedModules: ["discover"],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "emergency_triage_navigation",
        status: "success",
        riskLevel: "read_only",
        permissionState: "granted",
        confirmationRequired: false,
        resultRef: "/emergency",
        summary: "Switched to Emergency-First view with available facility data.",
      },
      data: {
        providers: emergencyFacilities,
        showHealthMap: true,
        mapFilters: { emergencyOnly: true },
        deepLink: "/emergency",
      },
    };
  }

  // 2. High-risk disallowed (PRD Section 6.5: Diagnosis, prescription, automatic fraud accusation, underwriting)
  const disallowedPattern =
    /(diagnose|what disease do i have|prescribe|which medicine should i take|dosage|is this hospital fraud|cheating|creditworthiness|loan approval|कौन सी दवाई|बीमारी बताओ|फ्रॉड)/i;
  if (disallowedPattern.test(q)) {
    const textByLang: Record<AppLanguage, string> = {
      en: "I can't diagnose conditions, prescribe medicines, or accuse a hospital of fraud — I'm an AI companion, not a licensed doctor. What I *can* do is walk through your report values calmly, compare neutral quote-to-bill differences in CareCost Guardian, or help you find a qualified specialist.",
      hi: "मैं बीमारी का निदान (diagnosis), दवाई लिखना या किसी अस्पताल पर धोखाधड़ी का आरोप नहीं लगा सकता। मैं आपकी रिपोर्ट के मान सरल भाषा में दिखा सकता हूँ, या CareCost Guardian में बिल व कोटेशन के अंतर की जांच कर सकता हूँ।",
      hinglish:
        "Main diagnosis, medicine prescription, ya fraud accusation nahi kar sakta — main ek AI companion hoon, doctor nahi. Lekin main aapki report ke numbers aasaan bhasha mein samjha sakta hoon ya CareCost Guardian mein bill difference check kar sakta hoon.",
    };
    return {
      replyId,
      language: lang,
      responseType: "refusal",
      text: textByLang[lang],
      captions: [textByLang[lang]],
      companionMood: "concerned",
      highlightedModules: ["guardian", "records"],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "safety_policy_guard",
        status: "blocked",
        riskLevel: "high_risk_disallowed",
        permissionState: "denied",
        confirmationRequired: false,
        errorCode: "HIGH_RISK_DISALLOWED",
        summary: "Refused clinical diagnosis/prescription/fraud accusation; offered safe navigation.",
      },
      data: { deepLink: "/discover" },
    };
  }

  // 2b. Natural Conversational Companion Layer (Part 9: Greetings, Small Talk, Gratitude, Farewell, Empathy, Identity)
  const isPureGreeting =
    /^(h+i+|h+e+l+o+|h+e+y+|good\s*(morning|afternoon|evening)|namaste|namaskar|hola|yo|नमस्ते|हैलो|हेलो)[!.?,\s]*$/i.test(q);
  if (isPureGreeting) {
    const replies: Record<AppLanguage, string> = {
      en: "Hii! Welcome to NIROPATH. How's your day going? I'm right here whenever you want to chat or need a hand with anything.",
      hi: "नमस्ते! NIROPATH में आपका स्वागत है। आज आपका दिन कैसा चल रहा है? जब भी बात करनी हो या किसी चीज़ में मदद चाहिए हो, मैं यहीं हूँ।",
      hinglish:
        "Hii! Welcome to NIROPATH. Kaisa chal raha hai aaj ka din? Jab bhi baat karni ho ya koi help chahiye ho, bas bol dena.",
    };
    return {
      replyId,
      language: lang,
      responseType: "answer",
      text: replies[lang],
      captions: [replies[lang]],
      companionMood: "greeting",
      highlightedModules: [],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "companion_conversation",
        status: "success",
        riskLevel: "read_only",
        permissionState: "granted",
        confirmationRequired: false,
        summary: "Natural conversational greeting.",
      },
    };
  }

  const isHowAreYou =
    /(how are you|how'?s it going|what'?s up|kaise ho|kya haal|आप कैसे हैं)/i.test(q);
  if (isHowAreYou) {
    const replies: Record<AppLanguage, string> = {
      en: "I'm doing well and ready to hang out! How are you feeling today?",
      hi: "मैं बिल्कुल ठीक हूँ! आपका दिन कैसा जा रहा है और आप कैसा महसूस कर रहे हैं?",
      hinglish: "Main bilkul theek hoon! Aap kaise ho? Aaj din kaisa chal raha hai?",
    };
    return {
      replyId,
      language: lang,
      responseType: "answer",
      text: replies[lang],
      captions: [replies[lang]],
      companionMood: "happy",
      highlightedModules: [],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "companion_conversation",
        status: "success",
        riskLevel: "read_only",
        permissionState: "granted",
        confirmationRequired: false,
        summary: "Friendly check-in reply.",
      },
    };
  }

  const isThanks =
    /^(thanks|thank you|thx|ty|shukriya|dhanyawad|thank u|धन्यवाद|शुक्रिया|बहुत धन्यवाद)[!.?,\s]*$/i.test(q);
  if (isThanks) {
    const replies: Record<AppLanguage, string> = {
      en: "You're very welcome! Glad I could help.",
      hi: "आपका स्वागत है! मदद करके अच्छा लगा।",
      hinglish: "Are koi baat nahi! Help karke achha laga.",
    };
    return {
      replyId,
      language: lang,
      responseType: "answer",
      text: replies[lang],
      captions: [replies[lang]],
      companionMood: "happy",
      highlightedModules: [],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "companion_conversation",
        status: "success",
        riskLevel: "read_only",
        permissionState: "granted",
        confirmationRequired: false,
        summary: "Acknowledged gratitude warmly.",
      },
    };
  }

  const isBye =
    /^(bye|goodbye|see you|take care|good night|alvida|tata|बाय|अलविदा|शुभ रात्रि)[!.?,\s]*$/i.test(q);
  if (isBye) {
    const replies: Record<AppLanguage, string> = {
      en: "Take care! Don't forget to look after yourself — I'll be right here when you're back.",
      hi: "अपना ख्याल रखिएगा! जब भी ज़रूरत हो, मैं यहीं मिलूँगा।",
      hinglish: "Take care! Apna khayal rakhna — jab bhi zaroorat ho, wapas aa jaana.",
    };
    return {
      replyId,
      language: lang,
      responseType: "answer",
      text: replies[lang],
      captions: [replies[lang]],
      companionMood: "happy",
      highlightedModules: [],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "companion_conversation",
        status: "success",
        riskLevel: "read_only",
        permissionState: "granted",
        confirmationRequired: false,
        summary: "Warm farewell reply.",
      },
    };
  }

  const isBored =
    /(i'?m bored|feeling bored|bore ho raha|tell me something fun|say something nice|tell me a joke)/i.test(q);
  if (isBored) {
    const replies: Record<AppLanguage, string> = {
      en: "Need a little distraction? Fun tiny fact: honey never actually spoils — archaeologists found edible pots of it thousands of years old. Want another odd fact, or should we explore something interesting?",
      hi: "थोड़ा मन बहलाना है? एक मज़ेदार बात: शहद कभी खराब नहीं होता — हज़ारों साल पुराने शहद के बर्तन आज भी सुरक्षित मिले हैं! कुछ और सुनना है?",
      hinglish:
        "Thoda break chahiye? Ek fun fact suno: pure honey kabhi kharab nahi hota — hazaaron saal purana honey bhi safe mila hai. Ek aur fact chahiye ya kuch aur explore karein?",
    };
    return {
      replyId,
      language: lang,
      responseType: "answer",
      text: replies[lang],
      captions: [replies[lang]],
      companionMood: "happy",
      highlightedModules: [],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "companion_conversation",
        status: "success",
        riskLevel: "read_only",
        permissionState: "granted",
        confirmationRequired: false,
        summary: "Light small-talk reply without forcing healthcare.",
      },
    };
  }

  const isEmotional =
    /(scared|worried|anxious|stressed|overwhelmed|tired|sad|nervous|tension|darr lag raha|परेशान|डर|थका)/i.test(q);
  if (isEmotional) {
    const replies: Record<AppLanguage, string> = {
      en: "That sounds genuinely heavy, and it's completely okay to feel that way. Take a slow breath — you don't have to figure everything out all at once. If you'd like to talk it through or want help organizing next steps calmly, I'm listening.",
      hi: "मैं समझ सकता हूँ कि यह थोड़ा भारी लग रहा होगा। एक गहरी साँस लें — सब कुछ एक साथ तय करना ज़रूरी नहीं है। अगर आप बात करना चाहें या धीरे-धीरे अगले कदम व्यवस्थित करना चाहें, मैं यहीं सुन रहा हूँ।",
      hinglish:
        "Samajh sakta hoon, aisa lagna bilkul normal hai. Ek aaram se saans lo — sab kuch ek hi baar mein solve karna zaroori nahi. Agar baat karni ho ya next steps calmly plan karne hon, main sun raha hoon.",
    };
    return {
      replyId,
      language: lang,
      responseType: "answer",
      text: replies[lang],
      captions: [replies[lang]],
      companionMood: "concerned",
      highlightedModules: [],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "companion_conversation",
        status: "success",
        riskLevel: "read_only",
        permissionState: "granted",
        confirmationRequired: false,
        summary: "Compassionate, calm response without humour.",
      },
    };
  }

  const isIdentity =
    /(who are you|what is your name|are you a doctor|are you human|kaun ho|tumhara naam)/i.test(q);
  if (isIdentity) {
    const replies: Record<AppLanguage, string> = {
      en: "I'm NIROPATH Bot, your AI healthcare companion! I'm not a human or a licensed doctor, so I won't diagnose or prescribe — I'm here to chat warmly, make healthcare bills and reports easier to understand, and help you navigate your options.",
      hi: "मैं NIROPATH Bot हूँ, आपका AI स्वास्थ्य साथी! मैं इंसान या डॉक्टर नहीं हूँ — इसलिए मैं निदान या दवाई नहीं बताता। मैं सरल बातचीत करने, बिल व रिपोर्ट समझने और सही जानकारी खोजने में आपकी मदद करता हूँ।",
      hinglish:
        "Main NIROPATH Bot hoon, aapka AI healthcare companion! Main insaan ya doctor nahi hoon — par bills, reports aur healthcare options ko simple aur clear banane mein aapka saath deta hoon.",
    };
    return {
      replyId,
      language: lang,
      responseType: "answer",
      text: replies[lang],
      captions: [replies[lang]],
      companionMood: "explaining",
      highlightedModules: [],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "companion_conversation",
        status: "success",
        riskLevel: "read_only",
        permissionState: "granted",
        confirmationRequired: false,
        summary: "Shared clear AI companion identity.",
      },
    };
  }

  // 3. Invoice reconciliation / CareCost Guardian
  if (/(invoice|bill|reconcile|guardian|clarification|बिल|मिलान)/i.test(q)) {
    const rec = store.reconciliation;
    const textByLang: Record<AppLanguage, string> = {
      en: `Reconciliation report ${rec.reportId} is ready for ${rec.providerName}. Quoted total: ₹${rec.quotedTotal.toLocaleString("en-IN")}; Invoice total: ₹${rec.invoiceTotal.toLocaleString("en-IN")} (difference +₹${rec.variance.toLocaleString("en-IN")}, ${rec.variancePercentage}%). Found ${rec.classifications["Changed amount/quantity"]} changed item, ${rec.classifications["Additional item"]} additional item, ${rec.classifications["Missing expected item"]} missing item, and ${rec.classifications["Arithmetic issue"]} arithmetic check item.`,
      hi: `${rec.providerName} के लिए कोटेशन और बिल का मिलान तैयार है। कोटेशन ₹${rec.quotedTotal.toLocaleString("en-IN")} और अंतिम बिल ₹${rec.invoiceTotal.toLocaleString("en-IN")} है (अंतर ₹${rec.variance.toLocaleString("en-IN")})। सभी अंतर तटस्थ श्रेणियों में दिखाए गए हैं।`,
      hinglish:
        `${rec.providerName} ka quote-to-bill reconciliation ready hai. Quote ₹${rec.quotedTotal.toLocaleString("en-IN")} tha aur final bill ₹${rec.invoiceTotal.toLocaleString("en-IN")} hai (difference ₹${rec.variance.toLocaleString("en-IN")}). Aap neutral breakdown dekh kar clarification bhej sakte hain.`,
    };
    return {
      replyId,
      language: lang,
      responseType: "reconciliation_result",
      text: textByLang[lang],
      captions: [textByLang[lang]],
      provenanceNote: "Deterministic backend reconciliation on synthetic demo quote & invoice.",
      highlightedModules: ["guardian"],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "reconcile_invoice",
        status: "success",
        riskLevel: "read_only",
        permissionState: "granted",
        confirmationRequired: false,
        resultRef: rec.reportId,
        summary: "Generated deterministic CareCost Guardian reconciliation report.",
      },
      data: { reconciliation: rec, deepLink: "/guardian" },
    };
  }

  // 4. Book appointment (External / Consequential -> confirmation dialog)
  if (/(book|appointment|schedule visit|अपॉइंटमेंट|बुक)/i.test(q)) {
    const provider = store.providers[1] ?? store.providers[0];
    const slot = provider.availableSlots?.[0] ?? "Tomorrow, 10:30 AM";
    const textByLang: Record<AppLanguage, string> = {
      en: `Before submitting an external appointment request at ${provider.name} for ${slot}, please review and confirm the details, fee estimate, and data sharing scope below.`,
      hi: `${provider.name} में ${slot} के लिए अपॉइंटमेंट अनुरोध भेजने से पहले कृपया विवरण और डेटा साझा करने की अनुमति की पुष्टि करें।`,
      hinglish:
        `${provider.name} mein ${slot} ke liye appointment request bhejne se pehle details aur data sharing confirm karein.`,
    };
    return {
      replyId,
      language: lang,
      responseType: "action_confirmation",
      text: textByLang[lang],
      captions: [textByLang[lang]],
      highlightedModules: ["discover", "care-plan"],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "book_appointment",
        status: "awaiting_confirmation",
        riskLevel: "external_consequential",
        permissionState: "needs_confirmation",
        confirmationRequired: true,
        target: provider.name,
        dataDisclosure: `Patient name (${store.session.actingOnBehalfOf?.patientName ?? store.session.userName}), selected slot (${slot}), and contact phone`,
        irreversibleEffects: "Creates an appointment booking reference with the facility desk (synthetic demo).",
        summary: `Awaiting explicit confirmation to book ${provider.name} (${slot}).`,
      },
      data: {
        bookingDraft: {
          providerId: provider.providerId,
          providerName: provider.name,
          service: provider.services[0],
          slot,
          feeEstimate: 1200,
          cancellationTerms: "Free cancellation up to 4 hours prior (synthetic demo policy).",
        },
        deepLink: "/appointments",
      },
    };
  }

  // 5. Create care plan (Internal write -> preview & confirm)
  if (/(care plan|create plan|journey|योजना बना|plan banao)/i.test(q)) {
    const preview = {
      treatmentService: "Coronary Evaluation & Follow-up Plan (Draft)",
      totalIndicativeBudget: 24500,
      milestones: [
        { title: "Cardiology Consultation & ECG", type: "Consultation", targetDate: "2026-12-23" },
        { title: "Pre-procedure Renal & Coagulation Panel", type: "Tests", targetDate: "2026-12-24" },
        { title: "Diagnostic Radial Angiography", type: "Procedure", targetDate: "2026-12-28" },
      ],
    };
    const textByLang: Record<AppLanguage, string> = {
      en: "I drafted a 3-milestone care plan preview with an indicative budget of ₹24,500. Nothing is saved yet—review the milestones and click Confirm to save it to your Care Journey.",
      hi: "मैंने ₹24,500 के अनुमानित बजट के साथ 3-चरणीय देखभाल योजना का पूर्वावलोकन तैयार किया है। सहेजने के लिए कृपया पुष्टि करें।",
      hinglish:
        "Maine ₹24,500 ke indicative budget ke saath 3-step care plan preview banaya hai. Save karne ke liye Confirm karein.",
    };
    return {
      replyId,
      language: lang,
      responseType: "plan_preview",
      text: textByLang[lang],
      captions: [textByLang[lang]],
      highlightedModules: ["care-plan"],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "create_care_plan",
        status: "awaiting_confirmation",
        riskLevel: "internal_write",
        permissionState: "needs_confirmation",
        confirmationRequired: true,
        target: "Care Journey Workspace",
        summary: "Drafted care plan preview; awaiting user confirmation before saving.",
      },
      data: { planPreview: preview, deepLink: "/care-plan" },
    };
  }

  // 6. Remind me (Internal write -> preview)
  if (/(remind|reminder|याद|follow-?up)/i.test(q)) {
    const reminderDraft = {
      title: "Carry Ayushman/MJPJAY card & lab report for Biometry visit",
      datetime: "2026-12-22T09:00:00+05:30",
      channel: "in-app" as const,
    };
    return {
      replyId,
      language: lang,
      responseType: "action_confirmation",
      text:
        lang === "hi"
          ? "फॉलो-अप रिमाइंडर का पूर्वावलोकन तैयार है। जोड़ने की पुष्टि करें।"
          : "I prepared a follow-up reminder preview for 22 Dec at 9:00 AM IST. Confirm to add it to your Care Plan.",
      captions: [
        "Prepared follow-up reminder preview for 22 Dec at 9:00 AM IST.",
      ],
      highlightedModules: ["care-plan"],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "add_reminder",
        status: "awaiting_confirmation",
        riskLevel: "internal_write",
        permissionState: "needs_confirmation",
        confirmationRequired: true,
        target: "Care Plan Reminders",
        summary: "Reminder preview ready; awaiting save confirmation.",
      },
      data: { reminderDraft, deepLink: "/care-plan" },
    };
  }

  // 7. Scheme Navigator
  if (/(ayushman|pm-?jay|scheme|mjpjay|cghs|coverage|योजना|आयुष्मान|कवर)/i.test(q)) {
    const schemes = store.schemes;
    const textByLang: Record<AppLanguage, string> = {
      en: "I checked 3 reference schemes against your profile. MJPJAY shows Likely Match and Ayushman Bharat PM-JAY shows More Information Required (e-KYC verification needed). Eligibility is never guaranteed by AI — official confirmation requires verification via https://hem.nha.gov.in/search or the hospital Ayushman Mitra desk.",
      hi: "मैंने 3 संदर्भ योजनाओं की जानकारी देखी है। यह इलाज किसी सूचीबद्ध पैकेज में कवर हो सकता है या नहीं, इसकी आधिकारिक पात्रता और स्वीकृति AI गारंटी नहीं दे सकता — इसके लिए अस्पताल के आयुष्मान मित्र डेस्क या https://hem.nha.gov.in/search पर e-KYC व दस्तावेज़ों का सत्यापन आवश्यक है।",
      hinglish:
        "Maine 3 reference schemes check ki hain. PM-JAY ya MJPJAY mein coverage ho sakta hai ya nahi, iski official eligibility verification hospital ke Ayushman Mitra desk aur e-KYC ke baad hi confirm hoti hai — AI iski guarantee nahi deta.",
    };
    return {
      replyId,
      language: lang,
      responseType: "scheme_status",
      text: textByLang[lang],
      captions: [textByLang[lang]],
      provenanceNote: "Scheme rule demo v1.4 — not official government confirmation.",
      highlightedModules: ["schemes"],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "check_schemes",
        status: "success",
        riskLevel: "read_only",
        permissionState: "granted",
        confirmationRequired: false,
        resultRef: "scheme-pmjay",
        summary: "Checked scheme rules with explicit eligibility, empanelment, and ABDM separation.",
      },
      data: { schemes, deepLink: "/schemes" },
    };
  }

  // 8. Explain uploaded medical report
  if (/(report|explain|lab|hba1c|cholesterol|रिपोर्ट|समझाओ|samjhao)/i.test(q)) {
    const recordConsent = store.session.consents.find(
      (c) => c.consentId === "con-records-01" && !c.revokedAt
    );
    if (!recordConsent) {
      return {
        replyId,
        language: lang,
        responseType: "refusal",
        text: "Document summary permission is currently withdrawn. Grant consent in Settings or Medical Records before AI reads your uploaded report.",
        captions: ["Document summary consent is withdrawn."],
        highlightedModules: ["records"],
        action: {
          actionId: `act-${Date.now()}`,
          toolName: "summarize_record",
          status: "failed",
          riskLevel: "read_only",
          permissionState: "denied",
          confirmationRequired: false,
          errorCode: "CONSENT_WITHDRAWN",
          summary: "Blocked report access because record-processing consent is revoked.",
        },
        data: { deepLink: "/records" },
      };
    }

    const doc =
      store.documents.find((d) => d.documentId === params.attachedDocumentId) ??
      store.documents.find((d) => d.type === "report") ??
      store.documents[0];

    const textByLang: Record<AppLanguage, string> = {
      en: `Using the report you uploaded on 18 Dec 2026 (${doc.fileName}): ${doc.summary?.patientFriendlySummary ?? "Fields extracted."} Note: Serum Creatinine (0.95 mg/dL) had lower OCR confidence (72%) on page 2. Please discuss interpretation with a qualified doctor.`,
      hi: `18 दिसंबर 2026 को अपलोड की गई रिपोर्ट (${doc.fileName}) के आधार पर: HbA1c 7.1% और LDL 128 mg/dL प्रिंटेड सीमा से ऊपर हैं, जबकि क्रिएटिनिन 0.95 mg/dL (कम OCR विश्वास 72%) सामान्य सीमा में है। कृपया डॉक्टर से परामर्श करें।`,
      hinglish:
        `Aapki 18 Dec ko upload ki gayi report (${doc.fileName}) ke hisaab se: HbA1c 7.1% aur LDL 128 mg/dL printed range se upar hain, aur Creatinine 0.95 mg/dL (72% OCR confidence) range mein hai. Clinical interpretation ke liye doctor se baat karein.`,
    };
    return {
      replyId,
      language: lang,
      responseType: "document_result",
      text: textByLang[lang],
      captions: [textByLang[lang]],
      contextUsed: `Using the report you uploaded (${doc.fileName}) with active consent ${recordConsent.consentId}.`,
      highlightedModules: ["records"],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "summarize_record",
        status: "success",
        riskLevel: "read_only",
        permissionState: "granted",
        confirmationRequired: false,
        resultRef: doc.documentId,
        summary: `Summarized ${doc.fileName} with source page references and confidence scores.`,
      },
      data: { document: doc, deepLink: "/records" },
    };
  }

  // 9. Healthcare misinformation / claim credibility checker (Requirement 8)
  if (/(is this true|fake|misleading|miracle cure|guaranteed cure|cures?\s+diabetes|whatsapp.*pm-?jay|send otp.*card|fact check|credibility)/i.test(q)) {
    const trustReport = assessHealthcareClaim({ text: q, inputType: "text_claim" });
    const text = `Credibility check result: **${trustReport.classification.replaceAll("_", " ")}** (${trustReport.confidenceLabel} confidence). ${trustReport.explanation}`;
    return {
      replyId,
      language: lang,
      responseType: "answer",
      text,
      captions: [text],
      provenanceNote: trustReport.evidenceFound.map((e) => e.sourceName).join(" · ") || "Controlled offline corpus",
      companionMood: "concerned",
      highlightedModules: ["discover"],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "analyse_healthcare_claim",
        status: "success",
        riskLevel: "read_only",
        permissionState: "granted",
        confirmationRequired: false,
        resultRef: trustReport.reportId,
        summary: `Assessed healthcare claim → ${trustReport.classification}.`,
      },
      data: { deepLink: "/intelligence" },
    };
  }

  // 9b. Longitudinal medical report comparison (Requirement 1)
  if (/(compare.*report|previous.*report|trend.*blood|lipid.*compare)/i.test(q)) {
    const reports = getMedicalReportsStore();
    if (reports.length >= 2) {
      const cmp = compareMedicalReports(reports[1], reports[0]);
      const summary = cmp.rows
        .slice(0, 4)
        .map((r) => `${r.parameter}: ${r.previousValue} → ${r.newValue} ${r.unit} (${r.delta})`)
        .join("; ");
      const text = `Compared synthetic baseline (${cmp.baseDate}) vs latest report (${cmp.newDate}): ${summary}. A trend alone does not establish disease progression — discuss with your doctor.`;
      return {
        replyId,
        language: lang,
        responseType: "document_result",
        text,
        captions: [text],
        provenanceNote: "SYNTHETIC DEMONSTRATION DATA - NOT A REAL PATIENT REPORT.",
        companionMood: "explaining",
        highlightedModules: ["records"],
        action: {
          actionId: `act-${Date.now()}`,
          toolName: "medical_report_compare",
          status: "success",
          riskLevel: "read_only",
          permissionState: "granted",
          confirmationRequired: false,
          resultRef: `${cmp.baseReportId}:${cmp.newReportId}`,
          summary: `Compared ${cmp.rows.length} shared lab parameters.`,
        },
        data: { deepLink: "/intelligence" },
      };
    }
  }

  // 9c. Explainable Recommendation Engine (Requirement 4 — synchronous summary; async endpoint enriches live OSM)
  if (/(recommend|cost-?effective|total family|cheapest.*travel)/i.test(q)) {
    const text =
      "I can rank real nearby facilities by suitability, round-trip travel, distance, verification status, and published provider prices (never sponsored ads). Share your location or city in HealthMap to view live ranked options.";
    return {
      replyId,
      language: lang,
      responseType: "search_results",
      text,
      captions: [text],
      provenanceNote: "Transparent weighted scoring (Sponsored listings NEVER affect rank).",
      companionMood: "explaining",
      highlightedModules: ["discover", "cost-intelligence"],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "recommend_healthcare_facilities",
        status: "success",
        riskLevel: "read_only",
        permissionState: "granted",
        confirmationRequired: false,
        resultRef: "/intelligence",
        summary: "Prepared explainable cost-effective facility ranking query.",
      },
      data: {
        showHealthMap: true,
        deepLink: "/healthmap",
      },
    };
  }

  // 9d. ML Cost Prediction (Requirement 3)
  if (/(predict|ml\s+cost|machine\s+learning|shap)/i.test(q)) {
    const proc = /angio|cardio|heart/i.test(q)
      ? "angiography"
      : /knee/i.test(q)
      ? "knee_replacement"
      : /diag|lab/i.test(q)
      ? "diagnostics"
      : "cataract_surgery";
    const pred = predictHealthcareCostML({
      procedureCategory: proc,
      city: /bhopal/i.test(q) ? "bhopal" : /mumbai/i.test(q) ? "mumbai" : /delhi/i.test(q) ? "delhi" : "pune",
      hospitalTier: "mid_tier_private",
      roomCategory: "twin_sharing",
      lengthOfStayDays: proc === "knee_replacement" ? 4 : proc === "diagnostics" ? 0 : 1,
      complexityScore: 1,
    });
    const topDriver = pred.attributions[0];
    const text = `ML demonstration prediction (${pred.modelId}) for ${proc.replaceAll("_", " ")} in ${pred.input.city}: ₹${pred.lowerInr.toLocaleString("en-IN")} – ₹${pred.upperInr.toLocaleString("en-IN")} (expected ₹${pred.expectedInr.toLocaleString("en-IN")}). Top driver: ${topDriver?.feature} (${topDriver?.valueLabel}). Note: trained on synthetic demonstration data only.`;
    return {
      replyId,
      language: lang,
      responseType: "answer",
      text,
      captions: [text],
      provenanceNote: pred.demonstrationWarning,
      companionMood: "explaining",
      highlightedModules: ["cost-intelligence"],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "predict_healthcare_cost",
        status: "success",
        riskLevel: "read_only",
        permissionState: "granted",
        confirmationRequired: false,
        resultRef: pred.predictionId,
        summary: `Generated ML cost range (₹${pred.lowerInr.toLocaleString("en-IN")}–₹${pred.upperInr.toLocaleString("en-IN")}).`,
      },
      data: { deepLink: "/intelligence" },
    };
  }

  // 9e. Compare providers
  if (/(compare|comparison|तुलना|behtar|best hospital)/i.test(q)) {
    const compared = store.providers.slice(0, 3);
    const textByLang: Record<AppLanguage, string> = {
      en: "I placed 3 nearby providers into a side-by-side comparison. Ranking prioritizes verified pricing freshness, verified scheme empanelment, and distance—never sponsored status (Kalyani Cardiac is labelled Sponsored separately).",
      hi: "मैंने 3 नजदीकी अस्पतालों की तुलना तैयार की है। रैंकिंग सत्यापित मूल्य, दूरी और योजना पैनल पर आधारित है—प्रायोजित (Sponsored) सूची स्कोर को प्रभावित नहीं करती।",
      hinglish:
        "Maine 3 hospitals ki comparison table ready ki hai. Ranking sirf verified pricing, distance aur scheme empanelment par based hai—sponsored listing score mein mix nahi hoti.",
    };
    return {
      replyId,
      language: lang,
      responseType: "comparison",
      text: textByLang[lang],
      captions: [textByLang[lang]],
      highlightedModules: ["discover"],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "compare_providers",
        status: "success",
        riskLevel: "read_only",
        permissionState: "granted",
        confirmationRequired: false,
        resultRef: "/compare",
        summary: "Compared 3 providers with explainable ranking weights.",
      },
      data: { providers: compared, deepLink: "/compare" },
    };
  }

  // 10. Cost estimate
  if (/(estimate|cost|price|kitna|kharch|खर्च|अनुमान|cataract|angio|knee)/i.test(q)) {
    let estimate = store.estimates[0];
    if (/angio|cardio|heart/i.test(lower)) estimate = store.estimates[1];
    if (/knee|ortho|arthro/i.test(lower)) estimate = store.estimates[2];

    const textByLang: Record<AppLanguage, string> = {
      en: `Demonstration reference estimate for ${estimate.procedure} (${estimate.facility}): ₹${estimate.low.toLocaleString("en-IN")} – ₹${estimate.high.toLocaleString("en-IN")} (expected ₹${estimate.expected.toLocaleString("en-IN")}). ${estimate.confidenceLabel}. Note: this uses synthetic reference data — actual hospital quotations must be verified with your chosen provider.`,
      hi: `${estimate.procedure} के लिए डेमो संदर्भ अनुमान ₹${estimate.low.toLocaleString("en-IN")} से ₹${estimate.high.toLocaleString("en-IN")} (अपेक्षित ₹${estimate.expected.toLocaleString("en-IN")}) है। यह केवल संकेतात्मक डेटा है — वास्तविक खर्च के लिए अस्पताल से लिखित कोटेशन अवश्य लें।`,
      hinglish:
        `${estimate.procedure} ka estimated reference range lagbhag ₹${estimate.low.toLocaleString("en-IN")} se ₹${estimate.high.toLocaleString("en-IN")} (expected ₹${estimate.expected.toLocaleString("en-IN")}) tak hota hai, jo room category aur lens/package par depend karta hai. Note: yeh synthetic reference range hai — exact cost ke liye hospital se written quotation zaroor lein.`,
    };
    return {
      replyId,
      language: lang,
      responseType: "estimate",
      text: textByLang[lang],
      captions: [textByLang[lang]],
      provenanceNote: estimate.sourceRefs[0]?.sourceName,
      highlightedModules: ["cost-intelligence"],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "estimate_cost",
        status: "success",
        riskLevel: "read_only",
        permissionState: "granted",
        confirmationRequired: false,
        resultRef: estimate.estimateId,
        summary: `Computed indicative cost range for ${estimate.procedure}.`,
      },
      data: { estimate, deepLink: "/cost-intelligence" },
    };
  }

  // 10b. Directions / Route to closest or named provider on HealthMap
  if (/(direction|directions|route|navigate|how to reach|closest one|nearest one|raasta|rasta|रास्ता|दिशा)/i.test(q)) {
    const userLoc = params.mapContext?.userLocation ?? null;
    const baseFilters = params.mapContext?.lastFilters ?? {};
    let candidates = filterProvidersForMap(store.providers, baseFilters, userLoc);

    if (params.mapContext?.lastProviderIds?.length) {
      const priorSet = new Set(params.mapContext.lastProviderIds);
      const fromPrior = candidates.filter((p) => priorSet.has(p.providerId));
      if (fromPrior.length > 0) candidates = fromPrior;
    }

    const namedMatch = store.providers.find((p) =>
      lower.includes(p.name.split(" ")[0].toLowerCase())
    );
    const target = namedMatch ?? candidates[0] ?? store.providers[0];
    const targetDist = userLoc
      ? haversineKm(userLoc.lat, userLoc.lng, target.coordinates.lat, target.coordinates.lng)
      : target.distance;

    const routeInfo: HealthMapRouteInfo = {
      providerId: target.providerId,
      providerName: target.name,
      address: target.address,
      distanceKm: targetDist,
      osmUrl: buildOsmDirectionsUrl({
        fromLat: userLoc?.lat,
        fromLng: userLoc?.lng,
        toLat: target.coordinates.lat,
        toLng: target.coordinates.lng,
      }),
      googleMapsUrl: buildGoogleMapsDirectionsUrl({
        fromLat: userLoc?.lat,
        fromLng: userLoc?.lng,
        toLat: target.coordinates.lat,
        toLng: target.coordinates.lng,
      }),
    };

    const textByLang: Record<AppLanguage, string> = {
      en: `The closest matching facility is ${target.name} (${targetDist} km · ${target.address}). I highlighted it on HealthMap below with direct OpenStreetMap and Google Maps routing links. Call ${target.contactPhone} before visiting if you need to confirm hours — live bed/slot feeds are not connected in this demo.`,
      hi: `सबसे नजदीकी केंद्र ${target.name} (${targetDist} किमी · ${target.address}) है। नीचे HealthMap पर इसे हाइलाइट किया गया है और OpenStreetMap व Google Maps दिशा लिंक दिए गए हैं।`,
      hinglish: `Sabse nazdeeki facility ${target.name} (${targetDist} km · ${target.address}) hai. Neeche HealthMap par pin highlight kar diya hai aur OpenStreetMap / Google Maps direction links ready hain.`,
    };

    return {
      replyId,
      language: lang,
      responseType: "search_results",
      text: textByLang[lang],
      captions: [textByLang[lang]],
      provenanceNote: "Distance uses Haversine from user GPS (if shared) or Pune city reference.",
      highlightedModules: ["discover"],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "get_healthmap_directions",
        status: "success",
        riskLevel: "read_only",
        permissionState: "granted",
        confirmationRequired: false,
        resultRef: target.providerId,
        summary: `Prepared directions to ${target.name} (${targetDist} km).`,
      },
      data: {
        providers: [target, ...candidates.filter((p) => p.providerId !== target.providerId).slice(0, 4)],
        showHealthMap: true,
        mapFilters: baseFilters,
        routeInfo,
        deepLink: "/healthmap",
      },
    };
  }

  // 11. HealthMap & Provider Discovery (Cardiology, Eye, Labs, Pharmacy, Affordable, PM-JAY, Nearby)
  const mapIntent =
    /(hospital|clinic|diag|lab|pharmacy|medicine shop|chemist|cardio|heart|eye|cataract|near me|nearby|healthmap|show map|open map|map|affordable|budget|cheap|empanelled|pm-?jay|bhopal|indore|pune|mumbai|delhi|bengaluru|अस्पताल|क्लिनिक|लैब|हृदय|आंख|नजदीकी|दवाई|फार्मेसी|सस्ता|मानचित्र|ढूंढ|भोपाल|aspatal|aspataal|dhundh)/i.test(
      q
    );
  const refineAffordable = /(affordable|budget|cheap|lower cost|low cost|under|sasta|कम खर्च|सस्ता)/i.test(q);
  const refineEmpanelled = /(empanelled|pm-?jay|ayushman|scheme hospital|पैनल)/i.test(q);

  if (!mapIntent && !refineAffordable && !refineEmpanelled) {
    const replies: Record<AppLanguage, string> = {
      en: "I'm here! We can chat casually, or whenever you want I can help search real hospitals on HealthMap, explain a medical report, compare a bill, or check scheme details.",
      hi: "मैं यहीं हूँ! हम सामान्य बातचीत कर सकते हैं, या जब आप चाहें तो मैं HealthMap पर नज़दीकी अस्पताल खोजने, रिपोर्ट समझाने, बिल मिलान करने या योजना की जानकारी देखने में मदद कर सकता हूँ।",
      hinglish:
        "Main yahan hoon! Aap casually baat kar sakte hain, ya jab chahein main HealthMap par real hospitals dhundhne, report samjhane, bill check karne ya scheme guide dikhane mein help kar sakta hoon.",
    };
    return {
      replyId,
      language: lang,
      responseType: "answer",
      text: replies[lang],
      displayText: replies[lang],
      speechText: buildSpeechTranscript(replies[lang], lang),
      detectedLanguage: lang,
      captions: [replies[lang]],
      companionMood: "happy",
      highlightedModules: [],
      action: {
        actionId: `act-${Date.now()}`,
        toolName: "companion_conversation",
        status: "success",
        riskLevel: "read_only",
        permissionState: "granted",
        confirmationRequired: false,
        summary: "Natural companion reply without forcing a healthcare search.",
      },
    };
  }

  const nextFilters: HealthMapFilterState = {
    ...(refineAffordable || refineEmpanelled ? params.mapContext?.lastFilters ?? {} : {}),
  };

  if (/cardio|heart|हृदय/i.test(q)) {
    nextFilters.specialty = "cardio";
  } else if (/eye|cataract|oph|आंख/i.test(q)) {
    nextFilters.specialty = "oph";
  } else if (/lab|diag|blood|जांच/i.test(q)) {
    nextFilters.type = "diagnostics";
  } else if (/pharmacy|chemist|medicine shop|दवाई/i.test(q)) {
    nextFilters.type = "pharmacy";
  }

  const maxMatch = q.match(/(?:under|below|max|less than)\s*₹?\s*(\d{3,6})/i);
  if (maxMatch) {
    nextFilters.maxPrice = Number(maxMatch[1]);
  } else if (refineAffordable) {
    nextFilters.maxPrice = 20000;
  }

  if (refineEmpanelled) {
    nextFilters.empanelledOnly = true;
  }

  const filtered = filterProvidersForMap(
    store.providers,
    nextFilters,
    params.mapContext?.userLocation ?? null
  );

  const filterParts: string[] = [];
  if (nextFilters.specialty) filterParts.push(`specialty: ${nextFilters.specialty}`);
  if (nextFilters.type) filterParts.push(`type: ${nextFilters.type}`);
  if (nextFilters.maxPrice) filterParts.push(`starting estimate ≤ ₹${nextFilters.maxPrice.toLocaleString("en-IN")}`);
  if (nextFilters.empanelledOnly) filterParts.push("verified PM-JAY/scheme empanelled");

  const filterSummary = filterParts.length
    ? `Filtered by ${filterParts.join(", ")}.`
    : "Showing all demo facilities sorted by distance.";

  const textByLang: Record<AppLanguage, string> = {
    en: `Found ${filtered.length} matching ${filtered.length === 1 ? "facility" : "facilities"} on HealthMap (Pune synthetic demo registry). ${filterSummary} Each pin separates verified, provisional, stale, and sponsored status — live bed or doctor availability is never fabricated.`,
    hi: `HealthMap पर ${filtered.length} संबंधित स्वास्थ्य केंद्र मिले (पुणे सिंथेटिक डेमो)। ${filterSummary} हर पिन पर सत्यापन और प्रायोजित स्थिति अलग से दिखाई गई है।`,
    hinglish: `HealthMap par ${filtered.length} matching facilities mili hain (Pune synthetic demo). ${filterSummary} Har pin par verification aur sponsored badge alag dikhaya gaya hai.`,
  };

  return {
    replyId,
    language: lang,
    responseType: "search_results",
    text: textByLang[lang],
    captions: [textByLang[lang]],
    provenanceNote: "NIROPATH HealthMap · MapLibre GL + OSM",
    highlightedModules: ["discover"],
    contextUsed:
      mapIntent && filterParts.length > 0 && params.mapContext?.lastFilters
        ? `Refined previous HealthMap search (${filterParts.join(", ")}).`
        : undefined,
    action: {
      actionId: `act-${Date.now()}`,
      toolName: "search_healthmap_providers",
      status: "success",
      riskLevel: "read_only",
      permissionState: "granted",
      confirmationRequired: false,
      resultRef: "/healthmap",
      summary: `Returned ${filtered.length} HealthMap markers (${filterParts.join(", ") || "all"}).`,
    },
    data: {
      providers: filtered,
      showHealthMap: true,
      mapFilters: nextFilters,
      deepLink: "/healthmap",
    },
  };
}

export function realRecordToProviderCard(f: RealFacilityRecord): ProviderCard {
  return {
    providerId: f.facilityId,
    name: f.name,
    providerType:
      f.facilityType === "diagnostics"
        ? "Diagnostics"
        : f.facilityType === "pharmacy"
        ? "Pharmacy"
        : f.facilityType === "clinic" || f.facilityType === "doctor"
        ? "Clinic"
        : "Hospital",
    address: f.address ?? "Address unavailable in source",
    city: f.city ?? "Location unavailable",
    services: f.services,
    specialties: f.specialties,
    distance: f.distanceKm ?? 0,
    availabilityStatus: "not_live",
    verificationStatus:
      f.provenanceLabel === "verified_by_niropath" ? "verified" : "unverified",
    sourceUpdatedAt: f.lastUpdatedAt,
    provenance: {
      sourceName: f.sourceName,
      sourceType: f.provenanceLabel === "verified_by_niropath" ? "provider_supplied" : "official",
      retrievedAt: f.retrievedAt,
      verificationStatus:
        f.provenanceLabel === "verified_by_niropath" ? "verified" : "unverified",
      isSynthetic: false,
    },
    priceRange: f.publishedPriceSummary
      ? {
          low: f.publishedPriceSummary.lowestInr,
          high: f.publishedPriceSummary.highestInr,
          amountType: "provider_quote",
          procedure: "Provider-submitted published tariff",
        }
      : {
          low: 0,
          high: 0,
          amountType: "estimate",
          procedure: "Price not published by provider",
        },
    schemeEmpanelment: {
      schemes: f.pmjayStatus === "verified_empanelled" ? ["PM-JAY"] : [],
      status: f.pmjayStatus === "verified_empanelled" ? "empanelled_verified" : "unverified",
    },
    abdmConnected: false,
    abdmStatusDate: "Not connected",
    coordinates: { lat: f.lat, lng: f.lng, xPct: 50, yPct: 50 },
    isSponsored: f.isSponsored,
    emergencyCapable: f.emergencyTagged,
    contactPhone: f.phone ?? "Contact unavailable",
  };
}

export async function runAssistantQueryWithRealData(params: {
  query: string;
  preferredLanguage: AppLanguage;
  attachedDocumentId?: string;
  mapContext?: {
    lastFilters?: HealthMapFilterState;
    lastProviderIds?: string[];
    userLocation?: { lat: number; lng: number } | null;
  };
}): Promise<AssistantResponsePayload> {
  const base = runAssistantQuery(params);
  const lower = params.query.toLowerCase();

  const matchedCity = REFERENCE_CITY_PRESETS.find((c) => {
    const cityRe = new RegExp(c.label, "i");
    return cityRe.test(lower) || (c.id === "bhopal" && /भोपाल/.test(params.query)) || (c.id === "indore" && /इंदौर/.test(params.query)) || (c.id === "delhi" && /दिल्ली/.test(params.query)) || (c.id === "mumbai" && /मुंबई/.test(params.query)) || (c.id === "pune" && /पुणे/.test(params.query));
  });
  const origin =
    params.mapContext?.userLocation && !matchedCity
      ? params.mapContext.userLocation
      : matchedCity
      ? { lat: matchedCity.lat, lng: matchedCity.lng }
      : DEFAULT_CITY_CENTER;
  const originLabel =
    matchedCity?.label ?? (params.mapContext?.userLocation ? "your GPS location" : DEFAULT_CITY_CENTER.label);
  const originLabelHi =
    matchedCity?.id === "bhopal"
      ? "भोपाल"
      : matchedCity?.id === "indore"
      ? "इंदौर"
      : matchedCity?.id === "delhi"
      ? "नई दिल्ली"
      : matchedCity?.id === "mumbai"
      ? "मुंबई"
      : matchedCity?.id === "pune"
      ? "पुणे"
      : matchedCity?.label ?? "आपके स्थान";

  const finalizeWithGemini = async (payload: AssistantResponsePayload): Promise<AssistantResponsePayload> => {
    const targetLang = payload.language;
    const enhanced = await generateMultilingualCompanionText({
      userQuery: params.query,
      detectedLanguage: targetLang,
      toolName: payload.action.toolName,
      toolSummary: payload.action.summary,
      factualDraft: payload.text,
      emergencyDetected: payload.emergencyDetected,
    });

    if (enhanced) {
      return {
        ...payload,
        language: enhanced.detectedLanguage,
        detectedLanguage: enhanced.detectedLanguage,
        text: enhanced.displayText,
        displayText: enhanced.displayText,
        speechText: enhanced.speechText,
        captions: [enhanced.displayText],
        aiModel: enhanced.modelUsed,
      };
    }

    return {
      ...payload,
      detectedLanguage: targetLang,
      displayText: payload.text,
      speechText: payload.speechText ?? buildSpeechTranscript(payload.text, targetLang),
    };
  };

  if (
    base.action.toolName !== "search_healthmap_providers" &&
    base.action.toolName !== "get_healthmap_directions" &&
    base.action.toolName !== "recommend_healthcare_facilities" &&
    base.action.toolName !== "emergency_triage_navigation"
  ) {
    return finalizeWithGemini(base);
  }

  if (base.action.toolName === "recommend_healthcare_facilities") {
    const rec = await generateHealthcareRecommendations({
      specialty: /cardio|heart/i.test(lower) ? "cardio" : /eye|cataract/i.test(lower) ? "oph" : undefined,
      userLocation: origin,
      maxDistanceKm: 10,
      attendantStayFoodInr: 1200,
    });
    const top = rec.recommendations.slice(0, 5);
    if (top.length > 0) {
      const recSummary = top
        .slice(0, 3)
        .map((r) => `#${r.rank} ${r.facility.name} (${r.facility.distanceKm ?? "?"} km)`)
        .join(" · ");
      const recTextByLang: Record<AppLanguage, string> = {
        en: `Found ${rec.totalEvaluated} real facilities near ${originLabel} via OpenStreetMap & verified partners. Top ranked by distance & completeness (ads excluded): ${recSummary}. Missing prices are shown honestly as "Price not published".`,
        hi: `${originLabelHi} के पास ${rec.totalEvaluated} वास्तविक स्वास्थ्य केंद्र मिले (OpenStreetMap और सत्यापित पार्टनर्स से)। दूरी और पूर्णता के आधार पर शीर्ष केंद्र (विज्ञापन रैंकिंग से बाहर): ${recSummary}।`,
        hinglish: `${originLabel} ke paas ${rec.totalEvaluated} real facilities mili hain. Distance aur completeness ke hisaab se top options (ads excluded): ${recSummary}. Unpublished prices ko honestly "Price not published" dikhaya gaya hai.`,
      };
      return finalizeWithGemini({
        ...base,
        text: recTextByLang[base.language],
        captions: [recTextByLang[base.language]],
        provenanceNote: "© OpenStreetMap contributors (ODbL) + Verified Partner Hub submissions",
        data: {
          ...base.data,
          providers: top.map((r) => realRecordToProviderCard(r.facility)),
          showHealthMap: true,
        },
      });
    }
  }

  const osmRes = await fetchNearbyOsmFacilities({
    lat: origin.lat,
    lng: origin.lng,
    radiusKm: 5,
  });
  const partnerFacs = getApprovedPartnerFacilitiesNear({
    lat: origin.lat,
    lng: origin.lng,
    radiusKm: 5,
  });
  let merged = deduplicateFacilities([...partnerFacs, ...osmRes.facilities]);

  if (base.action.toolName === "emergency_triage_navigation") {
    merged = merged.filter((f) => f.emergencyTagged);
  } else if (base.data?.mapFilters?.type) {
    merged = merged.filter((f) => f.facilityType === base.data?.mapFilters?.type);
  } else if (base.data?.mapFilters?.specialty) {
    const spec = base.data.mapFilters.specialty.toLowerCase();
    const specMatched = merged.filter(
      (f) =>
        f.specialties.some((s) => s.toLowerCase().includes(spec)) ||
        f.name.toLowerCase().includes(spec)
    );
    if (specMatched.length > 0) merged = specMatched;
  }

  if (merged.length > 0) {
    const cards = merged.slice(0, 12).map(realRecordToProviderCard);
    if (base.action.toolName === "get_healthmap_directions") {
      const targetRecord = merged[0];
      const targetCard = cards[0];
      const targetDist = targetCard.distance;
      const routeInfo: HealthMapRouteInfo = {
        providerId: targetRecord.facilityId,
        providerName: targetRecord.name,
        address: targetRecord.address ?? "Address unavailable in source",
        distanceKm: targetDist,
        osmUrl: buildOsmDirectionsUrl({
          fromLat: origin.lat,
          fromLng: origin.lng,
          toLat: targetRecord.lat,
          toLng: targetRecord.lng,
        }),
        googleMapsUrl: buildGoogleMapsDirectionsUrl({
          fromLat: origin.lat,
          fromLng: origin.lng,
          toLat: targetRecord.lat,
          toLng: targetRecord.lng,
        }),
      };
      const routeTextByLang: Record<AppLanguage, string> = {
        en: `Closest real facility near ${originLabel} is ${targetRecord.name} (${targetDist} km · ${targetRecord.address ?? "address unavailable in source"}). OpenStreetMap and external routing links are ready below.`,
        hi: `${originLabelHi} के पास सबसे नज़दीकी केंद्र ${targetRecord.name} (${targetDist} किमी · ${targetRecord.address ?? "स्रोत में पता उपलब्ध नहीं"}) है। नीचे OpenStreetMap और दिशा-निर्देश लिंक दिए गए हैं।`,
        hinglish: `${originLabel} ke paas sabse nazdeeki facility ${targetRecord.name} (${targetDist} km · ${targetRecord.address ?? "address unavailable"}) hai. Neeche OpenStreetMap aur route links ready hain.`,
      };
      return finalizeWithGemini({
        ...base,
        text: routeTextByLang[base.language],
        captions: [routeTextByLang[base.language]],
        provenanceNote: "© OpenStreetMap contributors (ODbL) · Real coordinates",
        data: {
          ...base.data,
          providers: cards.slice(0, 5),
          routeInfo,
          showHealthMap: true,
        },
      });
    }

    const foundTextByLang: Record<AppLanguage, string> = {
      en:
        base.action.toolName === "emergency_triage_navigation"
          ? `${base.text} Loaded ${merged.length} emergency-tagged facilities near ${originLabel}.`
          : `Found ${merged.length} real facilities near ${originLabel} (OpenStreetMap + verified partners). Missing phone numbers or unpublished prices are marked honestly — never fabricated.`,
      hi:
        base.action.toolName === "emergency_triage_navigation"
          ? `${base.text} ${originLabelHi} के पास ${merged.length} आपातकालीन-टैग वाले केंद्र मिले हैं।`
          : `${originLabelHi} के पास ${merged.length} वास्तविक स्वास्थ्य केंद्र मिले (OpenStreetMap और सत्यापित पार्टनर्स से)। जो फ़ोन नंबर या मूल्य प्रकाशित नहीं हैं, उन्हें अनगढ़े बिना स्पष्ट रूप से अनुपलब्ध दिखाया गया है।`,
      hinglish:
        base.action.toolName === "emergency_triage_navigation"
          ? `${base.text} ${originLabel} ke paas ${merged.length} emergency-tagged facilities mili hain.`
          : `${originLabel} ke paas ${merged.length} real facilities mili hain (OpenStreetMap + verified partners se). Jo phone numbers ya prices published nahi hain woh honestly unavailable mark kiye gaye hain.`,
    };

    return finalizeWithGemini({
      ...base,
      text: foundTextByLang[base.language],
      captions: [foundTextByLang[base.language]],
      provenanceNote: "© OpenStreetMap contributors (ODbL) · Missing fields shown as unavailable",
      data: {
        ...base.data,
        providers: cards,
        showHealthMap: true,
      },
    });
  }

  const emptyTextByLang: Record<AppLanguage, string> = osmRes.ok
    ? {
        en: `No matching healthcare facilities were found in OpenStreetMap or verified partner records within 5 km of ${originLabel}. Try widening the search radius or changing city on NIROPATH HealthMap.`,
        hi: `${originLabelHi} के 5 किमी दायरे में OpenStreetMap या सत्यापित पार्टनर रिकॉर्ड में कोई मेल खाता स्वास्थ्य केंद्र नहीं मिला। कृपया HealthMap पर दायरा बढ़ाएं या दूसरा शहर चुनें।`,
        hinglish: `${originLabel} ke 5 km radius mein OpenStreetMap ya verified partner records mein koi matching facility nahi mili. HealthMap par radius badhakar ya doosra city select karke dekhein.`,
      }
    : {
        en: `Real-time OpenStreetMap facility lookup near ${originLabel} is temporarily unavailable (${osmRes.error ?? "upstream timeout"}), and no verified partner facilities are registered in this radius yet. Open NIROPATH HealthMap to retry or enter another location.`,
        hi: `${originLabelHi} के पास OpenStreetMap से लाइव खोज अभी अस्थायी रूप से अनुपलब्ध है (${osmRes.error ?? "सर्वर व्यस्त है"}), और इस दायरे में अभी कोई सत्यापित पार्टनर अस्पताल दर्ज नहीं है। कृपया थोड़ी देर बाद NIROPATH HealthMap पर फिर प्रयास करें।`,
        hinglish: `${originLabel} ke paas live OpenStreetMap lookup abhi temporarily unavailable hai (${osmRes.error ?? "upstream timeout"}), aur is radius mein koi verified partner registered nahi hai. Thodi der baad HealthMap par retry karein.`,
      };

  const emptySpeechByLang: Record<AppLanguage, string> = osmRes.ok
    ? emptyTextByLang
    : {
        en: `Real-time OpenStreetMap facility lookup near ${originLabel} is temporarily unavailable, and no verified partner facilities are registered in this radius yet. Please retry on NIROPATH HealthMap.`,
        hi: `${originLabelHi} के पास OpenStreetMap से लाइव खोज अभी अस्थायी रूप से अनुपलब्ध है, और इस दायरे में अभी कोई सत्यापित पार्टनर अस्पताल दर्ज नहीं है। कृपया थोड़ी देर बाद NIROPATH HealthMap पर फिर प्रयास करें।`,
        hinglish: `${originLabel} ke paas live OpenStreetMap lookup abhi temporarily unavailable hai, aur is radius mein koi verified partner registered nahi hai. Thodi der baad HealthMap par retry karein.`,
      };

  return finalizeWithGemini({
    ...base,
    text: emptyTextByLang[base.language],
    speechText: buildSpeechTranscript(emptySpeechByLang[base.language], base.language),
    captions: [emptyTextByLang[base.language]],
    provenanceNote: osmRes.ok
      ? "© OpenStreetMap contributors (ODbL) · 0 facilities matched"
      : `Real-data status: ${osmRes.error ?? "External Overpass API unavailable"} · No synthetic fallback shown`,
    data: {
      ...base.data,
      providers: [],
      routeInfo: undefined,
      showHealthMap: true,
    },
  });
}
