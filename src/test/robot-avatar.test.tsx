import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  punctuationPauseMs,
  VISEME_ORDER,
  wordToTimedVisemes,
  wordToVisemes,
} from "@/lib/visemes";
import { RobotCompanionAvatar, type AvatarState } from "@/components/assistant/RobotCompanionAvatar";

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

describe("7-Viseme phoneme mapper & Half-Body Robot Avatar", () => {
  it("maps English, Hinglish, and Hindi (Devanagari) words with digraph and silent-e rules", () => {
    expect(VISEME_ORDER).toHaveLength(7);
    expect(wordToVisemes("mom")).toContain("closed");
    expect(wordToVisemes("phaco")).toContain("teeth"); // ph -> FF/f/v
    expect(wordToVisemes("care")).not.toEqual(["slight", "open", "slight", "wide"]); // drops trailing silent e
    expect(wordToVisemes("see")).toContain("wide");
    expect(wordToVisemes("book")).toContain("rounded");
    expect(wordToVisemes("पापा")).toContain("closed");
    expect(wordToVisemes("बोलो")).toContain("rounded");
  });

  it("weights vowel visemes longer than bilabial stops and relaxes on punctuation", () => {
    const cues = wordToTimedVisemes({
      word: "map",
      rate: 1.0,
      estimatedWordMs: 240,
      trailingPause: true,
    });
    const closedCue = cues.find((c) => c.viseme === "closed");
    const openCue = cues.find((c) => c.viseme === "open");
    expect(closedCue).toBeDefined();
    expect(openCue).toBeDefined();
    expect(openCue!.durationMs).toBeGreaterThan(closedCue!.durationMs);
    expect(cues[cues.length - 1].viseme).toBe("neutral");
    expect(punctuationPauseMs("done.", 1.0)).toBeGreaterThan(punctuationPauseMs("done,", 1.0));
  });

  it("renders all 8 robot states and interactive Viseme Tester", () => {
    const states: AvatarState[] = [
      "idle",
      "greeting",
      "listening",
      "thinking",
      "speaking",
      "acknowledgement",
      "error",
      "emergency",
    ];

    for (const s of states) {
      const { unmount, container } = render(
        <RobotCompanionAvatar state={s} enableTester />
      );
      expect(screen.getByText("NIROPATH Bot")).toBeInTheDocument();
      expect(container.querySelector(`[data-robot-state="${s}"]`)).toBeInTheDocument();
      unmount();
    }

    render(<RobotCompanionAvatar state="idle" variant="immersive" enableTester />);
    fireEvent.click(screen.getByRole("button", { name: /Viseme Tester/i }));
    expect(screen.getByText(/Teeth\/Lip/i)).toBeInTheDocument();
    expect(screen.getByText(/Fully Open/i)).toBeInTheDocument();
  });
});
