// app/api/github/publish/route.ts
import { NextResponse } from "next/server";
import { getSessionFromServer } from "@/lib/github/session";
import { checkRateLimit, getClientIp } from "@/lib/github/rate-limit";
import {
  publishDirectCommit,
  publishViaPullRequest,
  PublishOptions,
  ShaConflictError,
  GitHubApiError,
} from "@/lib/github/publisher";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`gh-publish:${ip}`, 15, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many publish requests. Please wait a minute before retrying." },
      { status: 429 }
    );
  }

  const session = await getSessionFromServer();

  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized: Please connect your GitHub account to publish." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();

    const mode = (body.mode as "commit" | "pr") || "commit";
    const owner = String(body.owner || session.user.login).trim();
    const repo = String(body.repo || session.user.login).trim();
    const branch = String(body.branch || "main").trim();
    const markdown = String(body.markdown || "").trim();
    const commitMessage = String(
      body.commitMessage || "Update GitHub profile README using PROFILE FORGE"
    ).trim();
    const prTitle = body.prTitle ? String(body.prTitle).trim() : undefined;
    const prBody = body.prBody ? String(body.prBody).trim() : undefined;
    const currentSha = body.currentSha ? String(body.currentSha).trim() : undefined;
    const assets = Array.isArray(body.assets) ? body.assets : [];

    if (!/^[a-zA-Z0-9._-]+$/.test(owner) || !/^[a-zA-Z0-9._-]+$/.test(repo)) {
      return NextResponse.json(
        { error: "Invalid destination repository owner or name." },
        { status: 400 }
      );
    }

    if (!markdown) {
      return NextResponse.json(
        { error: "Markdown content cannot be empty." },
        { status: 400 }
      );
    }

    // Validate repository ownership / push permission before publishing
    const repoCheck = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          Authorization: `Bearer ${session.accessToken}`,
          "User-Agent": "Profile-Forge-Studio/1.0",
        },
      }
    );
    if (repoCheck.status === 404) {
      return NextResponse.json(
        { error: `Repository ${owner}/${repo} was not found or is inaccessible.` },
        { status: 404 }
      );
    }
    if (repoCheck.ok) {
      const repoData = (await repoCheck.json()) as {
        permissions?: { push?: boolean };
      };
      if (repoData.permissions && repoData.permissions.push === false) {
        return NextResponse.json(
          { error: `You do not have write permission to ${owner}/${repo}.` },
          { status: 403 }
        );
      }
    }

    const publishOptions: PublishOptions = {
      mode,
      owner,
      repo,
      branch,
      markdown,
      commitMessage,
      prTitle,
      prBody,
      currentSha,
      assets,
    };

    if (mode === "pr") {
      const result = await publishViaPullRequest(session.accessToken, publishOptions);
      return NextResponse.json(result);
    } else {
      const result = await publishDirectCommit(session.accessToken, publishOptions);
      return NextResponse.json(result);
    }
  } catch (err) {
    if (err instanceof ShaConflictError) {
      return NextResponse.json(
        {
          error: "SHA Conflict: The remote README.md has been modified since it was loaded.",
          conflict: true,
          resolution: "Please inspect the remote changes and refresh before re-publishing.",
        },
        { status: 409 }
      );
    }

    if (err instanceof GitHubApiError) {
      return NextResponse.json(
        { error: err.message, status: err.status, details: err.data },
        { status: err.status }
      );
    }

    const errorMsg = err instanceof Error ? err.message : "Failed to publish README to GitHub";
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
