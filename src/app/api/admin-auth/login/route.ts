import { NextRequest, NextResponse } from "next/server";
import {
  copyUpstreamHeaders,
  getBackendBaseUrl,
  setAdminAuthCookies,
  type AdminTokenPair,
} from "@/lib/auth-cookies";

export async function POST(req: NextRequest) {
  try {
    const bodyText = await req.text();
    const upstream = await fetch(
      `${getBackendBaseUrl()}/api/v1/admin/auth/login`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: bodyText,
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      },
    );

    const raw = await upstream.text();
    if (!upstream.ok) {
      return new NextResponse(raw, {
        status: upstream.status,
        headers: copyUpstreamHeaders(upstream),
      });
    }

    const parsed = JSON.parse(raw) as AdminTokenPair & { user: unknown };
    const res = NextResponse.json({ user: parsed.user }, { status: 200 });
    setAdminAuthCookies(res, parsed);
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
