import type { LoginResponse, User } from "./types";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").trim().replace(/\/+$/, "");

function apiUrl(path: string): string {
  if (!API_BASE_URL || /^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export const SESSION_KEY = "lrd-session";
export const UNAUTHORIZED_EVENT = "lrd:unauthorized";

export interface StoredSession {
  token: string;
  user: User;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function loadSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed?.token || !parsed?.user?.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: StoredSession | null): void {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage may be unavailable in private modes; the in-memory session still works */
  }
}

export function getToken(): string | null {
  return loadSession()?.token ?? null;
}

function messageFromDetail(detail: unknown, fallback: string): string {
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length) {
    const first = detail[0] as { msg?: string; loc?: (string | number)[] };
    const field = first?.loc?.filter((p) => p !== "body").pop();
    if (first?.msg) {
      if (field === "reason" && /at least 10/.test(first.msg)) return "Record a clear reason (at least 10 characters).";
      if (field === "body") return "Write a comment before posting.";
      return "Please check the values you entered and try again.";
    }
  }
  return fallback;
}

interface ApiOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
  auth?: boolean;
  /** Do not emit the global unauthorized event (used for the initial me check). */
  quiet?: boolean;
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { method = "GET", body, signal, auth = true, quiet = false } = options;
  const headers: Record<string, string> = { Accept: "application/json" };
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  let response: Response;
  try {
    response = await fetch(apiUrl(path), { method, headers, body: payload, signal });
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    throw new ApiError(0, "We could not reach the server. Check your connection and try again.");
  }
  if (response.status === 401 && auth) {
    if (!quiet) window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
    let detail = "Your session has expired. Sign in again.";
    try {
      const data = await response.json();
      if (typeof data?.detail === "string") detail = data.detail;
    } catch {
      /* ignore */
    }
    throw new ApiError(401, detail);
  }
  if (!response.ok) {
    let detail: unknown;
    try {
      const data = await response.json();
      detail = data?.detail;
    } catch {
      /* ignore */
    }
    const fallback =
      response.status === 413
        ? "That file is too large. Upload a file up to 10 MB."
        : response.status >= 500
          ? "Something went wrong on our side. Please try again."
          : "That request could not be completed.";
    throw new ApiError(response.status, messageFromDetail(detail, fallback));
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** Fetch a private file with the bearer token and return an object URL (caller revokes). */
export async function fetchBlobUrl(path: string, signal?: AbortSignal): Promise<string> {
  const token = getToken();
  const response = await fetch(apiUrl(path), {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    signal,
  });
  if (response.status === 401) {
    window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
    throw new ApiError(401, "Your session has expired. Sign in again.");
  }
  if (!response.ok) throw new ApiError(response.status, "The file could not be loaded.");
  const blob = await response.blob();
  return URL.createObjectURL(blob);
}

export async function fetchText(path: string, signal?: AbortSignal): Promise<string> {
  const token = getToken();
  const response = await fetch(apiUrl(path), {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    signal,
  });
  if (response.status === 401) {
    window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
    throw new ApiError(401, "Your session has expired. Sign in again.");
  }
  if (!response.ok) throw new ApiError(response.status, "The file could not be loaded.");
  return response.text();
}

export const authApi = {
  personas: () => api<{ personas: import("./types").Persona[] }>("/api/auth/personas", { auth: false }),
  login: (userId: string) => api<LoginResponse>("/api/auth/demo-login", { method: "POST", body: { user_id: userId }, auth: false }),
  logout: () => api<{ ok: boolean }>("/api/auth/logout", { method: "POST", quiet: true }),
  me: () => api<{ user: User }>("/api/auth/me", { quiet: true }),
};
