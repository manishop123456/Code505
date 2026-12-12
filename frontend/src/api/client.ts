/**
 * ReChakra AI — FastAPI Integration Client
 * ----------------------------------------
 * Clean, typed API integration layer ready for direct FastAPI backend wiring.
 * Configure the single base URL in `src/api/config.ts` (or `VITE_API_BASE_URL`).
 *
 * Every request automatically includes the persistent `X-Device-Id` UUID header.
 */

import { API_BASE_URL, ENABLE_FRONTEND_FALLBACK, getDeviceId } from './config';
import {
  adapterGetDisposalRules,
  adapterGetExplainability,
  adapterGetGlobalStatistics,
  adapterGetHealth,
  adapterGetMetrics,
  adapterGetScanHistory,
  adapterGetUserProfile,
  adapterLogDisposal,
  adapterPredictImage,
  adapterSendChatMessage,
  adapterSubmitFeedback,
} from './frontendAdapter';
import {
  ApiErrorInfo,
  ChatResponse,
  DisposalRule,
  ExplainabilityResponse,
  FeedbackRequest,
  FeedbackResponse,
  GlobalStatisticsResponse,
  HealthResponse,
  LogDisposalRequest,
  LogDisposalResponse,
  MetricsResponse,
  PredictResponse,
  ScanHistoryItem,
  SupportedLanguage,
  UserProfileResponse,
  WasteStreamCategory,
} from './types';

export class ApiClientError extends Error {
  info: ApiErrorInfo;

  constructor(info: ApiErrorInfo) {
    super(info.message);
    this.name = 'ApiClientError';
    this.info = info;
  }
}

function mapHttpError(status: number, detail?: string): ApiClientError {
  if (status === 413) {
    return new ApiClientError({
      status: 413,
      title: 'Image Exceeds 8 MB',
      message:
        detail ||
        'The uploaded photograph exceeds the 8 MB upload limit. Please select a smaller image.',
    });
  }
  if (status === 415) {
    return new ApiClientError({
      status: 415,
      title: 'Invalid Image Format',
      message:
        detail ||
        'Unsupported image format. Please use JPEG, PNG, WebP, or iPhone HEIC.',
    });
  }
  if (status === 429) {
    return new ApiClientError({
      status: 429,
      title: 'Rate Limit Reached',
      message:
        detail || 'Too many requests in a short window. Please pause and try again.',
    });
  }
  return new ApiClientError({
    status,
    title: `Request Failed (${status})`,
    message: detail || 'The backend could not process this request.',
  });
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = 7000
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const headers = new Headers(init.headers || {});
  headers.set('X-Device-Id', getDeviceId());

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    });

    if (!res.ok) {
      let detail: string | undefined;
      try {
        const body = (await res.json()) as Record<string, unknown>;
        if (typeof body.detail === 'string') detail = body.detail;
        else if (typeof body.message === 'string') detail = body.message;
      } catch {
        // non-JSON error body
      }
      throw mapHttpError(res.status, detail);
    }

    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof ApiClientError) throw err;
    throw new ApiClientError({
      status: 'OFFLINE',
      title: 'Backend Unreachable',
      message: `Unable to reach FastAPI server at ${API_BASE_URL}.`,
    });
  } finally {
    window.clearTimeout(timer);
  }
}

function normalizeCategory(raw: unknown): WasteStreamCategory {
  const s = String(raw || '').toUpperCase().replace(/_/g, '-');
  if (s.includes('NON')) return 'NON-RECYCLABLE';
  if (s.includes('ORG') || s === 'WET') return 'ORGANIC';
  if (s.includes('REC') || s === 'DRY') return 'RECYCLABLE';
  return 'NON-RECYCLABLE';
}

function normalizePercent(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return num <= 1 ? Number((num * 100).toFixed(1)) : Number(num.toFixed(1));
}

// ============================================================================
// 11 TYPED FASTAPI INTEGRATION FUNCTIONS
// ============================================================================

/** 1. GET /health */
export async function getHealth(): Promise<HealthResponse> {
  try {
    const data = await requestJson<Partial<HealthResponse>>(
      '/health',
      { method: 'GET' },
      3000
    );
    return {
      ok: Boolean(data.ok),
      is_dummy_model: Boolean(data.is_dummy_model),
      gemini_enabled: Boolean(data.gemini_enabled),
      explain_enabled: Boolean(data.explain_enabled),
      db_ok: Boolean(data.db_ok),
      model_version: data.model_version || 'MobileNetV3-Large',
      confidence_threshold:
        typeof data.confidence_threshold === 'number'
          ? data.confidence_threshold
          : 0.72,
      nonrec_threshold:
        typeof data.nonrec_threshold === 'number' ? data.nonrec_threshold : 0.68,
    };
  } catch (err) {
    if (ENABLE_FRONTEND_FALLBACK) return adapterGetHealth();
    throw err;
  }
}

/** 2. POST /predict (multipart field: `file`) */
export async function predictImage(
  file: File,
  previewUrl?: string
): Promise<PredictResponse> {
  const form = new FormData();
  form.append('file', file);

  try {
    const raw = await requestJson<Record<string, unknown>>(
      '/predict',
      { method: 'POST', body: form },
      18000
    );

    const category = normalizeCategory(
      raw.category ?? raw.predicted_category ?? raw.label
    );
    const confidence = normalizePercent(raw.confidence ?? raw.score ?? 0);
    const rawTop = Array.isArray(raw.top_predictions)
      ? raw.top_predictions
      : Array.isArray(raw.top3)
        ? raw.top3
        : [];

    const top_predictions = rawTop
      .slice(0, 3)
      .map((entry: Record<string, unknown>) => ({
        category: normalizeCategory(entry.category ?? entry.label),
        label: String(entry.label ?? entry.category ?? 'Unknown'),
        probability: normalizePercent(
          entry.probability ?? entry.confidence ?? entry.score ?? 0
        ),
      }));

    return {
      scan_id: String(raw.scan_id ?? `scan-${Date.now()}`),
      category,
      material_name:
        typeof raw.material_name === 'string'
          ? raw.material_name
          : typeof raw.item_name === 'string'
            ? raw.item_name
            : null,
      confidence,
      top_predictions:
        top_predictions.length > 0
          ? top_predictions
          : [{ category, label: category, probability: confidence }],
      explanation:
        typeof raw.explanation === 'string'
          ? raw.explanation
          : 'Evaluated by the MobileNetV3-Large waste classifier.',
      disposal_guidance:
        typeof raw.disposal_guidance === 'string'
          ? raw.disposal_guidance
          : typeof raw.rule === 'string'
            ? raw.rule
            : 'Follow Mumbai SWM Rules 2026 stream segregation.',
      prep_steps: Array.isArray(raw.prep_steps)
        ? raw.prep_steps.map(String)
        : Array.isArray(raw.preparation_steps)
          ? raw.preparation_steps.map(String)
          : ['Ensure the material is clean and free of cross-stream residue.'],
      dos: Array.isArray(raw.dos) ? raw.dos.map(String) : undefined,
      donts: Array.isArray(raw.donts) ? raw.donts.map(String) : undefined,
      needs_clarification: Boolean(raw.needs_clarification),
      clarification_prompt:
        typeof raw.clarification_prompt === 'string'
          ? raw.clarification_prompt
          : undefined,
      clarification_chips: Array.isArray(raw.clarification_chips)
        ? raw.clarification_chips.map(String)
        : undefined,
      is_special_care: Boolean(raw.is_special_care),
      explain_enabled:
        typeof raw.explain_enabled === 'boolean' ? raw.explain_enabled : undefined,
      image_url: previewUrl,
      created_at: new Date().toISOString(),
    };
  } catch (err) {
    if (
      ENABLE_FRONTEND_FALLBACK &&
      (!(err instanceof ApiClientError) || err.info.status === 'OFFLINE')
    ) {
      return adapterPredictImage(file, previewUrl);
    }
    throw err;
  }
}

/** 3. POST /chat */
export async function sendChatMessage(
  message: string,
  scanId: string | null = null,
  sessionId: string | null = null,
  language: SupportedLanguage = 'en',
  contextHint?: { activeScan?: PredictResponse | null; diversionRate?: number }
): Promise<ChatResponse> {
  try {
    const raw = await requestJson<Record<string, unknown>>(
      '/chat',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          scan_id: scanId,
          session_id: sessionId,
          lang: language,
        }),
      },
      16000
    );

    return {
      reply: typeof raw.reply === 'string' ? raw.reply : '',
      session_id:
        typeof raw.session_id === 'string'
          ? raw.session_id
          : sessionId || `session-${Date.now()}`,
      chips: Array.isArray(raw.chips) ? raw.chips.map(String) : [],
      resolved: Boolean(raw.resolved),
      final_category: raw.final_category
        ? normalizeCategory(raw.final_category)
        : null,
      rule: typeof raw.rule === 'string' ? raw.rule : null,
      provider: typeof raw.provider === 'string' ? raw.provider : 'ReChakra Agent',
    };
  } catch (err) {
    if (
      ENABLE_FRONTEND_FALLBACK &&
      (!(err instanceof ApiClientError) || err.info.status === 'OFFLINE')
    ) {
      return adapterSendChatMessage(
        message,
        scanId,
        sessionId,
        language,
        contextHint?.activeScan,
        contextHint?.diversionRate
      );
    }
    throw err;
  }
}

/** 4. POST /log */
export async function logDisposal(
  data: LogDisposalRequest
): Promise<LogDisposalResponse> {
  try {
    const raw = await requestJson<Record<string, unknown>>('/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return {
      ok: raw.ok !== false,
      logged_at:
        typeof raw.logged_at === 'string'
          ? raw.logged_at
          : new Date().toISOString(),
      duplicate: Boolean(raw.duplicate),
      message:
        typeof raw.message === 'string'
          ? raw.message
          : 'Disposal confirmed and logged.',
    };
  } catch (err) {
    if (
      ENABLE_FRONTEND_FALLBACK &&
      (!(err instanceof ApiClientError) || err.info.status === 'OFFLINE')
    ) {
      return adapterLogDisposal(data);
    }
    throw err;
  }
}

/** 5. POST /feedback */
export async function submitFeedback(
  data: FeedbackRequest
): Promise<FeedbackResponse> {
  try {
    const raw = await requestJson<Record<string, unknown>>('/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return {
      ok: raw.ok !== false,
      message:
        typeof raw.message === 'string'
          ? raw.message
          : 'Correction recorded for model review.',
    };
  } catch (err) {
    if (
      ENABLE_FRONTEND_FALLBACK &&
      (!(err instanceof ApiClientError) || err.info.status === 'OFFLINE')
    ) {
      return adapterSubmitFeedback(data);
    }
    throw err;
  }
}

/** 6. GET /explain/{scan_id} */
export async function getExplainability(
  scanId: string
): Promise<ExplainabilityResponse> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(
      `${API_BASE_URL}/explain/${encodeURIComponent(scanId)}`,
      {
        method: 'GET',
        headers: { 'X-Device-Id': getDeviceId() },
        signal: controller.signal,
      }
    );

    if (!res.ok) {
      throw mapHttpError(res.status);
    }

    const ct = res.headers.get('content-type') || '';
    if (ct.startsWith('image/')) {
      const blob = await res.blob();
      return {
        scan_id: scanId,
        heatmap_url: URL.createObjectURL(blob),
        width: 448,
        height: 448,
        highlighted_regions:
          'Warmer regions highlight the highest spatial gradient activation in MobileNetV3-Large.',
      };
    }

    const json = (await res.json()) as Record<string, unknown>;
    const url =
      typeof json.heatmap_base64 === 'string'
        ? `data:image/png;base64,${json.heatmap_base64}`
        : typeof json.heatmap_url === 'string'
          ? json.heatmap_url
          : '';
    return {
      scan_id: scanId,
      heatmap_url: url,
      width: Number(json.width) || 448,
      height: Number(json.height) || 448,
      highlighted_regions:
        typeof json.explanation === 'string'
          ? json.explanation
          : 'Grad-CAM attention map highlighting decisive material features.',
    };
  } catch (err) {
    if (ENABLE_FRONTEND_FALLBACK) {
      return adapterGetExplainability(scanId);
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

/** 7. GET /metrics */
export async function getMetrics(): Promise<MetricsResponse> {
  try {
    return await requestJson<MetricsResponse>('/metrics', { method: 'GET' }, 4000);
  } catch (err) {
    if (ENABLE_FRONTEND_FALLBACK) return adapterGetMetrics();
    throw err;
  }
}

/** 8. GET /me */
export async function getUserProfile(): Promise<UserProfileResponse> {
  try {
    const raw = await requestJson<Record<string, unknown>>(
      '/me',
      { method: 'GET' },
      4000
    );
    const organic = Number(raw.organic_count ?? 0);
    const recyclable = Number(raw.recyclable_count ?? 0);
    const nonRec = Number(raw.non_recyclable_count ?? 0);
    const totalScans = Number(raw.total_scans ?? organic + recyclable + nonRec);
    const rankRaw = String(raw.rank ?? 'ROOKIE').toUpperCase();
    const rank =
      rankRaw === 'GUARDIAN' || rankRaw === 'OPERATIVE' || rankRaw === 'ROOKIE'
        ? rankRaw
        : 'ROOKIE';
    const rawRate = Number(raw.diversion_rate ?? 0);
    const diversion =
      rawRate > 1
        ? rawRate / 100
        : totalScans > 0 && !Number.isFinite(rawRate)
          ? (organic + recyclable) / totalScans
          : rawRate;

    return {
      device_id:
        typeof raw.device_id === 'string' ? raw.device_id : getDeviceId(),
      items_logged: Number(raw.items_logged ?? 0),
      streak_days: Number(raw.streak_days ?? 0),
      rank,
      total_scans: totalScans,
      organic_count: organic,
      recyclable_count: recyclable,
      non_recyclable_count: nonRec,
      special_care_count: Number(raw.special_care_count ?? 0),
      diversion_rate: Math.max(0, Math.min(1, diversion)),
      feedback_count:
        typeof raw.feedback_count === 'number' ? raw.feedback_count : undefined,
      co2_saved_estimate_kg:
        typeof raw.co2_saved_estimate_kg === 'number'
          ? raw.co2_saved_estimate_kg
          : null,
    };
  } catch (err) {
    if (ENABLE_FRONTEND_FALLBACK) return adapterGetUserProfile();
    throw err;
  }
}

/** 9. GET /history?limit=20 */
export async function getScanHistory(limit = 20): Promise<ScanHistoryItem[]> {
  try {
    const raw = await requestJson<unknown>(
      `/history?limit=${limit}`,
      { method: 'GET' },
      4000
    );
    const list = Array.isArray(raw)
      ? raw
      : Array.isArray((raw as Record<string, unknown>)?.items)
        ? ((raw as Record<string, unknown>).items as unknown[])
        : [];

    return list.map((entry) => {
      const r = entry as Record<string, unknown>;
      return {
        scan_id: String(r.scan_id ?? r.id ?? `scan-${Date.now()}`),
        image_url: typeof r.image_url === 'string' ? r.image_url : null,
        item_name: String(
          r.material_name ?? r.item_name ?? r.category ?? 'Classified Item'
        ),
        category: normalizeCategory(r.final_category ?? r.category),
        confidence:
          typeof r.confidence === 'number' ? normalizePercent(r.confidence) : null,
        timestamp:
          typeof r.timestamp === 'string'
            ? r.timestamp
            : typeof r.created_at === 'string'
              ? r.created_at
              : new Date().toISOString(),
        needs_clarification: Boolean(r.needs_clarification),
        clarified: Boolean(r.clarified ?? r.resolved),
        confirmed_disposal: Boolean(r.confirmed_disposal ?? r.logged),
        is_special_care: Boolean(r.is_special_care),
        co2_estimate_kg:
          typeof r.co2_estimate_kg === 'number' ? r.co2_estimate_kg : null,
      };
    });
  } catch (err) {
    if (ENABLE_FRONTEND_FALLBACK) return adapterGetScanHistory(limit);
    throw err;
  }
}

/** 10. GET /rules */
export async function getDisposalRules(): Promise<DisposalRule[]> {
  try {
    const raw = await requestJson<unknown>('/rules', { method: 'GET' }, 4000);
    const list = Array.isArray(raw)
      ? raw
      : Array.isArray((raw as Record<string, unknown>)?.rules)
        ? ((raw as Record<string, unknown>).rules as unknown[])
        : [];

    return list.map((entry, idx) => {
      const r = entry as Record<string, unknown>;
      const rawStream = String(r.stream ?? 'DRY').toUpperCase();
      const stream =
        rawStream === 'WET' ||
        rawStream === 'DRY' ||
        rawStream === 'SANITARY' ||
        rawStream === 'SPECIAL CARE'
          ? rawStream
          : rawStream.includes('SPECIAL')
            ? 'SPECIAL CARE'
            : 'DRY';
      return {
        id: String(r.id ?? `rule-${idx + 1}`),
        material: String(r.material ?? r.name ?? 'Material Rule'),
        stream,
        category: normalizeCategory(r.category),
        prep_steps: Array.isArray(r.prep_steps) ? r.prep_steps.map(String) : [],
        dos: Array.isArray(r.dos) ? r.dos.map(String) : [],
        donts: Array.isArray(r.donts) ? r.donts.map(String) : [],
        disposal_instructions: String(r.disposal_instructions ?? r.rule ?? ''),
        source: String(r.source ?? 'SWM Rules 2026'),
        needs_verification: Boolean(r.needs_verification),
      };
    });
  } catch (err) {
    if (ENABLE_FRONTEND_FALLBACK) return adapterGetDisposalRules();
    throw err;
  }
}

/** 11. GET /stats/global */
export async function getGlobalStatistics(): Promise<GlobalStatisticsResponse> {
  try {
    return await requestJson<GlobalStatisticsResponse>(
      '/stats/global',
      { method: 'GET' },
      4000
    );
  } catch (err) {
    if (ENABLE_FRONTEND_FALLBACK) return adapterGetGlobalStatistics();
    throw err;
  }
}

export * from './config';
export * from './types';
