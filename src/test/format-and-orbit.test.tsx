import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { formatINR } from "@/lib/format";
import { CareOrbitExperience } from "@/components/orbit/CareOrbitExperience";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/components/providers/SessionProvider", () => ({
  useSession: () => ({
    session: {
      role: "patient",
      language: "en",
      orbit2DMode: true,
    },
    prefersReducedMotion: true,
    highlightedModules: [],
    activeAiOperation: null,
    updateSession: vi.fn(),
    setAssistantOpen: vi.fn(),
  }),
}));

describe("Formatting & 2D Accessible Care Orbit fallback", () => {
  it("formats INR amounts with Indian digit grouping", () => {
    expect(formatINR(125000)).toBe("₹1,25,000");
    expect(formatINR(28500)).toBe("₹28,500");
  });

  it("FE-E2E-01 & FE-E2E-10: renders all 6 core modules in accessible 2D mode without WebGL", () => {
    render(<CareOrbitExperience />);
    expect(screen.getByRole("heading", { name: /Your Care Workspace/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Discover Care/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Cost Intelligence/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Scheme Navigator/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /CareCost Guardian/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Medical Records/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Care Journey/i })).toBeInTheDocument();
  });
});
