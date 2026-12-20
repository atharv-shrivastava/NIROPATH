/**
 * NIROPATH Editorial Design System Tokens (Part 10 Redesign)
 * Warm ivory, deep forest green, soft sage, muted terracotta, and deep charcoal.
 * Includes full Light and Dark theme token sets.
 */
export const NIROPATH_TOKENS = {
  light: {
    primary: "#0F4C45",
    primaryHover: "#0B3A34",
    primarySoft: "#E6F0EE",
    background: "#F9F7F2",
    surface: "#FFFFFF",
    surfaceWarm: "#F1ECE3",
    secondary: "#5B756D",
    secondarySurface: "#EBF0EC",
    terracotta: "#C4654A",
    terracottaSoft: "#FBF0EC",
    accent: "#B87A1E",
    accentSoft: "#FDF5E7",
    danger: "#B33A3A",
    dangerSoft: "#FCEEEE",
    text: "#142321",
    textMuted: "#4A5E5A",
    border: "#D9E0DC",
  },
  dark: {
    primary: "#4FB3A7",
    primaryHover: "#6BC5BA",
    primarySoft: "#163330",
    background: "#0E1716",
    surface: "#152220",
    surfaceWarm: "#1B2B28",
    secondary: "#8FA8A1",
    secondarySurface: "#192A27",
    terracotta: "#E08B70",
    terracottaSoft: "#2E1F1A",
    accent: "#E2A94F",
    accentSoft: "#2D2516",
    danger: "#E06C6C",
    dangerSoft: "#2D1919",
    text: "#F2EFE9",
    textMuted: "#A2B5B0",
    border: "#263B37",
  },
  radii: {
    sm: "0.5rem",
    md: "0.75rem",
    lg: "1rem",
    xl: "1.375rem",
    full: "9999px",
  },
} as const;
