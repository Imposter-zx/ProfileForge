// components/ascii/GitHubBannerGenerator.tsx
"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Download,
  Copy,
  Check,
  Plus,
  Layers,
  ArrowUp,
  ArrowDown,
  AlertCircle,
  Film,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { useStore } from "@/lib/store";
import {
  BANNER_DIMENSION_PRESETS,
  DEFAULT_BANNER_CONFIG,
  exportBannerToSvg,
  renderBannerToCanvas,
  type BannerBgPattern,
  type BannerBorderStyle,
  type BannerDesignConfig,
  type BannerLayerId,
} from "@/lib/ascii/banner-generator";
import { encodeAnimatedGif } from "@/lib/ascii/gif-encoder";
import {
  buildBannerMarkdownSnippet,
  downloadBinaryFile,
  downloadTextFile,
  triggerBlobDownload,
} from "@/lib/ascii/export-system";

export function GitHubBannerGenerator() {
  const { username, sections, addSection } = useStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [config, setConfig] = useState<BannerDesignConfig>(() => ({
    ...DEFAULT_BANNER_CONFIG,
    username: username ? `@${username}` : "@octocat",
    socialsText: username ? `github.com/${username}` : "github.com/octocat",
  }));
  const [copiedMd, setCopiedMd] = useState(false);
  const [isExportingGif, setIsExportingGif] = useState(false);
  const [isInsertConfirmOpen, setIsInsertConfirmOpen] = useState(false);
  const [insertedToast, setInsertedToast] = useState(false);

  useEffect(() => {
    if (canvasRef.current) {
      renderBannerToCanvas(canvasRef.current, config, 0);
    }
  }, [config]);

  const markdownSnippet = buildBannerMarkdownSnippet(
    "./assets/profile-forge/banner.png",
    `${config.titleText || "GitHub Profile"} Banner`
  );

  const moveLayer = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= config.layerOrder.length) return;
    const next = [...config.layerOrder];
    const [moved] = next.splice(idx, 1);
    next.splice(nextIdx, 0, moved);
    setConfig((c) => ({ ...c, layerOrder: next }));
  };

  const handleDownloadPng = () => {
    if (!canvasRef.current) return;
    canvasRef.current.toBlob((blob) => {
      if (blob) triggerBlobDownload(blob, `github-banner-${config.width}x${config.height}.png`);
    }, "image/png");
  };

  const handleDownloadSvg = () => {
    const svg = exportBannerToSvg(config);
    downloadTextFile(
      svg,
      `github-banner-${config.width}x${config.height}.svg`,
      "image/svg+xml;charset=utf-8"
    );
  };

  const handleDownloadAnimatedGif = () => {
    setIsExportingGif(true);
    try {
      const offscreen = document.createElement("canvas");
      // Scale down slightly for GIF memory safety while preserving aspect ratio
      const gifW = Math.min(800, config.width);
      const gifH = Math.round((gifW / config.width) * config.height);
      const frames = [];
      for (let i = 0; i < 10; i++) {
        renderBannerToCanvas(offscreen, { ...config, width: gifW, height: gifH }, i * 0.65);
        const ctx = offscreen.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          const { data } = ctx.getImageData(0, 0, gifW, gifH);
          frames.push({ rgba: data, delayMs: 120 });
        }
      }
      const gifBytes = encodeAnimatedGif(gifW, gifH, frames, true);
      downloadBinaryFile(gifBytes, `github-banner-${gifW}x${gifH}.gif`, "image/gif");
    } finally {
      setIsExportingGif(false);
    }
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdownSnippet);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleConfirmInsertToReadme = () => {
    addSection({
      id: `sec-banner-gen-${Date.now()}`,
      type: "banner",
      title: `${config.titleText || "Profile"} Banner`,
      enabled: true,
      align: "center",
      data: {
        markdown: markdownSnippet,
        url: "./assets/profile-forge/banner.png",
        alt: config.titleText || "GitHub Profile Banner",
      },
    });
    setIsInsertConfirmOpen(false);
    setInsertedToast(true);
    setTimeout(() => setInsertedToast(false), 2500);
  };

  const LAYER_LABELS: Record<BannerLayerId, string> = {
    background: "Gradient & Grid Background",
    pattern: "ASCII / Cyberpunk Pattern",
    border: "Frame & Terminal Border",
    text: "Title, Username & Role",
    stack: "Tech Stack & Socials",
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left Controls */}
        <div className="xl:col-span-5 space-y-4 p-4 rounded-2xl border border-slate-800 bg-slate-900/70">
          <div className="flex flex-wrap gap-1.5">
            {BANNER_DIMENSION_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() =>
                  setConfig((c) => ({ ...c, width: p.width, height: p.height }))
                }
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors ${
                  config.width === p.width && config.height === p.height
                    ? "on-accent bg-indigo-600 text-white border-indigo-500"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                }`}
              >
                {p.width}×{p.height}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Width (px)"
              type="number"
              min={400}
              max={2000}
              value={config.width}
              onChange={(e) =>
                setConfig((c) => ({ ...c, width: Number(e.target.value) }))
              }
            />
            <Input
              label="Height (px)"
              type="number"
              min={160}
              max={800}
              value={config.height}
              onChange={(e) =>
                setConfig((c) => ({ ...c, height: Number(e.target.value) }))
              }
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Background Pattern"
              value={config.bgPattern}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  bgPattern: e.target.value as BannerBgPattern,
                }))
              }
              options={[
                { value: "cyberpunk", label: "Cyberpunk Diagonals" },
                { value: "ascii", label: "ASCII Character Field" },
                { value: "terminal", label: "Terminal Matrix" },
                { value: "grid", label: "Clean Grid" },
                { value: "gradient", label: "Pure Gradient" },
              ]}
            />
            <Select
              label="Border Style"
              value={config.borderStyle}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  borderStyle: e.target.value as BannerBorderStyle,
                }))
              }
              options={[
                { value: "neon", label: "Neon Glow" },
                { value: "terminal", label: "Terminal Window" },
                { value: "double", label: "Double Frame" },
                { value: "solid", label: "Solid Line" },
                { value: "none", label: "No Border" },
              ]}
            />
          </div>

          <Input
            label="Main Title"
            value={config.titleText}
            onChange={(e) =>
              setConfig((c) => ({ ...c, titleText: e.target.value }))
            }
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Username"
              value={config.username}
              onChange={(e) =>
                setConfig((c) => ({ ...c, username: e.target.value }))
              }
            />
            <Input
              label="Role / Profession"
              value={config.roleText}
              onChange={(e) =>
                setConfig((c) => ({ ...c, roleText: e.target.value }))
              }
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Tech Stack Line"
              value={config.stackText}
              onChange={(e) =>
                setConfig((c) => ({ ...c, stackText: e.target.value }))
              }
            />
            <Input
              label="Socials / Link"
              value={config.socialsText}
              onChange={(e) =>
                setConfig((c) => ({ ...c, socialsText: e.target.value }))
              }
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Select
              label="Font"
              value={config.fontFamily}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  fontFamily: e.target.value as "monospace" | "sans-serif",
                }))
              }
              options={[
                { value: "monospace", label: "Monospace" },
                { value: "sans-serif", label: "Sans-Serif" },
              ]}
            />
            <Select
              label="Align"
              value={config.align}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  align: e.target.value as "left" | "center" | "right",
                }))
              }
              options={[
                { value: "center", label: "Center" },
                { value: "left", label: "Left" },
                { value: "right", label: "Right" },
              ]}
            />
            <Input
              label="Title Size"
              type="number"
              min={24}
              max={96}
              value={config.fontSize}
              onChange={(e) =>
                setConfig((c) => ({ ...c, fontSize: Number(e.target.value) }))
              }
            />
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[
              { label: "BG 1", key: "bgPrimary" as const },
              { label: "BG 2", key: "bgSecondary" as const },
              { label: "Accent", key: "accentColor" as const },
              { label: "Text", key: "textColor" as const },
            ].map((col) => (
              <div key={col.key}>
                <label className="block text-[11px] text-slate-400 mb-1">
                  {col.label}
                </label>
                <input
                  type="color"
                  value={config[col.key]}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, [col.key]: e.target.value }))
                  }
                  className="w-full h-8 rounded-lg border border-slate-800 bg-slate-950 cursor-pointer p-0.5"
                />
              </div>
            ))}
          </div>

          {/* Layer Order */}
          <div className="pt-2 border-t border-slate-800 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Layers className="w-3.5 h-3.5 text-indigo-400" />
              <span>Layer Order (bottom → top)</span>
            </div>
            <div className="space-y-1">
              {config.layerOrder.map((layerId, idx) => (
                <div
                  key={layerId}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs"
                >
                  <span className="text-slate-300">{LAYER_LABELS[layerId]}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveLayer(idx, -1)}
                      disabled={idx === 0}
                      className="p-0.5 text-slate-400 hover:text-white disabled:opacity-30"
                      title="Move layer down"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveLayer(idx, 1)}
                      disabled={idx === config.layerOrder.length - 1}
                      className="p-0.5 text-slate-400 hover:text-white disabled:opacity-30"
                      title="Move layer up"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Live Preview & Exports */}
        <div className="xl:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-800 bg-slate-900/70">
            <span className="text-xs font-mono text-slate-400">
              {config.width} × {config.height} px
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                onClick={handleDownloadPng}
                leftIcon={<Download className="w-3.5 h-3.5" />}
              >
                PNG
              </Button>
              <Button size="sm" variant="outline" onClick={handleDownloadSvg}>
                SVG
              </Button>
              <Button
                size="sm"
                variant="outline"
                isLoading={isExportingGif}
                onClick={handleDownloadAnimatedGif}
                leftIcon={<Film className="w-3.5 h-3.5" />}
              >
                Animated GIF
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleCopyMarkdown}
                leftIcon={copiedMd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              >
                {copiedMd ? "Copied MD" : "Copy Markdown"}
              </Button>
              <Button
                size="sm"
                variant="glow"
                onClick={() => setIsInsertConfirmOpen(true)}
                leftIcon={insertedToast ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              >
                {insertedToast ? "Inserted!" : "Insert into README"}
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0d1117] p-4 flex items-center justify-center overflow-auto">
            <canvas
              ref={canvasRef}
              className="max-w-full h-auto rounded-lg shadow-xl border border-slate-800"
            />
          </div>

          <div className="p-3 rounded-xl border border-slate-800 bg-slate-950 space-y-1.5">
            <span className="text-[11px] font-mono text-slate-400 block">
              GitHub Markdown Image Snippet (export PNG/GIF and commit to your repo):
            </span>
            <pre className="text-[11px] font-mono text-indigo-300 overflow-x-auto">
              {markdownSnippet}
            </pre>
          </div>
        </div>
      </div>

      {/* Non-destructive Insertion Confirmation Modal */}
      <Modal
        isOpen={isInsertConfirmOpen}
        onClose={() => setIsInsertConfirmOpen(false)}
        title="Insert Banner into README Studio?"
        subtitle="Non-destructive addition to your active README project"
        maxWidth="md"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex items-start gap-2.5 text-xs text-slate-300">
            <AlertCircle className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
            <span>
              This will append a new Banner section to your existing{" "}
              <strong>{sections.length} README sections</strong> without
              overwriting any existing content. Export the PNG/GIF file and
              commit it to <code>assets/profile-forge/banner.png</code>.
            </span>
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsInsertConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="glow"
              size="sm"
              onClick={handleConfirmInsertToReadme}
            >
              Confirm &amp; Append Section
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
