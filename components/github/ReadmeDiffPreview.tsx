// components/github/ReadmeDiffPreview.tsx
"use client";

import React, { useMemo } from "react";
import { computeLineDiff } from "@/lib/github/diff";

export interface ReadmeDiffPreviewProps {
  currentContent: string;
  proposedContent: string;
}

export function ReadmeDiffPreview({
  currentContent,
  proposedContent,
}: ReadmeDiffPreviewProps) {
  const diff = useMemo(
    () => computeLineDiff(currentContent, proposedContent),
    [currentContent, proposedContent]
  );

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d1117] overflow-hidden">
      <div className="px-3 py-2 border-b border-slate-800 bg-slate-950/80 flex items-center justify-between text-[11px] font-mono">
        <span className="text-slate-300">README.md Diff Preview</span>
        <div className="flex items-center gap-2">
          <span className="text-emerald-400">+{diff.addedCount} added</span>
          <span className="text-rose-400">-{diff.removedCount} removed</span>
        </div>
      </div>

      <div className="max-h-60 overflow-auto text-[11px] font-mono leading-relaxed">
        {!diff.hasChanges ? (
          <div className="p-4 text-center text-slate-400">
            No differences detected between remote README.md and generated output.
          </div>
        ) : (
          diff.lines.map((line, idx) => (
            <div
              key={idx}
              className={`px-3 py-0.5 whitespace-pre-wrap break-all flex gap-2 ${
                line.type === "added"
                  ? "bg-emerald-500/10 text-emerald-300"
                  : line.type === "removed"
                    ? "bg-rose-500/10 text-rose-300"
                    : "text-slate-400"
              }`}
            >
              <span className="w-4 shrink-0 select-none opacity-70">
                {line.type === "added" ? "+" : line.type === "removed" ? "-" : " "}
              </span>
              <span className="flex-1">{line.content || " "}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
