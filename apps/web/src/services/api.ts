let csrfToken = "";
export const setCsrf = (t: string) => {
  csrfToken = t;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public requestId?: string,
  ) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  options: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown } = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const res = await fetch(`/api/v1${path}`, {
    method,
    credentials: "same-origin",
    headers: {
      ...(options.body !== undefined && { "content-type": "application/json" }),
      ...(method !== "GET" && { "x-csrf-token": csrfToken }),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  }).catch(() => {
    throw new ApiError(0, "Cannot reach the server. Check your connection.");
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // Server faults show a reference the family or teacher can quote to support (JQ-111).
    const requestId = res.headers.get("x-request-id") ?? undefined;
    const base = data?.error?.message ?? "Something went wrong";
    throw new ApiError(res.status, res.status >= 500 && requestId ? `${base} (Reference: ${requestId})` : base, requestId);
  }
  return data as T;
}

export async function uploadFile<T>(path: string, file: File): Promise<T> {
  const res = await fetch(`/api/v1${path}`, {
    method: "PUT",
    credentials: "same-origin",
    headers: { "content-type": file.type, "x-csrf-token": csrfToken },
    body: file,
  }).catch(() => {
    throw new ApiError(0, "Cannot reach the server. Check your connection.");
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error?.message ?? "Media upload failed");
  return data as T;
}
