// lib/github/repo-insights.ts
/**
 * GitHub Repository Insights Analyzer.
 * Computes factual metadata statistics, language distribution, completeness
 * indicators, and actionable recommendations without fabricating activity claims.
 */

export interface DetailedGitHubRepo {
  id: number;
  name: string;
  fullName: string;
  description: string | null;
  htmlUrl: string;
  isPrivate: boolean;
  primaryLanguage: string | null;
  stars: number;
  forks: number;
  openIssues: number;
  topics: string[];
  licenseName: string | null;
  defaultBranch: string;
  updatedAt: string;
  createdAt: string;
  sizeKb: number;
  hasReadme?: boolean | null;
  canPush?: boolean;
}

export interface LanguageStat {
  language: string;
  count: number;
  percentage: number;
}

export interface RepoCompleteness {
  score: number; // 0..100
  missing: string[];
}

export interface RepositoryInsightsSummary {
  totalRepos: number;
  totalStars: number;
  totalForks: number;
  withDescriptionCount: number;
  withTopicsCount: number;
  withLicenseCount: number;
  languageDistribution: LanguageStat[];
  mostStarred: DetailedGitHubRepo[];
  recentlyUpdated: DetailedGitHubRepo[];
  missingMetadataRepos: Array<{ repo: DetailedGitHubRepo; missing: string[] }>;
  recommendations: string[];
}

export function evaluateRepoCompleteness(repo: DetailedGitHubRepo): RepoCompleteness {
  let score = 0;
  const missing: string[] = [];

  if (repo.description && repo.description.trim().length > 0) {
    score += 30;
  } else {
    missing.push("Description");
  }

  if (repo.topics && repo.topics.length > 0) {
    score += 25;
  } else {
    missing.push("Topics");
  }

  if (repo.licenseName) {
    score += 25;
  } else {
    missing.push("License");
  }

  if (repo.primaryLanguage) {
    score += 10;
  }

  if (repo.hasReadme === true) {
    score += 10;
  } else if (repo.hasReadme === false) {
    missing.push("README.md");
  }

  return { score: Math.min(100, score), missing };
}

export function analyzeRepositories(
  repos: DetailedGitHubRepo[]
): RepositoryInsightsSummary {
  const totalRepos = repos.length;
  let totalStars = 0;
  let totalForks = 0;
  let withDescriptionCount = 0;
  let withTopicsCount = 0;
  let withLicenseCount = 0;
  const langMap = new Map<string, number>();
  const missingMetadataRepos: Array<{ repo: DetailedGitHubRepo; missing: string[] }> = [];

  for (const repo of repos) {
    totalStars += repo.stars || 0;
    totalForks += repo.forks || 0;

    if (repo.description?.trim()) withDescriptionCount++;
    if (repo.topics?.length > 0) withTopicsCount++;
    if (repo.licenseName) withLicenseCount++;

    if (repo.primaryLanguage) {
      langMap.set(
        repo.primaryLanguage,
        (langMap.get(repo.primaryLanguage) ?? 0) + 1
      );
    }

    const comp = evaluateRepoCompleteness(repo);
    if (comp.missing.length > 0) {
      missingMetadataRepos.push({ repo, missing: comp.missing });
    }
  }

  const langTotal = Array.from(langMap.values()).reduce((a, b) => a + b, 0);
  const languageDistribution: LanguageStat[] = Array.from(langMap.entries())
    .map(([language, count]) => ({
      language,
      count,
      percentage: langTotal > 0 ? Math.round((count / langTotal) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const mostStarred = [...repos]
    .sort((a, b) => b.stars - a.stars)
    .slice(0, 5);

  const recentlyUpdated = [...repos]
    .sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    )
    .slice(0, 5);

  const recommendations: string[] = [];
  if (totalRepos > 0 && withDescriptionCount < totalRepos) {
    recommendations.push(
      `${totalRepos - withDescriptionCount} repositories are missing a description.`
    );
  }
  if (totalRepos > 0 && withTopicsCount < totalRepos) {
    recommendations.push(
      `${totalRepos - withTopicsCount} repositories are missing GitHub topics.`
    );
  }
  if (totalRepos > 0 && withLicenseCount < totalRepos) {
    recommendations.push(
      `${totalRepos - withLicenseCount} repositories do not declare a license.`
    );
  }

  return {
    totalRepos,
    totalStars,
    totalForks,
    withDescriptionCount,
    withTopicsCount,
    withLicenseCount,
    languageDistribution,
    mostStarred,
    recentlyUpdated,
    missingMetadataRepos: missingMetadataRepos.slice(0, 12),
    recommendations,
  };
}
