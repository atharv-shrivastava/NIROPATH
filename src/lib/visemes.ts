export type VisemeId =
  | "neutral"
  | "closed"
  | "teeth"
  | "slight"
  | "wide"
  | "open"
  | "rounded";

export interface VisemeShape {
  id: VisemeId;
  label: string;
  code: string;
  width: number;
  height: number;
  roundness: number;
  curve: number;
  teeth: number;
  lipTuck: number;
}

export interface TimedVisemeCue {
  viseme: VisemeId;
  offsetMs: number;
  durationMs: number;
}

export const VISEMES: Record<VisemeId, VisemeShape> = {
  neutral: {
    id: "neutral",
    label: "Neutral",
    code: "sil",
    width: 0.46,
    height: 0.06,
    roundness: 0.25,
    curve: 0.14,
    teeth: 0.0,
    lipTuck: 0.0,
  },
  closed: {
    id: "closed",
    label: "Closed",
    code: "PP/m/b/p",
    width: 0.42,
    height: 0.02,
    roundness: 0.15,
    curve: 0.02,
    teeth: 0.0,
    lipTuck: 0.0,
  },
  teeth: {
    id: "teeth",
    label: "Teeth/Lip",
    code: "FF/f/v",
    width: 0.48,
    height: 0.16,
    roundness: 0.2,
    curve: -0.02,
    teeth: 0.95,
    lipTuck: 0.9,
  },
  slight: {
    id: "slight",
    label: "Slight Open",
    code: "TH/DD/nn",
    width: 0.5,
    height: 0.28,
    roundness: 0.35,
    curve: 0.05,
    teeth: 0.45,
    lipTuck: 0.0,
  },
  wide: {
    id: "wide",
    label: "Wide Vowel",
    code: "E/I",
    width: 0.72,
    height: 0.36,
    roundness: 0.22,
    curve: 0.22,
    teeth: 0.65,
    lipTuck: 0.0,
  },
  open: {
    id: "open",
    label: "Fully Open",
    code: "aa",
    width: 0.58,
    height: 0.78,
    roundness: 0.62,
    curve: 0.04,
    teeth: 0.5,
    lipTuck: 0.0,
  },
  rounded: {
    id: "rounded",
    label: "Rounded",
    code: "O/U",
    width: 0.34,
    height: 0.56,
    roundness: 0.96,
    curve: 0.0,
    teeth: 0.12,
    lipTuck: 0.0,
  },
};

export const VISEME_ORDER: VisemeId[] = [
  "neutral",
  "closed",
  "teeth",
  "slight",
  "wide",
  "open",
  "rounded",
];

function isVowelViseme(v: VisemeId): boolean {
  return v === "open" || v === "wide" || v === "rounded";
}

function phonemeWeight(v: VisemeId): number {
  if (v === "open" || v === "rounded" || v === "wide") return 1.55;
  if (v === "closed") return 0.75; // crisp bilabial pop
  if (v === "teeth") return 0.85;
  return 0.95;
}

/**
 * Converts an English, Hinglish, or Hindi (Devanagari) word into an ordered
 * viseme sequence with digraph, silent-e, and vowel-cluster rules.
 */
export function wordToVisemes(word: string): VisemeId[] {
  const trimmed = word.trim();
  if (!trimmed) return ["neutral"];

  // Devanagari script support for Hindi utterances
  if (/[\u0900-\u097F]/.test(trimmed)) {
    const seq: VisemeId[] = [];
    for (const ch of trimmed) {
      if ("पफबभम".includes(ch)) seq.push("closed");
      else if ("वफ़".includes(ch)) seq.push("teeth");
      else if ("अआा".includes(ch)) seq.push("open");
      else if ("इईएऐिीेै".includes(ch)) seq.push("wide");
      else if ("उऊओऔुूोौ".includes(ch)) seq.push("rounded");
      else if ("ंः".includes(ch)) seq.push("slight");
      else if (/[\u0915-\u0939]/.test(ch)) {
        seq.push("slight");
      }
    }
    if (seq.length === 0) return ["slight"];
    return seq.filter((v, idx) => idx === 0 || v !== seq[idx - 1]);
  }

  // Numeric tokens (e.g. ₹28,500 or 108) -> rough spoken articulation
  if (/^\d+$/.test(trimmed.replace(/[,₹.]/g, ""))) {
    return ["slight", "open", "rounded", "slight"];
  }

  let clean = trimmed.toLowerCase().replace(/[^a-z]/g, "");
  if (!clean) return ["neutral"];

  // Drop trailing silent 'e' on multi-syllable/CVCe English words (e.g. "care", "quote", "price")
  if (
    clean.length > 3 &&
    clean.endsWith("e") &&
    !clean.endsWith("ee") &&
    !clean.endsWith("ie") &&
    !"aeiou".includes(clean[clean.length - 2])
  ) {
    clean = clean.slice(0, -1);
  }

  const seq: VisemeId[] = [];
  let i = 0;
  while (i < clean.length) {
    const two = clean.slice(i, i + 2);
    if (two === "ph") {
      seq.push("teeth");
      i += 2;
      continue;
    }
    if (two === "qu" || two === "wh") {
      seq.push("rounded");
      i += 2;
      continue;
    }
    if (two === "th" || two === "sh" || two === "ch" || two === "ck" || two === "ng" || two === "gh") {
      seq.push("slight");
      i += 2;
      continue;
    }
    if (two === "ee" || two === "ea" || two === "ie" || two === "ai" || two === "ay" || two === "ey") {
      seq.push("wide");
      i += 2;
      continue;
    }
    if (two === "oo" || two === "ou" || two === "ow" || two === "oh") {
      seq.push("rounded");
      i += 2;
      continue;
    }
    if (two === "aa" || two === "au" || two === "aw") {
      seq.push("open");
      i += 2;
      continue;
    }
    if (two === "er" || two === "ir" || two === "ur") {
      seq.push("slight");
      i += 2;
      continue;
    }

    const ch = clean[i];
    if ("mbp".includes(ch)) seq.push("closed");
    else if ("fv".includes(ch)) seq.push("teeth");
    else if (ch === "a") seq.push("open");
    else if ("ei".includes(ch) || (ch === "y" && i > 0)) seq.push("wide");
    else if ("ou".includes(ch) || ch === "w") seq.push("rounded");
    else seq.push("slight");
    i += 1;
  }

  const deduped = seq.filter((v, idx) => idx === 0 || v !== seq[idx - 1]);
  return deduped.length > 0 ? deduped : ["slight"];
}

/**
 * Generates weighted, time-aligned viseme cues for a single spoken word.
 * Vowels hold ~1.6x longer than bilabial/labiodental stops so mouth shapes
 * read clearly without blurring, and trailing punctuation relaxes to neutral.
 */
export function wordToTimedVisemes(params: {
  word: string;
  rate: number;
  estimatedWordMs?: number;
  trailingPause?: boolean;
}): TimedVisemeCue[] {
  const { word, rate, estimatedWordMs, trailingPause } = params;
  const seq = wordToVisemes(word);
  const safeRate = Math.max(0.6, Math.min(2.0, rate || 1.0));

  const fallbackTotalMs = Math.max(155, Math.min(620, (word.length * 64 + 65) / safeRate));
  const totalBudgetMs = estimatedWordMs
    ? Math.max(120, Math.min(720, estimatedWordMs * 0.92))
    : fallbackTotalMs;

  const weights = seq.map(phonemeWeight);
  const weightSum = weights.reduce((a, b) => a + b, 0) || 1;

  const cues: TimedVisemeCue[] = [];
  let cursorMs = 0;

  seq.forEach((v, idx) => {
    const rawDur = (weights[idx] / weightSum) * totalBudgetMs;
    const minDur = isVowelViseme(v) ? 62 : 42;
    const dur = Math.max(minDur, Math.round(rawDur));
    cues.push({ viseme: v, offsetMs: Math.round(cursorMs), durationMs: dur });
    cursorMs += dur;
  });

  if (trailingPause) {
    cues.push({ viseme: "neutral", offsetMs: Math.round(cursorMs), durationMs: 90 });
  }

  return cues;
}

/**
 * Estimates pause duration (ms) for punctuation after a word in fallback timing.
 */
export function punctuationPauseMs(rawToken: string, rate: number): number {
  const safeRate = Math.max(0.6, Math.min(2.0, rate || 1.0));
  if (/[.!?।]$/.test(rawToken)) return Math.round(240 / safeRate);
  if (/[,;:—–-]$/.test(rawToken)) return Math.round(135 / safeRate);
  return 0;
}
