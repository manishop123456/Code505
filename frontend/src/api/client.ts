/**
 * Backend client. Implements docs/api.md exactly; there are no mock fallbacks.
 * Base URL: VITE_API_URL. Every request carries X-Device-Id.
 * No AI provider is ever called from the browser: Gemini (if enabled) sits behind the backend.
 */
import { API_BASE_URL, getDeviceId } from './config';
import type {
  ApiErrorInfo,
  ChatResponse,
  DisposalMetrics,
  DisposalRule,
  ExplainabilityResponse,
  FeedbackRequest,
  FeedbackResponse,
  GlobalStatisticsResponse,
  HealthResponse,
  LogDisposalRequest,
  LogDisposalResponse,
  PredictResponse,
  ScanHistoryItem,
  StationRank,
  SupportedLanguage,
  SwmStream,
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

export function isOfflineError(err: unknown): boolean {
  return err instanceof ApiClientError && err.info.status === 'OFFLINE';
}

/** A short, friendly message for any thrown error. */
export function describeError(err: unknown): string {
  if (err instanceof ApiClientError) return err.info.message;
  return 'Something went wrong. Please try again.';
}

function mapHttpError(status: number, detail?: string): ApiClientError {
  switch (status) {
    case 413:
      return new ApiClientError({
        status,
        title: 'Image too large',
        message: 'That photo is over the 8 MB limit. Please choose a smaller image.',
      });
    case 415:
      return new ApiClientError({
        status,
        title: 'Unsupported image',
        message:
          'We could not read that image. Please use a JPEG, PNG or WebP photo (HEIC from iPhones is not supported, export it as JPEG first).',
      });
    case 429:
      return new ApiClientError({
        status,
        title: 'Slow down a little',
        message: 'Too many requests in a short time. Please wait a few seconds and try again.',
      });
    default:
      return new ApiClientError({
        status,
        title: `Request failed (${status})`,
        message: detail || 'The server could not complete this request.',
      });
  }
}

function offlineError(): ApiClientError {
  return new ApiClientError({
    status: 'OFFLINE',
    title: 'Backend offline',
    message: `Cannot reach the backend at ${API_BASE_URL}. Start it with scripts/start_backend.ps1 and try again.`,
  });
}

async function rawFetch(path: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const headers = new Headers(init.headers || {});
  headers.set('X-Device-Id', getDeviceId());
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers, signal: controller.signal });
  } catch {
    throw offlineError();
  } finally {
    window.clearTimeout(timer);
  }
  if (!res.ok) {
    let detail: string | undefined;
    try {
      const body = (await res.json()) as { detail?: unknown };
      if (typeof body.detail === 'string') detail = body.detail;
    } catch {
      /* non-JSON error body */
    }
    throw mapHttpError(res.status, detail);
  }
  return res;
}

async function requestJson<T>(path: string, init: RequestInit = {}, timeoutMs = 8000): Promise<T> {
  const res = await rawFetch(path, init, timeoutMs);
  return (await res.json()) as T;
}

const jsonPost = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

// ---------------------------------------------------------------- mapping helpers

/** API uses NON_RECYCLABLE, the UI uses NON-RECYCLABLE. */
export function fromApiCategory(raw: unknown): WasteStreamCategory {
  const s = String(raw ?? '').toUpperCase().replace(/-/g, '_');
  if (s === 'ORGANIC') return 'ORGANIC';
  if (s === 'RECYCLABLE') return 'RECYCLABLE';
  return 'NON-RECYCLABLE';
}
export function toApiCategory(c: WasteStreamCategory): string {
  return c.replace('-', '_');
}

function streamFromBin(bin: string | undefined): SwmStream {
  const b = (bin || '').toLowerCase();
  if (b.includes('wet')) return 'WET';
  if (b.includes('sanitary')) return 'SANITARY';
  if (b.includes('special')) return 'SPECIAL CARE';
  return 'DRY';
}

interface ApiRule {
  id?: string;
  item?: string;
  category?: string;
  bin?: string;
  aliases?: string[];
  prep_steps?: string[];
  do?: string[];
  dont?: string[];
  source?: string;
  bin_source?: string;
  needs_verification?: boolean;
  verification_notes?: string;
}

function mapRule(r: ApiRule, idx = 0): DisposalRule {
  return {
    id: String(r.id ?? `rule-${idx}`),
    material: String(r.item ?? 'Item'),
    stream: streamFromBin(r.bin),
    category: fromApiCategory(r.category),
    bin: String(r.bin ?? ''),
    aliases: r.aliases ?? [],
    prep_steps: r.prep_steps ?? [],
    dos: r.do ?? [],
    donts: r.dont ?? [],
    source: String(r.source ?? ''),
    bin_source: String(r.bin_source ?? ''),
    needs_verification: Boolean(r.needs_verification),
    verification_notes: String(r.verification_notes ?? ''),
  };
}

// ---------------------------------------------------------------- endpoints

/** GET /health */
export async function getHealth(): Promise<HealthResponse> {
  const d = await requestJson<Record<string, unknown>>('/health', {}, 4000);
  return {
    ok: d.ok === true,
    is_dummy_model: d.is_dummy_model === true,
    gemini_enabled: d.gemini_enabled === true,
    explain_enabled: d.explain_enabled === true,
    db_ok: d.db_ok === true,
    model_version: String(d.model_version ?? ''),
    confidence_threshold: Number(d.confidence_threshold ?? 0),
    nonrec_threshold: Number(d.nonrec_threshold ?? 0),
    llm_provider: typeof d.llm_provider === 'string' ? d.llm_provider : undefined,
  };
}

/** POST /predict (multipart, field `file`) */
export async function predictImage(file: File, previewUrl?: string): Promise<PredictResponse> {
  const form = new FormData();
  form.append('file', file);
  const raw = await requestJson<Record<string, unknown>>(
    '/predict',
    { method: 'POST', body: form },
    30000
  );
  const category = fromApiCategory(raw.category);
  const confidence = Math.round(Number(raw.confidence ?? 0) * 1000) / 10;
  const top = Array.isArray(raw.top3) ? (raw.top3 as { category: string; confidence: number }[]) : [];
  const rule = raw.rules as (ApiRule & { found?: boolean }) | null;
  const found = rule && rule.found !== false ? rule : null;
  const itemName = typeof raw.item_name === 'string' ? raw.item_name : null;
  return {
    scan_id: String(raw.scan_id),
    category,
    material_name: itemName ?? found?.item ?? null,
    confidence,
    top_predictions: top.map((t) => ({
      category: fromApiCategory(t.category),
      label: fromApiCategory(t.category),
      probability: Math.round(Number(t.confidence) * 1000) / 10,
    })),
    explanation: `The model predicts ${category} with ${confidence.toFixed(1)}% confidence.`,
    disposal_guidance: found?.bin ? `Bin: ${found.bin}` : '',
    prep_steps: found?.prep_steps ?? [],
    dos: found?.do,
    donts: found?.dont,
    reuse_tip: typeof raw.reuse_idea === 'string' ? raw.reuse_idea : undefined,
    unverified_guidance: found ? Boolean(found.needs_verification) : undefined,
    verification_notes: found?.verification_notes,
    bin_label: found?.bin,
    stream: found ? streamFromBin(found.bin) : undefined,
    is_special_care: found ? (found.bin || '').toLowerCase().includes('special') : undefined,
    rule_item: found?.item,
    rule_id: found?.id,
    needs_clarification: Boolean(raw.needs_clarification),
    image_url: previewUrl,
    created_at: new Date().toISOString(),
  };
}

/** POST /chat */
export async function sendChatMessage(
  message: string,
  scanId: string | null = null,
  sessionId: string | null = null,
  language: SupportedLanguage = 'en'
): Promise<ChatResponse> {
  const raw = await requestJson<Record<string, unknown>>(
    '/chat',
    jsonPost({ message, scan_id: scanId, session_id: sessionId, lang: language }),
    30000
  );
  const rule = raw.rule as ApiRule | null | undefined;
  return {
    reply: String(raw.reply ?? ''),
    session_id: String(raw.session_id ?? sessionId ?? ''),
    chips: Array.isArray(raw.chips) ? raw.chips.map(String) : [],
    resolved: raw.resolved === true,
    final_category: raw.final_category ? fromApiCategory(raw.final_category) : null,
    rule: rule?.item ?? null,
    rule_detail: rule ? mapRule(rule) : null,
    provider: String(raw.provider ?? 'offline'),
  };
}

/** POST /log */
export async function logDisposal(data: LogDisposalRequest): Promise<LogDisposalResponse> {
  const raw = await requestJson<Record<string, unknown>>(
    '/log',
    jsonPost({
      scan_id: data.scan_id,
      category: toApiCategory(data.category),
      item_name: data.material_name ?? null,
      rule_id: data.rule_id ?? null,
    })
  );
  return {
    ok: raw.ok === true,
    item: String(raw.item ?? ''),
    category: fromApiCategory(raw.category),
    special_care: raw.special_care === true,
    metrics: mapMetrics(raw.metrics as Record<string, unknown>),
  };
}

/** POST /feedback */
export async function submitFeedback(data: FeedbackRequest): Promise<FeedbackResponse> {
  const raw = await requestJson<{ ok?: boolean; feedback_count?: number }>(
    '/feedback',
    jsonPost({ scan_id: data.scan_id, correct_category: toApiCategory(data.correct_category) })
  );
  return {
    ok: raw.ok === true,
    message: `Thanks, correction saved (${raw.feedback_count ?? 0} received so far).`,
  };
}

/** GET /explain/{scan_id}: returns a PNG, exposed as an object URL. */
export async function getExplainability(scanId: string): Promise<ExplainabilityResponse> {
  const res = await rawFetch(`/explain/${encodeURIComponent(scanId)}`, {}, 30000);
  const blob = await res.blob();
  return {
    scan_id: scanId,
    heatmap_url: URL.createObjectURL(blob),
    width: 448,
    height: 448,
    highlighted_regions: 'Red areas raised the predicted class score the most (Grad-CAM).',
  };
}

function mapMetrics(m: Record<string, unknown>): DisposalMetrics {
  const counts = (m?.counts ?? {}) as Record<string, number>;
  const recent = Array.isArray(m?.recent) ? (m.recent as { ts: number; item: string; category: string }[]) : [];
  return {
    total: Number(m?.total ?? 0),
    counts: {
      organic: Number(counts.organic ?? 0),
      recyclable: Number(counts.recyclable ?? 0),
      non_recyclable: Number(counts.non_recyclable ?? 0),
    },
    diversion_rate: Number(m?.diversion_rate ?? 0),
    co2_saved_kg_estimate: Number(m?.co2_saved_kg_estimate ?? m?.co2_saved_kg ?? 0),
    co2_is_estimate: true,
    co2_note: String(m?.co2_note ?? ''),
    feedback_count: Number(m?.feedback_count ?? 0),
    special_care_authorised_channel: Number(m?.special_care_authorised_channel ?? 0),
    plain_non_recyclable: Number(m?.plain_non_recyclable ?? 0),
    special_care_caption: String(m?.special_care_caption ?? ''),
    recent: recent.map((r) => ({ ts: r.ts, item: r.item, category: fromApiCategory(r.category) })),
  };
}

/** GET /metrics?scope=me|global (disposal impact numbers, not model accuracy) */
export async function getMetrics(scope: 'me' | 'global' = 'global'): Promise<DisposalMetrics> {
  return mapMetrics(await requestJson<Record<string, unknown>>(`/metrics?scope=${scope}`));
}

/** GET /me + GET /metrics?scope=me combined into one profile */
export async function getUserProfile(): Promise<UserProfileResponse> {
  const [me, mine] = await Promise.all([
    requestJson<Record<string, unknown>>('/me'),
    getMetrics('me'),
  ]);
  const rank = String(me.rank ?? 'ROOKIE').toUpperCase();
  return {
    device_id: String(me.device_id ?? getDeviceId()),
    items_logged: Number(me.items_logged ?? 0),
    streak_days: Number(me.streak_days ?? 0),
    rank: (['ROOKIE', 'OPERATIVE', 'GUARDIAN'].includes(rank) ? rank : 'ROOKIE') as StationRank,
    total_scans: mine.total,
    organic_count: mine.counts.organic,
    recyclable_count: mine.counts.recyclable,
    non_recyclable_count: mine.plain_non_recyclable,
    special_care_count: mine.special_care_authorised_channel,
    diversion_rate: mine.diversion_rate,
    feedback_count: mine.feedback_count,
    co2_saved_estimate_kg: mine.co2_saved_kg_estimate,
    co2_is_estimate: true,
  };
}

/** GET /history?limit=20 */
export async function getScanHistory(limit = 20): Promise<ScanHistoryItem[]> {
  const raw = await requestJson<{
    scans?: Record<string, unknown>[];
    disposals?: Record<string, unknown>[];
  }>(`/history?limit=${limit}`);
  const disposals = raw.disposals ?? [];
  const logged = new Map<string, Record<string, unknown>>();
  for (const d of disposals) if (typeof d.scan_id === 'string') logged.set(d.scan_id, d);
  return (raw.scans ?? []).map((s) => {
    const disposal = logged.get(String(s.scan_id));
    const category = fromApiCategory(s.resolved_category ?? s.category);
    const binName = typeof disposal?.bin === 'string' ? disposal.bin : undefined;
    return {
      scan_id: String(s.scan_id),
      image_url: null,
      item_name: String(disposal?.item_name ?? s.item_name ?? category),
      category,
      confidence: typeof s.confidence === 'number' ? Math.round(s.confidence * 1000) / 10 : null,
      timestamp: String(s.created_at ?? ''),
      needs_clarification: s.needs_clarification === true,
      clarified: Boolean(s.resolved_category),
      confirmed_disposal: Boolean(disposal),
      is_special_care: disposal?.special_care === true,
      stream: binName ? streamFromBin(binName) : undefined,
      bin: binName,
    };
  });
}

/** GET /rules (full list) */
export async function getDisposalRules(): Promise<DisposalRule[]> {
  const raw = await requestJson<{ rules?: ApiRule[] }>('/rules');
  return (raw.rules ?? []).map(mapRule);
}

/** GET /stats/global */
export async function getGlobalStatistics(): Promise<GlobalStatisticsResponse> {
  const [raw, gm] = await Promise.all([
    requestJson<Record<string, unknown>>('/stats/global'),
    getMetrics('global'),
  ]);
  const c = (raw.counts ?? {}) as Record<string, number>;
  return {
    total_scans: Number(raw.total_scans ?? 0),
    confirmed_disposals: Number(raw.total_disposals ?? 0),
    organic_count: Number(c.organic ?? 0),
    recyclable_count: Number(c.recyclable ?? 0),
    non_recyclable_count: gm.plain_non_recyclable,
    special_care_count: gm.special_care_authorised_channel,
    co2_saved_estimate_kg: gm.co2_saved_kg_estimate,
    diversion_rate: Number(raw.diversion_rate ?? 0),
    feedback_count: Number(raw.feedback_count ?? 0),
  };
}

export { getDeviceId, API_BASE_URL };
export * from './types';

export interface RuleLookup {
  found: boolean;
  item?: string;
  category?: WasteStreamCategory;
  bin?: string;
  needs_verification?: boolean;
}

/** GET /rules?item=... (single lookup; used by the landing page item cards) */
export async function lookupRule(item: string): Promise<RuleLookup> {
  const r = await requestJson<Record<string, unknown>>(`/rules?item=${encodeURIComponent(item)}`, {}, 5000);
  if (r.found !== true) return { found: false };
  return {
    found: true,
    item: String(r.item ?? ''),
    category: fromApiCategory(r.category),
    bin: String(r.bin ?? ''),
    needs_verification: Boolean(r.needs_verification),
  };
}
