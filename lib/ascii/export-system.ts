// lib/ascii/export-system.ts
/**
 * Unified Export System for ASCII Studio 2.0.
 * Handles TXT, PNG, SVG, GIF, HTML, Markdown, and ANSI downloads + clipboard copy.
 */

import { buildSafeMarkdownAsciiBlock } from "./custom-editor";

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadTextFile(
  content: string,
  filename: string,
  mimeType = "text/plain;charset=utf-8"
): void {
  if (!content) return;
  triggerBlobDownload(new Blob([content], { type: mimeType }), filename);
}

export function downloadBinaryFile(
  bytes: Uint8Array,
  filename: string,
  mimeType: string
): void {
  if (!bytes || !bytes.length) return;
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  triggerBlobDownload(new Blob([copy.buffer], { type: mimeType }), filename);
}

export function renderAsciiCellsToPngBlob(
  rows: Array<Array<{ char: string; color: string }>>,
  opts: { bgHex?: string; fontSize?: number } = {}
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const rowCount = rows.length;
    const cols = rows[0]?.length || 0;
    if (!rowCount || !cols) {
      reject(new Error("Cannot export an empty ASCII grid."));
      return;
    }

    const fontSize = opts.fontSize ?? 13;
    const charW = Math.ceil(fontSize * 0.62);
    const lineH = Math.ceil(fontSize * 1.25);
    const pad = 20;

    const canvas = document.createElement("canvas");
    canvas.width = cols * charW + pad * 2;
    canvas.height = rowCount * lineH + pad * 2;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      reject(new Error("Canvas 2D context unavailable."));
      return;
    }

    ctx.fillStyle = opts.bgHex || "#0d1117";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = `${fontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
    ctx.textBaseline = "top";

    for (let y = 0; y < rowCount; y++) {
      for (let x = 0; x < rows[y].length; x++) {
        const cell = rows[y][x];
        if (!cell.char || cell.char === " " || cell.color === "transparent") continue;
        ctx.fillStyle = cell.color || "#e6edf3";
        ctx.fillText(cell.char, pad + x * charW, pad + y * lineH);
      }
    }

    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Failed to encode PNG image."));
    }, "image/png");
  });
}

export function buildReadmeMarkdownFromAscii(
  plainText: string,
  title?: string
): string {
  const block = buildSafeMarkdownAsciiBlock(plainText, { title });
  return title ? `## ${title}\n\n${block}` : block;
}

export function buildBannerMarkdownSnippet(
  imagePathOrUrl: string,
  altText = "GitHub Profile Banner"
): string {
  const safeAlt = altText.replace(/"/g, "&quot;");
  const safeSrc = imagePathOrUrl.trim() || "./assets/profile-forge/banner.png";
  return `<div align="center">\n  <img src="${safeSrc}" alt="${safeAlt}" width="100%" />\n</div>`;
}
