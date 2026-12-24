// lib/projects/model.ts
/**
 * Phase 7 — Project Management Data Model, Validation, and Portable Import/Export.
 * Uses stable unique IDs, schema versioning, tag normalization, and zero secrets.
 */

import type { ReadmeSection, SectionType } from "../readme/compiler";
import type { TemplatePresetId } from "../readme/template-presets";

export type ProjectStatus = "draft" | "active" | "archived";
export type ProjectType =
  | "developer-profile"
  | "portfolio"
  | "open-source"
  | "organization"
  | "experiment";

export const PROJECT_SCHEMA_VERSION = 1;
export const MAX_VERSIONS_PER_PROJECT = 15;
export const MAX_PROJECT_IMPORT_BYTES = 2 * 1024 * 1024; // 2 MB

export interface ProfileProject {
  id: string;
  name: string;
  description: string;
  projectType: ProjectType;
  status: ProjectStatus;
  isFavorite: boolean;
  tags: string[];
  templateId: string | null;
  presetId: TemplatePresetId | null;
  username: string;
  sections: ReadmeSection[];
  collapsedSectionIds: string[];
  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string;
}

export interface ProjectVersion {
  versionId: string;
  projectId: string;
  createdAt: string;
  label: string;
  summary: string;
  projectTitle: string;
  templateId: string | null;
  presetId: TemplatePresetId | null;
  sections: ReadmeSection[];
}

export interface ProjectExportBundle {
  schemaVersion: number;
  exportedAt: string;
  source: "profile-forge";
  project: ProfileProject;
  versions?: ProjectVersion[];
}

export function generateProjectId(prefix = "proj"): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function sanitizeProjectName(raw: string): string {
  const cleaned = raw.replace(/[\r\n\t<>]/g, " ").replace(/\s+/g, " ").trim();
  return cleaned.slice(0, 80);
}

export function normalizeProjectTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const cleaned = raw.replace(/[\r\n<>]/g, "").trim().slice(0, 32);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= 12) break;
  }
  return out;
}

export function cloneProjectSections(sections: ReadmeSection[]): ReadmeSection[] {
  return sections.map((s) => ({
    ...s,
    data: s.data ? JSON.parse(JSON.stringify(s.data)) : {},
  }));
}

export function validateProjectRecord(raw: unknown): ProfileProject {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid project record: expected an object.");
  }
  const obj = raw as Record<string, unknown>;
  const name = sanitizeProjectName(
    typeof obj.name === "string"
      ? obj.name
      : typeof obj.title === "string"
        ? obj.title
        : ""
  );
  if (!name) {
    throw new Error("Project name cannot be empty.");
  }

  if (!Array.isArray(obj.sections)) {
    throw new Error("Invalid project structure: missing sections array.");
  }

  const now = new Date().toISOString();
  const status: ProjectStatus =
    obj.status === "draft" || obj.status === "active" || obj.status === "archived"
      ? obj.status
      : "active";

  const projectType: ProjectType =
    obj.projectType === "developer-profile" ||
    obj.projectType === "portfolio" ||
    obj.projectType === "open-source" ||
    obj.projectType === "organization" ||
    obj.projectType === "experiment"
      ? obj.projectType
      : "developer-profile";

  const sections: ReadmeSection[] = obj.sections.map((item, idx) => {
    const s = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    return {
      id:
        typeof s.id === "string" && s.id.trim()
          ? s.id.trim()
          : `sec-imp-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`,
      type: (typeof s.type === "string" ? s.type : "custom") as SectionType,
      title: typeof s.title === "string" ? s.title.slice(0, 120) : `Section ${idx + 1}`,
      enabled: typeof s.enabled === "boolean" ? s.enabled : true,
      align:
        s.align === "left" || s.align === "center" || s.align === "right"
          ? s.align
          : undefined,
      rawMarkdownOverride:
        typeof s.rawMarkdownOverride === "string" ? s.rawMarkdownOverride : undefined,
      data: s.data && typeof s.data === "object" ? (s.data as Record<string, unknown>) : {},
    };
  });

  return {
    id:
      typeof obj.id === "string" && obj.id.trim()
        ? obj.id.trim().slice(0, 80)
        : generateProjectId(),
    name,
    description:
      typeof obj.description === "string"
        ? obj.description.replace(/[<>]/g, "").trim().slice(0, 300)
        : "",
    projectType,
    status,
    isFavorite: Boolean(obj.isFavorite),
    tags: Array.isArray(obj.tags)
      ? normalizeProjectTags(obj.tags.filter((t): t is string => typeof t === "string"))
      : [],
    templateId: typeof obj.templateId === "string" ? obj.templateId : null,
    presetId:
      typeof obj.presetId === "string"
        ? (obj.presetId as TemplatePresetId)
        : "midnight-cyber",
    username: typeof obj.username === "string" ? obj.username.slice(0, 60) : "",
    sections,
    collapsedSectionIds: Array.isArray(obj.collapsedSectionIds)
      ? obj.collapsedSectionIds.filter((x): x is string => typeof x === "string")
      : [],
    createdAt: typeof obj.createdAt === "string" ? obj.createdAt : now,
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : now,
    lastOpenedAt: typeof obj.lastOpenedAt === "string" ? obj.lastOpenedAt : now,
  };
}

export function serializeProjectBundle(
  project: ProfileProject,
  versions: ProjectVersion[] = []
): string {
  // Never export sensitive tokens or credentials
  const cleanProject = validateProjectRecord(project);
  const bundle: ProjectExportBundle = {
    schemaVersion: PROJECT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    source: "profile-forge",
    project: cleanProject,
    versions: versions.slice(0, MAX_VERSIONS_PER_PROJECT),
  };
  return JSON.stringify(bundle, null, 2);
}

export function parseAndMigrateProjectImport(jsonText: string): {
  project: ProfileProject;
  versions: ProjectVersion[];
} {
  if (!jsonText) {
    throw new Error("Import file is empty.");
  }
  if (jsonText.length > MAX_PROJECT_IMPORT_BYTES) {
    throw new Error("Import file exceeds 2 MB limit.");
  }
  if (!jsonText.trim()) {
    throw new Error("Import file is empty.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("Invalid JSON syntax in project file.");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid project file: expected a JSON object.");
  }

  const obj = parsed as Record<string, unknown>;

  // Phase 7 ProjectExportBundle
  if ("schemaVersion" in obj) {
    const schemaVer = Number(obj.schemaVersion);
    if (!Number.isFinite(schemaVer) || schemaVer < 1 || schemaVer > PROJECT_SCHEMA_VERSION) {
      throw new Error(`Unsupported project schema version: ${String(obj.schemaVersion)}`);
    }
    const project = validateProjectRecord(obj.project);
    const versions: ProjectVersion[] = Array.isArray(obj.versions)
      ? obj.versions
          .filter((v): v is ProjectVersion => Boolean(v && typeof v === "object" && "sections" in v))
          .slice(0, MAX_VERSIONS_PER_PROJECT)
      : [];
    return { project, versions };
  }

  // Legacy v1/v2 ExportedProjectPayload from lib/readme/importer.ts
  if (Array.isArray(obj.sections)) {
    const migrated = validateProjectRecord({
      id: generateProjectId("proj"),
      name: typeof obj.title === "string" && obj.title.trim() ? obj.title : "Imported Project",
      description: "Migrated from legacy ProfileForge JSON export.",
      projectType: "developer-profile",
      status: "active",
      username: typeof obj.username === "string" ? obj.username : "",
      sections: obj.sections,
      createdAt: typeof obj.exportedAt === "string" ? obj.exportedAt : new Date().toISOString(),
    });
    return { project: migrated, versions: [] };
  }

  throw new Error("Unrecognized project format: missing project or sections field.");
}
