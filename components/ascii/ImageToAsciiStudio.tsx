// components/ascii/ImageToAsciiStudio.tsx
"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import {
  Upload,
  Download,
  Copy,
  Check,
  Image as ImageIcon,
  Plus,
  FileCode2,
  Terminal,
  AlertCircle,
  BookmarkPlus,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useStore } from "@/lib/store";
import { buildSafeMarkdownAsciiBlock } from "@/lib/ascii/custom-editor";
import {
  convertImageFileWithEngine,
  RAMP_PRESETS,
  type ColorOutputMode,
  type EngineAsciiResult,
  type RampPresetId,
} from "@/lib/ascii/image-engine";
import { exportAsciiGridToReadmeSvg } from "@/lib/ascii/image-to-ascii";
import { gridToAnsiString, gridToColoredHtml } from "@/lib/ascii/ansi-engine";
import {
  downloadTextFile,
  renderAsciiCellsToPngBlob,
  triggerBlobDownload,
} from "@/lib/ascii/export-system";

export interface ImageToAsciiStudioProps {
  onOpenInEditor?: (plainText: string) => void;
}

export function ImageToAsciiStudio({ onOpenInEditor }: ImageToAsciiStudioProps) {
  const { addSection, savePersonalCreation } = useStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gridResult, setGridResult] = useState<EngineAsciiResult | null>(null);

  // Resolution & Ramp
  const [cols, setCols] = useState(72);
  const [customRows, setCustomRows] = useState<string>("");
  const [aspectCorrection, setAspectCorrection] = useState(0.5);
  const [rampPreset, setRampPreset] = useState<RampPresetId>("basic");
  const [customRamp, setCustomRamp] = useState(RAMP_PRESETS.basic);

  // Image adjustments
  const [colorMode, setColorMode] = useState<ColorOutputMode>("rgb");
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [gamma, setGamma] = useState(1.0);
  const [invert, setInvert] = useState(false);
  const [grayscale, setGrayscale] = useState(false);
  const [thresholdEnabled, setThresholdEnabled] = useState(false);
  const [threshold, setThreshold] = useState(128);
  const [edgeDetection, setEdgeDetection] = useState(false);
  const [dithering, setDithering] = useState(false);
  const [removeBackground, setRemoveBackground] = useState(false);
  const [smoothing, setSmoothing] = useState(true);
  const [fontSize, setFontSize] = useState(10);
  const [charSpacing, setCharSpacing] = useState(0);

  // Output view
  const [outputView, setOutputView] = useState<"preview" | "ansi" | "raw">("preview");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [savedCollection, setSavedCollection] = useState(false);

  const runConversion = useCallback(
    async (file: File) => {
      setLoading(true);
      setError(null);
      try {
        const parsedRows = customRows.trim() ? Number(customRows) : undefined;
        const { result, previewDataUrl } = await convertImageFileWithEngine(file, {
          cols,
          rows: parsedRows,
          aspectCorrection,
          rampPreset,
          customRamp,
          colorMode,
          brightness,
          contrast,
          gamma,
          invert,
          grayscale,
          threshold: thresholdEnabled ? threshold : null,
          edgeDetection,
          dithering,
          removeBackground,
          smoothing,
        });
        setGridResult(result);
        if (previewDataUrl) setPreviewUrl(previewDataUrl);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to convert image.");
      } finally {
        setLoading(false);
      }
    },
    [
      cols,
      customRows,
      aspectCorrection,
      rampPreset,
      customRamp,
      colorMode,
      brightness,
      contrast,
      gamma,
      invert,
      grayscale,
      thresholdEnabled,
      threshold,
      edgeDetection,
      dithering,
      removeBackground,
      smoothing,
    ]
  );

  // Re-run automatically when parameters change
  useEffect(() => {
    if (!selectedFile) return;
    const timer = setTimeout(() => {
      void runConversion(selectedFile);
    }, 60);
    return () => clearTimeout(timer);
  }, [selectedFile, runConversion]);

  // Clipboard paste support
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            setSelectedFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  const handleFilePick = (file: File | undefined | null) => {
    if (!file) return;
    setSelectedFile(file);
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadPng = async () => {
    if (!gridResult) return;
    const blob = await renderAsciiCellsToPngBlob(gridResult.rows, {
      bgHex: "#0d1117",
      fontSize: 12,
    });
    triggerBlobDownload(blob, `ascii-art-${Date.now()}.png`);
  };

  const handleDownloadSvg = () => {
    if (!gridResult) return;
    const svg = exportAsciiGridToReadmeSvg(gridResult, {
      darkTheme: true,
      bgHex: "#0d1117",
      fontSize: 10,
    });
    downloadTextFile(svg, `ascii-art-${Date.now()}.svg`, "image/svg+xml;charset=utf-8");
  };

  const handleDownloadHtml = () => {
    if (!gridResult) return;
    const html = gridToColoredHtml(gridResult.rows, {
      bgHex: "#0d1117",
      fontSize: 11,
    });
    downloadTextFile(html, `ascii-art-${Date.now()}.html`, "text/html;charset=utf-8");
  };

  const ansiText = gridResult
    ? gridToAnsiString(
        gridResult.rows,
        colorMode === "ansi16" ? "ansi16" : "ansi256"
      )
    : "";

  const handleAddToReadme = () => {
    if (!gridResult) return;
    const markdown = buildSafeMarkdownAsciiBlock(gridResult.plainText, {
      title: selectedFile?.name || "Image ASCII Art",
    });
    addSection({
      id: `sec-img-ascii-${Date.now()}`,
      type: "ascii-art",
      title: "Image ASCII Art",
      enabled: true,
      align: "center",
      data: { markdown },
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const handleSaveToGallery = () => {
    if (!gridResult) return;
    savePersonalCreation(
      selectedFile?.name.replace(/\.[^.]+$/, "") || "Converted ASCII",
      gridResult.plainText,
      "image-to-ascii"
    );
    setSavedCollection(true);
    setTimeout(() => setSavedCollection(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left Controls */}
        <div className="xl:col-span-4 space-y-4">
          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFilePick(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`p-5 rounded-2xl border-2 border-dashed text-center cursor-pointer transition-all ${
              isDragging
                ? "border-indigo-400 bg-indigo-500/15"
                : "border-slate-700 bg-slate-900/60 hover:border-indigo-500/60"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
              className="hidden"
            />
            <Upload className="w-6 h-6 text-indigo-400 mx-auto mb-2" />
            <p className="text-xs font-semibold text-slate-200">
              {selectedFile ? selectedFile.name : "Drop image, click to upload, or Ctrl+V paste"}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              PNG, JPG, WEBP, GIF, SVG • 100% local in browser
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2 text-xs text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Original Image Thumbnail */}
          {previewUrl && (
            <div className="p-3 rounded-xl border border-slate-800 bg-slate-900/70 space-y-2">
              <span className="text-[11px] font-mono text-slate-400 block">
                Original Image Preview
              </span>
              <div className="relative w-full h-32 rounded-lg overflow-hidden bg-slate-950 flex items-center justify-center">
                <Image
                  src={previewUrl}
                  alt="Original upload"
                  fill
                  className="object-contain"
                  unoptimized
                />
              </div>
            </div>
          )}

          {/* Conversion Controls */}
          <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/70 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Width: <strong className="text-slate-200">{cols} chars</strong>
                </label>
                <input
                  type="range"
                  min={20}
                  max={150}
                  value={cols}
                  onChange={(e) => setCols(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
              <Input
                label="Custom Height (opt.)"
                type="number"
                placeholder="Auto"
                value={customRows}
                onChange={(e) => setCustomRows(e.target.value)}
                className="!py-1 !text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[40, 64, 88, 120].map((presetW) => (
                <button
                  key={presetW}
                  type="button"
                  onClick={() => setCols(presetW)}
                  className={`px-2 py-1 rounded text-[11px] font-mono border transition-colors ${
                    cols === presetW
                      ? "on-accent bg-indigo-600 text-white border-indigo-500"
                      : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  {presetW}w
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Character Ramp"
                value={rampPreset}
                onChange={(e) => setRampPreset(e.target.value as RampPresetId)}
                options={[
                  { value: "basic", label: "Basic (@%#*+=-:.)" },
                  { value: "detailed", label: "Detailed (70 chars)" },
                  { value: "minimal", label: "Minimal (#@+=-.)" },
                  { value: "blocks", label: "Blocks (█▓▒░)" },
                  { value: "custom", label: "Custom Ramp" },
                ]}
              />
              <Select
                label="Color Output"
                value={colorMode}
                onChange={(e) => setColorMode(e.target.value as ColorOutputMode)}
                options={[
                  { value: "rgb", label: "RGB Full Color" },
                  { value: "ansi256", label: "256-Color ANSI" },
                  { value: "ansi16", label: "16-Color ANSI" },
                  { value: "grayscale", label: "Grayscale" },
                  { value: "mono", label: "Monochrome" },
                ]}
              />
            </div>

            {rampPreset === "custom" && (
              <Input
                label="Custom Character Ramp (dark → light)"
                value={customRamp}
                onChange={(e) => setCustomRamp(e.target.value)}
                placeholder="@%#*+=-:. "
              />
            )}

            {/* Sliders */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] text-slate-400">
                  Brightness ({brightness})
                </label>
                <input
                  type="range"
                  min={-80}
                  max={80}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400">
                  Contrast ({contrast})
                </label>
                <input
                  type="range"
                  min={-80}
                  max={80}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400">
                  Gamma ({gamma.toFixed(1)})
                </label>
                <input
                  type="range"
                  min={0.4}
                  max={2.4}
                  step={0.1}
                  value={gamma}
                  onChange={(e) => setGamma(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400">
                  Aspect ({aspectCorrection.toFixed(2)})
                </label>
                <input
                  type="range"
                  min={0.35}
                  max={0.85}
                  step={0.05}
                  value={aspectCorrection}
                  onChange={(e) => setAspectCorrection(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400">
                  Font Size ({fontSize}px)
                </label>
                <input
                  type="range"
                  min={6}
                  max={16}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400">
                  Spacing ({charSpacing}px)
                </label>
                <input
                  type="range"
                  min={0}
                  max={4}
                  step={0.5}
                  value={charSpacing}
                  onChange={(e) => setCharSpacing(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
            </div>

            {/* Toggles */}
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-300 pt-1">
              {[
                { label: "Invert", checked: invert, set: setInvert },
                { label: "Grayscale", checked: grayscale, set: setGrayscale },
                { label: "Edge Detect", checked: edgeDetection, set: setEdgeDetection },
                { label: "Dithering", checked: dithering, set: setDithering },
                { label: "Remove BG", checked: removeBackground, set: setRemoveBackground },
                { label: "Smoothing", checked: smoothing, set: setSmoothing },
                { label: "Threshold", checked: thresholdEnabled, set: setThresholdEnabled },
              ].map((t) => (
                <label key={t.label} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={t.checked}
                    onChange={(e) => t.set(e.target.checked)}
                    className="rounded border-slate-700 bg-slate-950 text-indigo-600"
                  />
                  <span>{t.label}</span>
                </label>
              ))}
            </div>

            {thresholdEnabled && (
              <div>
                <label className="block text-[11px] text-slate-400">
                  Threshold Cutoff ({threshold})
                </label>
                <input
                  type="range"
                  min={10}
                  max={245}
                  value={threshold}
                  onChange={(e) => setThreshold(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
            )}
          </div>
        </div>

        {/* Right Output Workspace */}
        <div className="xl:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-800 bg-slate-900/70">
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
              {(["preview", "ansi", "raw"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setOutputView(tab)}
                  className={`px-2.5 py-1 rounded-md capitalize transition-colors ${
                    outputView === tab
                      ? "bg-slate-800 text-white font-medium"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {tab === "ansi" ? "ANSI Terminal" : tab === "raw" ? "Plain TXT" : "Visual Preview"}
                </button>
              ))}
            </div>

            {gridResult && (
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleCopy("txt", gridResult.plainText)}
                  leftIcon={copiedKey === "txt" ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                >
                  {copiedKey === "txt" ? "Copied" : "Copy TXT"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => downloadTextFile(gridResult.plainText, `ascii-${Date.now()}.txt`)}
                  leftIcon={<Download className="w-3.5 h-3.5" />}
                >
                  TXT
                </Button>
                <Button size="sm" variant="outline" onClick={handleDownloadPng}>
                  PNG
                </Button>
                <Button size="sm" variant="outline" onClick={handleDownloadSvg}>
                  SVG
                </Button>
                <Button size="sm" variant="outline" onClick={handleDownloadHtml}>
                  HTML
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => downloadTextFile(ansiText, `ascii-${Date.now()}.ans`)}
                  leftIcon={<Terminal className="w-3.5 h-3.5" />}
                >
                  ANSI
                </Button>
                {onOpenInEditor && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => onOpenInEditor(gridResult.plainText)}
                    leftIcon={<FileCode2 className="w-3.5 h-3.5" />}
                  >
                    Edit in Canvas
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleSaveToGallery}
                  leftIcon={<BookmarkPlus className="w-3.5 h-3.5" />}
                >
                  {savedCollection ? "Saved!" : "Save"}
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
            )}
          </div>

          {outputView === "ansi" && gridResult && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-300">
              Note: GitHub README Markdown strips terminal ANSI escape sequences. Use <strong>PNG</strong> or <strong>SVG</strong> export to embed colored ASCII artwork on GitHub.
            </div>
          )}

          {/* Output Canvas */}
          <div className="ascii-terminal rounded-2xl border border-slate-800 bg-[#0d1117] p-4 min-h-[420px] overflow-auto flex items-center justify-center">
            {loading ? (
              <p className="text-xs font-mono text-indigo-400">
                Processing pixels locally...
              </p>
            ) : !gridResult ? (
              <div className="text-center space-y-2 py-12">
                <ImageIcon className="w-10 h-10 text-slate-600 mx-auto" />
                <p className="text-sm text-slate-400">
                  Upload, drop, or paste an image to convert it into ASCII / ANSI art.
                </p>
              </div>
            ) : outputView === "preview" ? (
              <pre
                style={{
                  fontSize: `${fontSize}px`,
                  lineHeight: 1.15,
                  letterSpacing: `${charSpacing}px`,
                }}
                className="font-mono select-all"
              >
                {gridResult.rows.map((row, y) => (
                  <div key={y} className="whitespace-pre">
                    {row.map((cell, x) => (
                      <span
                        key={x}
                        style={{
                          color: cell.color === "transparent" ? undefined : cell.color,
                        }}
                      >
                        {cell.char}
                      </span>
                    ))}
                  </div>
                ))}
              </pre>
            ) : outputView === "ansi" ? (
              <pre className="text-xs font-mono text-emerald-300 whitespace-pre select-all">
                {ansiText}
              </pre>
            ) : (
              <pre className="text-xs font-mono text-slate-200 whitespace-pre select-all">
                {gridResult.plainText}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
