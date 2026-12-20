// lib/ascii/banner-generator.ts
/**
 * Layer-based GitHub Profile Banner Generator.
 * Supports 1280x320, 1200x400, 1000x300, and custom dimensions,
 * ASCII/Terminal/Cyberpunk/Gradient/Grid backgrounds, font/alignment/border/layer
 * customization, Canvas 2D PNG/GIF rendering, and XSS-safe SVG export.
 */

export type BannerBgPattern =
  | "ascii"
  | "terminal"
  | "cyberpunk"
  | "gradient"
  | "grid";

export type BannerBorderStyle = "none" | "solid" | "double" | "neon" | "terminal";
export type BannerLayerId = "background" | "pattern" | "border" | "text" | "stack";

export interface BannerDesignConfig {
  width: number;
  height: number;
  bgPattern: BannerBgPattern;
  bgPrimary: string;
  bgSecondary: string;
  accentColor: string;
  textColor: string;
  patternChar: string;
  titleText: string;
  username: string;
  roleText: string;
  stackText: string;
  socialsText: string;
  fontFamily: "monospace" | "sans-serif";
  fontSize: number;
  align: "left" | "center" | "right";
  textYOffset: number; // -80..80 px
  borderStyle: BannerBorderStyle;
  showGridOverlay: boolean;
  layerOrder: BannerLayerId[];
}

export const BANNER_DIMENSION_PRESETS = [
  { id: "1280x320", label: "GitHub Wide (1280 × 320)", width: 1280, height: 320 },
  { id: "1200x400", label: "Tall Hero (1200 × 400)", width: 1200, height: 400 },
  { id: "1000x300", label: "Compact (1000 × 300)", width: 1000, height: 300 },
] as const;

export const DEFAULT_BANNER_CONFIG: BannerDesignConfig = {
  width: 1280,
  height: 320,
  bgPattern: "cyberpunk",
  bgPrimary: "#090a0f",
  bgSecondary: "#1e1b4b",
  accentColor: "#6366f1",
  textColor: "#f8fafc",
  patternChar: "::",
  titleText: "PROFILE FORGE",
  username: "@octocat",
  roleText: "Full-Stack Engineer • Open Source Architect",
  stackText: "TypeScript  •  React  •  Rust  •  Docker  •  AI",
  socialsText: "github.com/octocat",
  fontFamily: "monospace",
  fontSize: 54,
  align: "center",
  textYOffset: 0,
  borderStyle: "neon",
  showGridOverlay: true,
  layerOrder: ["background", "pattern", "border", "text", "stack"],
};

export function clampBannerDimensions(
  width: number,
  height: number
): { width: number; height: number } {
  return {
    width: Math.max(400, Math.min(2000, Math.round(width || 1280))),
    height: Math.max(160, Math.min(800, Math.round(height || 320))),
  };
}

export function escapeXmlText(input: string): string {
  return String(input || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderBannerToCanvas(
  canvas: HTMLCanvasElement,
  config: BannerDesignConfig,
  animPhase = 0
): void {
  const { width, height } = clampBannerDimensions(config.width, config.height);
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const fontStack =
    config.fontFamily === "monospace"
      ? 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
      : 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif';

  for (const layer of config.layerOrder) {
    if (layer === "background") {
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, config.bgPrimary);
      grad.addColorStop(1, config.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      if (config.showGridOverlay || config.bgPattern === "grid") {
        ctx.strokeStyle = "rgba(255,255,255,0.05)";
        ctx.lineWidth = 1;
        const step = 32;
        for (let x = 0; x < width; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
          ctx.stroke();
        }
        for (let y = 0; y < height; y += step) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();
        }
      }
    }

    if (layer === "pattern") {
      ctx.save();
      ctx.font = `14px ${fontStack}`;
      if (config.bgPattern === "ascii" || config.bgPattern === "terminal") {
        ctx.fillStyle = config.accentColor;
        ctx.globalAlpha = 0.14;
        const token = (config.patternChar || "::").slice(0, 3);
        for (let y = 24; y < height; y += 26) {
          for (let x = 16; x < width; x += 48) {
            const shift = animPhase > 0 ? Math.sin(animPhase + x * 0.02) * 3 : 0;
            ctx.fillText(token, x, y + shift);
          }
        }
      } else if (config.bgPattern === "cyberpunk") {
        ctx.strokeStyle = config.accentColor;
        ctx.globalAlpha = 0.18;
        ctx.lineWidth = 2;
        for (let i = -height; i < width + height; i += 64) {
          ctx.beginPath();
          ctx.moveTo(i + animPhase * 8, 0);
          ctx.lineTo(i - height + animPhase * 8, height);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    if (layer === "border" && config.borderStyle !== "none") {
      ctx.save();
      const pad = 14;
      ctx.strokeStyle = config.accentColor;
      if (config.borderStyle === "neon") {
        ctx.shadowColor = config.accentColor;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 2;
        ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
      } else if (config.borderStyle === "double") {
        ctx.lineWidth = 1.5;
        ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
        ctx.strokeRect(pad + 6, pad + 6, width - (pad + 6) * 2, height - (pad + 6) * 2);
      } else if (config.borderStyle === "terminal") {
        ctx.lineWidth = 2;
        ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
        ctx.fillStyle = config.accentColor;
        ctx.fillRect(pad, pad, width - pad * 2, 26);
        // Traffic light dots
        ["#ef4444", "#f59e0b", "#10b981"].forEach((dotColor, idx) => {
          ctx.fillStyle = dotColor;
          ctx.beginPath();
          ctx.arc(pad + 18 + idx * 16, pad + 13, 4.5, 0, Math.PI * 2);
          ctx.fill();
        });
      } else {
        ctx.lineWidth = 2;
        ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
      }
      ctx.restore();
    }

    if (layer === "text") {
      ctx.save();
      const xPos =
        config.align === "left"
          ? 64
          : config.align === "right"
            ? width - 64
            : width / 2;
      ctx.textAlign = config.align;
      const centerY = height / 2 + config.textYOffset;

      if (config.username) {
        ctx.font = `600 16px ${fontStack}`;
        ctx.fillStyle = config.accentColor;
        ctx.fillText(config.username, xPos, centerY - config.fontSize * 0.72);
      }

      ctx.font = `800 ${config.fontSize}px ${fontStack}`;
      ctx.fillStyle = config.textColor;
      ctx.fillText(config.titleText || "PROFILE FORGE", xPos, centerY + 6);

      if (config.roleText) {
        ctx.font = `500 19px ${fontStack}`;
        ctx.fillStyle = config.textColor;
        ctx.globalAlpha = 0.85;
        ctx.fillText(config.roleText, xPos, centerY + 42);
      }
      ctx.restore();
    }

    if (layer === "stack") {
      ctx.save();
      const xPos =
        config.align === "left"
          ? 64
          : config.align === "right"
            ? width - 64
            : width / 2;
      ctx.textAlign = config.align;
      const centerY = height / 2 + config.textYOffset;
      const footerLine = [config.stackText, config.socialsText]
        .filter(Boolean)
        .join("   |   ");
      if (footerLine) {
        ctx.font = `500 14px ${fontStack}`;
        ctx.fillStyle = config.accentColor;
        ctx.fillText(footerLine, xPos, Math.min(height - 30, centerY + 78));
      }
      ctx.restore();
    }
  }
}

export function exportBannerToSvg(config: BannerDesignConfig): string {
  const { width, height } = clampBannerDimensions(config.width, config.height);
  const xPos =
    config.align === "left" ? 64 : config.align === "right" ? width - 64 : width / 2;
  const anchor =
    config.align === "left" ? "start" : config.align === "right" ? "end" : "middle";
  const centerY = height / 2 + config.textYOffset;
  const fontStack =
    config.fontFamily === "monospace"
      ? "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
      : "ui-sans-serif, system-ui, sans-serif";

  const footerLine = [config.stackText, config.socialsText]
    .filter(Boolean)
    .join("   |   ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="pfBannerBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${escapeXmlText(config.bgPrimary)}" />
      <stop offset="100%" stop-color="${escapeXmlText(config.bgSecondary)}" />
    </linearGradient>
    <pattern id="pfGrid" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1" />
    </pattern>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#pfBannerBg)" />
  ${config.showGridOverlay ? `<rect width="${width}" height="${height}" fill="url(#pfGrid)" />` : ""}
  ${
    config.borderStyle !== "none"
      ? `<rect x="14" y="14" width="${width - 28}" height="${height - 28}" fill="none" stroke="${escapeXmlText(config.accentColor)}" stroke-width="2" rx="8" />`
      : ""
  }
  ${
    config.username
      ? `<text x="${xPos}" y="${centerY - config.fontSize * 0.72}" text-anchor="${anchor}" fill="${escapeXmlText(config.accentColor)}" font-family="${fontStack}" font-size="16" font-weight="600">${escapeXmlText(config.username)}</text>`
      : ""
  }
  <text x="${xPos}" y="${centerY + 6}" text-anchor="${anchor}" fill="${escapeXmlText(config.textColor)}" font-family="${fontStack}" font-size="${config.fontSize}" font-weight="800">${escapeXmlText(config.titleText || "PROFILE FORGE")}</text>
  ${
    config.roleText
      ? `<text x="${xPos}" y="${centerY + 42}" text-anchor="${anchor}" fill="${escapeXmlText(config.textColor)}" opacity="0.85" font-family="${fontStack}" font-size="19" font-weight="500">${escapeXmlText(config.roleText)}</text>`
      : ""
  }
  ${
    footerLine
      ? `<text x="${xPos}" y="${Math.min(height - 30, centerY + 78)}" text-anchor="${anchor}" fill="${escapeXmlText(config.accentColor)}" font-family="${fontStack}" font-size="14" font-weight="500">${escapeXmlText(footerLine)}</text>`
      : ""
  }
</svg>`;
}
