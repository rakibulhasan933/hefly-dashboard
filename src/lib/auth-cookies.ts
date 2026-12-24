import type { NextResponse } from "next/server";

export const ADMIN_ACCESS_COOKIE = "hefly_admin_access";
export const ADMIN_REFRESH_COOKIE = "hefly_admin_refresh";

export interface AdminTokenPair {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
}

export function getBackendBaseUrl(): string {
  const raw =
    process.env.API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://127.0.0.1:3000";
  return raw.replace(/\/+$/, "");
}

export function setAdminAuthCookies(
  res: NextResponse,
  tokens: AdminTokenPair,
): void {
  const isProd = process.env.NODE_ENV === "production";
  res.cookies.set(ADMIN_ACCESS_COOKIE, tokens.accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: tokens.expiresInSeconds || 900,
  });
  res.cookies.set(ADMIN_REFRESH_COOKIE, tokens.refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });
}

export function clearAdminAuthCookies(res: NextResponse): void {
  const isProd = process.env.NODE_ENV === "production";
  res.cookies.set(ADMIN_ACCESS_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 0,
  });
  res.cookies.set(ADMIN_REFRESH_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 0,
  });
}

export async function refreshAdminTokens(
  refreshToken: string,
): Promise<AdminTokenPair | null> {
  try {
    const res = await fetch(
      `https://api.hefly.shop/api/v1/admin/auth/refresh`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<AdminTokenPair>;
    if (!data.accessToken || !data.refreshToken) return null;
    return {
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      expiresInSeconds: data.expiresInSeconds ?? 900,
    };
  } catch {
    return null;
  }
}

export function copyUpstreamHeaders(upstream: Response): Headers {
  const headers = new Headers();
  const contentType = upstream.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);
  const disposition = upstream.headers.get("content-disposition");
  if (disposition) headers.set("Content-Disposition", disposition);
  const retryAfter = upstream.headers.get("retry-after");
  if (retryAfter) headers.set("Retry-After", retryAfter);
  return headers;
}
