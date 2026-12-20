// lib/readme/template-presets.ts

import type { ReadmeSection } from "./compiler";

export type TemplatePresetId =
  | "midnight-cyber"
  | "matrix-green"
  | "crimson-terminal"
  | "monochrome"
  | "neon-purple"
  | "minimal-gray"
  | "ocean-blue";

export type BadgeStyleOption =
  | "flat-square"
  | "for-the-badge"
  | "flat"
  | "plastic"
  | "social";

export type HeaderStyleOption =
  | "waving"
  | "soft"
  | "wave"
  | "shark"
  | "rect"
  | "rounded"
  | "slice";

export type TemplateCustomizationOption =
  | "colors"
  | "headerStyle"
  | "badgeStyle"
  | "widgetTheme"
  | "sectionVisibility"
  | "sectionOrder"
  | "socials"
  | "skills";

export interface TemplateThemeConfig {
  presetId: TemplatePresetId;
  primaryColor: string; // 6-char hex without '#'
  secondaryColor: string; // 6-char hex without '#'
  accentColor: string; // 6-char hex without '#'
  widgetTheme: string;
  badgeStyle: BadgeStyleOption;
  headerStyle: HeaderStyleOption;
}

export interface TemplatePreset {
  id: TemplatePresetId;
  name: string;
  description: string;
  theme: TemplateThemeConfig;
}

export const TEMPLATE_PRESETS: TemplatePreset[] = [
  {
    id: "midnight-cyber",
    name: "Midnight Cyber",
    description: "Deep electric cyan & indigo glow built for dark GitHub profiles.",
    theme: {
      presetId: "midnight-cyber",
      primaryColor: "00F2FE",
      secondaryColor: "4FACFE",
      accentColor: "6366F1",
      widgetTheme: "tokyonight",
      badgeStyle: "for-the-badge",
      headerStyle: "waving",
    },
  },
  {
    id: "matrix-green",
    name: "Matrix Green",
    description: "Phosphor terminal green for hacker, CLI, and security profiles.",
    theme: {
      presetId: "matrix-green",
      primaryColor: "00FF41",
      secondaryColor: "0F766E",
      accentColor: "10B981",
      widgetTheme: "radical",
      badgeStyle: "flat-square",
      headerStyle: "rect",
    },
  },
  {
    id: "crimson-terminal",
    name: "Crimson Terminal",
    description: "High-contrast red & obsidian palette for security & systems engineers.",
    theme: {
      presetId: "crimson-terminal",
      primaryColor: "EF4444",
      secondaryColor: "991B1B",
      accentColor: "F43F5E",
      widgetTheme: "merko",
      badgeStyle: "for-the-badge",
      headerStyle: "slice",
    },
  },
  {
    id: "monochrome",
    name: "Monochrome",
    description: "Pure black-and-white editorial contrast with zero visual noise.",
    theme: {
      presetId: "monochrome",
      primaryColor: "18181B",
      secondaryColor: "52525B",
      accentColor: "27272A",
      widgetTheme: "dark",
      badgeStyle: "flat-square",
      headerStyle: "rect",
    },
  },
  {
    id: "neon-purple",
    name: "Neon Purple",
    description: "Vibrant violet-to-magenta gradient with synthwave accents.",
    theme: {
      presetId: "neon-purple",
      primaryColor: "8B5CF6",
      secondaryColor: "EC4899",
      accentColor: "A855F7",
      widgetTheme: "synthwave",
      badgeStyle: "for-the-badge",
      headerStyle: "wave",
    },
  },
  {
    id: "minimal-gray",
    name: "Minimal Gray",
    description: "Neutral slate tones balanced for both Light and Dark GitHub modes.",
    theme: {
      presetId: "minimal-gray",
      primaryColor: "475569",
      secondaryColor: "94A3B8",
      accentColor: "64748B",
      widgetTheme: "graywhite",
      badgeStyle: "flat",
      headerStyle: "soft",
    },
  },
  {
    id: "ocean-blue",
    name: "Ocean Blue",
    description: "Crisp cobalt and sky blue tones for cloud, data, and AI profiles.",
    theme: {
      presetId: "ocean-blue",
      primaryColor: "0284C7",
      secondaryColor: "2563EB",
      accentColor: "0EA5E9",
      widgetTheme: "cobalt",
      badgeStyle: "for-the-badge",
      headerStyle: "shark",
    },
  },
];

export function getPresetById(id: string | null | undefined): TemplatePreset {
  return (
    TEMPLATE_PRESETS.find((p) => p.id === id) ?? TEMPLATE_PRESETS[0]
  );
}

function normalizeHex(hex: string | undefined, fallback: string): string {
  if (!hex) return fallback;
  const cleaned = hex.replace(/^#/, "").trim();
  return /^[0-9a-fA-F]{6}$/.test(cleaned) ? cleaned.toUpperCase() : fallback;
}

/**
 * Applies a theme preset or partial theme customization to an array of
 * ReadmeSection objects in a pure, immutable way. All resulting URLs and
 * attributes remain 100% GitHub Markdown compatible.
 */
export function applyThemeToSections(
  sections: ReadmeSection[],
  overrides: Partial<TemplateThemeConfig>
): ReadmeSection[] {
  const basePreset = overrides.presetId
    ? getPresetById(overrides.presetId).theme
    : TEMPLATE_PRESETS[0].theme;

  const primary = normalizeHex(overrides.primaryColor, basePreset.primaryColor);
  const secondary = normalizeHex(
    overrides.secondaryColor,
    basePreset.secondaryColor
  );
  const accent = normalizeHex(overrides.accentColor, basePreset.accentColor);
  const widgetTheme = overrides.widgetTheme ?? basePreset.widgetTheme;
  const badgeStyle = overrides.badgeStyle ?? basePreset.badgeStyle;
  const headerStyle = overrides.headerStyle ?? basePreset.headerStyle;

  return sections.map((sec) => {
    const data = sec.data ? JSON.parse(JSON.stringify(sec.data)) : {};

    if (sec.type === "capsule-render" && data.capsule) {
      data.capsule = {
        ...data.capsule,
        type: overrides.headerStyle ? headerStyle : data.capsule.type,
        color: `0:${primary},100:${secondary}`,
      };
    }

    if (sec.type === "ascii-banner" && data.banner) {
      data.banner = {
        ...data.banner,
        color: [primary, secondary],
      };
    }

    if (sec.type === "view-counter") {
      data.color = accent;
      data.style = badgeStyle;
    }

    if (
      (sec.type === "skills" ||
        sec.type === "languages" ||
        sec.type === "frameworks" ||
        sec.type === "tools") &&
      Array.isArray(data.badges)
    ) {
      data.badges = data.badges.map((b: Record<string, unknown>) => ({
        ...b,
        style: badgeStyle,
      }));
    }

    if (sec.type === "tech-stack-categorized") {
      data.badgeStyle = badgeStyle;
    }

    if (
      (sec.type === "github-stats" ||
        sec.type === "top-languages" ||
        sec.type === "streak" ||
        sec.type === "trophies" ||
        sec.type === "contribution-graph" ||
        sec.type === "coding-activity") &&
      data.widget
    ) {
      data.widget = {
        ...data.widget,
        theme: widgetTheme,
        color: primary,
        line: accent,
      };
    }

    return {
      ...sec,
      data,
    };
  });
}
