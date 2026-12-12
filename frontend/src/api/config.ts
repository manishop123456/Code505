/**
 * Single API configuration. Base URL comes from VITE_API_URL
 * (default http://localhost:8000). See docs/api.md in the repo root.
 */
const env = import.meta.env as Record<string, string | undefined>;

export const API_BASE_URL: string = (
  env.VITE_API_URL || 'http://localhost:8000'
).replace(/\/+$/, '');

const DEVICE_ID_STORAGE_KEY = 'code505_device_id_v1';

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

let memoryId: string | null = null;

/**
 * Anonymous device UUID sent as `X-Device-Id` on every request.
 * Persisted in localStorage; falls back to an in-memory id if storage is blocked.
 */
export function getDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && /^[A-Za-z0-9_.:-]{8,64}$/.test(existing)) return existing;
    const created = generateUuidV4();
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    return created;
  } catch {
    if (!memoryId) memoryId = generateUuidV4();
    return memoryId;
  }
}
