export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface FetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown; // JSON-serialized automatically unless it's already FormData
  token?: string;
}

export async function apiFetch<T>(path: string, opts: FetchOptions = {}): Promise<T> {
  const { body, token, headers, ...rest } = opts;
  const isFormData = body instanceof FormData;

  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    credentials: "include",
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
  });

  if (res.status === 204) return undefined as T;

  const contentType = res.headers.get("content-type") ?? "";
  const data = contentType.includes("application/json") ? await res.json().catch(() => undefined) : undefined;

  if (!res.ok) {
    throw new ApiError((data as { error?: string })?.error ?? `Request failed (${res.status})`, res.status, data);
  }
  return data as T;
}

export function fileUrl(runId: string, filename: string): string {
  return `${API_URL}/api/files/${runId}/${filename}`;
}
export function exportedFileUrl(runId: string, filename: string): string {
  return `${API_URL}/api/files/${runId}/exported/${filename}`;
}
