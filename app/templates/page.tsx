// app/templates/page.tsx
"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  ArrowRight,
  Sparkles,
  Eye,
  Copy,
  Trash2,
  BookmarkPlus,
  RotateCcw,
  Search,
  Star,
  Clock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Navbar } from "@/components/navigation/Navbar";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { TemplatePreviewModal } from "@/components/templates/TemplatePreviewModal";
import { useStore } from "@/lib/store";
import {
  DISCOVERY_CATEGORY_LABELS,
  STARTER_TEMPLATES,
  getTemplateMetadata,
  type DiscoveryCategory,
  type StarterTemplate,
} from "@/lib/readme/templates";
import type { TemplateThemeConfig } from "@/lib/readme/template-presets";
import type { PieceName } from "ascii.rest";

const Ascii = dynamic(
  () => import("ascii.rest/react").then((m) => m.Ascii),
  {
    ssr: false,
    loading: () => (
      <div className="text-[10px] text-slate-500 font-mono py-6">
        Loading preview...
      </div>
    ),
  }
);

type CategoryFilterId = "all" | "favorites" | DiscoveryCategory;
type SortMode = "recommended" | "name" | "sections" | "favorites";

export default function TemplatesPage() {
  const router = useRouter();
  const {
    applyTemplate,
    applyCustomTemplate,
    saveCustomTemplate,
    deleteCustomTemplate,
    duplicateTemplate,
    restoreTemplateBackup,
    resetWorkspace,
    toggleFavoriteTemplate,
    savedTemplates,
    templateBackup,
    activeTemplateId,
    favoriteTemplateIds,
    recentTemplateIds,
    sections,
    username,
  } = useStore();

  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilterId>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortMode>("recommended");
  const [previewTemplate, setPreviewTemplate] =
    useState<StarterTemplate | null>(null);
  const [confirmApplyTemplate, setConfirmApplyTemplate] =
    useState<StarterTemplate | null>(null);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customDesc, setCustomDesc] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const categories = useMemo(() => {
    const counts: Record<string, number> = {
      all: STARTER_TEMPLATES.length,
      favorites: favoriteTemplateIds.length,
    };
    for (const t of STARTER_TEMPLATES) {
      const cat = getTemplateMetadata(t).discoveryCategory;
      counts[cat] = (counts[cat] ?? 0) + 1;
    }

    const discoveryEntries = (
      Object.entries(DISCOVERY_CATEGORY_LABELS) as Array<
        [DiscoveryCategory, string]
      >
    ).map(([id, label]) => ({
      id: id as CategoryFilterId,
      label: `${label} (${counts[id] ?? 0})`,
    }));

    return [
      { id: "all" as CategoryFilterId, label: `All (${counts.all})` },
      {
        id: "favorites" as CategoryFilterId,
        label: `Favorites (${counts.favorites})`,
      },
      ...discoveryEntries,
    ];
  }, [favoriteTemplateIds.length]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = STARTER_TEMPLATES.filter((t) => {
      const meta = getTemplateMetadata(t);
      if (selectedCategory === "favorites") {
        if (!favoriteTemplateIds.includes(t.id)) return false;
      } else if (
        selectedCategory !== "all" &&
        meta.discoveryCategory !== selectedCategory
      ) {
        return false;
      }

      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.tagline.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.badge.toLowerCase().includes(q)
      );
    });

    if (sortBy === "name") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortBy === "sections") {
      return [...list].sort((a, b) => {
        const lenA = a.createSections({ username: "octocat" }).length;
        const lenB = b.createSections({ username: "octocat" }).length;
        return lenB - lenA;
      });
    }
    if (sortBy === "favorites") {
      return [...list].sort((a, b) => {
        const favA = favoriteTemplateIds.includes(a.id) ? 1 : 0;
        const favB = favoriteTemplateIds.includes(b.id) ? 1 : 0;
        return favB - favA;
      });
    }
    return list;
  }, [searchQuery, selectedCategory, sortBy, favoriteTemplateIds]);

  const recentTemplates = useMemo(() => {
    return recentTemplateIds
      .map((id) => STARTER_TEMPLATES.find((t) => t.id === id))
      .filter((t): t is StarterTemplate => Boolean(t));
  }, [recentTemplateIds]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3000);
  };

  const executeApply = (
    tmplId: string,
    overrides?: Partial<TemplateThemeConfig>
  ) => {
    applyTemplate(tmplId, overrides);
    router.push("/studio");
  };

  const handleRequestApply = (tmpl: StarterTemplate) => {
    if (sections.length > 0) {
      setConfirmApplyTemplate(tmpl);
    } else {
      executeApply(tmpl.id);
    }
  };

  const handleSaveCurrent = () => {
    if (!customName.trim()) return;
    saveCustomTemplate(customName.trim(), customDesc.trim() || undefined);
    setCustomName("");
    setCustomDesc("");
    setIsSaveModalOpen(false);
    showToast("Saved current workspace as custom template");
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#090a0f] text-slate-100">
      <Navbar />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-10 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-medium mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {STARTER_TEMPLATES.length} Pre-Engineered README Architectures
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Starter &amp; Custom Templates
            </h1>
            <p className="text-sm text-slate-400 mt-2">
              Search, filter, favorite, and preview GitHub Profile README
              layouts with live theme presets before applying. Applying a
              template automatically backs up your current workspace.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<BookmarkPlus className="w-4 h-4" />}
              onClick={() => setIsSaveModalOpen(true)}
            >
              Save Current as Template
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RotateCcw className="w-4 h-4" />}
              onClick={() => {
                resetWorkspace();
                showToast("Workspace reset to default");
              }}
            >
              Reset Workspace
            </Button>
          </div>
        </div>

        {/* Recoverable Backup Banner */}
        {templateBackup && (
          <div className="p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-300">
              <strong className="text-indigo-300">
                Workspace Backup Available:
              </strong>{" "}
              Previous project &ldquo;{templateBackup.projectTitle}&rdquo; (
              {templateBackup.sections.length} sections) was backed up before
              applying a template.
            </div>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={() => {
                restoreTemplateBackup();
                router.push("/studio");
              }}
            >
              Restore Previous Workspace
            </Button>
          </div>
        )}

        {/* Recently Used Templates */}
        {recentTemplates.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-400">
              <Clock className="w-3.5 h-3.5 text-indigo-400" />
              <span>Recently Used</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {recentTemplates.map((rt) => (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => setPreviewTemplate(rt)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs transition-colors ${
                    activeTemplateId === rt.id
                      ? "border-indigo-500 bg-indigo-500/10 text-indigo-300 font-medium"
                      : "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <span>{rt.name}</span>
                  {activeTemplateId === rt.id && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />
                  )}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Saved Custom Templates */}
        {savedTemplates.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-white">
              Your Saved Templates ({savedTemplates.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {savedTemplates.map((ct) => (
                <Card
                  key={ct.id}
                  className="p-5 bg-slate-900/70 border-slate-800 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <Badge variant="indigo" size="sm">
                        Custom
                      </Badge>
                      <span className="text-[11px] font-mono text-slate-500">
                        {ct.sections.length} sections
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-white">
                      {ct.name}
                    </h3>
                    {ct.description && (
                      <p className="text-xs text-slate-400 mt-1">
                        {ct.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        deleteCustomTemplate(ct.id);
                        showToast(`Deleted "${ct.name}"`);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-colors"
                      title="Delete custom template"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <Button
                      size="sm"
                      variant="primary"
                      rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                      onClick={() => {
                        applyCustomTemplate(ct.id);
                        router.push("/studio");
                      }}
                    >
                      Apply
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* Search, Sort & Category Controls */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <Input
                placeholder="Search templates by name, role, or stack..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>
            <div className="w-full sm:w-52">
              <Select
                aria-label="Sort templates"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortMode)}
                options={[
                  { value: "recommended", label: "Sort: Recommended" },
                  { value: "name", label: "Sort: Name (A–Z)" },
                  { value: "sections", label: "Sort: Most Sections" },
                  { value: "favorites", label: "Sort: Favorites First" },
                ]}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-2">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCategory(c.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedCategory === c.id
                    ? "on-accent bg-indigo-600 text-white"
                    : "bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Starter Templates Grid */}
        {filtered.length === 0 ? (
          <Card className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-200">
              No templates match your current filter.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchQuery("");
                setSelectedCategory("all");
              }}
            >
              Clear Filters
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {filtered.map((tmpl) => {
              const previewSections = tmpl.createSections({
                username: username || "octocat",
                name: username || "Developer",
              });
              const meta = getTemplateMetadata(tmpl);
              const isFavorite = favoriteTemplateIds.includes(tmpl.id);
              const isActive = activeTemplateId === tmpl.id;

              return (
                <Card
                  key={tmpl.id}
                  hover
                  className={`flex flex-col justify-between p-6 bg-slate-900/70 transition-all ${
                    isActive
                      ? "border-indigo-500 ring-1 ring-indigo-500/30"
                      : "border-slate-800"
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="indigo" size="sm">
                          {tmpl.badge}
                        </Badge>
                        {isActive && (
                          <Badge variant="emerald" size="sm">
                            <CheckCircle2 className="w-3 h-3" />
                            Active
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-slate-500">
                          {previewSections.length} sections
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleFavoriteTemplate(tmpl.id)}
                          aria-label={
                            isFavorite
                              ? `Remove ${tmpl.name} from favorites`
                              : `Favorite ${tmpl.name}`
                          }
                          className={`p-1.5 rounded-lg transition-colors ${
                            isFavorite
                              ? "text-amber-400 bg-amber-500/10"
                              : "text-slate-500 hover:text-amber-400 hover:bg-slate-800"
                          }`}
                        >
                          <Star
                            className={`w-4 h-4 ${
                              isFavorite ? "fill-amber-400" : ""
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xl font-bold text-white">
                          {tmpl.name}
                        </h2>
                        <span
                          className="w-5 h-5 rounded-full border border-white/15 shrink-0"
                          title={`Preset: ${meta.themeConfig.presetId}`}
                          style={{
                            background: `linear-gradient(135deg, #${meta.themeConfig.primaryColor}, #${meta.themeConfig.secondaryColor})`,
                          }}
                        />
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {tmpl.description}
                      </p>
                    </div>

                    {/* Mini ASCII preview */}
                    <div className="ascii-terminal p-4 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center justify-center min-h-[140px] overflow-hidden text-center">
                      <Ascii
                        piece={tmpl.previewAsciiSlug as PieceName}
                        label={tmpl.name}
                        className="scale-75"
                      />
                    </div>

                    {/* Included Sections List */}
                    <div>
                      <span className="text-[11px] font-mono text-slate-400 block mb-1.5">
                        Included Architecture Blocks:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {previewSections.map((sec) => (
                          <span
                            key={sec.id}
                            className="px-2 py-0.5 rounded bg-slate-800/80 text-[11px] font-mono text-slate-300 border border-slate-700/50"
                          >
                            {sec.title}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Bottom CTA */}
                  <div className="pt-6 mt-6 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<Eye className="w-3.5 h-3.5" />}
                        onClick={() => setPreviewTemplate(tmpl)}
                      >
                        Preview &amp; Customize
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<Copy className="w-3.5 h-3.5" />}
                        onClick={() => {
                          const dup = duplicateTemplate(tmpl.id);
                          if (dup)
                            showToast(
                              `Duplicated "${tmpl.name}" to Saved Templates`
                            );
                        }}
                      >
                        Duplicate
                      </Button>
                    </div>
                    <Button
                      onClick={() => handleRequestApply(tmpl)}
                      variant="glow"
                      size="sm"
                      rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                    >
                      Open in Studio
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </main>

      {/* TEMPLATE PREVIEW & LIVE CUSTOMIZATION MODAL */}
      <TemplatePreviewModal
        template={previewTemplate}
        onClose={() => setPreviewTemplate(null)}
        onConfirmApply={executeApply}
      />

      {/* CONFIRMATION MODAL FOR DIRECT APPLY */}
      <Modal
        isOpen={Boolean(confirmApplyTemplate)}
        onClose={() => setConfirmApplyTemplate(null)}
        title={`Apply "${confirmApplyTemplate?.name}"?`}
        subtitle="Protect your existing README work before switching templates"
        maxWidth="md"
      >
        {confirmApplyTemplate && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5 text-xs text-amber-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <span>
                Your current workspace has{" "}
                <strong>{sections.length} sections</strong>. Applying this
                template replaces the active sections, but automatically saves a
                recoverable backup and supports full Undo in Studio.
              </span>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmApplyTemplate(null)}
              >
                Cancel
              </Button>
              <Button
                variant="glow"
                size="sm"
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                onClick={() => {
                  const id = confirmApplyTemplate.id;
                  setConfirmApplyTemplate(null);
                  executeApply(id);
                }}
              >
                Confirm &amp; Open in Studio
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* SAVE CUSTOM TEMPLATE MODAL */}
      <Modal
        isOpen={isSaveModalOpen}
        onClose={() => setIsSaveModalOpen(false)}
        title="Save Current Workspace as Template"
        subtitle="Store your current sections so you can reuse or duplicate them later"
        maxWidth="md"
      >
        <div className="space-y-4">
          <Input
            label="Template Name"
            placeholder="e.g. My Cyberpunk Profile"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
          />
          <Input
            label="Description (optional)"
            placeholder="Short summary of this layout"
            value={customDesc}
            onChange={(e) => setCustomDesc(e.target.value)}
          />
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsSaveModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!customName.trim()}
              onClick={handleSaveCurrent}
            >
              Save Template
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
