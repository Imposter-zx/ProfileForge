// lib/ascii/gif-encoder.ts
/**
 * Lightweight pure-TypeScript animated GIF89a encoder (LZW + 256-color palette).
 * Zero external dependencies, works in browser & Node tests, and enforces
 * sensible memory/frame limits so large animations never crash the tab.
 */

export interface GifFrameInput {
  rgba: Uint8ClampedArray;
  delayMs: number; // e.g. 100ms
}

const MAX_FRAMES = 60;
const MAX_PIXELS_PER_FRAME = 1280 * 480;

function writeUint16LE(out: number[], val: number): void {
  out.push(val & 0xff, (val >> 8) & 0xff);
}

/**
 * Quantizes RGBA buffer into a fixed 6x6x6 RGB web-safe palette + 40 grays (256 colors)
 * for fast, deterministic GIF encoding without expensive median-cut stalls.
 */
function buildStandard256Palette(): Uint8Array {
  const pal = new Uint8Array(256 * 3);
  let idx = 0;
  // 216 RGB cube (6x6x6)
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        pal[idx++] = Math.round((r * 255) / 5);
        pal[idx++] = Math.round((g * 255) / 5);
        pal[idx++] = Math.round((b * 255) / 5);
      }
    }
  }
  // 40 grayscale steps (216..255)
  for (let i = 0; i < 40; i++) {
    const v = Math.round((i * 255) / 39);
    pal[idx++] = v;
    pal[idx++] = v;
    pal[idx++] = v;
  }
  return pal;
}

function quantizeRgbaToIndices(rgba: Uint8ClampedArray, pixelCount: number): Uint8Array {
  const indices = new Uint8Array(pixelCount);
  for (let i = 0; i < pixelCount; i++) {
    const p = i * 4;
    const r = rgba[p];
    const g = rgba[p + 1];
    const b = rgba[p + 2];

    const maxDiff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
    if (maxDiff < 8) {
      indices[i] = 216 + Math.min(39, Math.round((r / 255) * 39));
    } else {
      const ri = Math.round((r / 255) * 5);
      const gi = Math.round((g / 255) * 5);
      const bi = Math.round((b / 255) * 5);
      indices[i] = ri * 36 + gi * 6 + bi;
    }
  }
  return indices;
}

function lzwEncode(indices: Uint8Array, minCodeSize = 8): number[] {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  const bytes: number[] = [];

  let bitBuffer = 0;
  let bitCount = 0;

  const pushBits = (code: number, size: number) => {
    bitBuffer |= code << bitCount;
    bitCount += size;
    while (bitCount >= 8) {
      bytes.push(bitBuffer & 0xff);
      bitBuffer >>= 8;
      bitCount -= 8;
    }
  };

  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  let dict = new Map<number, number>();

  const resetDict = () => {
    dict = new Map<number, number>();
    codeSize = minCodeSize + 1;
    nextCode = eoiCode + 1;
  };

  pushBits(clearCode, codeSize);
  let prefix = indices[0] ?? 0;

  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    const found = dict.get(key);
    if (found !== undefined) {
      prefix = found;
    } else {
      pushBits(prefix, codeSize);
      if (nextCode < 4096) {
        dict.set(key, nextCode);
        if (nextCode === 1 << codeSize && codeSize < 12) {
          codeSize++;
        }
        nextCode++;
      } else {
        pushBits(clearCode, codeSize);
        resetDict();
      }
      prefix = k;
    }
  }

  pushBits(prefix, codeSize);
  pushBits(eoiCode, codeSize);
  if (bitCount > 0) {
    bytes.push(bitBuffer & 0xff);
  }

  // Split into GIF sub-blocks (max 255 bytes each)
  const subBlocks: number[] = [minCodeSize];
  for (let offset = 0; offset < bytes.length; offset += 255) {
    const slice = bytes.slice(offset, offset + 255);
    subBlocks.push(slice.length, ...slice);
  }
  subBlocks.push(0); // Block terminator
  return subBlocks;
}

export function encodeAnimatedGif(
  width: number,
  height: number,
  frames: GifFrameInput[],
  loop = true
): Uint8Array {
  if (width <= 0 || height <= 0) {
    throw new Error("Invalid GIF dimensions.");
  }
  if (width * height > MAX_PIXELS_PER_FRAME) {
    throw new Error("Frame resolution exceeds safe browser GIF memory limit.");
  }
  if (!frames.length) {
    throw new Error("At least one frame is required to encode GIF.");
  }

  const safeFrames = frames.slice(0, MAX_FRAMES);
  const palette = buildStandard256Palette();
  const out: number[] = [];

  // Header "GIF89a"
  out.push(0x47, 0x49, 0x46, 0x38, 0x39, 0x61);

  // Logical Screen Descriptor
  writeUint16LE(out, width);
  writeUint16LE(out, height);
  // Global Color Table Flag (1), Color Res (7), Sort (0), Size of GCT (7 -> 256 colors)
  out.push(0xf7, 0x00, 0x00);

  // Global Color Table
  for (let i = 0; i < palette.length; i++) {
    out.push(palette[i]);
  }

  // Netscape 2.0 Application Extension for looping
  if (loop) {
    out.push(
      0x21, 0xff, 0x0b,
      0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
      0x03, 0x01, 0x00, 0x00, 0x00
    );
  }

  const pixelCount = width * height;
  for (const frame of safeFrames) {
    const delayCs = Math.max(2, Math.round((frame.delayMs || 100) / 10));
    // Graphic Control Extension
    out.push(0x21, 0xf9, 0x04, 0x04);
    writeUint16LE(out, delayCs);
    out.push(0x00, 0x00);

    // Image Descriptor
    out.push(0x2c);
    writeUint16LE(out, 0);
    writeUint16LE(out, 0);
    writeUint16LE(out, width);
    writeUint16LE(out, height);
    out.push(0x00);

    const indices = quantizeRgbaToIndices(frame.rgba, pixelCount);
    const lzw = lzwEncode(indices, 8);
    for (let i = 0; i < lzw.length; i++) {
      out.push(lzw[i]);
    }
  }

  // GIF Trailer
  out.push(0x3b);
  return new Uint8Array(out);
}
