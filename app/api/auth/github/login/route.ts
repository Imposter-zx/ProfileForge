// app/api/auth/github/login/route.ts
import { NextResponse } from "next/server";
import { buildGitHubAuthorizeUrl, getGitHubAuthConfig } from "@/lib/github/auth";
import { generateOAuthState } from "@/lib/github/crypto";
import { CSRF_COOKIE_NAME } from "@/lib/github/session";
import { checkRateLimit, getClientIp } from "@/lib/github/rate-limit";

function sanitizeRedirectPath(input: string | null): string {
  if (!input || !input.startsWith("/") || input.startsWith("//")) {
    return "/studio";
  }
  return input;
}

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`oauth-login:${ip}`, 20, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(request.url);
  const redirectPath = sanitizeRedirectPath(searchParams.get("redirect"));

  const config = getGitHubAuthConfig();

  if (!config.clientId) {
    return NextResponse.json(
      {
        error: "GITHUB_CLIENT_ID or GITHUB_APP_CLIENT_ID is not configured in environment variables.",
        setupGuideUrl: "/#setup-github-app",
      },
      { status: 500 }
    );
  }

  // Generate tamper-proof state
  const state = generateOAuthState();

  // Determine redirect URI (prefer explicit env var for decoupled backend deployments)
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || "localhost:3000";
  const protocol = request.headers.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
  const callbackUrl =
    process.env.GITHUB_CALLBACK_URL || `${protocol}://${host}/api/auth/github/callback`;

  const authorizeUrl = buildGitHubAuthorizeUrl({
    clientId: config.clientId,
    redirectUri: callbackUrl,
    state,
    scopes: config.scopes,
  });

  const response = NextResponse.redirect(authorizeUrl);

  // Set CSRF verification cookie (10 minutes TTL)
  const isProd = process.env.NODE_ENV === "production";
  response.cookies.set(CSRF_COOKIE_NAME, `${state}|${encodeURIComponent(redirectPath)}`, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 10 * 60, // 10 minutes
  });

  return response;
}
