// lib/ascii/animation-engine.ts
/**
 * Procedural ASCII Animation Engine.
 * Supports Matrix Rain, Terminal Typing, Glitch, Scanlines, Wave, Noise, and Pulse.
 * Generates bounded frame counts and renders frames onto Canvas 2D for GIF/PNG export.
 */

export type AnimationEffectId =
  | "matrix-rain"
  | "terminal-typing"
  | "glitch"
  | "scanlines"
  | "wave"
  | "noise"
  | "pulse";

export interface AnimationConfig {
  effect: AnimationEffectId;
  cols: number;
  rows: number;
  fps: number; // 2..20
  durationSec: number; // 1..4
  density: number; // 1..10
  primaryColor: string;
  bgColor: string;
  text: string;
  loop: boolean;
}

export interface AnimationFrame {
  lines: string[];
  highlightMask?: boolean[][];
}

export const DEFAULT_ANIMATION_CONFIG: AnimationConfig = {
  effect: "matrix-rain",
  cols: 48,
  rows: 16,
  fps: 10,
  durationSec: 2,
  density: 6,
  primaryColor: "#00ff41",
  bgColor: "#090a0f",
  text: "PROFILE FORGE // ASCII STUDIO 2.0",
  loop: true,
};

const MAX_ANIM_FRAMES = 45;
const MATRIX_CHARS = "01アイウエオカキクケコ#@$%&*+=-";

function pseudoRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function computeFrameCount(fps: number, durationSec: number): number {
  const safeFps = Math.max(2, Math.min(20, Math.round(fps || 10)));
  const safeDur = Math.max(1, Math.min(4, durationSec || 2));
  return Math.min(MAX_ANIM_FRAMES, Math.max(4, Math.round(safeFps * safeDur)));
}

export function generateAnimationFrames(
  config: AnimationConfig
): AnimationFrame[] {
  const cols = Math.max(16, Math.min(80, Math.round(config.cols || 48)));
  const rows = Math.max(8, Math.min(32, Math.round(config.rows || 16)));
  const frameCount = computeFrameCount(config.fps, config.durationSec);
  const densityRatio = Math.max(0.1, Math.min(1, (config.density || 6) / 10));
  const message = config.text || "PROFILE FORGE";

  const frames: AnimationFrame[] = [];

  for (let f = 0; f < frameCount; f++) {
    const lines: string[] = [];
    const highlightMask: boolean[][] = [];

    if (config.effect === "matrix-rain") {
      for (let y = 0; y < rows; y++) {
        let rowStr = "";
        const hRow: boolean[] = [];
        for (let x = 0; x < cols; x++) {
          const activeCol = pseudoRandom(x * 7.13) < densityRatio;
          if (!activeCol) {
            rowStr += " ";
            hRow.push(false);
            continue;
          }
          const speed = 1 + Math.floor(pseudoRandom(x * 3.7) * 2);
          const head = (Math.floor(pseudoRandom(x * 19.3) * rows) + f * speed) % (rows + 4);
          const dist = head - y;
          if (dist >= 0 && dist < 5) {
            const chIdx = Math.floor(pseudoRandom((x + f) * 11 + y) * MATRIX_CHARS.length);
            rowStr += MATRIX_CHARS[chIdx];
            hRow.push(dist === 0);
          } else {
            rowStr += " ";
            hRow.push(false);
          }
        }
        lines.push(rowStr);
        highlightMask.push(hRow);
      }
    } else if (config.effect === "terminal-typing") {
      const prompt = `$ echo "${message}"`;
      const totalChars = prompt.length + message.length;
      const progress = Math.floor(((f + 1) / frameCount) * (totalChars + 4));
      const line1 = prompt.slice(0, Math.min(prompt.length, progress));
      const cursor1 = progress <= prompt.length && f % 2 === 0 ? "_" : "";
      const rem = Math.max(0, progress - prompt.length);
      const line2 = rem > 0 ? message.slice(0, rem) : "";
      const cursor2 = progress > prompt.length && f % 2 === 0 ? "█" : "";

      const midY = Math.floor(rows / 2) - 1;
      for (let y = 0; y < rows; y++) {
        if (y === midY) {
          lines.push((`  ${line1}${cursor1}`).padEnd(cols, " ").slice(0, cols));
        } else if (y === midY + 2) {
          lines.push((`  ${line2}${cursor2}`).padEnd(cols, " ").slice(0, cols));
        } else {
          lines.push(" ".repeat(cols));
        }
      }
    } else if (config.effect === "glitch") {
      const midY = Math.floor(rows / 2);
      for (let y = 0; y < rows; y++) {
        if (y === midY) {
          const padLeft = Math.max(0, Math.floor((cols - message.length) / 2));
          const chars = (" ".repeat(padLeft) + message).padEnd(cols, " ").slice(0, cols).split("");
          for (let x = 0; x < cols; x++) {
            if (pseudoRandom(f * 31 + x * 7) < densityRatio * 0.25) {
              chars[x] = MATRIX_CHARS[Math.floor(pseudoRandom(f + x) * MATRIX_CHARS.length)];
            }
          }
          lines.push(chars.join(""));
        } else {
          let rowStr = "";
          for (let x = 0; x < cols; x++) {
            rowStr +=
              pseudoRandom(f * 97 + y * 13 + x) < densityRatio * 0.08
                ? ["#", "%", "/", "\\", "_"][Math.floor(pseudoRandom(x + f) * 5)]
                : " ";
          }
          lines.push(rowStr);
        }
      }
    } else if (config.effect === "scanlines") {
      const scanRow = f % rows;
      const midY = Math.floor(rows / 2);
      for (let y = 0; y < rows; y++) {
        if (y === scanRow) {
          lines.push("═".repeat(cols));
        } else if (y === midY) {
          const padLeft = Math.max(0, Math.floor((cols - message.length) / 2));
          lines.push((" ".repeat(padLeft) + message).padEnd(cols, " ").slice(0, cols));
        } else {
          lines.push((y % 2 === 0 ? "· " : "  ").repeat(Math.ceil(cols / 2)).slice(0, cols));
        }
      }
    } else if (config.effect === "wave") {
      const waveRamp = " .:-=+*#%@";
      for (let y = 0; y < rows; y++) {
        let rowStr = "";
        for (let x = 0; x < cols; x++) {
          const v =
            (Math.sin(x * 0.28 + (f / frameCount) * Math.PI * 2) +
              Math.cos(y * 0.45 - (f / frameCount) * Math.PI * 2) +
              2) /
            4;
          const idx = Math.min(waveRamp.length - 1, Math.floor(v * densityRatio * waveRamp.length));
          rowStr += waveRamp[idx];
        }
        lines.push(rowStr);
      }
    } else if (config.effect === "noise") {
      const noiseChars = " .:+*#%@";
      for (let y = 0; y < rows; y++) {
        let rowStr = "";
        for (let x = 0; x < cols; x++) {
          const r = pseudoRandom(f * 101 + y * 37 + x * 17);
          rowStr += r < densityRatio ? noiseChars[Math.floor(r * noiseChars.length)] : " ";
        }
        lines.push(rowStr);
      }
    } else {
      // pulse
      const phase = Math.sin((f / frameCount) * Math.PI * 2) * 0.5 + 0.5;
      const borderCh = phase > 0.66 ? "█" : phase > 0.33 ? "▓" : "░";
      const midY = Math.floor(rows / 2);
      for (let y = 0; y < rows; y++) {
        if (y === 0 || y === rows - 1) {
          lines.push(borderCh.repeat(cols));
        } else if (y === midY) {
          const padLeft = Math.max(0, Math.floor((cols - message.length) / 2));
          const inner = (" ".repeat(padLeft - 1) + message).padEnd(cols - 2, " ").slice(0, cols - 2);
          lines.push(`${borderCh}${inner}${borderCh}`);
        } else {
          lines.push(`${borderCh}${" ".repeat(cols - 2)}${borderCh}`);
        }
      }
    }

    frames.push({ lines, highlightMask });
  }

  return frames;
}

export function renderAnimationFrameToRgba(
  frame: AnimationFrame,
  config: AnimationConfig,
  cellW = 10,
  cellH = 16
): { width: number; height: number; rgba: Uint8ClampedArray } {
  const cols = frame.lines[0]?.length || config.cols;
  const rows = frame.lines.length || config.rows;
  const width = cols * cellW + 24;
  const height = rows * cellH + 24;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return { width, height, rgba: new Uint8ClampedArray(width * height * 4) };
  }

  ctx.fillStyle = config.bgColor || "#090a0f";
  ctx.fillRect(0, 0, width, height);
  ctx.font = `13px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
  ctx.textBaseline = "top";

  for (let y = 0; y < rows; y++) {
    const line = frame.lines[y] || "";
    for (let x = 0; x < line.length; x++) {
      const ch = line[x];
      if (ch === " ") continue;
      const isHead = frame.highlightMask?.[y]?.[x];
      ctx.fillStyle = isHead ? "#ffffff" : config.primaryColor || "#00ff41";
      ctx.fillText(ch, 12 + x * cellW, 12 + y * cellH);
    }
  }

  const { data } = ctx.getImageData(0, 0, width, height);
  return { width, height, rgba: data };
}
