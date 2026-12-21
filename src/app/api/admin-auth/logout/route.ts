import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_ACCESS_COOKIE,
  ADMIN_REFRESH_COOKIE,
  clearAdminAuthCookies,
  getBackendBaseUrl,
} from "@/lib/auth-cookies";

export async function POST(req: NextRequest) {
  const accessToken = req.cookies.get(ADMIN_ACCESS_COOKIE)?.value;
  const refreshToken = req.cookies.get(ADMIN_REFRESH_COOKIE)?.value;

  if (accessToken) {
    try {
      await fetch(`${getBackendBaseUrl()}/api/v1/admin/auth/logout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(refreshToken ? { refreshToken } : {}),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      // Always clear cookies locally
    }
  }

  const res = NextResponse.json({ ok: true }, { status: 200 });
  clearAdminAuthCookies(res);
  return res;
}
