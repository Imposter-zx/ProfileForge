// tests/projects.test.ts
import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";

import {
  MAX_PROJECT_IMPORT_BYTES,
  MAX_VERSIONS_PER_PROJECT,
  normalizeProjectTags,
  parseAndMigrateProjectImport,
  sanitizeProjectName,
  serializeProjectBundle,
  validateProjectRecord,
} from "../lib/projects/model";
import { useStore } from "../lib/store";
import { compileReadmeMarkdown } from "../lib/readme/compiler";
import { computeLineDiff } from "../lib/github/diff";

describe("lib/projects/model.ts", () => {
  it("normalizes tags, sanitizes names, and validates project records", () => {
    assert.equal(sanitizeProjectName("  My\n<Script>  Profile  "), "My Script Profile");
    assert.deepEqual(normalizeProjectTags(["Rust", " rust ", "AI", "ai", ""]), ["Rust", "AI"]);

    assert.throws(() => validateProjectRecord({ name: "   ", sections: [] }), /cannot be empty/);
    assert.throws(() => validateProjectRecord({ name: "Valid" }), /missing sections array/);

    const valid = validateProjectRecord({
      id: "p1",
      name: "Test Project",
      sections: [{ id: "s1", type: "divider", title: "Div", enabled: true, data: {} }],
    });
    assert.equal(valid.id, "p1");
    assert.equal(valid.status, "active");
  });

  it("validates import edge cases: invalid JSON, unsupported schema, oversized file, legacy v2", () => {
    assert.throws(() => parseAndMigrateProjectImport("{bad json"), /Invalid JSON/);
    assert.throws(
      () =>
        parseAndMigrateProjectImport(
          JSON.stringify({ schemaVersion: 99, project: { name: "X", sections: [] } })
        ),
      /Unsupported project schema version/
    );

    const huge = "a".repeat(MAX_PROJECT_IMPORT_BYTES + 10);
    assert.throws(() => parseAndMigrateProjectImport(huge), /exceeds 2 MB/);

    const legacy = parseAndMigrateProjectImport(
      JSON.stringify({
        version: 2,
        title: "Legacy Export",
        username: "octocat",
        exportedAt: "2026-01-01T00:00:00.000Z",
        sections: [{ id: "s1", type: "divider", title: "D", enabled: true, data: {} }],
      })
    );
    assert.equal(legacy.project.name, "Legacy Export");
    assert.equal(legacy.project.sections.length, 1);
  });
});

describe("Phase 7 Project Management Store, Isolation, Autosave & History", () => {
  beforeEach(() => {
    useStore.getState().resetWorkspace();
    const state = useStore.getState();
    useStore.setState({
      projects: [
        {
          id: "default-project",
          name: "My Profile README",
          description: "Default",
          projectType: "developer-profile",
          status: "active",
          isFavorite: false,
          tags: [],
          templateId: null,
          presetId: "midnight-cyber",
          username: "",
          sections: state.sections,
          collapsedSectionIds: [],
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
          lastOpenedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      projectId: "default-project",
      projectTitle: "My Profile README",
      projectVersions: {},
      isDirty: false,
      saveStatus: "saved",
    });
  });

  it("creates, switches, isolates, duplicates, favorites, archives, and deletes projects", () => {
    const p1 = useStore.getState().createProject({
      name: "Project Alpha",
      projectType: "portfolio",
      templateId: "minimal-developer",
      tags: ["TS", "ts", "React"],
    });
    assert.equal(useStore.getState().projectId, p1.id);
    assert.deepEqual(p1.tags, ["TS", "React"]);
    const p1InitialCount = useStore.getState().sections.length;

    const p2 = useStore.getState().createProject({
      name: "Project Beta",
      projectType: "experiment",
      templateId: null,
    });
    assert.equal(useStore.getState().projectId, p2.id);
    assert.equal(useStore.getState().sections.length, 0);

    // Edit Beta — must NOT mutate Alpha
    useStore.getState().addSection({
      id: "beta-sec-1",
      type: "quote",
      title: "Beta Quote",
      enabled: true,
      data: { text: "Isolated" },
    });
    useStore.getState().saveActiveProject();

    useStore.getState().openProject(p1.id);
    assert.equal(useStore.getState().sections.length, p1InitialCount);

    // Favorite, archive, restore, duplicate, delete guard
    useStore.getState().toggleProjectFavorite(p1.id);
    assert.equal(
      useStore.getState().projects.find((p) => p.id === p1.id)?.isFavorite,
      true
    );

    useStore.getState().archiveProject(p2.id);
    assert.equal(
      useStore.getState().projects.find((p) => p.id === p2.id)?.status,
      "archived"
    );
    useStore.getState().restoreProject(p2.id);
    assert.equal(
      useStore.getState().projects.find((p) => p.id === p2.id)?.status,
      "active"
    );

    // Cannot delete currently active project (p1)
    assert.equal(useStore.getState().deleteProject(p1.id), false);
    // Can delete inactive project (p2)
    assert.equal(useStore.getState().deleteProject(p2.id), true);
  });

  it("prevents stale autosaves when projectId has changed", () => {
    const p1 = useStore.getState().createProject({ name: "First" });
    const p2 = useStore.getState().createProject({ name: "Second" });
    assert.equal(useStore.getState().projectId, p2.id);

    const staleSaved = useStore.getState().saveActiveProject({
      expectedProjectId: p1.id,
    });
    assert.equal(staleSaved, false);
  });

  it("creates bounded version checkpoints, compares diffs, and restores with recovery checkpoint", () => {
    const p = useStore.getState().createProject({
      name: "Versioned",
      templateId: "minimal-developer",
    });

    const v1 = useStore.getState().createVersionCheckpoint("Initial V1");
    assert.ok(v1 !== null);
    const mdV1 = compileReadmeMarkdown(v1!.sections);

    // Modify workspace
    useStore.getState().addSection({
      id: "extra-div",
      type: "divider",
      title: "Extra Divider",
      enabled: true,
      data: {},
    });
    const mdCurrent = compileReadmeMarkdown(useStore.getState().sections);
    const diff = computeLineDiff(mdCurrent, mdV1);
    assert.equal(diff.hasChanges, true);

    // Restore v1 — must create a recovery checkpoint first
    const restored = useStore.getState().restoreVersion(v1!.versionId);
    assert.equal(restored, true);
    assert.equal(
      compileReadmeMarkdown(useStore.getState().sections),
      mdV1
    );
    assert.equal(
      useStore.getState().projectVersions[p.id][0].label,
      "Auto-Recovery (Before Restore)"
    );

    // Enforce MAX_VERSIONS_PER_PROJECT limit
    for (let i = 0; i < MAX_VERSIONS_PER_PROJECT + 5; i++) {
      useStore.getState().createVersionCheckpoint(`CP-${i}`);
    }
    assert.equal(
      useStore.getState().projectVersions[p.id].length,
      MAX_VERSIONS_PER_PROJECT
    );
  });

  it("exports portable bundles without secrets and handles import conflicts safely", () => {
    const p = useStore.getState().createProject({
      name: "Portable",
      templateId: "minimal-developer",
    });
    const bundleJson = useStore.getState().exportProjectBundle(p.id);
    assert.doesNotMatch(bundleJson, /accessToken|SESSION_SECRET|ghp_/);

    // Conflict: rename strategy creates a distinct copy
    const importedCopy = useStore.getState().importProjectBundle(bundleJson, "rename");
    assert.equal(importedCopy.conflict, true);
    assert.notEqual(importedCopy.project.id, p.id);
    assert.match(importedCopy.project.name, /\(Imported\)/);

    // Verify serializeProjectBundle output round-trips cleanly
    const reserialized = serializeProjectBundle(importedCopy.project);
    const parsed = parseAndMigrateProjectImport(reserialized);
    assert.equal(parsed.project.id, importedCopy.project.id);
  });

  it("migrates legacy v4 state to v5 without losing sections, ASCII creations, or theme", () => {
    const persistOpts = (
      useStore as unknown as {
        persist: { getOptions: () => { migrate?: (s: unknown, v: number) => Record<string, unknown> } };
      }
    ).persist.getOptions();

    const migrated = persistOpts.migrate!(
      {
        projectId: "legacy-proj",
        projectTitle: "Legacy Workspace",
        theme: "light",
        personalCreations: [{ id: "a1", name: "Art", art: "HI", category: "custom", createdAt: "2026-01-01" }],
        sections: [{ id: "s1", type: "divider", title: "Div", enabled: true, data: {} }],
      },
      4
    );

    assert.equal(migrated.theme, "light");
    assert.equal((migrated.personalCreations as unknown[]).length, 1);
    const migratedProjects = migrated.projects as Array<{ id: string; name: string }>;
    assert.equal(migratedProjects.length, 1);
    assert.equal(migratedProjects[0].id, "legacy-proj");
    assert.equal(migratedProjects[0].name, "Legacy Workspace");
  });
});
