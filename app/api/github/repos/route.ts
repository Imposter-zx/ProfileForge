// app/api/github/repos/route.ts
import { NextResponse } from "next/server";
import { getSessionFromServer } from "@/lib/github/session";
import { checkRateLimit, getClientIp } from "@/lib/github/rate-limit";
import type { DetailedGitHubRepo } from "@/lib/github/repo-insights";

interface RawRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  private: boolean;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  topics?: string[];
  license?: { spdx_id?: string; name?: string } | null;
  default_branch: string;
  updated_at: string;
  created_at: string;
  size: number;
  permissions?: { push?: boolean };
}

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`gh-repos:${ip}`, 30, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait before retrying." },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(request.url);
  const usernameParam = searchParams.get("username")?.trim();
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const perPage = Math.max(1, Math.min(100, Number(searchParams.get("perPage") || 30)));
  const includePrivate = searchParams.get("includePrivate") === "true";

  const session = await getSessionFromServer();
  const token = session?.accessToken || process.env.GITHUB_READ_TOKEN || "";

  let apiUrl = "";
  if (includePrivate && session?.accessToken && !usernameParam) {
    apiUrl = `https://api.github.com/user/repos?affiliation=owner&sort=updated&per_page=${perPage}&page=${page}`;
  } else {
    const targetUser = usernameParam || session?.user?.login;
    if (!targetUser) {
      return NextResponse.json(
        { error: "Provide a GitHub username or connect your GitHub account." },
        { status: 400 }
      );
    }
    apiUrl = `https://api.github.com/users/${encodeURIComponent(targetUser)}/repos?sort=updated&per_page=${perPage}&page=${page}`;
  }

  try {
    const res = await fetch(apiUrl, {
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "Profile-Forge-Studio/1.0",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (res.status === 404) {
      return NextResponse.json({ error: "GitHub user not found." }, { status: 404 });
    }
    if (res.status === 403) {
      return NextResponse.json(
        { error: "GitHub API rate limit reached or access forbidden." },
        { status: 403 }
      );
    }
    if (!res.ok) {
      return NextResponse.json(
        { error: `GitHub API returned ${res.status}.` },
        { status: res.status }
      );
    }

    const rawRepos = (await res.json()) as RawRepo[];
    const repos: DetailedGitHubRepo[] = rawRepos.map((r) => ({
      id: r.id,
      name: r.name,
      fullName: r.full_name,
      description: r.description,
      htmlUrl: r.html_url,
      isPrivate: r.private,
      primaryLanguage: r.language,
      stars: r.stargazers_count,
      forks: r.forks_count,
      openIssues: r.open_issues_count,
      topics: Array.isArray(r.topics) ? r.topics : [],
      licenseName: r.license?.spdx_id || r.license?.name || null,
      defaultBranch: r.default_branch || "main",
      updatedAt: r.updated_at,
      createdAt: r.created_at,
      sizeKb: r.size || 0,
      canPush: r.permissions?.push,
    }));

    const linkHeader = res.headers.get("link") || "";
    const hasNextPage = linkHeader.includes('rel="next"');

    return NextResponse.json({
      repos,
      page,
      perPage,
      hasNextPage,
      rateLimitRemaining: res.headers.get("x-ratelimit-remaining"),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load repositories." },
      { status: 500 }
    );
  }
}
