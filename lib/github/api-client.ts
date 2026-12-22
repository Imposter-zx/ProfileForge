// lib/github/api-client.ts
/**
 * Configurable API client for ProfileForge GitHub Integration.
 * Supports same-origin Next.js API routes in local/server mode (default "")
 * and a separate backend service URL via NEXT_PUBLIC_API_BASE_URL when
 * hosted statically on GitHub Pages.
 */

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL || "";
  return configured.replace(/\/+$/, "");
}

export function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalizedPath}`;
}

export function isStaticBackendUnconfigured(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  const isPages = host.endsWith("github.io");
  return isPages && !getApiBaseUrl();
}

export async function apiFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  return fetch(buildApiUrl(path), {
    ...init,
    credentials: init.credentials ?? "include",
    headers: {
      ...(init.headers || {}),
    },
  });
}
