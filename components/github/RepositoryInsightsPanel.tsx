// components/github/RepositoryInsightsPanel.tsx
"use client";

import React, { useCallback, useMemo, useState } from "react";
import {
  Search,
  Star,
  GitFork,
  ExternalLink,
  AlertCircle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { apiFetch } from "@/lib/github/api-client";
import {
  analyzeRepositories,
  evaluateRepoCompleteness,
  type DetailedGitHubRepo,
} from "@/lib/github/repo-insights";
import { useGitHubAuth } from "@/hooks/useGitHubAuth";
import { useStore } from "@/lib/store";

export function RepositoryInsightsPanel() {
  const { user, isConnected } = useGitHubAuth();
  const { username: storeUsername } = useStore();

  const [targetUser, setTargetUser] = useState(user?.login || storeUsername || "");
  const [repos, setRepos] = useState<DetailedGitHubRepo[]>([]);
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [langFilter, setLangFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"updated" | "stars" | "forks" | "name">("updated");
  const [selectedRepo, setSelectedRepo] = useState<DetailedGitHubRepo | null>(null);

  const loadRepos = useCallback(
    async (pageNum = 1, overrideUser?: string) => {
      const uname = (overrideUser ?? targetUser).trim().replace(/^@/, "");
      if (!uname && !isConnected) {
        setError("Enter a GitHub username or connect your account first.");
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          page: String(pageNum),
          perPage: "30",
          ...(uname ? { username: uname } : {}),
        });
        const res = await apiFetch(`/api/github/repos?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to load repositories.");
        }
        setRepos(data.repos || []);
        setPage(pageNum);
        setHasNextPage(Boolean(data.hasNextPage));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Network error loading repositories.");
      } finally {
        setLoading(false);
      }
    },
    [targetUser, isConnected]
  );

  const summary = useMemo(() => analyzeRepositories(repos), [repos]);

  const filteredRepos = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = repos.filter((r) => {
      if (langFilter !== "all" && (r.primaryLanguage || "Other") !== langFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        (r.description || "").toLowerCase().includes(q) ||
        r.topics.some((t) => t.toLowerCase().includes(q))
      );
    });

    if (sortBy === "stars") return [...list].sort((a, b) => b.stars - a.stars);
    if (sortBy === "forks") return [...list].sort((a, b) => b.forks - a.forks);
    if (sortBy === "name") return [...list].sort((a, b) => a.name.localeCompare(b.name));
    return [...list].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }, [repos, search, langFilter, sortBy]);

  return (
    <div className="space-y-6">
      <Card className="p-5 flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <Input
            placeholder="GitHub username (e.g. imposter-zx, octocat)"
            value={targetUser}
            onChange={(e) => setTargetUser(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void loadRepos(1);
            }}
            leftIcon={<Search className="w-4 h-4" />}
          />
        </div>
        <Button
          variant="glow"
          isLoading={loading}
          onClick={() => void loadRepos(1)}
          leftIcon={<RefreshCw className="w-4 h-4" />}
        >
          Analyze Repositories
        </Button>
      </Card>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {repos.length > 0 && (
        <>
          {/* Summary Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card className="p-4 text-center">
              <div className="text-2xl font-extrabold text-white">{summary.totalRepos}</div>
              <div className="text-xs text-slate-400 mt-0.5">Loaded Repos</div>
            </Card>
            <Card className="p-4 text-center">
              <div className="text-2xl font-extrabold text-indigo-400">{summary.totalStars}</div>
              <div className="text-xs text-slate-400 mt-0.5">Total Stars</div>
            </Card>
            <Card className="p-4 text-center">
              <div className="text-2xl font-extrabold text-emerald-400">{summary.withDescriptionCount}</div>
              <div className="text-xs text-slate-400 mt-0.5">With Descriptions</div>
            </Card>
            <Card className="p-4 text-center">
              <div className="text-2xl font-extrabold text-cyan-400">{summary.withLicenseCount}</div>
              <div className="text-xs text-slate-400 mt-0.5">With License</div>
            </Card>
          </div>

          {/* Language Distribution Chart */}
          {summary.languageDistribution.length > 0 && (
            <Card className="p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">Language Distribution</h3>
              <div className="space-y-2">
                {summary.languageDistribution.map((lang) => (
                  <div key={lang.language} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-200 font-medium">{lang.language}</span>
                      <span className="text-slate-400 font-mono">
                        {lang.count} repos ({lang.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500"
                        style={{ width: `${lang.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Filter & Sort Bar */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <Input
                placeholder="Filter repositories by name, description, or topic..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>
            <div className="w-full sm:w-44">
              <Select
                aria-label="Filter language"
                value={langFilter}
                onChange={(e) => setLangFilter(e.target.value)}
                options={[
                  { value: "all", label: "All Languages" },
                  ...summary.languageDistribution.map((l) => ({
                    value: l.language,
                    label: l.language,
                  })),
                ]}
              />
            </div>
            <div className="w-full sm:w-44">
              <Select
                aria-label="Sort repositories"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as "updated" | "stars" | "forks" | "name")
                }
                options={[
                  { value: "updated", label: "Sort: Updated" },
                  { value: "stars", label: "Sort: Stars" },
                  { value: "forks", label: "Sort: Forks" },
                  { value: "name", label: "Sort: Name" },
                ]}
              />
            </div>
          </div>

          {/* Repository List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredRepos.map((repo) => {
              const comp = evaluateRepoCompleteness(repo);
              return (
                <Card
                  key={repo.id}
                  hover
                  className="p-4 flex flex-col justify-between gap-3 cursor-pointer"
                  onClick={() => setSelectedRepo(repo)}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-white truncate">
                        {repo.name}
                      </span>
                      <Badge variant={comp.score >= 80 ? "emerald" : "amber"} size="sm">
                        {comp.score}% meta
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-400 line-clamp-2">
                      {repo.description || "No description provided."}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800 text-[11px] text-slate-400">
                    <div className="flex items-center gap-3">
                      {repo.primaryLanguage && (
                        <span className="font-mono text-indigo-400">
                          {repo.primaryLanguage}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Star className="w-3 h-3" /> {repo.stars}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <GitFork className="w-3 h-3" /> {repo.forks}
                      </span>
                    </div>
                    <span className="text-slate-500">
                      {repo.isPrivate ? "Private" : "Public"}
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between pt-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1 || loading}
              onClick={() => void loadRepos(page - 1)}
              leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
            >
              Previous
            </Button>
            <span className="text-xs font-mono text-slate-400">Page {page}</span>
            <Button
              size="sm"
              variant="outline"
              disabled={!hasNextPage || loading}
              onClick={() => void loadRepos(page + 1)}
              rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
            >
              Next
            </Button>
          </div>
        </>
      )}

      {/* Repository Detail Modal */}
      <Modal
        isOpen={Boolean(selectedRepo)}
        onClose={() => setSelectedRepo(null)}
        title={selectedRepo?.fullName || "Repository Details"}
        subtitle={selectedRepo?.description || "No description"}
        maxWidth="lg"
      >
        {selectedRepo && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-500 block">Default Branch</span>
                <span className="font-mono text-slate-200">{selectedRepo.defaultBranch}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-500 block">License</span>
                <span className="text-slate-200">{selectedRepo.licenseName || "None"}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-500 block">Size</span>
                <span className="font-mono text-slate-200">{selectedRepo.sizeKb} KB</span>
              </div>
            </div>
            {selectedRepo.topics.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedRepo.topics.map((t) => (
                  <Badge key={t} variant="indigo" size="sm">
                    {t}
                  </Badge>
                ))}
              </div>
            )}
            <div className="flex justify-end">
              <a href={selectedRepo.htmlUrl} target="_blank" rel="noopener noreferrer">
                <Button size="sm" variant="glow" rightIcon={<ExternalLink className="w-3.5 h-3.5" />}>
                  Open on GitHub
                </Button>
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
