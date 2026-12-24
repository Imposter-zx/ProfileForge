// app/projects/page.tsx
"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Star,
  Archive,
  RotateCcw,
  Trash2,
  Copy,
  Download,
  Edit3,
  ArrowRight,
  Upload,
  FolderOpen,
  Clock,
  CheckCircle2,
  Tag,
  AlertCircle,
} from "lucide-react";
import { Navbar } from "@/components/navigation/Navbar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Tabs } from "@/components/ui/Tabs";
import { Modal } from "@/components/ui/Modal";
import { CreateProjectModal } from "@/components/projects/CreateProjectModal";
import { ImportProjectModal } from "@/components/projects/ImportProjectModal";
import { useStore } from "@/lib/store";
import type { ProfileProject, ProjectStatus, ProjectType } from "@/lib/projects/model";

type DashboardTab = "all" | "recent" | "favorites" | "drafts" | "archived";
type SortField = "updatedAt" | "lastOpenedAt" | "createdAt" | "name" | "favorites";

const TYPE_LABELS: Record<ProjectType, string> = {
  "developer-profile": "Developer Profile",
  portfolio: "Portfolio",
  "open-source": "Open Source",
  organization: "Organization",
  experiment: "Experiment",
};

export default function ProjectsPage() {
  const router = useRouter();
  const {
    projects,
    projectId: activeProjectId,
    openProject,
    renameProject,
    updateProjectMeta,
    duplicateProject,
    toggleProjectFavorite,
    archiveProject,
    restoreProject,
    deleteProject,
    exportProjectBundle,
  } = useStore();

  const [tab, setTab] = useState<DashboardTab>("all");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortField>("updatedAt");

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [renamingProject, setRenamingProject] = useState<ProfileProject | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [editingTagsProject, setEditingTagsProject] = useState<ProfileProject | null>(null);
  const [tagsInput, setTagsInput] = useState("");
  const [deletingProject, setDeletingProject] = useState<ProfileProject | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3000);
  };

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const p of projects) {
      for (const t of p.tags) set.add(t);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [projects]);

  const counts = useMemo(() => {
    return {
      all: projects.filter((p) => p.status !== "archived").length,
      recent: Math.min(6, projects.filter((p) => p.status !== "archived").length),
      favorites: projects.filter((p) => p.isFavorite && p.status !== "archived").length,
      drafts: projects.filter((p) => p.status === "draft").length,
      archived: projects.filter((p) => p.status === "archived").length,
    };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();

    let list = projects.filter((p) => {
      if (tab === "archived") {
        if (p.status !== "archived") return false;
      } else if (tab === "drafts") {
        if (p.status !== "draft") return false;
      } else if (tab === "favorites") {
        if (!p.isFavorite || p.status === "archived") return false;
      } else {
        if (p.status === "archived") return false;
      }

      if (typeFilter !== "all" && p.projectType !== typeFilter) return false;
      if (tagFilter !== "all" && !p.tags.includes(tagFilter)) return false;

      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    if (tab === "recent") {
      list = [...list]
        .sort(
          (a, b) =>
            new Date(b.lastOpenedAt).getTime() - new Date(a.lastOpenedAt).getTime()
        )
        .slice(0, 6);
    }

    const sorted = [...list].sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "createdAt") {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === "lastOpenedAt") {
        return (
          new Date(b.lastOpenedAt).getTime() - new Date(a.lastOpenedAt).getTime()
        );
      }
      if (sortBy === "favorites") {
        if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    return sorted;
  }, [projects, tab, search, typeFilter, tagFilter, sortBy]);

  const handleOpen = (id: string) => {
    if (openProject(id)) {
      router.push("/studio");
    }
  };

  const handleExport = (proj: ProfileProject) => {
    const json = exportProjectBundle(proj.id);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${proj.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "project"}.profileforge.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported "${proj.name}"`);
  };

  const statusBadgeVariant = (status: ProjectStatus) => {
    if (status === "active") return "emerald" as const;
    if (status === "draft") return "amber" as const;
    return "default" as const;
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#090a0f] text-slate-100">
      <Navbar />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-10 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-mono uppercase tracking-wider text-indigo-400">
              Phase 7 — Project Management
            </span>
            <h1 className="text-3xl font-extrabold text-white tracking-tight mt-1">
              My README Projects
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Create, organize, version, archive, and export isolated ProfileForge workspaces.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsImportOpen(true)}
              leftIcon={<Upload className="w-4 h-4" />}
            >
              Import JSON
            </Button>
            <Button
              variant="glow"
              size="sm"
              onClick={() => setIsCreateOpen(true)}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              New Project
            </Button>
          </div>
        </div>

        {/* Dashboard Tabs */}
        <Tabs
          ariaLabel="Project views"
          value={tab}
          onChange={setTab}
          options={[
            { id: "all", label: "All Projects", badge: counts.all },
            {
              id: "recent",
              label: "Recent",
              icon: <Clock className="w-3.5 h-3.5" />,
              badge: counts.recent,
            },
            {
              id: "favorites",
              label: "Favorites",
              icon: <Star className="w-3.5 h-3.5" />,
              badge: counts.favorites,
            },
            { id: "drafts", label: "Drafts", badge: counts.drafts },
            {
              id: "archived",
              label: "Archived",
              icon: <Archive className="w-3.5 h-3.5" />,
              badge: counts.archived,
            },
          ]}
        />

        {/* Search & Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-5">
            <Input
              placeholder="Search by name, description, or tag..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>
          <div className="lg:col-span-2">
            <Select
              aria-label="Filter by project type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              options={[
                { value: "all", label: "All Types" },
                { value: "developer-profile", label: "Developer Profile" },
                { value: "portfolio", label: "Portfolio" },
                { value: "open-source", label: "Open Source" },
                { value: "organization", label: "Organization" },
                { value: "experiment", label: "Experiment" },
              ]}
            />
          </div>
          <div className="lg:col-span-2">
            <Select
              aria-label="Filter by tag"
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              options={[
                { value: "all", label: "All Tags" },
                ...allTags.map((t) => ({ value: t, label: `#${t}` })),
              ]}
            />
          </div>
          <div className="lg:col-span-3">
            <Select
              aria-label="Sort projects"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortField)}
              options={[
                { value: "updatedAt", label: "Sort: Last Modified" },
                { value: "lastOpenedAt", label: "Sort: Last Opened" },
                { value: "createdAt", label: "Sort: Created Date" },
                { value: "name", label: "Sort: Name (A–Z)" },
                { value: "favorites", label: "Sort: Favorites First" },
              ]}
            />
          </div>
        </div>

        {/* Projects Grid */}
        {filteredProjects.length === 0 ? (
          <Card className="p-12 text-center space-y-3">
            <FolderOpen className="w-9 h-9 text-slate-500 mx-auto" />
            <h2 className="text-base font-bold text-white">
              {search || typeFilter !== "all" || tagFilter !== "all"
                ? "No projects match your filters"
                : `No ${tab === "all" ? "" : tab} projects yet`}
            </h2>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Create a blank workspace, start from a template, or import an exported `.json` project bundle.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              {(search || typeFilter !== "all" || tagFilter !== "all") && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSearch("");
                    setTypeFilter("all");
                    setTagFilter("all");
                  }}
                >
                  Clear Filters
                </Button>
              )}
              <Button
                size="sm"
                variant="glow"
                onClick={() => setIsCreateOpen(true)}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
              >
                New Project
              </Button>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredProjects.map((proj) => {
              const isActiveWorkspace = proj.id === activeProjectId;
              return (
                <Card
                  key={proj.id}
                  hover
                  className={`p-5 flex flex-col justify-between gap-4 ${
                    isActiveWorkspace
                      ? "border-indigo-500 ring-1 ring-indigo-500/30"
                      : ""
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge variant={statusBadgeVariant(proj.status)} size="sm">
                          {proj.status}
                        </Badge>
                        <Badge variant="outline" size="sm">
                          {TYPE_LABELS[proj.projectType]}
                        </Badge>
                        {isActiveWorkspace && (
                          <Badge variant="indigo" size="sm">
                            <CheckCircle2 className="w-3 h-3" /> Active
                          </Badge>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleProjectFavorite(proj.id)}
                        aria-label={
                          proj.isFavorite
                            ? `Unfavorite ${proj.name}`
                            : `Favorite ${proj.name}`
                        }
                        className={`p-1.5 rounded-lg transition-colors ${
                          proj.isFavorite
                            ? "text-amber-400 bg-amber-500/10"
                            : "text-slate-500 hover:text-amber-400 hover:bg-slate-800"
                        }`}
                      >
                        <Star
                          className={`w-4 h-4 ${proj.isFavorite ? "fill-amber-400" : ""}`}
                        />
                      </button>
                    </div>

                    <div>
                      <h2 className="text-base font-bold text-white truncate">
                        {proj.name}
                      </h2>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2 min-h-[2rem]">
                        {proj.description || "No description provided."}
                      </p>
                    </div>

                    {/* Tags */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {proj.tags.map((t) => (
                        <span
                          key={t}
                          className="px-2 py-0.5 rounded bg-slate-800/80 text-[11px] font-mono text-slate-300 border border-slate-700/50"
                        >
                          #{t}
                        </span>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTagsProject(proj);
                          setTagsInput(proj.tags.join(", "));
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] text-slate-400 hover:text-indigo-300 hover:bg-slate-800"
                        title="Edit tags"
                      >
                        <Tag className="w-3 h-3" />
                        <span>Tags</span>
                      </button>
                    </div>

                    <div className="text-[11px] text-slate-500 font-mono flex items-center justify-between pt-1">
                      <span>{proj.sections.length} sections</span>
                      <span>
                        Updated {new Date(proj.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingProject(proj);
                          setRenameValue(proj.name);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                        title="Rename"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          duplicateProject(proj.id);
                          showToast(`Duplicated "${proj.name}"`);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                        title="Duplicate"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExport(proj)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                        title="Export JSON"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      {proj.status === "archived" ? (
                        <button
                          type="button"
                          onClick={() => {
                            restoreProject(proj.id);
                            showToast(`Restored "${proj.name}"`);
                          }}
                          className="p-1.5 rounded-lg text-emerald-400 hover:bg-slate-800"
                          title="Restore from archive"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            archiveProject(proj.id);
                            showToast(`Archived "${proj.name}"`);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-400 hover:bg-slate-800"
                          title="Archive"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {!isActiveWorkspace && projects.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setDeletingProject(proj)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800"
                          title="Delete permanently"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <Button
                      size="sm"
                      variant={isActiveWorkspace ? "primary" : "outline"}
                      onClick={() => handleOpen(proj.id)}
                      rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                    >
                      Open
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </main>

      <CreateProjectModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={() => {
          setIsCreateOpen(false);
          router.push("/studio");
        }}
      />

      <ImportProjectModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImported={(name) => showToast(`Imported "${name}"`)}
      />

      {/* Rename Modal */}
      <Modal
        isOpen={Boolean(renamingProject)}
        onClose={() => setRenamingProject(null)}
        title="Rename Project"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <Input
            label="New Project Name"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            maxLength={80}
          />
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setRenamingProject(null)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={!renameValue.trim()}
              onClick={() => {
                if (renamingProject) {
                  renameProject(renamingProject.id, renameValue);
                  setRenamingProject(null);
                  showToast("Project renamed");
                }
              }}
            >
              Save Name
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit Tags Modal */}
      <Modal
        isOpen={Boolean(editingTagsProject)}
        onClose={() => setEditingTagsProject(null)}
        title={`Tags — ${editingTagsProject?.name || ""}`}
        subtitle="Comma-separated tags (duplicates & casing are normalized automatically)"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <Input
            label="Tags"
            placeholder="e.g. rust, minimal, portfolio"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setEditingTagsProject(null)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                if (editingTagsProject) {
                  updateProjectMeta(editingTagsProject.id, {
                    tags: tagsInput.split(","),
                  });
                  setEditingTagsProject(null);
                  showToast("Tags updated");
                }
              }}
            >
              Save Tags
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingProject)}
        onClose={() => setDeletingProject(null)}
        title={`Delete "${deletingProject?.name}"?`}
        subtitle="This permanently removes the project and its version history"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2 text-xs text-red-400">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Deleting is permanent. If you only want to hide this project from
              your active list, use <strong>Archive</strong> instead.
            </span>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setDeletingProject(null)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                if (deletingProject) {
                  const ok = deleteProject(deletingProject.id);
                  setDeletingProject(null);
                  if (ok) showToast(`Deleted "${deletingProject.name}"`);
                }
              }}
            >
              Delete Permanently
            </Button>
          </div>
        </div>
      </Modal>

      {toast && (
        <div className="studio-toast fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl text-xs text-slate-100">
          {toast}
        </div>
      )}
    </div>
  );
}
