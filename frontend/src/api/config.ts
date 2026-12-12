/**
 * Single centralized API configuration for Survival Station / ReChakra AI.
 *
 * Backend Integration Handoff:
 * To connect the live FastAPI backend, set VITE_API_URL in `.env`
 * (or update DEFAULT_API_BASE_URL below) to your FastAPI host URL.
 */

const env = import.meta.env as Record<string, string | undefined>;

export const DEFAULT_API_BASE_URL = 'http://localhost:8000';

export const API_BASE_URL: string = (
  env.VITE_API_URL ||
  env.VITE_API_URL ||
  DEFAULT_API_BASE_URL
).replace(/\/+$/, '');

/**
 * When true (default for standalone frontend exploration), failed network calls
 * gracefully fall back to the isolated frontend adapter (`src/api/frontendAdapter.ts`).
 * Set VITE_STRICT_BACKEND=true when testing live FastAPI endpoints exclusively.
 */
export const ENABLE_FRONTEND_FALLBACK: boolean =
  env.VITE_STRICT_BACKEND !== 'true';

const DEVICE_ID_STORAGE_KEY = 'rechakra_device_uuid_v1';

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

/**
 * Returns the persistent anonymous device UUID sent in `X-Device-Id`
 * on every FastAPI request. Generated once per browser and persisted in localStorage.
 */
export function getDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.length >= 16) {
      return existing;
    }
    const created = generateUuidV4();
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return generateUuidV4();
  }
}
