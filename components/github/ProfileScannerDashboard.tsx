// components/github/ProfileScannerDashboard.tsx
"use client";

import React, { useState, useCallback, useMemo } from "react";
import Image from "next/image";
import {
  Search,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  MapPin,
  Building2,
  Link as LinkIcon,
  Users,
  BookOpen,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import {
  analyzeGitHubProfile,
  type AnalyzedProfile,
} from "@/lib/github/analyzer";
import { analyzeProfileCompleteness } from "@/lib/github/profile-insights";
import { useGitHubAuth } from "@/hooks/useGitHubAuth";
import { useStore } from "@/lib/store";

export function ProfileScannerDashboard() {
  const { user, isConnected, profileRepo } = useGitHubAuth();
  const { username: storeUsername, analyzedProfile, setAnalyzedProfile, setUsername } =
    useStore();

  const [query, setQuery] = useState(user?.login || storeUsername || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scannedProfile, setScannedProfile] = useState<AnalyzedProfile | null>(
    analyzedProfile
  );

  const runScan = useCallback(
    async (targetUser?: string) => {
      const target = (targetUser ?? query).trim().replace(/^@/, "");
      if (!target) {
        setError("Enter a GitHub username to scan.");
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const result = await analyzeGitHubProfile(target);
        setScannedProfile(result);
        setAnalyzedProfile(result);
        setUsername(target);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to scan GitHub profile.");
      } finally {
        setLoading(false);
      }
    },
    [query, setAnalyzedProfile, setUsername]
  );

  const completeness = useMemo(() => {
    if (!scannedProfile) return null;
    const repos = scannedProfile.popularRepos || [];
    const hasProfileReadme =
      Boolean(
        user?.login &&
          user.login.toLowerCase() === scannedProfile.username.toLowerCase() &&
          profileRepo?.readme?.exists
      );
    return analyzeProfileCompleteness({
      login: scannedProfile.username,
      name: scannedProfile.name,
      avatarUrl: scannedProfile.avatarUrl,
      bio: scannedProfile.bio,
      location: scannedProfile.location,
      company: scannedProfile.company,
      blog: scannedProfile.website,
      twitterUsername: scannedProfile.twitterUsername,
      hasProfileReadme,
      publicReposCount: repos.length,
      reposWithDescription: repos.filter((r) => Boolean(r.description?.trim())).length,
      reposWithTopics: repos.filter((r) => r.topics.length > 0).length,
      reposWithLicense: 0,
    });
  }, [scannedProfile, user, profileRepo]);

  return (
    <div className="space-y-6">
      {/* Scanner Bar */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <Input
              placeholder="Enter any public GitHub username (e.g. torvalds, octocat)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void runScan();
              }}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>
          <div className="flex items-center gap-2">
            {isConnected && user && (
              <Button
                variant="outline"
                size="md"
                onClick={() => {
                  setQuery(user.login);
                  void runScan(user.login);
                }}
              >
                Scan @{user.login}
              </Button>
            )}
            <Button
              variant="glow"
              size="md"
              isLoading={loading}
              onClick={() => void runScan()}
              leftIcon={<RefreshCw className="w-4 h-4" />}
            >
              Scan Profile
            </Button>
          </div>
        </div>
        {error && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </Card>

      {scannedProfile && completeness && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Profile Overview */}
          <Card className="lg:col-span-4 p-5 space-y-4">
            <div className="flex items-center gap-3">
              {scannedProfile.avatarUrl && (
                <Image
                  src={scannedProfile.avatarUrl}
                  alt={scannedProfile.username}
                  width={56}
                  height={56}
                  className="rounded-full border border-slate-700"
                  unoptimized
                />
              )}
              <div className="min-w-0">
                <h3 className="text-base font-bold text-white truncate">
                  {scannedProfile.name || scannedProfile.username}
                </h3>
                <a
                  href={scannedProfile.profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-mono text-indigo-400 hover:underline inline-flex items-center gap-1"
                >
                  @{scannedProfile.username}
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {scannedProfile.bio && (
              <p className="text-xs text-slate-300 leading-relaxed">
                {scannedProfile.bio}
              </p>
            )}

            <div className="space-y-1.5 text-xs text-slate-400">
              {scannedProfile.location && (
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{scannedProfile.location}</span>
                </div>
              )}
              {scannedProfile.company && (
                <div className="flex items-center gap-2">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{scannedProfile.company}</span>
                </div>
              )}
              {scannedProfile.website && (
                <div className="flex items-center gap-2">
                  <LinkIcon className="w-3.5 h-3.5" />
                  <a
                    href={
                      scannedProfile.website.startsWith("http")
                        ? scannedProfile.website
                        : `https://${scannedProfile.website}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-400 hover:underline truncate"
                  >
                    {scannedProfile.website}
                  </a>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-800 text-center">
              <div className="p-2 rounded-lg bg-slate-950">
                <div className="text-sm font-bold text-white">
                  {scannedProfile.followers}
                </div>
                <div className="text-[10px] text-slate-500 flex items-center justify-center gap-1">
                  <Users className="w-3 h-3" /> Followers
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-950">
                <div className="text-sm font-bold text-white">
                  {scannedProfile.following}
                </div>
                <div className="text-[10px] text-slate-500">Following</div>
              </div>
              <div className="p-2 rounded-lg bg-slate-950">
                <div className="text-sm font-bold text-white">
                  {scannedProfile.publicReposCount}
                </div>
                <div className="text-[10px] text-slate-500 flex items-center justify-center gap-1">
                  <BookOpen className="w-3 h-3" /> Repos
                </div>
              </div>
            </div>
          </Card>

          {/* Completeness Breakdown */}
          <Card className="lg:col-span-8 p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white">
                  Profile Completeness Analysis
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {completeness.disclaimer}
                </p>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-500/10 border border-indigo-500/30">
                <span className="text-xl font-extrabold text-indigo-400">
                  {completeness.overallScore}
                </span>
                <span className="text-xs text-slate-400">/ 100</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {completeness.categories.map((cat) => {
                const pct = Math.round((cat.score / cat.maxScore) * 100);
                return (
                  <div
                    key={cat.id}
                    className="p-3 rounded-xl border border-slate-800 bg-slate-950/60 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200">
                        {cat.label}
                      </span>
                      <Badge
                        variant={
                          cat.status === "complete"
                            ? "emerald"
                            : cat.status === "partial"
                              ? "amber"
                              : "rose"
                        }
                        size="sm"
                      >
                        {cat.score}/{cat.maxScore}
                      </Badge>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          cat.status === "complete"
                            ? "bg-emerald-500"
                            : cat.status === "partial"
                              ? "bg-amber-500"
                              : "bg-rose-500"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-400">{cat.detail}</p>
                  </div>
                );
              })}
            </div>

            {/* Recommendations */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-slate-200">
                  Missing Information
                </h4>
                {completeness.missingInformation.length === 0 ? (
                  <p className="text-xs text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" /> No major gaps detected.
                  </p>
                ) : (
                  <ul className="space-y-1 text-xs text-slate-400">
                    {completeness.missingInformation.map((m) => (
                      <li key={m}>• {m}</li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-slate-200">
                  Actionable Recommendations
                </h4>
                {completeness.recommendations.length === 0 ? (
                  <p className="text-xs text-emerald-400">
                    Profile presentation is well-structured.
                  </p>
                ) : (
                  <ul className="space-y-1 text-xs text-slate-300">
                    {completeness.recommendations.map((rec) => (
                      <li key={rec}>→ {rec}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
