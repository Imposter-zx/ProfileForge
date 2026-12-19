// lib/design-system/tokens.ts
/**
 * Centralized Design System tokens for ProfileForge.
 * Mirrors the CSS custom properties in app/globals.css for both Dark (default)
 * and Light themes, plus typography, spacing, radius, and elevation scales.
 */

export const DESIGN_TOKENS = {
  colors: {
    dark: {
      bgBase: "#090a0f",
      bgSurface: "#0c0e17",
      bgPanel: "#111420",
      bgRaised: "#0d101a",
      bgMuted: "#161927",
      textPrimary: "#f1f5f9",
      textSecondary: "#94a3b8",
      textMuted: "#64748b",
      borderBase: "#1e2538",
      accentPrimary: "#6366f1",
      accentSecondary: "#a855f7",
      success: "#34d399",
      warning: "#fbbf24",
      error: "#f87171",
    },
    light: {
      bgBase: "#f8fafc",
      bgSurface: "#ffffff",
      bgPanel: "#ffffff",
      bgRaised: "#f8fafc",
      bgMuted: "#f1f5f9",
      textPrimary: "#0f172a",
      textSecondary: "#475569",
      textMuted: "#64748b",
      borderBase: "#e2e8f0",
      accentPrimary: "#4f46e5",
      accentSecondary: "#7c3aed",
      success: "#059669",
      warning: "#b45309",
      error: "#dc2626",
    },
  },
  typography: {
    fontSans: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif",
    fontMono:
      "var(--font-geist-mono), ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    scale: {
      xs: "0.75rem",
      sm: "0.875rem",
      base: "1rem",
      lg: "1.125rem",
      xl: "1.25rem",
      "2xl": "1.5rem",
      "3xl": "1.875rem",
      "4xl": "2.25rem",
    },
  },
  spacing: {
    1: "0.25rem",
    2: "0.5rem",
    3: "0.75rem",
    4: "1rem",
    5: "1.25rem",
    6: "1.5rem",
    8: "2rem",
    10: "2.5rem",
    12: "3rem",
  },
  radius: {
    sm: "0.375rem",
    md: "0.5rem",
    lg: "0.75rem",
    xl: "1rem",
    "2xl": "1.25rem",
    full: "9999px",
  },
  elevation: {
    sm: "var(--shadow-sm)",
    card: "var(--shadow-card)",
    raised: "var(--shadow-raised)",
    glow: "var(--shadow-glow)",
  },
} as const;

export type DesignTokens = typeof DESIGN_TOKENS;
