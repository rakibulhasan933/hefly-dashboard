import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_ACCESS_COOKIE,
  ADMIN_REFRESH_COOKIE,
  clearAdminAuthCookies,
  copyUpstreamHeaders,
  getBackendBaseUrl,
  refreshAdminTokens,
  setAdminAuthCookies,
  type AdminTokenPair,
} from "@/lib/auth-cookies";

export async function POST(req: NextRequest) {
  let accessToken = req.cookies.get(ADMIN_ACCESS_COOKIE)?.value;
  const refreshToken = req.cookies.get(ADMIN_REFRESH_COOKIE)?.value;
  let rotated: AdminTokenPair | null = null;

  if (!accessToken && refreshToken) {
    rotated = await refreshAdminTokens(refreshToken);
    if (rotated) accessToken = rotated.accessToken;
  }

  if (!accessToken) {
    return NextResponse.json(
      { statusCode: 401, message: "Please sign in again.", code: "UNAUTHORIZED" },
      { status: 401 },
    );
  }

  try {
    const bodyText = await req.text();
    const doFetch = (token: string) =>
      fetch(`${getBackendBaseUrl()}/api/v1/admin/auth/change-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: bodyText,
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });

    let upstream = await doFetch(accessToken);
    if (upstream.status === 401 && refreshToken && !rotated) {
      rotated = await refreshAdminTokens(refreshToken);
      if (rotated) {
        accessToken = rotated.accessToken;
        upstream = await doFetch(accessToken);
      }
    }

    const raw = await upstream.text();
    if (!upstream.ok) {
      const errRes = new NextResponse(raw, {
        status: upstream.status,
        headers: copyUpstreamHeaders(upstream),
      });
      if (upstream.status === 401) {
        clearAdminAuthCookies(errRes);
      } else if (rotated) {
        setAdminAuthCookies(errRes, rotated);
      }
      return errRes;
    }

    const parsed = JSON.parse(raw) as {
      message?: string;
      session?: AdminTokenPair;
    };
    const res = NextResponse.json(
      { message: parsed.message || "Password changed successfully." },
      { status: 200 },
    );
    if (parsed.session?.accessToken && parsed.session?.refreshToken) {
      setAdminAuthCookies(res, parsed.session);
    } else if (rotated) {
      setAdminAuthCookies(res, rotated);
    }
    return res;
  } catch {
    return NextResponse.json(
      {
        statusCode: 503,
        message: "Admin API is temporarily unavailable.",
        code: "BACKEND_UNREACHABLE",
      },
      { status: 503 },
    );
  }
}
