// components/ascii/AnsiArtStudio.tsx
"use client";

import React, { useState } from "react";
import { Terminal, Copy, Check, Download, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import {
  ANSI_16_PALETTE,
  gridToAnsiString,
  gridToColoredHtml,
  rgbToHex,
  type AnsiGridCell,
} from "@/lib/ascii/ansi-engine";
import {
  downloadTextFile,
  renderAsciiCellsToPngBlob,
  triggerBlobDownload,
} from "@/lib/ascii/export-system";

const DEFAULT_ANSI_LINES = [
  "╔══════════════════════════════════════════════╗",
  "║   PROFILE FORGE // ANSI TERMINAL STUDIO      ║",
  "║   $ status: ONLINE   |   mode: 16/256-COLOR  ║",
  "╚══════════════════════════════════════════════╝",
];

function createInitialCells(): AnsiGridCell[][] {
  return DEFAULT_ANSI_LINES.map((line, rIdx) =>
    line.split("").map((ch) => ({
      char: ch,
      color: rIdx === 1 ? "#61d6d6" : rIdx === 2 ? "#16c60c" : "#6366f1",
    }))
  );
}

export function AnsiArtStudio() {
  const [cells, setCells] = useState<AnsiGridCell[][]>(createInitialCells);
  const [paletteMode, setPaletteMode] = useState<"ansi16" | "ansi256" | "truecolor">("ansi256");
  const [selectedColor, setSelectedColor] = useState<string>("#61d6d6");
  const [bgHex, setBgHex] = useState<string>("#0c0c0c");
  const [invertColors, setInvertColors] = useState(false);
  const [brushChar, setBrushChar] = useState("█");
  const [editMode, setEditMode] = useState<"paint-color" | "paint-char">("paint-color");
  const [copiedAnsi, setCopiedAnsi] = useState(false);

  const effectiveBg = invertColors ? "#f8fafc" : bgHex;

  const handleCellClick = (y: number, x: number) => {
    setCells((prev) =>
      prev.map((row, rIdx) =>
        rIdx !== y
          ? row
          : row.map((cell, cIdx) => {
              if (cIdx !== x) return cell;
              return {
                char: editMode === "paint-char" ? brushChar || "█" : cell.char,
                color: selectedColor,
              };
            })
      )
    );
  };

  const ansiOutput = gridToAnsiString(cells, paletteMode);

  const handleCopyAnsi = async () => {
    try {
      await navigator.clipboard.writeText(ansiOutput);
      setCopiedAnsi(true);
      setTimeout(() => setCopiedAnsi(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleExportPng = async () => {
    const blob = await renderAsciiCellsToPngBlob(cells, {
      bgHex: effectiveBg,
      fontSize: 15,
    });
    triggerBlobDownload(blob, `ansi-art-${Date.now()}.png`);
  };

  const handleExportHtml = () => {
    const html = gridToColoredHtml(cells, { bgHex: effectiveBg, fontSize: 14 });
    downloadTextFile(html, `ansi-art-${Date.now()}.html`, "text/html;charset=utf-8");
  };

  return (
    <div className="space-y-5">
      {/* GitHub Compatibility Warning */}
      <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-300">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <strong>GitHub Markdown Compatibility Notice:</strong> GitHub README files do not render raw terminal ANSI escape sequences (<code>\x1b[...m</code>). Use <strong>Export PNG</strong> to embed colored ANSI artwork as an image in your GitHub profile, or export <strong>.ans</strong> / <strong>HTML</strong> for terminal and web use.
        </div>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-4 p-4 rounded-2xl border border-slate-800 bg-slate-900/70">
          <Select
            label="ANSI Output Standard"
            value={paletteMode}
            onChange={(e) =>
              setPaletteMode(e.target.value as "ansi16" | "ansi256" | "truecolor")
            }
            options={[
              { value: "ansi16", label: "16-Color ANSI (SGR 30-37 / 90-97)" },
              { value: "ansi256", label: "256-Color xterm (38;5;n)" },
              { value: "truecolor", label: "24-bit Truecolor (38;2;r;g;b)" },
            ]}
          />

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-300 block">
              16-Color ANSI Terminal Palette
            </span>
            <div className="grid grid-cols-8 gap-1.5">
              {ANSI_16_PALETTE.map((entry) => {
                const hex = rgbToHex(entry.rgb);
                return (
                  <button
                    key={entry.code}
                    type="button"
                    onClick={() => setSelectedColor(hex)}
                    title={`${entry.name} (${hex})`}
                    style={{ backgroundColor: hex }}
                    className={`h-7 rounded-md border transition-transform ${
                      selectedColor.toLowerCase() === hex.toLowerCase()
                        ? "border-white scale-110 ring-2 ring-indigo-400"
                        : "border-slate-700"
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Custom Foreground
              </label>
              <input
                type="color"
                value={selectedColor}
                onChange={(e) => setSelectedColor(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950 cursor-pointer p-1"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Terminal Background
              </label>
              <input
                type="color"
                value={bgHex}
                onChange={(e) => setBgHex(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950 cursor-pointer p-1"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Select
              label="Click Action"
              value={editMode}
              onChange={(e) =>
                setEditMode(e.target.value as "paint-color" | "paint-char")
              }
              options={[
                { value: "paint-color", label: "Paint Color Only" },
                { value: "paint-char", label: "Paint Char + Color" },
              ]}
            />
            <div className="w-20">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Char
              </label>
              <input
                type="text"
                maxLength={1}
                value={brushChar}
                onChange={(e) => setBrushChar(e.target.value)}
                className="w-full h-9 text-center font-mono text-sm rounded-lg border border-slate-800 bg-slate-950 text-slate-100"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={invertColors}
              onChange={(e) => setInvertColors(e.target.checked)}
              className="rounded border-slate-700 bg-slate-950 text-indigo-600"
            />
            <span>Invert Terminal Background</span>
          </label>
        </div>

        {/* Right Interactive Terminal Preview & Exports */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-800 bg-slate-900/70">
            <span className="text-xs font-mono text-slate-400">
              Click any character cell below to paint ANSI colors
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                onClick={handleCopyAnsi}
                leftIcon={copiedAnsi ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              >
                {copiedAnsi ? "Copied ANSI" : "Copy ANSI"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => downloadTextFile(ansiOutput, `ansi-art-${Date.now()}.ans`)}
                leftIcon={<Terminal className="w-3.5 h-3.5" />}
              >
                .ANS
              </Button>
              <Button size="sm" variant="outline" onClick={handleExportHtml}>
                HTML
              </Button>
              <Button
                size="sm"
                variant="glow"
                onClick={handleExportPng}
                leftIcon={<Download className="w-3.5 h-3.5" />}
              >
                Export PNG (GitHub Safe)
              </Button>
            </div>
          </div>

          <div
            style={{ backgroundColor: effectiveBg }}
            className="rounded-2xl border border-slate-800 p-6 overflow-auto flex items-center justify-center min-h-[240px]"
          >
            <div className="font-mono text-sm leading-tight select-none">
              {cells.map((row, y) => (
                <div key={y} className="whitespace-pre">
                  {row.map((cell, x) => (
                    <button
                      key={x}
                      type="button"
                      onClick={() => handleCellClick(y, x)}
                      style={{ color: cell.color }}
                      className="hover:bg-white/15 rounded-[2px] cursor-crosshair"
                    >
                      {cell.char}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
            <span className="text-[11px] font-mono text-slate-400 block mb-1.5">
              Generated ANSI Escape Sequence Preview:
            </span>
            <pre className="text-[11px] font-mono text-emerald-400 overflow-x-auto max-h-28">
              {ansiOutput.replace(/\x1b/g, "\\x1b")}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
