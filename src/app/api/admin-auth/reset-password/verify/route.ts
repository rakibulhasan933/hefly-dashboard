import { NextRequest, NextResponse } from "next/server";
import { copyUpstreamHeaders, getBackendBaseUrl } from "@/lib/auth-cookies";

export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get("token") || "";
    const upstream = await fetch(
      `${getBackendBaseUrl()}/api/v1/admin/auth/reset-password/verify?token=${encodeURIComponent(token)}`,
      {
        method: "GET",
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      },
    );

    const raw = await upstream.text();
    return new NextResponse(raw, {
      status: upstream.status,
      headers: copyUpstreamHeaders(upstream),
    });
  } catch {
    return NextResponse.json(
      { valid: false, message: "Verification failed." },
      { status: 503 },
    );
  }
}
