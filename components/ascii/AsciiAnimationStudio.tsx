// components/ascii/AsciiAnimationStudio.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Play, Pause, Film, Download, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import {
  DEFAULT_ANIMATION_CONFIG,
  generateAnimationFrames,
  renderAnimationFrameToRgba,
  type AnimationConfig,
  type AnimationEffectId,
} from "@/lib/ascii/animation-engine";
import { encodeAnimatedGif } from "@/lib/ascii/gif-encoder";
import {
  downloadBinaryFile,
  downloadTextFile,
  triggerBlobDownload,
} from "@/lib/ascii/export-system";

export function AsciiAnimationStudio() {
  const [config, setConfig] = useState<AnimationConfig>(DEFAULT_ANIMATION_CONFIG);
  const [isPlaying, setIsPlaying] = useState(true);
  const [frameIndex, setFrameIndex] = useState(0);
  const [exportingGif, setExportingGif] = useState(false);

  const frames = useMemo(() => generateAnimationFrames(config), [config]);
  const safeIdx = frames.length ? frameIndex % frames.length : 0;
  const activeFrame = frames[safeIdx];

  useEffect(() => {
    if (!isPlaying || !frames.length) return;
    const intervalMs = Math.max(50, Math.round(1000 / Math.max(2, config.fps)));
    const id = setInterval(() => {
      setFrameIndex((i) => (i + 1) % frames.length);
    }, intervalMs);
    return () => clearInterval(id);
  }, [isPlaying, frames.length, config.fps]);

  const handleExportGif = () => {
    if (!frames.length) return;
    setExportingGif(true);
    try {
      const delayMs = Math.round(1000 / Math.max(2, config.fps));
      let gifW = 0;
      let gifH = 0;
      const gifFrames = frames.map((frame) => {
        const rendered = renderAnimationFrameToRgba(frame, config);
        gifW = rendered.width;
        gifH = rendered.height;
        return { rgba: rendered.rgba, delayMs };
      });
      const bytes = encodeAnimatedGif(gifW, gifH, gifFrames, config.loop);
      downloadBinaryFile(bytes, `ascii-${config.effect}-${Date.now()}.gif`, "image/gif");
    } finally {
      setExportingGif(false);
    }
  };

  const handleExportCurrentPng = () => {
    if (!activeFrame) return;
    const rendered = renderAnimationFrameToRgba(activeFrame, config);
    const canvas = document.createElement("canvas");
    canvas.width = rendered.width;
    canvas.height = rendered.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const imgData = new ImageData(
      new Uint8ClampedArray(rendered.rgba),
      rendered.width,
      rendered.height
    );
    ctx.putImageData(imgData, 0, 0);
    canvas.toBlob((blob) => {
      if (blob) {
        triggerBlobDownload(blob, `ascii-${config.effect}-frame-${safeIdx + 1}.png`);
      }
    }, "image/png");
  };

  const handleExportTxt = () => {
    if (!activeFrame) return;
    downloadTextFile(
      activeFrame.lines.join("\n"),
      `ascii-${config.effect}-frame-${safeIdx + 1}.txt`
    );
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Controls */}
        <div className="lg:col-span-4 space-y-4 p-4 rounded-2xl border border-slate-800 bg-slate-900/70">
          <Select
            label="Animation Effect"
            value={config.effect}
            onChange={(e) =>
              setConfig((c) => ({
                ...c,
                effect: e.target.value as AnimationEffectId,
              }))
            }
            options={[
              { value: "matrix-rain", label: "Matrix Rain" },
              { value: "terminal-typing", label: "Terminal Typing" },
              { value: "glitch", label: "Cyberpunk Glitch" },
              { value: "scanlines", label: "CRT Scanlines" },
              { value: "wave", label: "Sine Wave" },
              { value: "noise", label: "Static Noise" },
              { value: "pulse", label: "Pulse Border" },
            ]}
          />

          <Input
            label="Overlay / Typing Text"
            value={config.text}
            onChange={(e) => setConfig((c) => ({ ...c, text: e.target.value }))}
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400">
                Frame Rate ({config.fps} FPS)
              </label>
              <input
                type="range"
                min={4}
                max={20}
                value={config.fps}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, fps: Number(e.target.value) }))
                }
                className="w-full accent-indigo-500"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400">
                Duration ({config.durationSec}s)
              </label>
              <input
                type="range"
                min={1}
                max={4}
                step={0.5}
                value={config.durationSec}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    durationSec: Number(e.target.value),
                  }))
                }
                className="w-full accent-indigo-500"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400">
                Density ({config.density}/10)
              </label>
              <input
                type="range"
                min={1}
                max={10}
                value={config.density}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, density: Number(e.target.value) }))
                }
                className="w-full accent-indigo-500"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400">
                Width ({config.cols} cols)
              </label>
              <input
                type="range"
                min={24}
                max={72}
                value={config.cols}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, cols: Number(e.target.value) }))
                }
                className="w-full accent-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Foreground Color
              </label>
              <input
                type="color"
                value={config.primaryColor}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, primaryColor: e.target.value }))
                }
                className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950 cursor-pointer p-1"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Background Color
              </label>
              <input
                type="color"
                value={config.bgColor}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, bgColor: e.target.value }))
                }
                className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950 cursor-pointer p-1"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={config.loop}
              onChange={(e) =>
                setConfig((c) => ({ ...c, loop: e.target.checked }))
              }
              className="rounded border-slate-700 bg-slate-950 text-indigo-600"
            />
            <span>Loop Animated GIF</span>
          </label>
        </div>

        {/* Live Animation Preview & Export */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-800 bg-slate-900/70">
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setIsPlaying((p) => !p)}
                leftIcon={isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              >
                {isPlaying ? "Pause" : "Play"}
              </Button>
              <span className="text-xs font-mono text-slate-400">
                Frame {safeIdx + 1} / {frames.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                onClick={handleExportTxt}
                leftIcon={<Download className="w-3.5 h-3.5" />}
              >
                Frame TXT
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleExportCurrentPng}
                leftIcon={<ImageIcon className="w-3.5 h-3.5" />}
              >
                Frame PNG
              </Button>
              <Button
                size="sm"
                variant="glow"
                isLoading={exportingGif}
                onClick={handleExportGif}
                leftIcon={<Film className="w-3.5 h-3.5" />}
              >
                Export Animated GIF
              </Button>
            </div>
          </div>

          <div
            style={{ backgroundColor: config.bgColor }}
            className="rounded-2xl border border-slate-800 p-6 min-h-[320px] overflow-auto flex items-center justify-center"
          >
            {activeFrame && (
              <pre
                style={{ color: config.primaryColor }}
                className="font-mono text-xs sm:text-sm leading-tight whitespace-pre"
              >
                {activeFrame.lines.join("\n")}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
