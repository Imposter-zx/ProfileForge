// components/ascii/AsciiGallery.tsx
"use client";

import React, { useState, useMemo } from "react";
import {
  Search,
  Sparkles,
  Sliders,
  Image as ImageIcon,
  FileCode2,
  X,
  Shuffle,
  Clock,
  ArrowUpDown,
  Check,
  Terminal,
  Film,
  Trash2,
  Plus,
  Pencil,
} from "lucide-react";
import {
  ASCII_CATALOG,
  POPULAR_PIECES,
  getRandomPiece,
  getPieceBySlug,
  type AsciiPieceEntry,
} from "@/lib/ascii/catalog";
import { useStore } from "@/lib/store";
import { AsciiPreviewCard } from "./AsciiPreviewCard";
import { AsciiViewer } from "./AsciiViewer";
import { CategoryFilter } from "./CategoryFilter";
import { BannerCustomizer } from "./BannerCustomizer";
import { ImageToAsciiStudio } from "./ImageToAsciiStudio";
import { CustomAsciiEditor } from "./CustomAsciiEditor";
import { AsciiCanvasEditor } from "./AsciiCanvasEditor";
import { AnsiArtStudio } from "./AnsiArtStudio";
import { GitHubBannerGenerator } from "./GitHubBannerGenerator";
import { AsciiAnimationStudio } from "./AsciiAnimationStudio";
import { Button } from "@/components/ui/Button";
import { buildSafeMarkdownAsciiBlock } from "@/lib/ascii/custom-editor";

type StudioToolMode =
  | "gallery"
  | "image-to-ascii"
  | "ascii-editor"
  | "ansi-studio"
  | "banner-generator"
  | "animation-studio";

type SortOption = "default" | "name" | "canvas" | "fps";

export function AsciiGallery() {
  const {
    favoriteSlugs,
    recentlyViewedSlugs,
    selectedCategory,
    setSelectedCategory,
    selectedTagFilter,
    setSelectedTagFilter,
    asciiSearchQuery,
    setAsciiSearchQuery,
    personalCreations,
    deletePersonalCreation,
    addSection,
    addRecentlyViewed,
  } = useStore();

  const [activeTab, setActiveTab] = useState<StudioToolMode>("gallery");
  const [editorMode, setEditorMode] = useState<"canvas" | "text">("canvas");
  const [bannerTab, setBannerTab] = useState<"visual" | "ascii-text">("visual");
  const [inspectedPiece, setInspectedPiece] = useState<AsciiPieceEntry | null>(
    null
  );
  const [sortBy, setSortBy] = useState<SortOption>("default");
  const [customAsciiDraft, setCustomAsciiDraft] = useState<string | undefined>(
    undefined
  );
  const [addedToast, setAddedToast] = useState<string | null>(null);

  const filteredPieces = useMemo(() => {
    let list: AsciiPieceEntry[] = ASCII_CATALOG;

    if (selectedTagFilter === "popular") {
      list = list.filter((p) => POPULAR_PIECES.includes(p.slug));
    } else if (selectedTagFilter !== "all") {
      list = list.filter((p) => p.tags?.includes(selectedTagFilter));
    }

    if (selectedCategory === "favorites") {
      list = list.filter((p) => favoriteSlugs.includes(p.slug));
    } else if (selectedCategory !== "all") {
      list = list.filter((p) => p.category === selectedCategory);
    }

    if (asciiSearchQuery.trim()) {
      const q = asciiSearchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.note.toLowerCase().includes(q) ||
          p.tags?.some((t) => t.toLowerCase().includes(q))
      );
    }

    if (sortBy === "name") {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === "canvas") {
      list = [...list].sort((a, b) => Number(b.isCanvas) - Number(a.isCanvas));
    } else if (sortBy === "fps") {
      list = [...list].sort((a, b) => b.fps - a.fps);
    }

    return list;
  }, [selectedCategory, favoriteSlugs, asciiSearchQuery, selectedTagFilter, sortBy]);

  const handleInspect = (piece: AsciiPieceEntry) => {
    addRecentlyViewed(piece.slug);
    setInspectedPiece(piece);
  };

  const handleRandomPiece = () => {
    const random = getRandomPiece();
    handleInspect(random);
  };

  const handleAddToReadme = (piece: AsciiPieceEntry) => {
    addRecentlyViewed(piece.slug);
    addSection({
      id: `sec-ascii-${Date.now()}`,
      type: "ascii-art",
      title: `${piece.name} Art`,
      enabled: true,
      align: "center",
      data: {
        slug: piece.slug,
        width: Math.min(500, piece.cols * 10),
      },
    });
    setAddedToast(`${piece.name} added to README Studio`);
    setTimeout(() => setAddedToast(null), 2500);
  };

  const recentlyViewedPieces = useMemo(() => {
    return recentlyViewedSlugs
      .map((slug) => getPieceBySlug(slug))
      .filter((p): p is AsciiPieceEntry => Boolean(p));
  }, [recentlyViewedSlugs]);

  const STUDIO_TABS: Array<{
    id: StudioToolMode;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: "gallery",
      label: `Gallery (${ASCII_CATALOG.length})`,
      icon: <Sparkles className="w-3.5 h-3.5" />,
    },
    {
      id: "image-to-ascii",
      label: "Image to ASCII",
      icon: <ImageIcon className="w-3.5 h-3.5" />,
    },
    {
      id: "ascii-editor",
      label: "ASCII Editor",
      icon: <Pencil className="w-3.5 h-3.5" />,
    },
    {
      id: "ansi-studio",
      label: "ANSI Art Studio",
      icon: <Terminal className="w-3.5 h-3.5" />,
    },
    {
      id: "banner-generator",
      label: "Banner Generator",
      icon: <Sliders className="w-3.5 h-3.5" />,
    },
    {
      id: "animation-studio",
      label: "Animation Studio",
      icon: <Film className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="space-y-6">
      {/* ASCII Studio 2.0 Header & Tool Navigation */}
      <div className="space-y-4 border-b border-slate-800 pb-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-indigo-400">
              ASCII Studio 2.0
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-0.5">
              ASCII Creative Workstation
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Convert images locally, paint character grids &amp; ANSI terminal art,
              design GitHub banners, animate effects, and explore {ASCII_CATALOG.length}+ curated pieces.
            </p>
          </div>
        </div>

        {/* Clean 6-Tool Workspace Switcher */}
        <div
          role="tablist"
          aria-label="ASCII Studio tools"
          className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs overflow-x-auto"
        >
          {STUDIO_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "on-accent bg-indigo-600 text-white shadow-md"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60"
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {addedToast && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium">
          <Check className="w-4 h-4 shrink-0" />
          <span>{addedToast}</span>
        </div>
      )}

      {/* TOOL 1: ASCII GALLERY 2.0 */}
      {activeTab === "gallery" && (
        <div className="space-y-6">
          {/* Personal Creations Collection */}
          {personalCreations.length > 0 && (
            <section className="space-y-3 p-4 rounded-2xl border border-indigo-500/25 bg-indigo-500/5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">
                  Your Personal ASCII Collection ({personalCreations.length})
                </h2>
                <span className="text-[11px] font-mono text-slate-400">
                  Saved locally
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {personalCreations.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl border border-slate-800 bg-slate-900/80 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100 truncate">
                        {item.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => deletePersonalCreation(item.id)}
                        className="p-1 text-slate-500 hover:text-red-400"
                        title="Delete creation"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <pre className="ascii-terminal p-2.5 rounded-lg bg-slate-950 text-[10px] font-mono text-slate-200 max-h-24 overflow-hidden whitespace-pre">
                      {item.art}
                    </pre>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setCustomAsciiDraft(item.art);
                          setActiveTab("ascii-editor");
                        }}
                        leftIcon={<FileCode2 className="w-3 h-3" />}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          addSection({
                            id: `sec-personal-${Date.now()}`,
                            type: "ascii-art",
                            title: item.name,
                            enabled: true,
                            align: "center",
                            data: {
                              markdown: buildSafeMarkdownAsciiBlock(item.art, {
                                title: item.name,
                              }),
                            },
                          });
                          setAddedToast(`${item.name} added to README Studio`);
                          setTimeout(() => setAddedToast(null), 2500);
                        }}
                        leftIcon={<Plus className="w-3 h-3" />}
                      >
                        Add to README
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Controls: Search, Surprise Me & Sort */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by name, category, or note..."
                value={asciiSearchQuery}
                onChange={(e) => setAsciiSearchQuery(e.target.value)}
                className="w-full bg-slate-900 text-slate-100 placeholder-slate-500 text-sm pl-9 pr-9 py-2 rounded-xl border border-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
              />
              {asciiSearchQuery && (
                <button
                  onClick={() => setAsciiSearchQuery("")}
                  className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                onClick={handleRandomPiece}
                variant="outline"
                size="sm"
                leftIcon={<Shuffle className="w-3.5 h-3.5 text-indigo-400" />}
              >
                Surprise Me!
              </Button>

              <div className="flex items-center gap-1.5 bg-slate-900 px-2.5 py-1.5 rounded-xl border border-slate-800 text-xs">
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="bg-transparent text-slate-200 focus:outline-none cursor-pointer"
                >
                  <option value="default" className="bg-slate-900">Sort: Default</option>
                  <option value="name" className="bg-slate-900">Name (A-Z)</option>
                  <option value="canvas" className="bg-slate-900">Color Canvas First</option>
                  <option value="fps" className="bg-slate-900">Highest FPS</option>
                </select>
              </div>
            </div>
          </div>

          {recentlyViewedPieces.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto py-1 text-xs text-slate-400">
              <span className="flex items-center gap-1 text-[11px] text-slate-500 font-mono shrink-0">
                <Clock className="w-3 h-3" /> Recent:
              </span>
              {recentlyViewedPieces.slice(0, 8).map((p) => (
                <button
                  key={p.slug}
                  onClick={() => handleInspect(p)}
                  className="px-2 py-0.5 rounded-md bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 text-[11px] font-mono shrink-0 transition-colors"
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}

          <CategoryFilter
            selectedCategory={selectedCategory}
            onSelectCategory={(cat) => setSelectedCategory(cat)}
            selectedTag={selectedTagFilter}
            onSelectTag={(tag) => setSelectedTagFilter(tag)}
          />

          <div className="flex items-center justify-between text-xs text-slate-400 px-1">
            <span>
              Showing <strong className="text-slate-200">{filteredPieces.length}</strong> pieces
            </span>
            {(selectedCategory !== "all" || selectedTagFilter !== "all" || asciiSearchQuery) && (
              <button
                onClick={() => {
                  setSelectedCategory("all");
                  setSelectedTagFilter("all");
                  setAsciiSearchQuery("");
                }}
                className="text-indigo-400 hover:text-indigo-300 text-[11px]"
              >
                Clear all filters
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredPieces.map((piece) => (
              <AsciiPreviewCard
                key={piece.slug}
                piece={piece}
                onInspect={handleInspect}
                onAddToReadme={handleAddToReadme}
              />
            ))}
          </div>

          {filteredPieces.length === 0 && (
            <div className="text-center py-16 bg-slate-900/40 rounded-2xl border border-slate-800 space-y-3">
              <Sparkles className="w-8 h-8 mx-auto text-slate-600" />
              <h3 className="text-base font-semibold text-slate-300">
                No matching ASCII pieces found
              </h3>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Try a different keyword or reset category/tag filters.
              </p>
              <Button
                onClick={() => {
                  setAsciiSearchQuery("");
                  setSelectedCategory("all");
                  setSelectedTagFilter("all");
                }}
                variant="outline"
                size="sm"
              >
                Reset Filters
              </Button>
            </div>
          )}
        </div>
      )}

      {/* TOOL 2: IMAGE TO ASCII */}
      {activeTab === "image-to-ascii" && (
        <ImageToAsciiStudio
          onOpenInEditor={(plainText) => {
            setCustomAsciiDraft(plainText);
            setActiveTab("ascii-editor");
          }}
        />
      )}

      {/* TOOL 3: ASCII EDITOR (Interactive Grid Canvas + Text Editor) */}
      {activeTab === "ascii-editor" && (
        <div className="space-y-4">
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 w-fit text-xs">
            <button
              type="button"
              onClick={() => setEditorMode("canvas")}
              className={`px-3 py-1 rounded-md transition-colors ${
                editorMode === "canvas"
                  ? "bg-slate-800 text-white font-medium"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Interactive Grid Canvas
            </button>
            <button
              type="button"
              onClick={() => setEditorMode("text")}
              className={`px-3 py-1 rounded-md transition-colors ${
                editorMode === "text"
                  ? "bg-slate-800 text-white font-medium"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Raw Text &amp; Presets
            </button>
          </div>
          {editorMode === "canvas" ? (
            <AsciiCanvasEditor initialText={customAsciiDraft} />
          ) : (
            <CustomAsciiEditor initialText={customAsciiDraft} />
          )}
        </div>
      )}

      {/* TOOL 4: ANSI ART STUDIO */}
      {activeTab === "ansi-studio" && <AnsiArtStudio />}

      {/* TOOL 5: GITHUB BANNER GENERATOR */}
      {activeTab === "banner-generator" && (
        <div className="space-y-4">
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 w-fit text-xs">
            <button
              type="button"
              onClick={() => setBannerTab("visual")}
              className={`px-3 py-1 rounded-md transition-colors ${
                bannerTab === "visual"
                  ? "bg-slate-800 text-white font-medium"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Visual Banner Designer (PNG / SVG / GIF)
            </button>
            <button
              type="button"
              onClick={() => setBannerTab("ascii-text")}
              className={`px-3 py-1 rounded-md transition-colors ${
                bannerTab === "ascii-text"
                  ? "bg-slate-800 text-white font-medium"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              ASCII Text Banner
            </button>
          </div>
          {bannerTab === "visual" ? (
            <GitHubBannerGenerator />
          ) : (
            <BannerCustomizer />
          )}
        </div>
      )}

      {/* TOOL 6: ASCII ANIMATION STUDIO */}
      {activeTab === "animation-studio" && <AsciiAnimationStudio />}

      {/* ASCII Piece Inspector Modal */}
      <AsciiViewer
        piece={inspectedPiece}
        onClose={() => setInspectedPiece(null)}
      />
    </div>
  );
}
