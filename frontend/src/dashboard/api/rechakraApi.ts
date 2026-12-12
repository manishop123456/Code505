import {
  DEMO_INITIAL_HISTORY,
  DEMO_SCAN_PRESETS,
  MUMBAI_DISPOSAL_RULES,
  computeDemoProfile,
} from '../data/mumbaiRulesAndFaq';
import {
  ApiErrorInfo,
  BackendHealth,
  ChatRequest,
  ChatResponse,
  DisposalRule,
  ExplainResponse,
  FeedbackRequest,
  FeedbackResponse,
  HistoryItem,
  LogDisposalRequest,
  LogDisposalResponse,
  PredictResponse,
  UserStationProfile,
  WasteStreamCategory,
} from '../types';
import { generateDemoGradCamHeatmap } from '../utils/imageProcessor';

const DEVICE_ID_STORAGE_KEY = 'rechakra_device_uuid_v1';

/**
 * Single API configuration setting: VITE_API_URL (default http://localhost:8000).
 * Reads VITE_API_URL or Vite-prefixed VITE_VITE_API_URL if injected at build time.
 */
export const VITE_API_URL: string = (() => {
  const env = import.meta.env as Record<string, string | undefined>;
  const raw =
    env.VITE_API_URL ||
    env.VITE_VITE_API_URL ||
    'http://localhost:8000';
  return raw.replace(/\/+$/, '');
})();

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
 * Generates a random UUID once and persists it in localStorage.
 * Never regenerates per request.
 */
export function getPersistentDeviceId(): string {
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

export class RechakraApiError extends Error {
  info: ApiErrorInfo;

  constructor(info: ApiErrorInfo) {
    super(info.message);
    this.name = 'RechakraApiError';
    this.info = info;
  }
}

function mapHttpError(status: number, detail?: string): RechakraApiError {
  if (status === 413) {
    return new RechakraApiError({
      status: 413,
      title: 'Image Exceeds 8 MB',
      message:
        detail ||
        'The uploaded photograph exceeds the 8 MB limit. Please choose a smaller image or allow automatic downscaling.',
    });
  }
  if (status === 415) {
    return new RechakraApiError({
      status: 415,
      title: 'Invalid Image Format',
      message:
        detail ||
        'Unsupported image format. Please use JPEG, PNG, WebP, or iPhone HEIC.',
    });
  }
  if (status === 429) {
    return new RechakraApiError({
      status: 429,
      title: 'Rate Limit Reached',
      message:
        detail ||
        'Too many requests in a short window. Please pause briefly and try again.',
    });
  }
  return new RechakraApiError({
    status,
    title: `Server Returned ${status}`,
    message:
      detail ||
      'The backend could not complete this request. Please verify the API service.',
  });
}

async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = 7000
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const deviceId = getPersistentDeviceId();

  const headers = new Headers(init.headers || {});
  headers.set('X-Device-Id', deviceId);

  try {
    const res = await fetch(`${VITE_API_URL}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    });

    if (!res.ok) {
      let detail: string | undefined;
      try {
        const errJson = await res.json();
        detail =
          typeof errJson?.detail === 'string'
            ? errJson.detail
            : typeof errJson?.message === 'string'
              ? errJson.message
              : undefined;
      } catch {
        // ignore non-JSON body
      }
      throw mapHttpError(res.status, detail);
    }

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      return (await res.json()) as T;
    }
    return (await res.text()) as unknown as T;
  } catch (err) {
    if (err instanceof RechakraApiError) {
      throw err;
    }
    throw new RechakraApiError({
      status: 'OFFLINE',
      title: 'Connection Unavailable',
      message: `Cannot reach backend at ${VITE_API_URL}. Start the local ML server or enable DEMO MODE to preview with sample data.`,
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

export async function fetchHealth(): Promise<BackendHealth> {
  const data = await apiFetch<Partial<BackendHealth>>('/health', { method: 'GET' }, 3500);
  return {
    ok: Boolean(data.ok),
    is_dummy_model: Boolean(data.is_dummy_model),
    gemini_enabled: Boolean(data.gemini_enabled),
    explain_enabled: Boolean(data.explain_enabled),
    db_ok: Boolean(data.db_ok),
    model_version: data.model_version || 'MobileNetV3-Large',
    confidence_threshold:
      typeof data.confidence_threshold === 'number' ? data.confidence_threshold : 0.72,
    nonrec_threshold:
      typeof data.nonrec_threshold === 'number' ? data.nonrec_threshold : 0.68,
  };
}

export async function postPredict(
  file: File,
  previewUrl: string
): Promise<PredictResponse> {
  const form = new FormData();
  form.append('file', file);

  const raw = await apiFetch<Record<string, unknown>>(
    '/predict',
    {
      method: 'POST',
      body: form,
    },
    18000
  );

  const category = normalizeCategory(raw.category ?? raw.predicted_category ?? raw.label);
  const confidence = normalizePercent(raw.confidence ?? raw.score ?? 0);

  const rawTop = Array.isArray(raw.top_predictions)
    ? raw.top_predictions
    : Array.isArray(raw.top3)
      ? raw.top3
      : [];

  const top_predictions = rawTop.slice(0, 3).map((entry: Record<string, unknown>) => ({
    category: normalizeCategory(entry.category ?? entry.label),
    label: String(entry.label ?? entry.category ?? 'Unknown'),
    probability: normalizePercent(entry.probability ?? entry.confidence ?? entry.score ?? 0),
  }));

  return {
    scan_id: String(raw.scan_id ?? generateUuidV4()),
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
        : 'Visual features evaluated by the MobileNetV3-Large waste classifier.',
    disposal_guidance:
      typeof raw.disposal_guidance === 'string'
        ? raw.disposal_guidance
        : typeof raw.rule === 'string'
          ? raw.rule
          : 'Follow local SWM Rules 2026 stream segregation.',
    prep_steps: Array.isArray(raw.prep_steps)
      ? raw.prep_steps.map(String)
      : Array.isArray(raw.preparation_steps)
        ? raw.preparation_steps.map(String)
        : ['Verify the material is dry and free of cross-stream residue before disposal.'],
    needs_clarification: Boolean(raw.needs_clarification),
    clarification_prompt:
      typeof raw.clarification_prompt === 'string' ? raw.clarification_prompt : undefined,
    clarification_chips: Array.isArray(raw.clarification_chips)
      ? raw.clarification_chips.map(String)
      : undefined,
    is_special_care: Boolean(raw.is_special_care),
    explain_enabled:
      typeof raw.explain_enabled === 'boolean' ? raw.explain_enabled : undefined,
    image_url: previewUrl,
    created_at: new Date().toISOString(),
  };
}

export async function fetchExplain(scanId: string): Promise<ExplainResponse> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 12000);
  const deviceId = getPersistentDeviceId();

  try {
    const res = await fetch(`${VITE_API_URL}/explain/${encodeURIComponent(scanId)}`, {
      method: 'GET',
      headers: { 'X-Device-Id': deviceId },
      signal: controller.signal,
    });

    if (!res.ok) {
      throw mapHttpError(res.status);
    }

    const ct = res.headers.get('content-type') || '';
    if (ct.startsWith('image/')) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      return {
        scan_id: scanId,
        heatmap_url: url,
        width: 448,
        height: 448,
        highlighted_regions:
          'Warmer amber/crimson regions denote the highest MobileNetV3-Large spatial gradient activation driving this classification.',
      };
    }

    const json = (await res.json()) as Record<string, unknown>;
    const rawImage =
      typeof json.heatmap_base64 === 'string'
        ? `data:image/png;base64,${json.heatmap_base64}`
        : typeof json.heatmap_url === 'string'
          ? json.heatmap_url
          : '';
    return {
      scan_id: scanId,
      heatmap_url: rawImage,
      width: Number(json.width) || 448,
      height: Number(json.height) || 448,
      highlighted_regions:
        typeof json.explanation === 'string'
          ? json.explanation
          : 'Highlighted Grad-CAM activations indicate the primary surface textures and edges weighted by the final convolutional layer.',
    };
  } catch (err) {
    if (err instanceof RechakraApiError) throw err;
    throw new RechakraApiError({
      status: 'OFFLINE',
      title: 'Grad-CAM Unavailable',
      message: 'Could not retrieve the 448×448 attention heatmap from the backend.',
    });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function postFeedback(payload: FeedbackRequest): Promise<FeedbackResponse> {
  const raw = await apiFetch<Record<string, unknown>>('/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return {
    ok: raw.ok !== false,
    message:
      typeof raw.message === 'string'
        ? raw.message
        : 'Correction recorded for model retraining review.',
  };
}

export async function postLogDisposal(
  payload: LogDisposalRequest
): Promise<LogDisposalResponse> {
  const raw = await apiFetch<Record<string, unknown>>('/log', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return {
    ok: raw.ok !== false,
    logged_at:
      typeof raw.logged_at === 'string' ? raw.logged_at : new Date().toISOString(),
    duplicate: Boolean(raw.duplicate),
    message:
      typeof raw.message === 'string'
        ? raw.message
        : 'Disposal confirmed and logged to station telemetry.',
  };
}

export async function postChat(payload: ChatRequest): Promise<ChatResponse> {
  const raw = await apiFetch<Record<string, unknown>>(
    '/chat',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    16000
  );

  return {
    reply: typeof raw.reply === 'string' ? raw.reply : 'No response returned.',
    session_id:
      typeof raw.session_id === 'string'
        ? raw.session_id
        : payload.session_id || generateUuidV4(),
    chips: Array.isArray(raw.chips) ? raw.chips.map(String) : [],
    resolved: Boolean(raw.resolved),
    final_category: raw.final_category ? normalizeCategory(raw.final_category) : null,
    rule: typeof raw.rule === 'string' ? raw.rule : null,
    provider: typeof raw.provider === 'string' ? raw.provider : 'offline-agent',
  };
}

export async function fetchHistory(limit = 20): Promise<HistoryItem[]> {
  const raw = await apiFetch<unknown>(`/history?limit=${limit}`, { method: 'GET' });
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray((raw as Record<string, unknown>)?.items)
      ? ((raw as Record<string, unknown>).items as unknown[])
      : [];

  return list.map((entry) => {
    const r = entry as Record<string, unknown>;
    return {
      scan_id: String(r.scan_id ?? r.id ?? generateUuidV4()),
      image_url: typeof r.image_url === 'string' ? r.image_url : null,
      item_name: String(r.material_name ?? r.item_name ?? r.category ?? 'Classified Item'),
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
}

export async function fetchRules(): Promise<DisposalRule[]> {
  const raw = await apiFetch<unknown>('/rules', { method: 'GET' });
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
      id: String(r.id ?? `backend-rule-${idx}`),
      material: String(r.material ?? r.name ?? 'Material Rule'),
      stream,
      category: normalizeCategory(r.category),
      prep_steps: Array.isArray(r.prep_steps) ? r.prep_steps.map(String) : [],
      dos: Array.isArray(r.dos) ? r.dos.map(String) : [],
      donts: Array.isArray(r.donts) ? r.donts.map(String) : [],
      disposal_instructions: String(r.disposal_instructions ?? r.rule ?? ''),
      source: String(r.source ?? 'Backend Rules Inventory'),
      needs_verification: Boolean(r.needs_verification),
    };
  });
}

export async function fetchMe(): Promise<UserStationProfile> {
  const raw = await apiFetch<Record<string, unknown>>('/me', { method: 'GET' });
  const deviceId =
    typeof raw.device_id === 'string' ? raw.device_id : getPersistentDeviceId();
  const rankRaw = String(raw.rank ?? 'ROOKIE').toUpperCase();
  const rank =
    rankRaw === 'GUARDIAN' || rankRaw === 'OPERATIVE' || rankRaw === 'ROOKIE'
      ? rankRaw
      : 'ROOKIE';

  const organic = Number(raw.organic_count ?? 0);
  const recyclable = Number(raw.recyclable_count ?? 0);
  const nonRec = Number(raw.non_recyclable_count ?? 0);
  const totalScans = Number(raw.total_scans ?? organic + recyclable + nonRec);
  const diversion =
    typeof raw.diversion_rate === 'number'
      ? raw.diversion_rate > 1
        ? raw.diversion_rate / 100
        : raw.diversion_rate
      : totalScans > 0
        ? (organic + recyclable) / totalScans
        : 0;

  return {
    device_id: deviceId,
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
}

// ============================================================================
// CLEARLY MARKED DEMO MODE SIMULATORS (Only invoked when user is in DEMO MODE)
// ============================================================================

export const DEMO_HEALTH_SNAPSHOT: BackendHealth = {
  ok: true,
  is_dummy_model: true,
  gemini_enabled: false,
  explain_enabled: true,
  db_ok: false,
  model_version: 'MobileNetV3-Large (Preview Demo)',
  confidence_threshold: 0.72,
  nonrec_threshold: 0.68,
};

export function runDemoPredict(file: File, previewUrl: string): PredictResponse {
  const lower = file.name.toLowerCase();
  let template = DEMO_SCAN_PRESETS[1];
  if (lower.includes('coffee') || lower.includes('food') || lower.includes('organic') || lower.includes('peel')) {
    template = DEMO_SCAN_PRESETS[0];
  } else if (lower.includes('cup') || lower.includes('foil') || lower.includes('wrapper')) {
    template = DEMO_SCAN_PRESETS[2];
  } else if (lower.includes('pouch') || lower.includes('bag') || lower.includes('unclear') || lower.includes('ambig')) {
    template = DEMO_SCAN_PRESETS[3];
  }

  return {
    ...template,
    scan_id: `demo-${generateUuidV4().slice(0, 8)}`,
    material_name: `${file.name.replace(/\.[^.]+$/, '')} (Demo Preview)`,
    image_url: previewUrl,
    is_demo: true,
    created_at: new Date().toISOString(),
  };
}

export function runDemoExplain(scanId: string): ExplainResponse {
  return {
    scan_id: scanId,
    heatmap_url: generateDemoGradCamHeatmap(scanId),
    width: 448,
    height: 448,
    highlighted_regions:
      'DEMO GRAD-CAM PREVIEW: Highlighted warm zones illustrate how MobileNetV3-Large weighs surface texture, specular reflections, and edge seams when classifying material streams.',
    is_demo: true,
  };
}

export function runDemoChat(
  req: ChatRequest,
  activeScan: PredictResponse | null,
  diversionRate: number
): ChatResponse {
  const q = req.message.toLowerCase();
  const sessionId = req.session_id || `demo-session-${generateUuidV4().slice(0, 8)}`;

  const langPrefix =
    req.lang === 'hi'
      ? '**[हिन्दी]** '
      : req.lang === 'mr'
        ? '**[मराठी]** '
        : '';

  // Handle clarification chips when active scan needs clarification
  if (activeScan?.needs_clarification) {
    if (q.includes('shiny') || q.includes('foil') || q.includes('plastic liner') || q.includes('soiled') || q.includes('oil')) {
      return {
        reply: `${langPrefix}Thank you for confirming the inner liner. Because multi-layer foil or food-soiled pouches cannot be repulped by standard paper recyclers, this item resolves to **NON-RECYCLABLE**.`,
        session_id: sessionId,
        chips: [],
        resolved: true,
        final_category: 'NON-RECYCLABLE',
        rule: 'Keep dry and dispose in the Non-Recyclable residual stream so clean dry paper and PET remain uncontaminated.',
        provider: 'ReChakra Agent',
      };
    }
    if (q.includes('plain') || q.includes('paper inside')) {
      return {
        reply: `${langPrefix}Confirmed — uncoated dry kraft paper without plastic or foil lamination resolves to **RECYCLABLE**.`,
        session_id: sessionId,
        chips: [],
        resolved: true,
        final_category: 'RECYCLABLE',
        rule: 'Flatten dry kraft paper and place in the Dry recyclable stream.',
        provider: 'ReChakra Agent',
      };
    }
  }

  if (q.includes('doomsday')) {
    const minutes = (2 + 13 * diversionRate).toFixed(1);
    return {
      reply: `${langPrefix}The **Doomsday Clock** is a visual metaphor driven directly by your actual waste diversion rate:\n\n- Formula: \`minutesToMidnight = 2 + (13 × diversion_rate)\`\n- Range: **2.0 to 15.0 minutes** to midnight\n- Current reading: **${minutes} minutes to midnight** (at ${(diversionRate * 100).toFixed(1)}% diversion)\n\nIt is strictly a visual metaphor — not a scientific environmental prediction.`,
      session_id: sessionId,
      chips: ['Does this material need cleaning?', 'What happens after recycling?'],
      resolved: false,
      final_category: null,
      rule: null,
      provider: 'ReChakra Agent',
    };
  }

  if (q.includes('clean') || q.includes('wash') || q.includes('rinse')) {
    return {
      reply: `${langPrefix}**Yes — dry recyclables should be empty and lightly rinsed.** A quick swirl of water and air-drying prevents liquid, oil, or sugar from contaminating clean dry paper and cardboard.`,
      session_id: sessionId,
      chips: ['What happens after recycling?', 'How should I dispose of this?'],
      resolved: false,
      final_category: null,
      rule: null,
      provider: 'ReChakra Agent',
    };
  }

  if (q.includes('after recycling') || q.includes('happens')) {
    return {
      reply: `${langPrefix}Clean segregated **Dry** recyclables reach dry recovery centres where PET is flaked into rPET resin, aluminum is remelted with major energy savings, and clean kraft board is repulped. **Wet** organics go to Organic Waste Converters (OWCs) to produce soil compost.\n\n- **Reuse idea**: Sturdy glass jars and rigid PP tubs can be washed and reused for dry pantry storage before entering recycling.`,
      session_id: sessionId,
      chips: ['Explain my latest scan.', 'Does this material need cleaning?'],
      resolved: false,
      final_category: null,
      rule: null,
      provider: 'ReChakra Agent',
    };
  }

  if (q.includes('contamination')) {
    return {
      reply: `${langPrefix}Three high-impact habits cut household contamination:\n\n- **Empty & air-dry** bottles, cans, and milk pouches before putting them in Dry waste.\n- **Check inner liners** on kraft-looking snack pouches for a shiny metallic foil barrier.\n- **Isolate Special Care** items (batteries, e-waste, expired medicines) completely away from household bins.`,
      session_id: sessionId,
      chips: ['Does this material need cleaning?', 'How should I dispose of this?'],
      resolved: false,
      final_category: null,
      rule: null,
      provider: 'ReChakra Agent',
    };
  }

  if (activeScan && (q.includes('dispose') || q.includes('explain') || q.includes('why') || q.includes('this') || q.includes('scan'))) {
    if (activeScan.needs_clarification) {
      return {
        reply: `${langPrefix}Confidence on **${activeScan.material_name || 'your photograph'}** is **${activeScan.confidence}%** — **NOT SURE YET**.\n\n${activeScan.clarification_prompt || 'Please confirm the inner material surface using one of the options below:'}`,
        session_id: sessionId,
        chips: activeScan.clarification_chips || [
          'Yes — shiny foil or plastic liner inside',
          'No — plain dry paper inside and out',
          'It is soiled with food or oil',
        ],
        resolved: false,
        final_category: null,
        rule: null,
        provider: 'ReChakra Agent',
      };
    }

    return {
      reply: `${langPrefix}**Latest Scan — ${activeScan.material_name || activeScan.category}**\n\n- Classification: **${activeScan.category}** (${activeScan.confidence}% confidence)\n- Visual cues: ${activeScan.explanation}\n- Disposal guidance: ${activeScan.disposal_guidance}`,
      session_id: sessionId,
      chips: ['Does this material need cleaning?', 'What happens after recycling?'],
      resolved: false,
      final_category: null,
      rule: null,
      provider: 'ReChakra Agent',
    };
  }

  return {
    reply: `${langPrefix}I am your **ReChakra AI Sustainability Assistant**. Ask how to dispose of your scanned item, check cleaning requirements under SWM Rules 2026, or explore reuse pathways.`,
    session_id: sessionId,
    chips: [
      'How should I dispose of this?',
      'Does this material need cleaning?',
      'What happens after recycling?',
    ],
    resolved: false,
    final_category: null,
    rule: null,
    provider: 'ReChakra Agent',
  };
}

export { DEMO_INITIAL_HISTORY, DEMO_SCAN_PRESETS, MUMBAI_DISPOSAL_RULES, computeDemoProfile };
