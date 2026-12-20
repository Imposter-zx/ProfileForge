// lib/ascii/ansi-engine.ts
/**
 * Color quantization & ANSI escape sequence engine.
 * Supports 16-color ANSI, 256-color xterm, RGB, and HTML output.
 * Note: GitHub README Markdown does NOT render raw ANSI escape sequences;
 * use PNG, GIF, or SVG exports for GitHub profiles.
 */

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export const ANSI_16_PALETTE: Array<{ code: number; name: string; rgb: RgbColor }> = [
  { code: 30, name: "Black", rgb: { r: 12, g: 12, b: 12 } },
  { code: 31, name: "Red", rgb: { r: 197, g: 15, b: 31 } },
  { code: 32, name: "Green", rgb: { r: 19, g: 161, b: 14 } },
  { code: 33, name: "Yellow", rgb: { r: 193, g: 156, b: 0 } },
  { code: 34, name: "Blue", rgb: { r: 0, g: 55, b: 218 } },
  { code: 35, name: "Magenta", rgb: { r: 136, g: 23, b: 152 } },
  { code: 36, name: "Cyan", rgb: { r: 58, g: 150, b: 221 } },
  { code: 37, name: "White", rgb: { r: 204, g: 204, b: 204 } },
  { code: 90, name: "Bright Black", rgb: { r: 118, g: 118, b: 118 } },
  { code: 91, name: "Bright Red", rgb: { r: 231, g: 72, b: 86 } },
  { code: 92, name: "Bright Green", rgb: { r: 22, g: 198, b: 12 } },
  { code: 93, name: "Bright Yellow", rgb: { r: 249, g: 241, b: 165 } },
  { code: 94, name: "Bright Blue", rgb: { r: 59, g: 120, b: 255 } },
  { code: 95, name: "Bright Magenta", rgb: { r: 180, g: 0, b: 158 } },
  { code: 96, name: "Bright Cyan", rgb: { r: 97, g: 214, b: 214 } },
  { code: 97, name: "Bright White", rgb: { r: 242, g: 242, b: 242 } },
];

export function clampByte(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function parseColorString(color: string): RgbColor | null {
  if (!color || color === "transparent") return null;
  const hexMatch = color.trim().match(/^#?([0-9a-fA-F]{6})$/);
  if (hexMatch) {
    const hex = hexMatch[1];
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
    };
  }
  const rgbMatch = color.trim().match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i);
  if (rgbMatch) {
    return {
      r: clampByte(Number(rgbMatch[1])),
      g: clampByte(Number(rgbMatch[2])),
      b: clampByte(Number(rgbMatch[3])),
    };
  }
  return null;
}

export function rgbToHex(rgb: RgbColor): string {
  const toHex = (n: number) => clampByte(n).toString(16).padStart(2, "0");
  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

export function rgbToAnsi16(rgb: RgbColor): { code: number; rgb: RgbColor } {
  const r = clampByte(rgb.r);
  const g = clampByte(rgb.g);
  const b = clampByte(rgb.b);
  let best = ANSI_16_PALETTE[0];
  let bestDist = Infinity;
  for (const entry of ANSI_16_PALETTE) {
    const dr = r - entry.rgb.r;
    const dg = g - entry.rgb.g;
    const db = b - entry.rgb.b;
    const dist = dr * dr + dg * dg + db * db;
    if (dist < bestDist) {
      bestDist = dist;
      best = entry;
    }
  }
  return { code: best.code, rgb: best.rgb };
}

export function rgbToAnsi256(rgb: RgbColor): { code: number; rgb: RgbColor } {
  const r = clampByte(rgb.r);
  const g = clampByte(rgb.g);
  const b = clampByte(rgb.b);

  // Check grayscale ramp (232..255) if channels are close
  const maxDiff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
  if (maxDiff < 10) {
    if (r < 8) return { code: 16, rgb: { r: 0, g: 0, b: 0 } };
    if (r > 248) return { code: 231, rgb: { r: 255, g: 255, b: 255 } };
    const grayIdx = Math.round(((r - 8) / 247) * 24);
    const val = 8 + grayIdx * 10;
    return { code: 232 + Math.min(23, Math.max(0, grayIdx)), rgb: { r: val, g: val, b: val } };
  }

  const levels = [0, 95, 135, 175, 215, 255];
  const nearestCube = (v: number): number => {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < levels.length; i++) {
      const d = Math.abs(v - levels[i]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  const ri = nearestCube(r);
  const gi = nearestCube(g);
  const bi = nearestCube(b);
  return {
    code: 16 + 36 * ri + 6 * gi + bi,
    rgb: { r: levels[ri], g: levels[gi], b: levels[bi] },
  };
}

export interface AnsiGridCell {
  char: string;
  color: string;
  bgColor?: string;
}

export function gridToAnsiString(
  rows: AnsiGridCell[][],
  palette: "ansi16" | "ansi256" | "truecolor" = "ansi256"
): string {
  const ESC = "\x1b[";
  const lines: string[] = [];

  for (const row of rows) {
    let line = "";
    let lastCode = "";
    for (const cell of row) {
      const ch = cell.char || " ";
      if (ch === " " && (!cell.bgColor || cell.bgColor === "transparent")) {
        if (lastCode !== "") {
          line += `${ESC}0m`;
          lastCode = "";
        }
        line += " ";
        continue;
      }
      const parsed = parseColorString(cell.color);
      if (!parsed) {
        line += ch;
        continue;
      }
      let seq = "";
      if (palette === "ansi16") {
        seq = `${ESC}${rgbToAnsi16(parsed).code}m`;
      } else if (palette === "ansi256") {
        seq = `${ESC}38;5;${rgbToAnsi256(parsed).code}m`;
      } else {
        seq = `${ESC}38;2;${parsed.r};${parsed.g};${parsed.b}m`;
      }
      if (seq !== lastCode) {
        line += seq;
        lastCode = seq;
      }
      line += ch;
    }
    if (lastCode !== "") {
      line += `${ESC}0m`;
    }
    lines.push(line);
  }

  return lines.join("\n");
}

function escapeHtmlChar(ch: string): string {
  if (ch === "&") return "&amp;";
  if (ch === "<") return "&lt;";
  if (ch === ">") return "&gt;";
  if (ch === '"') return "&quot;";
  return ch;
}

export function gridToColoredHtml(
  rows: AnsiGridCell[][],
  opts: { bgHex?: string; fontSize?: number } = {}
): string {
  const bg = opts.bgHex || "#0d1117";
  const fontSize = opts.fontSize || 11;
  const lineHtml = rows
    .map((row) =>
      row
        .map((cell) => {
          const safe = escapeHtmlChar(cell.char || " ");
          if (cell.color === "transparent" || safe === " ") {
            return cell.bgColor && cell.bgColor !== "transparent"
              ? `<span style="background:${cell.bgColor}">${safe}</span>`
              : safe;
          }
          const bgPart =
            cell.bgColor && cell.bgColor !== "transparent"
              ? `;background:${cell.bgColor}`
              : "";
          return `<span style="color:${cell.color}${bgPart}">${safe}</span>`;
        })
        .join("")
    )
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>ProfileForge ASCII / ANSI Export</title>
<style>
  body { margin: 0; padding: 24px; background: ${bg}; display: flex; justify-content: center; }
  pre { margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: ${fontSize}px; line-height: 1.15; letter-spacing: 0; white-space: pre; }
</style>
</head>
<body>
<pre>${lineHtml}</pre>
</body>
</html>`;
}
