const BASE = (import.meta.env.VITE_API_URL as string) ?? "";

function getToken(): string | null {
  return localStorage.getItem("htb_token");
}

export function setToken(token: string) {
  localStorage.setItem("htb_token", token);
}

export function clearToken() {
  localStorage.removeItem("htb_token");
  localStorage.removeItem("htb_user");
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const url = `${BASE}${path}`;

  let res: Response;
  try {
    res = await fetch(url, { ...options, headers });
  } catch (networkErr: any) {
    const e = new Error(`Network error: Unable to reach the server at ${url}. ${networkErr.message}`) as Error & { status: number };
    e.status = 0;
    throw e;
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    const e = new Error(err.error || res.statusText) as Error & { status: number };
    e.status = res.status;
    throw e;
  }

  // Handle empty responses (e.g. 204)
  const text = await res.text();
  if (!text) return undefined as unknown as T;
  return JSON.parse(text) as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "POST", body: body !== undefined ? JSON.stringify(body) : undefined }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "PATCH", body: body !== undefined ? JSON.stringify(body) : undefined }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "PUT", body: body !== undefined ? JSON.stringify(body) : undefined }),
  /** Multipart upload; the browser sets the boundary, so no Content-Type header here. */
  upload: async <T>(path: string, form: FormData): Promise<T> => {
    const token = getToken();
    const res = await fetch(`${BASE}${path}`, { method: "POST", body: form, headers: token ? { Authorization: `Bearer ${token}` } : {} });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || res.statusText), { status: res.status });
    return data as T;
  },
  /** Downloads a file from a signed-in route and saves it under the given name. */
  download: async (path: string, filename: string) => {
    const token = getToken();
    const res = await fetch(`${BASE}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw Object.assign(new Error(err.error || "Download failed"), { status: res.status });
    }
    const url = URL.createObjectURL(await res.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
