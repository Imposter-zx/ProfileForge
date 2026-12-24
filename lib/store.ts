// lib/store.ts
import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import type { AnalyzedProfile } from "./github/analyzer";
import type { ReadmeSection } from "./readme/compiler";
import type { AsciiCategory } from "./ascii/catalog";
import { STARTER_TEMPLATES, getTemplateMetadata } from "./readme/templates";
import {
  applyThemeToSections,
  type TemplatePresetId,
  type TemplateThemeConfig,
} from "./readme/template-presets";
import { importMarkdownToSections, importProjectJson } from "./readme/importer";
import {
  MAX_VERSIONS_PER_PROJECT,
  cloneProjectSections,
  generateProjectId,
  normalizeProjectTags,
  parseAndMigrateProjectImport,
  sanitizeProjectName,
  serializeProjectBundle,
  type ProfileProject,
  type ProjectStatus,
  type ProjectType,
  type ProjectVersion,
} from "./projects/model";

export const STORAGE_KEY = "profile-forge-storage";
export const STORAGE_SCHEMA_VERSION = 5;

export type AppTheme = "dark" | "light";
export type SaveStatus = "saved" | "saving" | "unsaved" | "error";

export interface ProjectSnapshot {
  sections: ReadmeSection[];
  title: string;
}

export interface TemplateBackup {
  sections: ReadmeSection[];
  projectTitle: string;
  savedAt: string;
}

export interface SavedCustomTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  sections: ReadmeSection[];
  createdAt: string;
}

export interface PersonalAsciiCreation {
  id: string;
  name: string;
  art: string;
  category: string;
  createdAt: string;
}

export interface StoreState {
  // --- Profile analysis ---
  username: string;
  analyzedProfile: AnalyzedProfile | null;
  isAnalyzing: boolean;
  analyzeError: string | null;

  // --- Document & sections ---
  projectId: string;
  projectTitle: string;
  sections: ReadmeSection[];
  selectedSectionId: string | null;
  collapsedSectionIds: string[];
  lastSavedAt: string | null;
  storageRecovered: boolean;

  // --- Phase 7: Projects & Version History ---
  projects: ProfileProject[];
  projectVersions: Record<string, ProjectVersion[]>;
  saveStatus: SaveStatus;
  saveError: string | null;
  isDirty: boolean;

  // --- History (Undo / Redo) ---
  historyPast: ReadmeSection[][];
  historyFuture: ReadmeSection[][];

  // --- Templates & Backups ---
  templateBackup: TemplateBackup | null;
  savedTemplates: SavedCustomTemplate[];
  activeTemplateId: string | null;
  favoriteTemplateIds: string[];
  recentTemplateIds: string[];
  activePresetId: TemplatePresetId | null;

  // --- Studio UI ---
  previewMode: "split" | "editor" | "preview";
  activePreviewTab: "preview" | "raw";
  hasDismissedOnboarding: boolean;
  theme: AppTheme;

  // --- ASCII Gallery & Favorites ---
  favoriteSlugs: string[];
  recentlyViewedSlugs: string[];
  asciiSearchQuery: string;
  selectedCategory: AsciiCategory | "all" | "favorites";
  selectedTagFilter: string;
  personalCreations: PersonalAsciiCreation[];

  // --- Actions ---
  setUsername: (username: string) => void;
  setAnalyzedProfile: (profile: AnalyzedProfile | null) => void;
  setIsAnalyzing: (isAnalyzing: boolean) => void;
  setAnalyzeError: (error: string | null) => void;

  setSections: (sections: ReadmeSection[]) => void;
  setProjectTitle: (title: string) => void;
  setSelectedSectionId: (id: string | null) => void;
  setPreviewMode: (mode: "split" | "editor" | "preview") => void;
  setActivePreviewTab: (tab: "preview" | "raw") => void;
  dismissOnboarding: () => void;
  resetOnboarding: () => void;
  setTheme: (theme: AppTheme) => void;
  markSaved: () => void;

  // Section manipulation with history snapshot
  addSection: (section: ReadmeSection) => void;
  updateSection: (id: string, updates: Partial<ReadmeSection>) => void;
  updateSectionData: (id: string, dataUpdates: Record<string, unknown>) => void;
  removeSection: (id: string) => void;
  duplicateSection: (id: string) => void;
  reorderSections: (fromIndex: number, toIndex: number) => void;
  toggleSectionEnabled: (id: string) => void;
  toggleSectionCollapsed: (id: string) => void;
  setAllSectionsCollapsed: (collapsed: boolean) => void;

  // Import / Workspace
  importMarkdown: (markdown: string) => number;
  importProject: (jsonString: string) => void;
  resetWorkspace: () => void;

  // Templates & Custom Templates
  applyTemplate: (
    templateId: string,
    themeOverrides?: Partial<TemplateThemeConfig>
  ) => void;
  restoreTemplateBackup: () => void;
  saveCustomTemplate: (name: string, description?: string) => SavedCustomTemplate;
  deleteCustomTemplate: (id: string) => void;
  duplicateTemplate: (templateId: string) => SavedCustomTemplate | null;
  applyCustomTemplate: (id: string) => void;
  toggleFavoriteTemplate: (templateId: string) => void;
  applyThemePreset: (presetId: TemplatePresetId) => void;
  applyCustomTheme: (overrides: Partial<TemplateThemeConfig>) => void;
  initDefaultSectionsFromProfile: (profile: AnalyzedProfile) => void;

  // History controls
  undo: () => void;
  redo: () => void;

  // ASCII state
  toggleFavorite: (slug: string) => void;
  isFavorite: (slug: string) => boolean;
  addRecentlyViewed: (slug: string) => void;
  setAsciiSearchQuery: (query: string) => void;
  setSelectedCategory: (category: AsciiCategory | "all" | "favorites") => void;
  setSelectedTagFilter: (tag: string) => void;
  savePersonalCreation: (name: string, art: string, category?: string) => PersonalAsciiCreation;
  deletePersonalCreation: (id: string) => void;

  // --- Phase 7: Project Management Actions ---
  createProject: (input: {
    name: string;
    description?: string;
    projectType?: ProjectType;
    templateId?: string | null;
    tags?: string[];
    status?: ProjectStatus;
    sourceProjectId?: string;
  }) => ProfileProject;
  openProject: (id: string) => boolean;
  renameProject: (id: string, name: string) => void;
  updateProjectMeta: (
    id: string,
    updates: Partial<
      Pick<ProfileProject, "name" | "description" | "projectType" | "tags" | "status">
    >
  ) => void;
  duplicateProject: (id: string) => ProfileProject | null;
  toggleProjectFavorite: (id: string) => void;
  archiveProject: (id: string) => void;
  restoreProject: (id: string) => void;
  deleteProject: (id: string) => boolean;
  saveActiveProject: (options?: {
    createCheckpoint?: boolean;
    checkpointLabel?: string;
    expectedProjectId?: string;
  }) => boolean;
  setSaveStatus: (status: SaveStatus, error?: string | null) => void;
  createVersionCheckpoint: (label?: string, summary?: string) => ProjectVersion | null;
  restoreVersion: (versionId: string) => boolean;
  exportProjectBundle: (id?: string) => string;
  importProjectBundle: (
    jsonText: string,
    conflictStrategy?: "rename" | "replace"
  ) => { project: ProfileProject; conflict: boolean };
}

export const DEFAULT_SECTIONS: ReadmeSection[] = [
  {
    id: "sec-banner",
    type: "ascii-banner",
    title: "Header Banner",
    enabled: true,
    align: "center",
    data: {
      banner: {
        text: "PROFILE FORGE",
        font: "block",
        effect: "glint",
        color: ["00F2FE", "4FACFE"],
        shadow: "double",
      },
    },
  },
  {
    id: "sec-about",
    type: "about-me",
    title: "About Me",
    enabled: true,
    align: "left",
    data: {
      markdown:
        "👋 Hi, I'm a software developer passionate about building performant applications and exploring creative engineering.",
    },
  },
  {
    id: "sec-skills",
    type: "skills",
    title: "Skills & Technologies",
    enabled: true,
    align: "center",
    data: {
      badges: [
        { label: "", message: "TypeScript", color: "3178C6", logo: "typescript", style: "flat-square" },
        { label: "", message: "React", color: "20232A", logo: "react", style: "flat-square" },
        { label: "", message: "Next.js", color: "000000", logo: "nextdotjs", style: "flat-square" },
        { label: "", message: "Tailwind CSS", color: "06B6D4", logo: "tailwindcss", style: "flat-square" },
      ],
    },
  },
  {
    id: "sec-stats",
    type: "github-stats",
    title: "GitHub Stats",
    enabled: true,
    align: "center",
    data: {
      widget: {
        type: "stats",
        username: "octocat",
        theme: "tokyonight",
        hideBorder: true,
      },
    },
  },
  {
    id: "sec-streak",
    type: "streak",
    title: "Contribution Streak",
    enabled: true,
    align: "center",
    data: {
      widget: {
        type: "streak",
        username: "octocat",
        theme: "tokyonight",
        hideBorder: true,
      },
    },
  },
  {
    id: "sec-contact",
    type: "contact",
    title: "Connect",
    enabled: true,
    align: "left",
    data: {
      email: "hello@example.com",
      twitter: "@octocat",
    },
  },
];

function cloneSections(sections: ReadmeSection[]): ReadmeSection[] {
  return sections.map((s) => ({
    ...s,
    data: s.data ? JSON.parse(JSON.stringify(s.data)) : {},
  }));
}

function getStorageBackend(): Storage | null {
  try {
    if (typeof globalThis !== "undefined" && "localStorage" in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore environments where localStorage access throws
  }
  return null;
}

/**
 * Safe StateStorage wrapper that validates JSON payloads and recovers
 * gracefully from corrupted localStorage entries.
 */
export function createSafeStorage(): StateStorage {
  const memoryFallback = new Map<string, string>();

  return {
    getItem: (name: string): string | null => {
      const backend = getStorageBackend();
      if (!backend) return memoryFallback.get(name) ?? null;

      try {
        const raw = backend.getItem(name);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as unknown;
        if (!parsed || typeof parsed !== "object" || !("state" in parsed)) {
          throw new Error("Malformed persisted store envelope");
        }
        return raw;
      } catch {
        // Corrupted payload detected: remove it so the app recovers cleanly
        try {
          backend.removeItem(name);
        } catch {
          // ignore
        }
        return null;
      }
    },
    setItem: (name: string, value: string): void => {
      const backend = getStorageBackend();
      if (!backend) {
        memoryFallback.set(name, value);
        return;
      }
      try {
        backend.setItem(name, value);
      } catch {
        // Ignore quota exceeded or private-mode errors
      }
    },
    removeItem: (name: string): void => {
      const backend = getStorageBackend();
      if (!backend) {
        memoryFallback.delete(name);
        return;
      }
      try {
        backend.removeItem(name);
      } catch {
        // ignore
      }
    },
  };
}

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      // Profile
      username: "",
      analyzedProfile: null,
      isAnalyzing: false,
      analyzeError: null,

      // Document
      projectId: "default-project",
      projectTitle: "My Profile README",
      sections: cloneSections(DEFAULT_SECTIONS),
      selectedSectionId: "sec-banner",
      collapsedSectionIds: [],
      lastSavedAt: null,
      storageRecovered: false,

      // Phase 7: Projects & Version History
      projects: [
        {
          id: "default-project",
          name: "My Profile README",
          description: "Default ProfileForge GitHub profile workspace",
          projectType: "developer-profile",
          status: "active",
          isFavorite: false,
          tags: ["github-profile"],
          templateId: null,
          presetId: "midnight-cyber",
          username: "",
          sections: cloneSections(DEFAULT_SECTIONS),
          collapsedSectionIds: [],
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
          lastOpenedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      projectVersions: {},
      saveStatus: "saved" as SaveStatus,
      saveError: null,
      isDirty: false,

      // History
      historyPast: [],
      historyFuture: [],

      // Templates & Backups
      templateBackup: null,
      savedTemplates: [],
      activeTemplateId: null,
      favoriteTemplateIds: [],
      recentTemplateIds: [],
      activePresetId: "midnight-cyber",

      // Studio UI
      previewMode: "split",
      activePreviewTab: "preview",
      hasDismissedOnboarding: false,
      theme: "dark" as AppTheme,

      // ASCII
      favoriteSlugs: ["donut", "matrix-rain", "tokyo-rain", "terminal", "arch-linux"],
      recentlyViewedSlugs: ["donut", "matrix-rain"],
      asciiSearchQuery: "",
      selectedCategory: "all",
      selectedTagFilter: "all",
      personalCreations: [],

      // Actions
      setUsername: (username) => set({ username }),
      setAnalyzedProfile: (analyzedProfile) => set({ analyzedProfile }),
      setIsAnalyzing: (isAnalyzing) => set({ isAnalyzing }),
      setAnalyzeError: (analyzeError) => set({ analyzeError }),

      setSections: (sections) =>
        set({ sections, isDirty: true, saveStatus: "unsaved", lastSavedAt: new Date().toISOString() }),
      setProjectTitle: (projectTitle) =>
        set({ projectTitle, isDirty: true, saveStatus: "unsaved", lastSavedAt: new Date().toISOString() }),
      setSelectedSectionId: (selectedSectionId) => set({ selectedSectionId }),
      setPreviewMode: (previewMode) => set({ previewMode }),
      setActivePreviewTab: (activePreviewTab) => set({ activePreviewTab }),
      dismissOnboarding: () => set({ hasDismissedOnboarding: true }),
      resetOnboarding: () => set({ hasDismissedOnboarding: false }),
      setTheme: (theme) => set({ theme }),
      markSaved: () => {
        get().saveActiveProject({ createCheckpoint: false });
      },

      addSection: (section) => {
        const { sections, historyPast } = get();
        set({
          historyPast: [...historyPast.slice(-20), sections],
          historyFuture: [],
          sections: [...sections, section],
          selectedSectionId: section.id,
          isDirty: true,
          saveStatus: "unsaved",
          lastSavedAt: new Date().toISOString(),
        });
      },

      updateSection: (id, updates) => {
        const { sections, historyPast } = get();
        set({
          historyPast: [...historyPast.slice(-20), sections],
          historyFuture: [],
          sections: sections.map((s) => (s.id === id ? { ...s, ...updates } : s)),
          isDirty: true,
          saveStatus: "unsaved",
          lastSavedAt: new Date().toISOString(),
        });
      },

      updateSectionData: (id, dataUpdates) => {
        const { sections, historyPast } = get();
        set({
          historyPast: [...historyPast.slice(-20), sections],
          historyFuture: [],
          sections: sections.map((s) =>
            s.id === id ? { ...s, data: { ...s.data, ...dataUpdates } } : s
          ),
          isDirty: true,
          saveStatus: "unsaved",
          lastSavedAt: new Date().toISOString(),
        });
      },

      removeSection: (id) => {
        const { sections, selectedSectionId, collapsedSectionIds, historyPast } = get();
        const next = sections.filter((s) => s.id !== id);
        set({
          historyPast: [...historyPast.slice(-20), sections],
          historyFuture: [],
          sections: next,
          selectedSectionId:
            selectedSectionId === id ? (next[0]?.id ?? null) : selectedSectionId,
          collapsedSectionIds: collapsedSectionIds.filter((cid) => cid !== id),
          lastSavedAt: new Date().toISOString(),
        });
      },

      duplicateSection: (id) => {
        const { sections, historyPast } = get();
        const idx = sections.findIndex((s) => s.id === id);
        if (idx === -1) return;
        const original = sections[idx];
        const clone: ReadmeSection = {
          ...original,
          id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: `${original.title} (Copy)`,
          data: original.data ? JSON.parse(JSON.stringify(original.data)) : {},
        };
        const next = [...sections];
        next.splice(idx + 1, 0, clone);
        set({
          historyPast: [...historyPast.slice(-20), sections],
          historyFuture: [],
          sections: next,
          selectedSectionId: clone.id,
          lastSavedAt: new Date().toISOString(),
        });
      },

      reorderSections: (fromIndex, toIndex) => {
        const { sections, historyPast } = get();
        if (
          fromIndex < 0 ||
          fromIndex >= sections.length ||
          toIndex < 0 ||
          toIndex >= sections.length ||
          fromIndex === toIndex
        ) {
          return;
        }
        const next = [...sections];
        const [moved] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, moved);
        set({
          historyPast: [...historyPast.slice(-20), sections],
          historyFuture: [],
          sections: next,
          lastSavedAt: new Date().toISOString(),
        });
      },

      toggleSectionEnabled: (id) => {
        const { sections, historyPast } = get();
        set({
          historyPast: [...historyPast.slice(-20), sections],
          historyFuture: [],
          sections: sections.map((s) =>
            s.id === id ? { ...s, enabled: !s.enabled } : s
          ),
          lastSavedAt: new Date().toISOString(),
        });
      },

      toggleSectionCollapsed: (id) => {
        const { collapsedSectionIds } = get();
        if (collapsedSectionIds.includes(id)) {
          set({ collapsedSectionIds: collapsedSectionIds.filter((cid) => cid !== id) });
        } else {
          set({ collapsedSectionIds: [...collapsedSectionIds, id] });
        }
      },

      setAllSectionsCollapsed: (collapsed) => {
        const { sections } = get();
        set({
          collapsedSectionIds: collapsed ? sections.map((s) => s.id) : [],
        });
      },

      importMarkdown: (markdown) => {
        const parsed = importMarkdownToSections(markdown);
        if (!parsed.length) return 0;
        const { sections, historyPast } = get();
        set({
          historyPast: [...historyPast.slice(-20), sections],
          historyFuture: [],
          sections: parsed,
          selectedSectionId: parsed[0]?.id ?? null,
          collapsedSectionIds: [],
          lastSavedAt: new Date().toISOString(),
        });
        return parsed.length;
      },

      importProject: (jsonString) => {
        const imported = importProjectJson(jsonString);
        const { sections, historyPast } = get();
        set({
          historyPast: [...historyPast.slice(-20), sections],
          historyFuture: [],
          sections: imported.sections,
          projectTitle: imported.title,
          username: imported.username || get().username,
          selectedSectionId: imported.sections[0]?.id ?? null,
          collapsedSectionIds: [],
          lastSavedAt: new Date().toISOString(),
        });
      },

      resetWorkspace: () => {
        const { sections, historyPast } = get();
        const defaults = cloneSections(DEFAULT_SECTIONS);
        set({
          historyPast: [...historyPast.slice(-20), sections],
          historyFuture: [],
          sections: defaults,
          projectTitle: "My Profile README",
          selectedSectionId: defaults[0]?.id ?? null,
          collapsedSectionIds: [],
          lastSavedAt: new Date().toISOString(),
        });
      },

      applyTemplate: (templateId, themeOverrides) => {
        const {
          analyzedProfile,
          username,
          sections,
          projectTitle,
          historyPast,
          savedTemplates,
          recentTemplateIds,
        } = get();
        const starter = STARTER_TEMPLATES.find((t) => t.id === templateId);
        const custom = !starter ? savedTemplates.find((t) => t.id === templateId) : undefined;

        if (!starter && !custom) return;

        const backup: TemplateBackup = {
          sections: cloneSections(sections),
          projectTitle,
          savedAt: new Date().toISOString(),
        };

        let newSections: ReadmeSection[];
        let newTitle: string;
        let nextPresetId: TemplatePresetId | null = get().activePresetId;

        if (starter) {
          const profile = analyzedProfile || {
            username: username || "octocat",
            name: username || "Developer",
          };
          newSections = starter.createSections(profile);
          newTitle = `${starter.name} Profile`;
          const meta = getTemplateMetadata(starter);
          nextPresetId = themeOverrides?.presetId ?? meta.themeConfig.presetId;
        } else {
          newSections = cloneSections(custom!.sections);
          newTitle = custom!.name;
        }

        if (themeOverrides) {
          newSections = applyThemeToSections(newSections, themeOverrides);
        }

        const nextRecent = [
          templateId,
          ...recentTemplateIds.filter((id) => id !== templateId),
        ].slice(0, 6);

        set({
          templateBackup: backup,
          historyPast: [...historyPast.slice(-20), sections],
          historyFuture: [],
          sections: newSections,
          selectedSectionId: newSections[0]?.id ?? null,
          collapsedSectionIds: [],
          projectTitle: newTitle,
          activeTemplateId: templateId,
          recentTemplateIds: nextRecent,
          activePresetId: nextPresetId,
          lastSavedAt: new Date().toISOString(),
        });
      },

      restoreTemplateBackup: () => {
        const { templateBackup, sections, historyPast } = get();
        if (!templateBackup) return;
        const restored = cloneSections(templateBackup.sections);
        set({
          historyPast: [...historyPast.slice(-20), sections],
          historyFuture: [],
          sections: restored,
          projectTitle: templateBackup.projectTitle,
          selectedSectionId: restored[0]?.id ?? null,
          templateBackup: null,
          lastSavedAt: new Date().toISOString(),
        });
      },

      saveCustomTemplate: (name, description = "Custom saved profile template") => {
        const { sections, savedTemplates } = get();
        const tmpl: SavedCustomTemplate = {
          id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: name.trim() || "Custom Template",
          description: description.trim() || "Custom saved profile template",
          category: "custom",
          sections: cloneSections(sections),
          createdAt: new Date().toISOString(),
        };
        set({ savedTemplates: [tmpl, ...savedTemplates] });
        return tmpl;
      },

      deleteCustomTemplate: (id) => {
        const { savedTemplates } = get();
        set({ savedTemplates: savedTemplates.filter((t) => t.id !== id) });
      },

      duplicateTemplate: (templateId) => {
        const { savedTemplates, analyzedProfile, username } = get();
        const starter = STARTER_TEMPLATES.find((t) => t.id === templateId);
        const custom = savedTemplates.find((t) => t.id === templateId);

        let baseSections: ReadmeSection[] = [];
        let baseName = "";
        let baseDesc = "";

        if (starter) {
          const profile = analyzedProfile || {
            username: username || "octocat",
            name: username || "Developer",
          };
          baseSections = starter.createSections(profile);
          baseName = `${starter.name} (Copy)`;
          baseDesc = starter.description;
        } else if (custom) {
          baseSections = cloneSections(custom.sections);
          baseName = `${custom.name} (Copy)`;
          baseDesc = custom.description;
        } else {
          return null;
        }

        const copy: SavedCustomTemplate = {
          id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: baseName,
          description: baseDesc,
          category: "custom",
          sections: baseSections,
          createdAt: new Date().toISOString(),
        };
        set({ savedTemplates: [copy, ...savedTemplates] });
        return copy;
      },

      applyCustomTemplate: (id) => {
        get().applyTemplate(id);
      },

      toggleFavoriteTemplate: (templateId) => {
        const { favoriteTemplateIds } = get();
        if (favoriteTemplateIds.includes(templateId)) {
          set({
            favoriteTemplateIds: favoriteTemplateIds.filter((id) => id !== templateId),
          });
        } else {
          set({
            favoriteTemplateIds: [...favoriteTemplateIds, templateId],
          });
        }
      },

      applyThemePreset: (presetId) => {
        const { sections, historyPast } = get();
        const updated = applyThemeToSections(sections, { presetId });
        set({
          historyPast: [...historyPast.slice(-20), sections],
          historyFuture: [],
          sections: updated,
          activePresetId: presetId,
          lastSavedAt: new Date().toISOString(),
        });
      },

      applyCustomTheme: (overrides) => {
        const { sections, historyPast, activePresetId } = get();
        const updated = applyThemeToSections(sections, overrides);
        set({
          historyPast: [...historyPast.slice(-20), sections],
          historyFuture: [],
          sections: updated,
          activePresetId: overrides.presetId ?? activePresetId,
          lastSavedAt: new Date().toISOString(),
        });
      },

      initDefaultSectionsFromProfile: (profile) => {
        const { sections, historyPast } = get();
        const tmpl = STARTER_TEMPLATES[0];
        const newSections = tmpl.createSections(profile);
        set({
          historyPast: [...historyPast.slice(-20), sections],
          historyFuture: [],
          sections: newSections,
          selectedSectionId: newSections[0]?.id ?? null,
          projectTitle: `${profile.name || profile.username}'s Profile`,
          lastSavedAt: new Date().toISOString(),
        });
      },

      undo: () => {
        const { historyPast, historyFuture, sections } = get();
        if (historyPast.length === 0) return;
        const previous = historyPast[historyPast.length - 1];
        set({
          sections: previous,
          historyPast: historyPast.slice(0, -1),
          historyFuture: [sections, ...historyFuture],
          lastSavedAt: new Date().toISOString(),
        });
      },

      redo: () => {
        const { historyPast, historyFuture, sections } = get();
        if (historyFuture.length === 0) return;
        const next = historyFuture[0];
        set({
          sections: next,
          historyPast: [...historyPast, sections],
          historyFuture: historyFuture.slice(1),
          lastSavedAt: new Date().toISOString(),
        });
      },

      toggleFavorite: (slug) => {
        const { favoriteSlugs } = get();
        if (favoriteSlugs.includes(slug)) {
          set({ favoriteSlugs: favoriteSlugs.filter((s) => s !== slug) });
        } else {
          set({ favoriteSlugs: [...favoriteSlugs, slug] });
        }
      },

      isFavorite: (slug) => {
        return get().favoriteSlugs.includes(slug);
      },

      addRecentlyViewed: (slug) => {
        const { recentlyViewedSlugs } = get();
        const next = [slug, ...recentlyViewedSlugs.filter((s) => s !== slug)].slice(0, 12);
        set({ recentlyViewedSlugs: next });
      },

      setAsciiSearchQuery: (asciiSearchQuery) => set({ asciiSearchQuery }),
      setSelectedCategory: (selectedCategory) => set({ selectedCategory }),
      setSelectedTagFilter: (selectedTagFilter) => set({ selectedTagFilter }),
      savePersonalCreation: (name, art, category = "custom") => {
        const { personalCreations } = get();
        const item: PersonalAsciiCreation = {
          id: `ascii-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: name.trim() || "Untitled ASCII",
          art: art.slice(0, 24000), // Guard against oversized localStorage payloads
          category,
          createdAt: new Date().toISOString(),
        };
        set({ personalCreations: [item, ...personalCreations].slice(0, 40) });
        return item;
      },
      deletePersonalCreation: (id) => {
        const { personalCreations } = get();
        set({ personalCreations: personalCreations.filter((c) => c.id !== id) });
      },

      // --- Phase 7: Project Management Actions ---
      createProject: (input) => {
        const { projects, analyzedProfile, username } = get();
        // Flush current active project before switching
        get().saveActiveProject({ createCheckpoint: false });

        const now = new Date().toISOString();
        const name = sanitizeProjectName(input.name);
        if (!name) {
          throw new Error("Project name cannot be empty.");
        }

        let initialSections: ReadmeSection[] = [];
        let templateId: string | null = input.templateId ?? null;
        let presetId: TemplatePresetId | null = "midnight-cyber";

        if (input.sourceProjectId) {
          const src = projects.find((p) => p.id === input.sourceProjectId);
          if (src) {
            initialSections = cloneProjectSections(src.sections);
            templateId = src.templateId;
            presetId = src.presetId;
          }
        } else if (templateId) {
          const starter = STARTER_TEMPLATES.find((t) => t.id === templateId);
          if (starter) {
            const profile = analyzedProfile || {
              username: username || "octocat",
              name: username || "Developer",
            };
            initialSections = starter.createSections(profile);
            presetId = getTemplateMetadata(starter).themeConfig.presetId;
          }
        }

        // Guarantee unique ID
        let id = generateProjectId("proj");
        const existingIds = new Set(projects.map((p) => p.id));
        while (existingIds.has(id)) {
          id = generateProjectId("proj");
        }

        const newProject: ProfileProject = {
          id,
          name,
          description: (input.description || "").replace(/[<>]/g, "").trim().slice(0, 300),
          projectType: input.projectType || "developer-profile",
          status: input.status || "draft",
          isFavorite: false,
          tags: normalizeProjectTags(input.tags || []),
          templateId,
          presetId,
          username: username || "",
          sections: initialSections,
          collapsedSectionIds: [],
          createdAt: now,
          updatedAt: now,
          lastOpenedAt: now,
        };

        set({
          projects: [newProject, ...get().projects],
          projectId: newProject.id,
          projectTitle: newProject.name,
          sections: cloneProjectSections(newProject.sections),
          selectedSectionId: newProject.sections[0]?.id ?? null,
          collapsedSectionIds: [],
          activeTemplateId: newProject.templateId,
          activePresetId: newProject.presetId,
          historyPast: [],
          historyFuture: [],
          isDirty: false,
          saveStatus: "saved",
          saveError: null,
          lastSavedAt: now,
        });

        return newProject;
      },

      openProject: (id) => {
        const state = get();
        if (state.projectId !== id) {
          state.saveActiveProject({ createCheckpoint: false });
        }
        const target = get().projects.find((p) => p.id === id);
        if (!target) return false;

        const now = new Date().toISOString();
        const cloned = cloneProjectSections(target.sections);

        set({
          projects: get().projects.map((p) =>
            p.id === id ? { ...p, lastOpenedAt: now } : p
          ),
          projectId: target.id,
          projectTitle: target.name,
          sections: cloned,
          selectedSectionId: cloned[0]?.id ?? null,
          collapsedSectionIds: [...target.collapsedSectionIds],
          activeTemplateId: target.templateId,
          activePresetId: target.presetId,
          historyPast: [],
          historyFuture: [],
          isDirty: false,
          saveStatus: "saved",
          saveError: null,
          lastSavedAt: target.updatedAt,
        });

        return true;
      },

      renameProject: (id, rawName) => {
        const name = sanitizeProjectName(rawName);
        if (!name) return;
        const now = new Date().toISOString();
        set((state) => ({
          projects: state.projects.map((p) =>
            p.id === id ? { ...p, name, updatedAt: now } : p
          ),
          projectTitle: state.projectId === id ? name : state.projectTitle,
        }));
      },

      updateProjectMeta: (id, updates) => {
        const now = new Date().toISOString();
        set((state) => ({
          projects: state.projects.map((p) => {
            if (p.id !== id) return p;
            const nextName =
              updates.name !== undefined
                ? sanitizeProjectName(updates.name) || p.name
                : p.name;
            const nextTags =
              updates.tags !== undefined
                ? normalizeProjectTags(updates.tags)
                : p.tags;
            const nextDesc =
              updates.description !== undefined
                ? updates.description.replace(/[<>]/g, "").trim().slice(0, 300)
                : p.description;
            return {
              ...p,
              ...updates,
              name: nextName,
              tags: nextTags,
              description: nextDesc,
              updatedAt: now,
            };
          }),
          projectTitle:
            state.projectId === id && updates.name !== undefined
              ? sanitizeProjectName(updates.name) || state.projectTitle
              : state.projectTitle,
        }));
      },

      duplicateProject: (id) => {
        const src = get().projects.find((p) => p.id === id);
        if (!src) return null;
        return get().createProject({
          name: `${src.name} (Copy)`,
          description: src.description,
          projectType: src.projectType,
          tags: src.tags,
          status: "draft",
          sourceProjectId: src.id,
        });
      },

      toggleProjectFavorite: (id) => {
        set((state) => ({
          projects: state.projects.map((p) =>
            p.id === id ? { ...p, isFavorite: !p.isFavorite } : p
          ),
        }));
      },

      archiveProject: (id) => {
        const now = new Date().toISOString();
        set((state) => ({
          projects: state.projects.map((p) =>
            p.id === id ? { ...p, status: "archived", updatedAt: now } : p
          ),
        }));
      },

      restoreProject: (id) => {
        const now = new Date().toISOString();
        set((state) => ({
          projects: state.projects.map((p) =>
            p.id === id ? { ...p, status: "active", updatedAt: now } : p
          ),
        }));
      },

      deleteProject: (id) => {
        const { projects, projectId, projectVersions } = get();
        // Prevent accidental deletion of the currently active project when it is the only one
        if (id === projectId || projects.length <= 1) {
          return false;
        }
        const nextVersions = { ...projectVersions };
        delete nextVersions[id];
        set({
          projects: projects.filter((p) => p.id !== id),
          projectVersions: nextVersions,
        });
        return true;
      },

      saveActiveProject: (options) => {
        const state = get();
        // Stale-save prevention: abort if active project changed before delayed save ran
        if (options?.expectedProjectId && options.expectedProjectId !== state.projectId) {
          return false;
        }

        const now = new Date().toISOString();
        const activeName = sanitizeProjectName(state.projectTitle) || "Untitled Project";
        const clonedSections = cloneProjectSections(state.sections);

        try {
          const exists = state.projects.some((p) => p.id === state.projectId);
          const updatedProjects = exists
            ? state.projects.map((p) =>
                p.id === state.projectId
                  ? {
                      ...p,
                      name: activeName,
                      sections: clonedSections,
                      collapsedSectionIds: [...state.collapsedSectionIds],
                      templateId: state.activeTemplateId,
                      presetId: state.activePresetId,
                      username: state.username,
                      updatedAt: now,
                    }
                  : p
              )
            : [
                {
                  id: state.projectId,
                  name: activeName,
                  description: "",
                  projectType: "developer-profile" as ProjectType,
                  status: "active" as ProjectStatus,
                  isFavorite: false,
                  tags: [],
                  templateId: state.activeTemplateId,
                  presetId: state.activePresetId,
                  username: state.username,
                  sections: clonedSections,
                  collapsedSectionIds: [...state.collapsedSectionIds],
                  createdAt: now,
                  updatedAt: now,
                  lastOpenedAt: now,
                },
                ...state.projects,
              ];

          set({
            projects: updatedProjects,
            isDirty: false,
            saveStatus: "saved",
            saveError: null,
            lastSavedAt: now,
          });

          if (options?.createCheckpoint) {
            get().createVersionCheckpoint(
              options.checkpointLabel || "Manual Save",
              `${clonedSections.length} sections`
            );
          }

          return true;
        } catch (err) {
          set({
            saveStatus: "error",
            saveError: err instanceof Error ? err.message : "Failed to save project.",
          });
          return false;
        }
      },

      setSaveStatus: (saveStatus, saveError = null) => set({ saveStatus, saveError }),

      createVersionCheckpoint: (label = "Checkpoint", summary) => {
        const state = get();
        const version: ProjectVersion = {
          versionId: generateProjectId("ver"),
          projectId: state.projectId,
          createdAt: new Date().toISOString(),
          label: sanitizeProjectName(label) || "Checkpoint",
          summary: summary || `${state.sections.length} sections`,
          projectTitle: state.projectTitle,
          templateId: state.activeTemplateId,
          presetId: state.activePresetId,
          sections: cloneProjectSections(state.sections),
        };

        const existing = state.projectVersions[state.projectId] || [];
        const nextList = [version, ...existing].slice(0, MAX_VERSIONS_PER_PROJECT);

        set({
          projectVersions: {
            ...state.projectVersions,
            [state.projectId]: nextList,
          },
        });

        return version;
      },

      restoreVersion: (versionId) => {
        const state = get();
        const list = state.projectVersions[state.projectId] || [];
        const target = list.find((v) => v.versionId === versionId);
        if (!target) return false;

        // Create a recovery checkpoint of the current state before restoring
        state.createVersionCheckpoint(
          "Auto-Recovery (Before Restore)",
          `${state.sections.length} sections`
        );

        const restoredSections = cloneProjectSections(target.sections);
        const now = new Date().toISOString();

        set((curr) => ({
          historyPast: [...curr.historyPast.slice(-20), curr.sections],
          historyFuture: [],
          sections: restoredSections,
          projectTitle: target.projectTitle || curr.projectTitle,
          activeTemplateId: target.templateId,
          activePresetId: target.presetId,
          selectedSectionId: restoredSections[0]?.id ?? null,
          isDirty: false,
          saveStatus: "saved",
          lastSavedAt: now,
          projects: curr.projects.map((p) =>
            p.id === curr.projectId
              ? {
                  ...p,
                  name: target.projectTitle || p.name,
                  sections: restoredSections,
                  templateId: target.templateId,
                  presetId: target.presetId,
                  updatedAt: now,
                }
              : p
          ),
        }));

        return true;
      },

      exportProjectBundle: (id) => {
        const state = get();
        const targetId = id || state.projectId;
        if (targetId === state.projectId) {
          state.saveActiveProject({ createCheckpoint: false });
        }
        const project = get().projects.find((p) => p.id === targetId);
        if (!project) {
          throw new Error("Project not found for export.");
        }
        const versions = get().projectVersions[targetId] || [];
        return serializeProjectBundle(project, versions);
      },

      importProjectBundle: (jsonText, conflictStrategy = "rename") => {
        const { project: parsedProject, versions } = parseAndMigrateProjectImport(jsonText);
        const state = get();
        const existingIndex = state.projects.findIndex((p) => p.id === parsedProject.id);
        const conflict = existingIndex !== -1;

        let finalProject = parsedProject;
        if (conflict && conflictStrategy === "rename") {
          const existingIds = new Set(state.projects.map((p) => p.id));
          let newId = generateProjectId("proj");
          while (existingIds.has(newId)) newId = generateProjectId("proj");
          finalProject = {
            ...parsedProject,
            id: newId,
            name: `${parsedProject.name} (Imported)`,
            updatedAt: new Date().toISOString(),
          };
        }

        const nextProjects =
          conflict && conflictStrategy === "replace"
            ? state.projects.map((p) => (p.id === finalProject.id ? finalProject : p))
            : [finalProject, ...state.projects];

        const nextVersions = { ...state.projectVersions };
        if (versions.length > 0) {
          nextVersions[finalProject.id] = versions.map((v) => ({
            ...v,
            projectId: finalProject.id,
          }));
        }

        set({
          projects: nextProjects,
          projectVersions: nextVersions,
        });

        return { project: finalProject, conflict };
      },
    }),
    {
      name: STORAGE_KEY,
      version: STORAGE_SCHEMA_VERSION,
      storage: createJSONStorage(() => createSafeStorage()),
      migrate: (persistedState: unknown, version: number) => {
        if (!persistedState || typeof persistedState !== "object") {
          return {
            sections: cloneSections(DEFAULT_SECTIONS),
            storageRecovered: true,
          } as Partial<StoreState>;
        }
        const s = persistedState as Partial<StoreState>;
        const safeSections =
          Array.isArray(s.sections) && s.sections.length > 0
            ? s.sections
            : cloneSections(DEFAULT_SECTIONS);
        const safeProjectId = s.projectId || "default-project";
        const safeProjectTitle = s.projectTitle || "My Profile README";
        const now = new Date().toISOString();

        if (version < 5) {
          const existingProjects = Array.isArray(s.projects) ? s.projects : [];
          const hasActiveProject = existingProjects.some((p) => p.id === safeProjectId);
          const migratedProjects: ProfileProject[] = hasActiveProject
            ? existingProjects
            : [
                {
                  id: safeProjectId,
                  name: safeProjectTitle,
                  description: "Migrated ProfileForge workspace",
                  projectType: "developer-profile",
                  status: "active",
                  isFavorite: false,
                  tags: [],
                  templateId: s.activeTemplateId ?? null,
                  presetId: s.activePresetId ?? "midnight-cyber",
                  username: s.username || "",
                  sections: cloneProjectSections(safeSections),
                  collapsedSectionIds: Array.isArray(s.collapsedSectionIds)
                    ? s.collapsedSectionIds
                    : [],
                  createdAt: s.lastSavedAt || now,
                  updatedAt: s.lastSavedAt || now,
                  lastOpenedAt: now,
                },
                ...existingProjects,
              ];

          return {
            ...s,
            projectId: safeProjectId,
            projectTitle: safeProjectTitle,
            sections: safeSections,
            collapsedSectionIds: Array.isArray(s.collapsedSectionIds)
              ? s.collapsedSectionIds
              : [],
            savedTemplates: Array.isArray(s.savedTemplates) ? s.savedTemplates : [],
            templateBackup: s.templateBackup ?? null,
            hasDismissedOnboarding: s.hasDismissedOnboarding ?? false,
            theme: s.theme ?? "dark",
            activeTemplateId: s.activeTemplateId ?? null,
            favoriteTemplateIds: Array.isArray(s.favoriteTemplateIds)
              ? s.favoriteTemplateIds
              : [],
            recentTemplateIds: Array.isArray(s.recentTemplateIds)
              ? s.recentTemplateIds
              : [],
            activePresetId: s.activePresetId ?? "midnight-cyber",
            personalCreations: Array.isArray(s.personalCreations)
              ? s.personalCreations
              : [],
            projects: migratedProjects,
            projectVersions:
              s.projectVersions && typeof s.projectVersions === "object"
                ? s.projectVersions
                : {},
            saveStatus: "saved",
            saveError: null,
            isDirty: false,
          };
        }
        return s;
      },
      partialize: (state) => ({
        username: state.username,
        projectId: state.projectId,
        projectTitle: state.projectTitle,
        sections: state.sections,
        collapsedSectionIds: state.collapsedSectionIds,
        favoriteSlugs: state.favoriteSlugs,
        previewMode: state.previewMode,
        hasDismissedOnboarding: state.hasDismissedOnboarding,
        savedTemplates: state.savedTemplates,
        templateBackup: state.templateBackup,
        activeTemplateId: state.activeTemplateId,
        favoriteTemplateIds: state.favoriteTemplateIds,
        recentTemplateIds: state.recentTemplateIds,
        activePresetId: state.activePresetId,
        personalCreations: state.personalCreations,
        projects: state.projects,
        projectVersions: state.projectVersions,
        lastSavedAt: state.lastSavedAt,
        theme: state.theme,
      }),
    }
  )
);
