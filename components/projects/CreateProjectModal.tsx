// components/projects/CreateProjectModal.tsx
"use client";

import React, { useState } from "react";
import { Plus } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { STARTER_TEMPLATES } from "@/lib/readme/templates";
import { useStore } from "@/lib/store";
import type { ProjectStatus, ProjectType } from "@/lib/projects/model";

export interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (projectId: string) => void;
}

export function CreateProjectModal({
  isOpen,
  onClose,
  onCreated,
}: CreateProjectModalProps) {
  const { projects, createProject } = useStore();

  const [sourceMode, setSourceMode] = useState<"blank" | "template" | "duplicate">(
    "template"
  );
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [projectType, setProjectType] = useState<ProjectType>("developer-profile");
  const [status, setStatus] = useState<ProjectStatus>("draft");
  const [templateId, setTemplateId] = useState<string>(
    STARTER_TEMPLATES[0]?.id || ""
  );
  const [sourceProjectId, setSourceProjectId] = useState<string>(
    projects[0]?.id || ""
  );
  const [tagsRaw, setTagsRaw] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Project name is required.");
      return;
    }

    try {
      const tags = tagsRaw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const created = createProject({
        name: trimmed,
        description,
        projectType,
        status,
        tags,
        templateId: sourceMode === "template" ? templateId : null,
        sourceProjectId: sourceMode === "duplicate" ? sourceProjectId : undefined,
      });

      setName("");
      setDescription("");
      setTagsRaw("");
      onCreated(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project.");
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create New ProfileForge Project"
      subtitle="Start from a blank canvas, a starter template, or duplicate an existing project"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: "template", label: "From Template" },
              { id: "blank", label: "Blank Project" },
              { id: "duplicate", label: "From Existing" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSourceMode(opt.id)}
              className={`px-3 py-2 rounded-xl border text-xs font-medium transition-colors ${
                sourceMode === opt.id
                  ? "on-accent bg-indigo-600 text-white border-indigo-500"
                  : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <Input
          label="Project Name"
          placeholder="e.g. Portfolio 2026 README"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={error || undefined}
          maxLength={80}
          required
        />

        <Input
          label="Description (optional)"
          placeholder="Short note about this profile or target audience"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={300}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            label="Project Type"
            value={projectType}
            onChange={(e) => setProjectType(e.target.value as ProjectType)}
            options={[
              { value: "developer-profile", label: "Developer Profile" },
              { value: "portfolio", label: "Portfolio" },
              { value: "open-source", label: "Open Source" },
              { value: "organization", label: "Organization" },
              { value: "experiment", label: "Experiment" },
            ]}
          />
          <Select
            label="Initial Status"
            value={status}
            onChange={(e) => setStatus(e.target.value as ProjectStatus)}
            options={[
              { value: "draft", label: "Draft" },
              { value: "active", label: "Active" },
            ]}
          />
        </div>

        {sourceMode === "template" && (
          <Select
            label="Starting Template"
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value)}
            options={STARTER_TEMPLATES.map((t) => ({
              value: t.id,
              label: `${t.name} (${t.badge})`,
            }))}
          />
        )}

        {sourceMode === "duplicate" && projects.length > 0 && (
          <Select
            label="Copy From Project"
            value={sourceProjectId}
            onChange={(e) => setSourceProjectId(e.target.value)}
            options={projects.map((p) => ({
              value: p.id,
              label: `${p.name} (${p.sections.length} sections)`,
            }))}
          />
        )}

        <Input
          label="Tags (comma-separated, optional)"
          placeholder="e.g. rust, minimal, 2026"
          value={tagsRaw}
          onChange={(e) => setTagsRaw(e.target.value)}
        />

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="glow"
            size="sm"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
          >
            Create &amp; Open Workspace
          </Button>
        </div>
      </form>
    </Modal>
  );
}
