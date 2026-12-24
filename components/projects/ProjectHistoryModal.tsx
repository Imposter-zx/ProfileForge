// components/projects/ProjectHistoryModal.tsx
"use client";

import React, { useMemo, useState } from "react";
import {
  History,
  RotateCcw,
  Plus,
  Eye,
  GitCompare,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { MarkdownRenderer } from "@/components/studio/MarkdownRenderer";
import { ReadmeDiffPreview } from "@/components/github/ReadmeDiffPreview";
import { compileReadmeMarkdown } from "@/lib/readme/compiler";
import { useStore } from "@/lib/store";
import type { ProjectVersion } from "@/lib/projects/model";

export interface ProjectHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRestored?: (label: string) => void;
}

export function ProjectHistoryModal({
  isOpen,
  onClose,
  onRestored,
}: ProjectHistoryModalProps) {
  const {
    projectId,
    projectTitle,
    sections,
    theme,
    projectVersions,
    createVersionCheckpoint,
    restoreVersion,
  } = useStore();

  const versions = useMemo(
    () => projectVersions[projectId] || [],
    [projectVersions, projectId]
  );

  const [checkpointLabel, setCheckpointLabel] = useState("");
  const [selectedVersion, setSelectedVersion] = useState<ProjectVersion | null>(
    null
  );
  const [viewMode, setViewMode] = useState<"preview" | "diff">("diff");
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);

  const activeVersion = selectedVersion ?? versions[0] ?? null;

  const currentMarkdown = useMemo(
    () => compileReadmeMarkdown(sections),
    [sections]
  );

  const selectedMarkdown = useMemo(() => {
    if (!activeVersion) return "";
    return compileReadmeMarkdown(activeVersion.sections);
  }, [activeVersion]);

  const handleCreateCheckpoint = () => {
    const created = createVersionCheckpoint(
      checkpointLabel.trim() || "Manual Checkpoint",
      `${sections.length} sections`
    );
    setCheckpointLabel("");
    if (created) setSelectedVersion(created);
  };

  const handleConfirmRestore = (versionId: string) => {
    const target = versions.find((v) => v.versionId === versionId);
    const ok = restoreVersion(versionId);
    if (ok) {
      setConfirmRestoreId(null);
      onRestored?.(target?.label || "selected version");
      onClose();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-indigo-400" />
          <span>Version History — {projectTitle}</span>
        </div>
      }
      subtitle="Inspect snapshots, compare Markdown diffs, and restore safely (auto-saves a recovery checkpoint first)"
      maxWidth="4xl"
    >
      <div className="space-y-4">
        {/* Create Named Checkpoint */}
        <div className="flex flex-col sm:flex-row gap-2 p-3 rounded-xl border border-slate-800 bg-slate-950/60">
          <div className="flex-1">
            <Input
              placeholder="Checkpoint name (e.g. Before adding ASCII banner)"
              value={checkpointLabel}
              onChange={(e) => setCheckpointLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleCreateCheckpoint();
              }}
              className="!py-1.5 !text-xs"
            />
          </div>
          <Button
            size="sm"
            variant="primary"
            onClick={handleCreateCheckpoint}
            leftIcon={<Plus className="w-3.5 h-3.5" />}
          >
            Save Checkpoint
          </Button>
        </div>

        {versions.length === 0 ? (
          <div className="p-8 rounded-xl border border-slate-800 bg-slate-950/40 text-center space-y-2">
            <History className="w-8 h-8 text-slate-500 mx-auto" />
            <p className="text-sm font-medium text-slate-200">
              No saved checkpoints for this project yet
            </p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Autosave preserves your live draft without cluttering history. Use{" "}
              <strong>Save Checkpoint</strong> above to record milestones you
              can compare and restore anytime.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Timeline */}
            <div className="lg:col-span-5 space-y-2 max-h-[380px] overflow-y-auto pr-1">
              <div className="p-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="font-semibold text-emerald-300">
                    Current Live Workspace
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {sections.length} sections
                </span>
              </div>

              {versions.map((ver) => {
                const isSelected = activeVersion?.versionId === ver.versionId;
                return (
                  <div
                    key={ver.versionId}
                    onClick={() => {
                      setSelectedVersion(ver);
                      setConfirmRestoreId(null);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedVersion(ver);
                        setConfirmRestoreId(null);
                      }
                    }}
                    className={`p-3 rounded-xl border cursor-pointer transition-all space-y-1.5 ${
                      isSelected
                        ? "border-indigo-500 bg-indigo-500/10"
                        : "border-slate-800 bg-slate-900/60 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white truncate">
                        {ver.label}
                      </span>
                      <Badge variant="default" size="sm">
                        {ver.sections.length} sec
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                      <span>{new Date(ver.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Preview / Diff Pane */}
            <div className="lg:col-span-7 space-y-3">
              {activeVersion && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
                      <button
                        type="button"
                        onClick={() => setViewMode("diff")}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md ${
                          viewMode === "diff"
                            ? "bg-slate-800 text-white font-medium"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <GitCompare className="w-3.5 h-3.5" />
                        <span>Compare vs Current</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode("preview")}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md ${
                          viewMode === "preview"
                            ? "bg-slate-800 text-white font-medium"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Snapshot Preview</span>
                      </button>
                    </div>

                    <Button
                      size="sm"
                      variant="glow"
                      onClick={() =>
                        setConfirmRestoreId(activeVersion.versionId)
                      }
                      leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                    >
                      Restore Version
                    </Button>
                  </div>

                  {confirmRestoreId === activeVersion.versionId && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="flex items-start gap-2 text-amber-300">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                        <span>
                          A recovery checkpoint of your current workspace will be
                          saved automatically before restoring{" "}
                          <strong>{activeVersion.label}</strong>.
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setConfirmRestoreId(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            handleConfirmRestore(activeVersion.versionId)
                          }
                        >
                          Confirm Restore
                        </Button>
                      </div>
                    </div>
                  )}

                  {viewMode === "diff" ? (
                    <ReadmeDiffPreview
                      currentContent={currentMarkdown}
                      proposedContent={selectedMarkdown}
                    />
                  ) : (
                    <div
                      className={`max-h-[300px] overflow-y-auto rounded-xl border p-4 ${
                        theme === "light"
                          ? "border-[#d0d7de] bg-white"
                          : "border-[#30363d] bg-[#0d1117]"
                      }`}
                    >
                      <MarkdownRenderer
                        markdown={selectedMarkdown}
                        theme={theme}
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
