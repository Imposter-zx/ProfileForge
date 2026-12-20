// tests/ascii.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  computeTargetDimensions,
  processRgbaBufferToAsciiGrid,
  RAMP_PRESETS,
  resolveCharacterRamp,
  validateImageFile,
} from "../lib/ascii/image-engine";
import {
  gridToAnsiString,
  gridToColoredHtml,
  parseColorString,
  rgbToAnsi16,
  rgbToAnsi256,
} from "../lib/ascii/ansi-engine";
import {
  createEmptyGrid,
  eraseCell,
  extractSelectionText,
  floodFillGrid,
  gridToPlainText,
  importPlainTextToGrid,
  paintCell,
  resizeGrid,
} from "../lib/ascii/canvas-editor";
import {
  clampBannerDimensions,
  DEFAULT_BANNER_CONFIG,
  exportBannerToSvg,
} from "../lib/ascii/banner-generator";
import {
  computeFrameCount,
  DEFAULT_ANIMATION_CONFIG,
  generateAnimationFrames,
  type AnimationEffectId,
} from "../lib/ascii/animation-engine";
import { encodeAnimatedGif } from "../lib/ascii/gif-encoder";
import {
  buildBannerMarkdownSnippet,
  buildReadmeMarkdownFromAscii,
} from "../lib/ascii/export-system";
import { useStore } from "../lib/store";
import { compileReadmeMarkdown } from "../lib/readme/compiler";

describe("lib/ascii/image-engine.ts", () => {
  it("computes aspect-ratio dimensions and resolves character ramps", () => {
    const dims = computeTargetDimensions(1000, 500, 80, undefined, 0.5);
    assert.equal(dims.cols, 80);
    assert.equal(dims.rows, 20);

    assert.equal(resolveCharacterRamp("basic"), RAMP_PRESETS.basic);
    assert.equal(resolveCharacterRamp("custom", "XYZ "), "XYZ ");
    assert.equal(resolveCharacterRamp("custom", "a"), RAMP_PRESETS.basic);
  });

  it("maps RGBA pixels with brightness, contrast, inversion, and color modes", () => {
    // 2x1 pixels: pure black (0,0,0) and pure white (255,255,255)
    const rgba = new Uint8ClampedArray([
      0, 0, 0, 255,
      255, 255, 255, 255,
    ]);

    const normal = processRgbaBufferToAsciiGrid(rgba, 2, 1, {
      cols: 2,
      rampPreset: "minimal",
      colorMode: "mono",
      invert: false,
    });
    const inverted = processRgbaBufferToAsciiGrid(rgba, 2, 1, {
      cols: 2,
      rampPreset: "minimal",
      colorMode: "mono",
      invert: true,
    });

    assert.equal(normal.cols, 2);
    assert.equal(normal.rowCount, 1);
    assert.notEqual(normal.plainText, inverted.plainText);

    const brightened = processRgbaBufferToAsciiGrid(rgba, 2, 1, {
      cols: 2,
      rampPreset: "basic",
      colorMode: "rgb",
      brightness: 60,
      contrast: 40,
    });
    assert.match(brightened.rows[0][0].color, /^rgb\(/);
  });

  it("rejects unsupported image types", () => {
    const badFile = { type: "application/pdf", size: 100 } as File;
    assert.throws(() => validateImageFile(badFile), /Unsupported image format/);
  });
});

describe("lib/ascii/ansi-engine.ts", () => {
  it("maps RGB colors to ANSI 16 & 256 codes and handles invalid colors", () => {
    assert.equal(parseColorString("not-a-color"), null);
    assert.deepEqual(parseColorString("#ff0000"), { r: 255, g: 0, b: 0 });

    const a16 = rgbToAnsi16({ r: 240, g: 20, b: 20 });
    assert.ok(a16.code === 31 || a16.code === 91);

    const a256 = rgbToAnsi256({ r: 0, g: 255, b: 0 });
    assert.ok(a256.code >= 16 && a256.code <= 255);
  });

  it("generates ANSI escape sequences and XSS-safe colored HTML", () => {
    const grid = [
      [
        { char: "<", color: "#ff0000" },
        { char: "A", color: "rgb(0,255,0)" },
      ],
    ];
    const ansi = gridToAnsiString(grid, "ansi256");
    assert.match(ansi, /\x1b\[38;5;\d+m/);
    assert.match(ansi, /\x1b\[0m$/);

    const html = gridToColoredHtml(grid, { bgHex: "#0d1117", fontSize: 12 });
    assert.match(html, /&lt;/);
    assert.doesNotMatch(html, /<script/i);
  });
});

describe("lib/ascii/canvas-editor.ts", () => {
  it("supports paint, erase, flood fill, resize, selection, and TXT import/export", () => {
    let grid = createEmptyGrid(10, 6);
    grid = paintCell(grid, 2, 2, "#", "#00ff00");
    assert.equal(grid.cells[2][2].char, "#");

    grid = eraseCell(grid, 2, 2);
    assert.equal(grid.cells[2][2].char, " ");

    grid = floodFillGrid(grid, 0, 0, ".", "#ffffff");
    assert.equal(grid.cells[5][9].char, ".");

    const sel = extractSelectionText(grid, 0, 0, 2, 1);
    assert.equal(sel, "...\n...");

    const resized = resizeGrid(grid, 12, 8);
    assert.equal(resized.cols, 12);
    assert.equal(resized.rows, 8);
    assert.equal(resized.cells[0][0].char, ".");

    const txt = gridToPlainText(resized);
    const reimported = importPlainTextToGrid(txt, 12, 8);
    assert.equal(reimported.cells[0][0].char, ".");
  });
});

describe("lib/ascii/banner-generator.ts", () => {
  it("clamps dimensions and escapes SVG markup cleanly", () => {
    assert.deepEqual(clampBannerDimensions(1280, 320), { width: 1280, height: 320 });
    assert.deepEqual(clampBannerDimensions(50, 5000), { width: 400, height: 800 });

    const svg = exportBannerToSvg({
      ...DEFAULT_BANNER_CONFIG,
      titleText: `<script>alert("xss")</script>`,
    });
    assert.match(svg, /^<svg xmlns=/);
    assert.doesNotMatch(svg, /<script>/);
    assert.match(svg, /&lt;script&gt;/);
  });
});

describe("lib/ascii/animation-engine.ts & gif-encoder.ts", () => {
  it("generates bounded animation frames for all 7 effects and valid GIF89a bytes", () => {
    assert.equal(computeFrameCount(20, 4), 45);

    const effects: AnimationEffectId[] = [
      "matrix-rain",
      "terminal-typing",
      "glitch",
      "scanlines",
      "wave",
      "noise",
      "pulse",
    ];
    for (const effect of effects) {
      const frames = generateAnimationFrames({
        ...DEFAULT_ANIMATION_CONFIG,
        effect,
        fps: 5,
        durationSec: 1,
      });
      assert.equal(frames.length, 5);
      assert.equal(frames[0].lines.length, DEFAULT_ANIMATION_CONFIG.rows);
    }

    // Encode a small 8x8 2-frame GIF
    const frameA = new Uint8ClampedArray(8 * 8 * 4).fill(255);
    const frameB = new Uint8ClampedArray(8 * 8 * 4).fill(0);
    const gif = encodeAnimatedGif(8, 8, [
      { rgba: frameA, delayMs: 100 },
      { rgba: frameB, delayMs: 100 },
    ]);
    assert.equal(String.fromCharCode(...gif.slice(0, 6)), "GIF89a");
    assert.equal(gif[gif.length - 1], 0x3b);
  });
});

describe("Phase 5 README Studio Integration", () => {
  it("adds ASCII artwork and personal creations without overwriting existing sections", () => {
    useStore.getState().resetWorkspace();
    const initialCount = useStore.getState().sections.length;

    const creation = useStore
      .getState()
      .savePersonalCreation("Test Skull", "  ___\n /o o\\\n \\___/", "custom");
    assert.equal(useStore.getState().personalCreations.length, 1);

    const mdBlock = buildReadmeMarkdownFromAscii(creation.art, creation.name);
    useStore.getState().addSection({
      id: "sec-ascii-test",
      type: "ascii-art",
      title: creation.name,
      enabled: true,
      align: "center",
      data: { markdown: mdBlock },
    });

    assert.equal(useStore.getState().sections.length, initialCount + 1);
    const compiled = compileReadmeMarkdown(useStore.getState().sections);
    assert.match(compiled, /Test Skull/);

    const bannerSnippet = buildBannerMarkdownSnippet("./assets/profile-forge/banner.png", "My Banner");
    assert.match(bannerSnippet, /<img src="\.\/assets\/profile-forge\/banner\.png"/);

    useStore.getState().deletePersonalCreation(creation.id);
    assert.equal(useStore.getState().personalCreations.length, 0);
  });
});
