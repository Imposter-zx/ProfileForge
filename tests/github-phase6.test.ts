// tests/github-phase6.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { buildApiUrl, getApiBaseUrl } from "../lib/github/api-client";
import { checkRateLimit } from "../lib/github/rate-limit";
import { computeLineDiff } from "../lib/github/diff";
import { analyzeProfileCompleteness } from "../lib/github/profile-insights";
import {
  analyzeRepositories,
  evaluateRepoCompleteness,
  type DetailedGitHubRepo,
} from "../lib/github/repo-insights";

describe("lib/github/api-client.ts", () => {
  it("builds same-origin URLs by default and respects NEXT_PUBLIC_API_BASE_URL", () => {
    const prev = process.env.NEXT_PUBLIC_API_BASE_URL;
    try {
      delete process.env.NEXT_PUBLIC_API_BASE_URL;
      assert.equal(getApiBaseUrl(), "");
      assert.equal(buildApiUrl("/api/auth/github/status"), "/api/auth/github/status");

      process.env.NEXT_PUBLIC_API_BASE_URL = "https://api.profileforge.dev/";
      assert.equal(getApiBaseUrl(), "https://api.profileforge.dev");
      assert.equal(
        buildApiUrl("api/github/repos"),
        "https://api.profileforge.dev/api/github/repos"
      );
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_API_BASE_URL;
      else process.env.NEXT_PUBLIC_API_BASE_URL = prev;
    }
  });
});

describe("lib/github/rate-limit.ts", () => {
  it("enforces sliding-window request limits per key", () => {
    const key = `test-rl-${Date.now()}`;
    assert.equal(checkRateLimit(key, 2, 1000).allowed, true);
    assert.equal(checkRateLimit(key, 2, 1000).allowed, true);
    const blocked = checkRateLimit(key, 2, 1000);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.remaining, 0);
  });
});

describe("lib/github/diff.ts", () => {
  it("computes accurate added, removed, and unchanged line counts", () => {
    const diff = computeLineDiff("# Old\nKeep\nRemove", "# New\nKeep\nAdd");
    assert.equal(diff.hasChanges, true);
    assert.equal(diff.unchangedCount, 1);
    assert.equal(diff.addedCount, 2);
    assert.equal(diff.removedCount, 2);

    const same = computeLineDiff("Same\nLine", "Same\nLine");
    assert.equal(same.hasChanges, false);
    assert.equal(same.addedCount, 0);
    assert.equal(same.removedCount, 0);
  });
});

describe("lib/github/profile-insights.ts", () => {
  it("scores complete profiles higher and returns explainable gaps & disclaimer", () => {
    const empty = analyzeProfileCompleteness({ login: "newuser" });
    assert.ok(empty.overallScore < 30);
    assert.ok(empty.missingInformation.length > 0);
    assert.ok(empty.recommendations.length > 0);
    assert.match(empty.disclaimer, /not an official GitHub score/i);

    const full = analyzeProfileCompleteness({
      login: "prodev",
      name: "Pro Dev",
      avatarUrl: "https://avatars.githubusercontent.com/u/1",
      bio: "Building open-source developer tools and fast web systems.",
      location: "Morocco",
      company: "ProfileForge",
      blog: "https://example.com",
      twitterUsername: "prodev",
      hasProfileReadme: true,
      publicReposCount: 10,
      reposWithDescription: 10,
      reposWithTopics: 10,
      reposWithLicense: 10,
    });
    assert.equal(full.overallScore, 100);
    assert.equal(full.missingInformation.length, 0);
  });
});

describe("lib/github/repo-insights.ts", () => {
  it("analyzes repository completeness, language distribution, and sorting", () => {
    const repos: DetailedGitHubRepo[] = [
      {
        id: 1,
        name: "alpha",
        fullName: "u/alpha",
        description: "Alpha project",
        htmlUrl: "https://github.com/u/alpha",
        isPrivate: false,
        primaryLanguage: "TypeScript",
        stars: 50,
        forks: 10,
        openIssues: 1,
        topics: ["cli"],
        licenseName: "MIT",
        defaultBranch: "main",
        updatedAt: "2026-12-01T00:00:00Z",
        createdAt: "2026-01-01T00:00:00Z",
        sizeKb: 120,
        hasReadme: true,
      },
      {
        id: 2,
        name: "beta",
        fullName: "u/beta",
        description: null,
        htmlUrl: "https://github.com/u/beta",
        isPrivate: false,
        primaryLanguage: "Python",
        stars: 12,
        forks: 2,
        openIssues: 0,
        topics: [],
        licenseName: null,
        defaultBranch: "main",
        updatedAt: "2026-12-10T00:00:00Z",
        createdAt: "2026-02-01T00:00:00Z",
        sizeKb: 40,
        hasReadme: false,
      },
    ];

    assert.equal(evaluateRepoCompleteness(repos[0]).score, 100);
    assert.ok(evaluateRepoCompleteness(repos[1]).missing.includes("License"));

    const summary = analyzeRepositories(repos);
    assert.equal(summary.totalRepos, 2);
    assert.equal(summary.totalStars, 62);
    assert.equal(summary.mostStarred[0].name, "alpha");
    assert.equal(summary.recentlyUpdated[0].name, "beta");
    assert.equal(summary.languageDistribution.length, 2);
    assert.ok(summary.recommendations.length > 0);
  });
});
