import type { Metrics, Prediction } from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

export class ApiError extends Error {}

async function request<T>(path: string, init?: RequestInit, timeoutMs = 45000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_URL}${path}`, { ...init, signal: ctrl.signal });
    if (!res.ok) {
      let detail = "";
      try { detail = (await res.json()).detail ?? ""; } catch { /* not json */ }
      throw new ApiError(detail || `Server error (${res.status})`);
    }
    return (await res.json()) as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (e instanceof DOMException && e.name === "AbortError") throw new ApiError("The server took too long to answer. Try again.");
    throw new ApiError(`Can't reach the backend at ${API_URL}. Is it running, and are you on the same Wi-Fi?`);
  } finally {
    clearTimeout(timer);
  }
}

export function predict(file: Blob): Promise<Prediction> {
  const fd = new FormData();
  fd.append("file", file, "scan.jpg");
  return request<Prediction>("/predict", { method: "POST", body: fd });
}

export function chat(message: string, sessionId: string, scanId?: string): Promise<{ reply: string; tools_used: string[]; provider: string }> {
  return request("/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, session_id: sessionId, scan_id: scanId ?? null }),
  });
}

export function logItem(item: string, category: string) {
  return request<{ ok: boolean }>("/log", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ item, category }),
  });
}

export const getMetrics = () => request<Metrics>("/metrics");

/** Downscale a phone photo before upload (keeps /predict fast on Wi-Fi). */
export async function shrinkImage(file: Blob, maxSide = 1024): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const out = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
    return out ?? file;
  } catch {
    return file; // let the backend decide if it's a bad image
  }
}
