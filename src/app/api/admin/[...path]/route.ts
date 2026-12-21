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

async function proxyAdminRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const joinedPath = path.join("/");
  const targetUrl = `${getBackendBaseUrl()}/api/v1/admin/${joinedPath}${req.nextUrl.search}`;

  let accessToken = req.cookies.get(ADMIN_ACCESS_COOKIE)?.value;
  const refreshToken = req.cookies.get(ADMIN_REFRESH_COOKIE)?.value;
  let rotated: AdminTokenPair | null = null;

  if (!accessToken && refreshToken) {
    rotated = await refreshAdminTokens(refreshToken);
    if (rotated) accessToken = rotated.accessToken;
  }

  if (!accessToken) {
    return NextResponse.json(
      { statusCode: 401, message: "Please sign in as admin.", code: "UNAUTHORIZED" },
      { status: 401 },
    );
  }

  const incomingContentType = req.headers.get("content-type") || "";
  const hasBody =
    req.method !== "GET" && req.method !== "HEAD" && req.method !== "DELETE";
  const bodyBuffer = hasBody ? await req.arrayBuffer() : undefined;

  const doFetch = (token: string) => {
    const headers = new Headers();
    headers.set("Authorization", `Bearer ${token}`);
    if (incomingContentType) {
      headers.set("Content-Type", incomingContentType);
    } else if (hasBody) {
      headers.set("Content-Type", "application/json");
    }

    return fetch(targetUrl, {
      method: req.method,
      headers,
      body: bodyBuffer && bodyBuffer.byteLength > 0 ? bodyBuffer : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  };

  try {
    let upstream = await doFetch(accessToken);

    if (upstream.status === 401 && refreshToken && !rotated) {
      rotated = await refreshAdminTokens(refreshToken);
      if (rotated) {
        accessToken = rotated.accessToken;
        upstream = await doFetch(accessToken);
      }
    }

    const payload = await upstream.arrayBuffer();
    const res = new NextResponse(payload, {
      status: upstream.status,
      headers: copyUpstreamHeaders(upstream),
    });

    if (rotated) {
      setAdminAuthCookies(res, rotated);
    } else if (upstream.status === 401) {
      clearAdminAuthCookies(res);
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

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return proxyAdminRequest(req, context);
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return proxyAdminRequest(req, context);
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return proxyAdminRequest(req, context);
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return proxyAdminRequest(req, context);
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return proxyAdminRequest(req, context);
}
