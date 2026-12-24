// components/projects/ImportProjectModal.tsx
"use client";

import React, { useState } from "react";
import { Upload, AlertCircle } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useStore } from "@/lib/store";
import {
  MAX_PROJECT_IMPORT_BYTES,
  parseAndMigrateProjectImport,
} from "@/lib/projects/model";

export interface ImportProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImported: (projectName: string) => void;
}

export function ImportProjectModal({
  isOpen,
  onClose,
  onImported,
}: ImportProjectModalProps) {
  const { projects, importProjectBundle } = useStore();
  const [jsonText, setJsonText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [conflictName, setConflictName] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setConflictName(null);
    if (file.size > MAX_PROJECT_IMPORT_BYTES) {
      setError("Selected file exceeds the 2 MB maximum project size.");
      return;
    }
    const text = await file.text();
    setJsonText(text);
  };

  const runImport = (strategy: "rename" | "replace") => {
    setError(null);
    try {
      const parsed = parseAndMigrateProjectImport(jsonText);
      const exists = projects.some((p) => p.id === parsed.project.id);
      if (exists && !conflictName) {
        setConflictName(parsed.project.name);
        return;
      }
      const res = importProjectBundle(jsonText, strategy);
      setJsonText("");
      setConflictName(null);
      onImported(res.project.name);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to import project.");
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        setConflictName(null);
        setError(null);
        onClose();
      }}
      title="Import ProfileForge Project"
      subtitle="Load a portable .json project bundle (supports Phase 7 bundles and legacy v1/v2 exports)"
      maxWidth="lg"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs text-slate-400">
            Select a <code>.json</code> project file:
          </label>
          <input
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="text-xs text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-slate-700 file:bg-slate-900 file:text-slate-200 hover:file:bg-slate-800"
          />
        </div>

        <textarea
          rows={10}
          value={jsonText}
          onChange={(e) => {
            setJsonText(e.target.value);
            setConflictName(null);
            setError(null);
          }}
          placeholder="Paste ProfileForge project JSON here..."
          className="import-textarea w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs font-mono text-slate-100 focus:outline-none focus:border-indigo-500 resize-y"
        />

        {error && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2 text-xs text-red-400">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {conflictName && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2 text-xs text-amber-300">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <span>
                A project with the same ID (<strong>{conflictName}</strong>)
                already exists. Choose how to proceed:
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => runImport("rename")}
              >
                Import as Copy (Safe)
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => runImport("replace")}
              >
                Replace Existing
              </Button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          {!conflictName && (
            <Button
              variant="glow"
              size="sm"
              disabled={!jsonText.trim()}
              onClick={() => runImport("rename")}
              leftIcon={<Upload className="w-3.5 h-3.5" />}
            >
              Validate &amp; Import
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
