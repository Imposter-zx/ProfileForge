// lib/ascii/image-engine.ts
/**
 * Local browser Image-to-ASCII conversion engine.
 * Pure pixel-buffer functions are separated from DOM/Canvas bitmap decoding
 * so all math (brightness, contrast, gamma, threshold, dithering, edge detection,
 * color quantization, aspect ratio) is deterministic and unit-testable.
 */

import { rgbToAnsi16, rgbToAnsi256, rgbToHex } from "./ansi-engine";

export type RampPresetId = "basic" | "detailed" | "minimal" | "blocks" | "custom";
export type ColorOutputMode =
  | "mono"
  | "grayscale"
  | "ansi16"
  | "ansi256"
  | "rgb";

export const RAMP_PRESETS: Record<Exclude<RampPresetId, "custom">, string> = {
  basic: "@%#*+=-:. ",
  detailed:
    "$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,\"^`'. ",
  minimal: "#@+=-. ",
  blocks: "█▓▒░ ",
};

export interface ImageEngineOptions {
  cols: number;
  rows?: number; // If omitted, computed from aspect ratio * aspectCorrection
  aspectCorrection?: number; // Default 0.5 (monospace char height/width ratio)
  rampPreset: RampPresetId;
  customRamp?: string;
  colorMode: ColorOutputMode;
  brightness?: number; // -100..100 (default 0)
  contrast?: number; // -100..100 (default 0)
  gamma?: number; // 0.2..3.0 (default 1.0)
  invert?: boolean;
  grayscale?: boolean;
  threshold?: number | null; // 0..255 or null
  edgeDetection?: boolean;
  dithering?: boolean;
  removeBackground?: boolean;
  bgTolerance?: number; // 0..100 (default 25)
  fgHex?: string;
  bgHex?: string;
}

export interface EngineAsciiCell {
  char: string;
  color: string;
}

export interface EngineAsciiResult {
  rows: EngineAsciiCell[][];
  cols: number;
  rowCount: number;
  plainText: string;
}

export function resolveCharacterRamp(
  preset: RampPresetId,
  customRamp?: string
): string {
  if (preset === "custom") {
    const cleaned = (customRamp || "").replace(/[\r\n]/g, "");
    return cleaned.length >= 2 ? cleaned : RAMP_PRESETS.basic;
  }
  return RAMP_PRESETS[preset] || RAMP_PRESETS.basic;
}

export function computeTargetDimensions(
  srcWidth: number,
  srcHeight: number,
  cols: number,
  customRows?: number,
  aspectCorrection = 0.5
): { cols: number; rows: number } {
  const safeCols = Math.max(8, Math.min(180, Math.round(cols || 60)));
  if (customRows && customRows > 0) {
    return {
      cols: safeCols,
      rows: Math.max(4, Math.min(140, Math.round(customRows))),
    };
  }
  const ratio = srcWidth > 0 && srcHeight > 0 ? srcHeight / srcWidth : 0.75;
  const computedRows = Math.max(
    4,
    Math.min(140, Math.round(ratio * safeCols * aspectCorrection))
  );
  return { cols: safeCols, rows: computedRows };
}

function clamp255(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

/**
 * Pure pixel-buffer processor: takes RGBA Uint8ClampedArray (width * height * 4)
 * and converts it into an EngineAsciiResult.
 */
export function processRgbaBufferToAsciiGrid(
  rgba: Uint8ClampedArray,
  cols: number,
  rowCount: number,
  opts: ImageEngineOptions
): EngineAsciiResult {
  const ramp = resolveCharacterRamp(opts.rampPreset, opts.customRamp);
  const brightness = opts.brightness ?? 0;
  const contrast = opts.contrast ?? 0;
  const gamma = Math.max(0.2, Math.min(3.0, opts.gamma ?? 1.0));
  const contrastFactor =
    (259 * (contrast + 255)) / (255 * (259 - contrast));
  const fgColor = opts.fgHex || "#e6edf3";

  // Detect corner background color if removeBackground is enabled
  const cornerIdx = 0;
  const bgR = rgba[cornerIdx] ?? 0;
  const bgG = rgba[cornerIdx + 1] ?? 0;
  const bgB = rgba[cornerIdx + 2] ?? 0;
  const bgTolSq = Math.pow(((opts.bgTolerance ?? 25) / 100) * 255, 2) * 3;

  const total = cols * rowCount;
  const luma = new Float32Array(total);
  const adjR = new Uint8ClampedArray(total);
  const adjG = new Uint8ClampedArray(total);
  const adjB = new Uint8ClampedArray(total);
  const alphaMask = new Uint8Array(total);

  for (let i = 0; i < total; i++) {
    const p = i * 4;
    let r = rgba[p] ?? 0;
    let g = rgba[p + 1] ?? 0;
    let b = rgba[p + 2] ?? 0;
    const a = rgba[p + 3] ?? 255;

    if (a < 26) {
      alphaMask[i] = 0;
      continue;
    }

    if (opts.removeBackground) {
      const distSq =
        (r - bgR) * (r - bgR) + (g - bgG) * (g - bgG) + (b - bgB) * (b - bgB);
      if (distSq <= bgTolSq) {
        alphaMask[i] = 0;
        continue;
      }
    }

    alphaMask[i] = 1;

    // Apply brightness & contrast
    r = clamp255(contrastFactor * (r + brightness - 128) + 128);
    g = clamp255(contrastFactor * (g + brightness - 128) + 128);
    b = clamp255(contrastFactor * (b + brightness - 128) + 128);

    // Apply gamma
    if (gamma !== 1.0) {
      r = clamp255(255 * Math.pow(r / 255, 1 / gamma));
      g = clamp255(255 * Math.pow(g / 255, 1 / gamma));
      b = clamp255(255 * Math.pow(b / 255, 1 / gamma));
    }

    if (opts.grayscale || opts.colorMode === "grayscale") {
      const gray = clamp255(0.2126 * r + 0.7152 * g + 0.0722 * b);
      r = gray;
      g = gray;
      b = gray;
    }

    adjR[i] = r;
    adjG[i] = g;
    adjB[i] = b;

    let lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    if (opts.threshold !== null && opts.threshold !== undefined) {
      lum = lum * 255 >= opts.threshold ? 1 : 0;
    }
    luma[i] = lum;
  }

  // Optional Sobel edge detection
  if (opts.edgeDetection && cols >= 3 && rowCount >= 3) {
    const edges = new Float32Array(total);
    for (let y = 1; y < rowCount - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        const idx = y * cols + x;
        const tl = luma[(y - 1) * cols + (x - 1)];
        const tc = luma[(y - 1) * cols + x];
        const tr = luma[(y - 1) * cols + (x + 1)];
        const ml = luma[y * cols + (x - 1)];
        const mr = luma[y * cols + (x + 1)];
        const bl = luma[(y + 1) * cols + (x - 1)];
        const bc = luma[(y + 1) * cols + x];
        const br = luma[(y + 1) * cols + (x + 1)];

        const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        edges[idx] = Math.min(1, Math.sqrt(gx * gx + gy * gy));
      }
    }
    for (let i = 0; i < total; i++) {
      luma[i] = edges[i];
    }
  }

  // Optional Floyd-Steinberg dithering on normalized luma
  if (opts.dithering) {
    const levels = Math.max(2, ramp.length);
    for (let y = 0; y < rowCount; y++) {
      for (let x = 0; x < cols; x++) {
        const idx = y * cols + x;
        if (!alphaMask[idx]) continue;
        const oldVal = Math.max(0, Math.min(1, luma[idx]));
        const quantized = Math.round(oldVal * (levels - 1)) / (levels - 1);
        luma[idx] = quantized;
        const err = oldVal - quantized;
        if (x + 1 < cols) luma[idx + 1] += (err * 7) / 16;
        if (y + 1 < rowCount) {
          if (x - 1 >= 0) luma[(y + 1) * cols + (x - 1)] += (err * 3) / 16;
          luma[(y + 1) * cols + x] += (err * 5) / 16;
          if (x + 1 < cols) luma[(y + 1) * cols + (x + 1)] += (err * 1) / 16;
        }
      }
    }
  }

  const rows: EngineAsciiCell[][] = [];
  const textLines: string[] = [];

  for (let y = 0; y < rowCount; y++) {
    const row: EngineAsciiCell[] = [];
    let line = "";
    for (let x = 0; x < cols; x++) {
      const idx = y * cols + x;
      if (!alphaMask[idx]) {
        row.push({ char: " ", color: "transparent" });
        line += " ";
        continue;
      }

      const clampedLum = Math.max(0, Math.min(1, luma[idx]));
      // Note: Ramps go from darkest/densest (index 0) -> lightest/space (last index)
      // When invert=false, bright pixels map to dense or light depending on user expectation;
      // on dark terminal backgrounds, bright pixels map to dense characters (index 0 = @/$).
      const darkness = opts.invert ? clampedLum : 1 - clampedLum;
      const rampIdx = Math.min(
        ramp.length - 1,
        Math.max(0, Math.round(darkness * (ramp.length - 1)))
      );
      const ch = ramp[rampIdx];
      line += ch;

      const r = adjR[idx];
      const g = adjG[idx];
      const b = adjB[idx];

      let color = fgColor;
      if (opts.colorMode === "grayscale") {
        color = rgbToHex({ r, g, b });
      } else if (opts.colorMode === "ansi16") {
        color = rgbToHex(rgbToAnsi16({ r, g, b }).rgb);
      } else if (opts.colorMode === "ansi256") {
        color = rgbToHex(rgbToAnsi256({ r, g, b }).rgb);
      } else if (opts.colorMode === "rgb") {
        color = `rgb(${r},${g},${b})`;
      }

      row.push({ char: ch, color });
    }
    rows.push(row);
    textLines.push(line);
  }

  return {
    rows,
    cols,
    rowCount,
    plainText: textLines.join("\n"),
  };
}

const SUPPORTED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/svg+xml",
]);

export function validateImageFile(file: File): void {
  if (!file || !SUPPORTED_IMAGE_TYPES.has(file.type)) {
    throw new Error(
      `Unsupported image format "${file?.type || "unknown"}". Supported: PNG, JPG, WEBP, GIF, SVG.`
    );
  }
  const maxBytes = 15 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error("Image exceeds 15 MB browser processing limit.");
  }
}

export async function convertImageFileWithEngine(
  file: File,
  opts: ImageEngineOptions & { smoothing?: boolean }
): Promise<{ result: EngineAsciiResult; previewDataUrl: string }> {
  validateImageFile(file);

  const bitmap = await createImageBitmap(file);
  const { cols, rows: rowCount } = computeTargetDimensions(
    bitmap.width,
    bitmap.height,
    opts.cols,
    opts.rows,
    opts.aspectCorrection ?? 0.5
  );

  // Small thumbnail preview for UI comparison (max 480px wide)
  const previewScale = Math.min(1, 480 / Math.max(1, bitmap.width));
  const previewCanvas = document.createElement("canvas");
  previewCanvas.width = Math.max(1, Math.round(bitmap.width * previewScale));
  previewCanvas.height = Math.max(1, Math.round(bitmap.height * previewScale));
  const pCtx = previewCanvas.getContext("2d");
  let previewDataUrl = "";
  if (pCtx) {
    pCtx.drawImage(bitmap, 0, 0, previewCanvas.width, previewCanvas.height);
    previewDataUrl = previewCanvas.toDataURL("image/png");
  }

  // Sampling canvas for ASCII conversion
  const canvas = document.createElement("canvas");
  canvas.width = cols;
  canvas.height = rowCount;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    bitmap.close();
    throw new Error("Canvas 2D context unavailable.");
  }
  ctx.imageSmoothingEnabled = opts.smoothing ?? true;
  ctx.drawImage(bitmap, 0, 0, cols, rowCount);
  bitmap.close();

  const { data } = ctx.getImageData(0, 0, cols, rowCount);
  const result = processRgbaBufferToAsciiGrid(data, cols, rowCount, opts);
  return { result, previewDataUrl };
}
