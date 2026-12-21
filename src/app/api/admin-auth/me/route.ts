import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_ACCESS_COOKIE,
  ADMIN_REFRESH_COOKIE,
  clearAdminAuthCookies,
  getBackendBaseUrl,
  refreshAdminTokens,
  setAdminAuthCookies,
  type AdminTokenPair,
} from "@/lib/auth-cookies";

async function fetchAdminMe(accessToken: string) {
  return fetch(`${getBackendBaseUrl()}/api/v1/admin/auth/me`, {
    method: "GET",
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
}

export async function GET(req: NextRequest) {
  const accessToken = req.cookies.get(ADMIN_ACCESS_COOKIE)?.value;
  const refreshToken = req.cookies.get(ADMIN_REFRESH_COOKIE)?.value;

  if (!accessToken && !refreshToken) {
    return NextResponse.json({ user: null }, { status: 200 });
  }

  let rotated: AdminTokenPair | null = null;
  const active = accessToken;

  try {
    if (active) {
      const meRes = await fetchAdminMe(active);
      if (meRes.ok) {
        const user = await meRes.json();
        return NextResponse.json({ user }, { status: 200 });
      }
      if (meRes.status !== 401) {
        return NextResponse.json({ user: null }, { status: 200 });
      }
    }

    if (refreshToken) {
      rotated = await refreshAdminTokens(refreshToken);
      if (rotated) {
        const retry = await fetchAdminMe(rotated.accessToken);
        if (retry.ok) {
          const user = await retry.json();
          const res = NextResponse.json({ user }, { status: 200 });
          setAdminAuthCookies(res, rotated);
          return res;
        }
      }
    }

    const res = NextResponse.json({ user: null }, { status: 200 });
    clearAdminAuthCookies(res);
    return res;
  } catch {
    return NextResponse.json({ user: null }, { status: 200 });
  }
}
