// components/ascii/AsciiCanvasEditor.tsx
"use client";

import React, { useState, useRef, useCallback } from "react";
import {
  Pencil,
  Eraser,
  PaintBucket,
  Undo2,
  Redo2,
  Trash2,
  Grid,
  ZoomIn,
  ZoomOut,
  Upload,
  Download,
  Copy,
  Check,
  Plus,
  BookmarkPlus,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useStore } from "@/lib/store";
import {
  createEmptyGrid,
  DEFAULT_BRUSH_CHARS,
  eraseCell,
  floodFillGrid,
  gridToPlainText,
  importPlainTextToGrid,
  paintCell,
  resizeGrid,
  type AsciiCanvasGrid,
} from "@/lib/ascii/canvas-editor";
import { buildSafeMarkdownAsciiBlock } from "@/lib/ascii/custom-editor";
import { exportAsciiGridToReadmeSvg } from "@/lib/ascii/image-to-ascii";
import { gridToColoredHtml } from "@/lib/ascii/ansi-engine";
import {
  downloadTextFile,
  renderAsciiCellsToPngBlob,
  triggerBlobDownload,
} from "@/lib/ascii/export-system";

type ToolMode = "brush" | "eraser" | "fill";

export interface AsciiCanvasEditorProps {
  initialText?: string;
}

export function AsciiCanvasEditor({ initialText }: AsciiCanvasEditorProps) {
  const { addSection, savePersonalCreation } = useStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("Custom ASCII Canvas");
  const [grid, setGrid] = useState<AsciiCanvasGrid>(() =>
    initialText
      ? importPlainTextToGrid(initialText, 48, 18)
      : createEmptyGrid(48, 18)
  );
  const [prevInitialText, setPrevInitialText] = useState(initialText);

  if (initialText !== prevInitialText) {
    setPrevInitialText(initialText);
    if (initialText) {
      setGrid(importPlainTextToGrid(initialText, 48, 18));
    }
  }

  const [past, setPast] = useState<AsciiCanvasGrid[]>([]);
  const [future, setFuture] = useState<AsciiCanvasGrid[]>([]);
  const [tool, setTool] = useState<ToolMode>("brush");
  const [brushChar, setBrushChar] = useState("#");
  const [customBrushInput, setCustomBrushInput] = useState("#");
  const [brushColor, setBrushColor] = useState("#6366f1");
  const [showGrid, setShowGrid] = useState(true);
  const [zoom, setZoom] = useState(100);
  const [isPointerDown, setIsPointerDown] = useState(false);

  const [targetCols, setTargetCols] = useState(grid.cols);
  const [targetRows, setTargetRows] = useState(grid.rows);
  const [copied, setCopied] = useState(false);
  const [added, setAdded] = useState(false);
  const [saved, setSaved] = useState(false);

  const commitGrid = useCallback(
    (next: AsciiCanvasGrid) => {
      setPast((p) => [...p.slice(-60), grid]);
      setFuture([]);
      setGrid(next);
    },
    [grid]
  );

  const handleUndo = useCallback(() => {
    if (!past.length) return;
    const prev = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [grid, ...f.slice(0, 60)]);
    setGrid(prev);
  }, [past, grid]);

  const handleRedo = useCallback(() => {
    if (!future.length) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [...p.slice(-60), grid]);
    setGrid(next);
  }, [future, grid]);

  const applyCellAction = (x: number, y: number) => {
    if (tool === "brush") {
      commitGrid(paintCell(grid, x, y, brushChar, brushColor));
    } else if (tool === "eraser") {
      commitGrid(eraseCell(grid, x, y));
    } else if (tool === "fill") {
      commitGrid(floodFillGrid(grid, x, y, brushChar, brushColor));
    }
  };

  const handleResize = () => {
    const next = resizeGrid(grid, targetCols, targetRows);
    commitGrid(next);
    setTargetCols(next.cols);
    setTargetRows(next.rows);
  };

  const handleImportTxt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const txt = await file.text();
    const imported = importPlainTextToGrid(txt, 24, 10);
    commitGrid(imported);
    setTargetCols(imported.cols);
    setTargetRows(imported.rows);
  };

  const plainText = gridToPlainText(grid);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(plainText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleExportPng = async () => {
    const blob = await renderAsciiCellsToPngBlob(grid.cells, {
      bgHex: "#0d1117",
      fontSize: 14,
    });
    triggerBlobDownload(blob, `${title.toLowerCase().replace(/\s+/g, "-")}.png`);
  };

  const handleExportSvg = () => {
    const svg = exportAsciiGridToReadmeSvg(
      { rows: grid.cells, cols: grid.cols, rowCount: grid.rows },
      { bgHex: "#0d1117", fontSize: 12 }
    );
    downloadTextFile(
      svg,
      `${title.toLowerCase().replace(/\s+/g, "-")}.svg`,
      "image/svg+xml;charset=utf-8"
    );
  };

  const handleExportHtml = () => {
    const html = gridToColoredHtml(grid.cells, { bgHex: "#0d1117", fontSize: 13 });
    downloadTextFile(
      html,
      `${title.toLowerCase().replace(/\s+/g, "-")}.html`,
      "text/html;charset=utf-8"
    );
  };

  const handleAddToReadme = () => {
    const md = buildSafeMarkdownAsciiBlock(plainText, { title });
    if (!md) return;
    addSection({
      id: `sec-canvas-${Date.now()}`,
      type: "ascii-art",
      title,
      enabled: true,
      align: "center",
      data: { markdown: md },
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const handleSave = () => {
    savePersonalCreation(title, plainText, "canvas-editor");
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const cellW = Math.round(14 * (zoom / 100));
  const cellH = Math.round(20 * (zoom / 100));

  return (
    <div
      className="space-y-4"
      onMouseUp={() => setIsPointerDown(false)}
      onMouseLeave={() => setIsPointerDown(false)}
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-slate-800 bg-slate-900/70">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-44">
            <Input
              aria-label="Canvas title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="!py-1 !text-xs"
            />
          </div>

          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => setTool("brush")}
              className={`p-1.5 rounded ${tool === "brush" ? "on-accent bg-indigo-600 text-white" : "text-slate-400 hover:text-white"}`}
              title="Brush (B)"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setTool("eraser")}
              className={`p-1.5 rounded ${tool === "eraser" ? "on-accent bg-indigo-600 text-white" : "text-slate-400 hover:text-white"}`}
              title="Eraser (E)"
            >
              <Eraser className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setTool("fill")}
              className={`p-1.5 rounded ${tool === "fill" ? "on-accent bg-indigo-600 text-white" : "text-slate-400 hover:text-white"}`}
              title="Flood Fill (F)"
            >
              <PaintBucket className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!past.length}
              className="p-1.5 rounded text-slate-400 hover:text-white disabled:opacity-30"
              title="Undo"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!future.length}
              className="p-1.5 rounded text-slate-400 hover:text-white disabled:opacity-30"
              title="Redo"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <input
            type="color"
            aria-label="Brush color"
            value={brushColor}
            onChange={(e) => setBrushColor(e.target.value)}
            className="w-8 h-8 rounded-lg border border-slate-700 bg-slate-950 cursor-pointer p-0.5"
          />

          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            className={`p-2 rounded-lg border text-xs ${showGrid ? "border-indigo-500 text-indigo-300 bg-indigo-500/10" : "border-slate-800 text-slate-400"}`}
            title="Toggle Grid"
          >
            <Grid className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center gap-1 border border-slate-800 rounded-lg px-1.5 py-1 bg-slate-950 text-xs">
            <button type="button" onClick={() => setZoom((z) => Math.max(60, z - 15))} className="text-slate-400 hover:text-white">
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-[11px] text-slate-300 w-9 text-center">{zoom}%</span>
            <button type="button" onClick={() => setZoom((z) => Math.min(180, z + 15))} className="text-slate-400 hover:text-white">
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.asc,.md"
            onChange={handleImportTxt}
            className="hidden"
          />
          <Button
            size="sm"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            leftIcon={<Upload className="w-3.5 h-3.5" />}
          >
            Import TXT
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => commitGrid(createEmptyGrid(grid.cols, grid.rows))}
            leftIcon={<Trash2 className="w-3.5 h-3.5" />}
          >
            Clear
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={handleCopy}
            leftIcon={copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          >
            {copied ? "Copied" : "Copy"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => downloadTextFile(plainText, `${title.toLowerCase().replace(/\s+/g, "-")}.txt`)}
            leftIcon={<Download className="w-3.5 h-3.5" />}
          >
            TXT
          </Button>
          <Button size="sm" variant="outline" onClick={handleExportPng}>
            PNG
          </Button>
          <Button size="sm" variant="outline" onClick={handleExportSvg}>
            SVG
          </Button>
          <Button size="sm" variant="outline" onClick={handleExportHtml}>
            HTML
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={handleSave}
            leftIcon={<BookmarkPlus className="w-3.5 h-3.5" />}
          >
            {saved ? "Saved!" : "Save"}
          </Button>
          <Button
            size="sm"
            variant="glow"
            onClick={handleAddToReadme}
            leftIcon={added ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          >
            {added ? "Added!" : "Add to README"}
          </Button>
        </div>
      </div>

      {/* Brush Palette & Canvas Dimensions */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-slate-800 bg-slate-900/50">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-mono text-slate-400 mr-1">Brush:</span>
          {DEFAULT_BRUSH_CHARS.map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => {
                setBrushChar(ch);
                setCustomBrushInput(ch);
                setTool("brush");
              }}
              className={`w-7 h-7 rounded font-mono text-xs border transition-colors ${
                brushChar === ch && tool !== "eraser"
                  ? "on-accent bg-indigo-600 text-white border-indigo-400"
                  : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600"
              }`}
            >
              {ch}
            </button>
          ))}
          <input
            type="text"
            maxLength={1}
            aria-label="Custom brush character"
            value={customBrushInput}
            onChange={(e) => {
              const val = e.target.value;
              setCustomBrushInput(val);
              if (val) {
                setBrushChar(val);
                setTool("brush");
              }
            }}
            className="w-9 h-7 text-center font-mono text-xs rounded border border-slate-700 bg-slate-950 text-slate-100"
            title="Custom single character"
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400">Size:</span>
          <input
            type="number"
            min={8}
            max={120}
            value={targetCols}
            onChange={(e) => setTargetCols(Number(e.target.value))}
            className="w-16 px-2 py-1 rounded border border-slate-800 bg-slate-950 text-slate-100 text-xs font-mono"
          />
          <span className="text-slate-500">×</span>
          <input
            type="number"
            min={4}
            max={60}
            value={targetRows}
            onChange={(e) => setTargetRows(Number(e.target.value))}
            className="w-16 px-2 py-1 rounded border border-slate-800 bg-slate-950 text-slate-100 text-xs font-mono"
          />
          <Button size="sm" variant="secondary" onClick={handleResize}>
            Resize
          </Button>
        </div>
      </div>

      {/* Interactive Character Grid */}
      <div className="ascii-terminal rounded-2xl border border-slate-800 bg-[#0d1117] p-4 overflow-auto select-none">
        <div
          className="inline-grid font-mono"
          style={{
            gridTemplateColumns: `repeat(${grid.cols}, ${cellW}px)`,
          }}
        >
          {grid.cells.map((row, y) =>
            row.map((cell, x) => (
              <button
                key={`${x}-${y}`}
                type="button"
                onMouseDown={() => {
                  setIsPointerDown(true);
                  applyCellAction(x, y);
                }}
                onMouseEnter={() => {
                  if (isPointerDown && tool !== "fill") {
                    applyCellAction(x, y);
                  }
                }}
                style={{
                  width: `${cellW}px`,
                  height: `${cellH}px`,
                  fontSize: `${Math.round(13 * (zoom / 100))}px`,
                  color: cell.color,
                }}
                className={`flex items-center justify-center leading-none hover:bg-indigo-500/20 ${
                  showGrid ? "border border-slate-800/40" : ""
                }`}
              >
                {cell.char === " " ? "\u00A0" : cell.char}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
