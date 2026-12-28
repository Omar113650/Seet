import type { Job } from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");
const TOKEN_KEY = "seet.token";
const LEGACY_TOKEN_KEY = "egbrand.token";

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY) || localStorage.getItem(LEGACY_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.removeItem(LEGACY_TOKEN_KEY);
    } else {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(LEGACY_TOKEN_KEY);
    }
  } catch {}
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function resolveApiUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
  if (typeof window !== "undefined" && window.location.hostname === "127.0.0.1") {
    return "http://127.0.0.1:8000";
  }
  return API_URL;
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }
  let res: Response;
  const primaryUrl = resolveApiUrl();
  try {
    res = await fetch(`${primaryUrl}${path}`, { method: opts.method || (body ? "POST" : "GET"), headers, body });
  } catch {
    // 1) If localhost failed (e.g. IPv6 resolution issue on Windows), retry with 127.0.0.1
    // 2) If that also fails, fallback to Next.js internal rewrite proxy
    try {
      const fallbackUrl = primaryUrl.includes("localhost")
        ? primaryUrl.replace("localhost", "127.0.0.1")
        : "http://127.0.0.1:8000";
      res = await fetch(`${fallbackUrl}${path}`, { method: opts.method || (body ? "POST" : "GET"), headers, body });
    } catch {
      try {
        res = await fetch(path, { method: opts.method || (body ? "POST" : "GET"), headers, body });
      } catch {
        throw new ApiError(0, "مش قادرين نوصل للسيرفر. اتأكد إن الـ API شغال.");
      }
    }
  }
  if (res.status === 401 && typeof window !== "undefined" && path !== "/api/auth/login" && path !== "/api/auth/register" && path !== "/api/v1/auth/login" && path !== "/api/v1/auth/register") {
    setToken(null);
    const next = window.location.pathname && window.location.pathname !== "/login"
      ? `?next=${encodeURIComponent(window.location.pathname + window.location.search)}`
      : "";
    window.location.href = `/login${next}`;
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const detail = data?.detail;
    const msg = typeof detail === "string" ? detail : Array.isArray(detail) ? "البيانات ناقصة أو غلط" : `خطأ ${res.status}`;
    throw new ApiError(res.status, msg);
  }
  return data as T;
}

const JOB_ERRORS: Record<string, string> = {
  budget_exceeded: "الشركة وصلت لحد ميزانية الـ AI الشهرية.",
  invalid_json: "رد الـ AI رجع بشكل غير متوقع. جرّب تاني.",
  upstream_error: "مزود الـ AI مش متاح دلوقتي. جرّب تاني بعد شوية.",
  no_dna: "ولّد هوية البراند الأول.",
  no_strategy: "اعمل الاستراتيجية الأول.",
};

/** Polls a background job until it finishes. */
export async function waitJob(job: Job, onTick?: (j: Job) => void, timeoutMs = 300_000): Promise<Job> {
  const started = Date.now();
  let current = job;
  while (current.status === "queued" || current.status === "running") {
    if (Date.now() - started > timeoutMs) throw new ApiError(408, "العملية أخدت وقت أطول من المتوقع. اتأكد إن الـ worker شغال.");
    await new Promise((r) => setTimeout(r, 1500));
    current = await api<Job>(`/api/jobs/${job.id}`);
    onTick?.(current);
  }
  if (current.status === "failed") {
    const idx = current.error.indexOf(":");
    const code = idx >= 0 ? current.error.slice(0, idx) : current.error;
    const detail = idx >= 0 ? current.error.slice(idx + 1).trim() : "";
    const base = JOB_ERRORS[code] || current.error || "العملية فشلت";
    throw new ApiError(500, code === "upstream_error" && detail ? `${base} (${detail.slice(0, 120)})` : base);
  }
  return current;
}
