export class AdminApiError extends Error {
  readonly statusCode: number;
  readonly code?: string;

  constructor(params: { statusCode: number; message: string; code?: string }) {
    super(params.message);
    this.name = "AdminApiError";
    this.statusCode = params.statusCode;
    this.code = params.code;
  }
}

async function parseError(res: Response): Promise<AdminApiError> {
  let payload: unknown = null;
  const text = await res.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }
  const obj =
    payload && typeof payload === "object"
      ? (payload as { message?: string | string[]; code?: string })
      : null;
  const rawMsg = obj?.message;
  const message = Array.isArray(rawMsg)
    ? rawMsg.join(", ")
    : rawMsg || "Request failed. Please try again.";
  return new AdminApiError({
    statusCode: res.status,
    message,
    code: obj?.code,
  });
}

export async function adminApiFetch<T>(
  adminPath: string,
  init?: RequestInit,
): Promise<T> {
  const path = adminPath.startsWith("/") ? adminPath : `/${adminPath}`;
  const isFormData =
    typeof FormData !== "undefined" && init?.body instanceof FormData;
  const headers = new Headers(init?.headers);
  if (!isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`/api/admin${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    throw await parseError(res);
  }

  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

export async function adminAuthFetch<T>(
  authPath: string,
  init?: RequestInit,
): Promise<T> {
  const path = authPath.startsWith("/") ? authPath : `/${authPath}`;
  const res = await fetch(`/api/admin-auth${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    throw await parseError(res);
  }

  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}
