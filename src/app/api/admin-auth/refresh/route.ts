import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_REFRESH_COOKIE,
  clearAdminAuthCookies,
  refreshAdminTokens,
  setAdminAuthCookies,
} from "@/lib/auth-cookies";

export async function POST(req: NextRequest) {
  const refreshToken = req.cookies.get(ADMIN_REFRESH_COOKIE)?.value;
  if (!refreshToken) {
    const res = NextResponse.json(
      { statusCode: 401, message: "Session expired" },
      { status: 401 },
    );
    clearAdminAuthCookies(res);
    return res;
  }

  const rotated = await refreshAdminTokens(refreshToken);
  if (!rotated) {
    const res = NextResponse.json(
      { statusCode: 401, message: "Session expired" },
      { status: 401 },
    );
    clearAdminAuthCookies(res);
    return res;
  }

  const res = NextResponse.json({ ok: true }, { status: 200 });
  setAdminAuthCookies(res, rotated);
  return res;
}
