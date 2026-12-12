export type DashboardSection =
  | 'overview'
  | 'scan'
  | 'assistant'
  | 'reports'
  | 'history'
  | 'guide'
  | 'model'
  | 'faq'
  | 'account';

export type WasteStreamCategory = 'ORGANIC' | 'RECYCLABLE' | 'NON-RECYCLABLE';

export type SwmStream = 'WET' | 'DRY' | 'SANITARY' | 'SPECIAL CARE';

export type SupportedLanguage = 'en' | 'hi' | 'mr';

export type StationRank = 'ROOKIE' | 'OPERATIVE' | 'GUARDIAN';

export interface BackendHealth {
  ok: boolean;
  is_dummy_model: boolean;
  gemini_enabled: boolean;
  explain_enabled: boolean;
  db_ok: boolean;
  model_version: string;
  confidence_threshold: number;
  nonrec_threshold: number;
  llm_provider?: string;
}

export interface PredictionScore {
  category: WasteStreamCategory;
  label: string;
  probability: number; // 0 to 100
}

export interface PredictResponse {
  scan_id: string;
  category: WasteStreamCategory;
  material_name: string | null;
  confidence: number; // 0 to 100
  top_predictions: PredictionScore[];
  explanation: string;
  disposal_guidance: string;
  prep_steps: string[];
  dos?: string[];
  donts?: string[];
  reuse_tip?: string;
  unverified_guidance?: boolean;
  bin_label?: string;
  needs_clarification: boolean;
  is_special_care?: boolean;
  rule_item?: string;
  rule_id?: string;
  verification_notes?: string;
  explain_enabled?: boolean;
  stream?: SwmStream;
  is_demo?: boolean;
  image_url?: string;
  created_at: string;
}

export interface ExplainResponse {
  scan_id: string;
  heatmap_url: string;
  width: number;
  height: number;
  highlighted_regions: string;
  is_demo?: boolean;
}

export interface FeedbackRequest {
  scan_id: string;
  correct_category: WasteStreamCategory;
}

export interface FeedbackResponse {
  ok: boolean;
  message: string;
}

export interface LogDisposalRequest {
  scan_id: string;
  category: WasteStreamCategory;
  material_name?: string | null;
  rule_id?: string | null;
}

export interface LogDisposalResponse {
  ok: boolean;
  item: string;
  category: WasteStreamCategory;
  special_care: boolean;
  metrics: DisposalMetrics;
}

export interface DisposalMetrics {
  total: number;
  counts: { organic: number; recyclable: number; non_recyclable: number };
  diversion_rate: number;
  co2_saved_kg_estimate: number;
  co2_is_estimate: boolean;
  co2_note: string;
  feedback_count: number;
  special_care_authorised_channel: number;
  plain_non_recyclable: number;
  special_care_caption: string;
  recent: { ts: number; item: string; category: WasteStreamCategory }[];
}

export interface GlobalStatisticsResponse {
  total_scans: number;
  confirmed_disposals: number;
  organic_count: number;
  recyclable_count: number;
  non_recyclable_count: number;
  special_care_count: number;
  co2_saved_estimate_kg: number;
  diversion_rate: number;
  feedback_count: number;
}

export interface ChatRequest {
  message: string;
  scan_id: string | null;
  session_id: string | null;
  lang: SupportedLanguage;
}

export interface ChatResponse {
  reply: string;
  session_id: string;
  chips: string[];
  resolved: boolean;
  final_category: WasteStreamCategory | null;
  rule: string | null;
  rule_detail: DisposalRule | null;
  provider: string;
}

export interface DashboardChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  scanId?: string | null;
  chips?: string[];
  resolved?: boolean;
  finalCategory?: WasteStreamCategory | null;
  rule?: string | null;
  ruleDetail?: DisposalRule | null;
  provider?: string;
  error?: boolean;
}

export interface HistoryItem {
  scan_id: string;
  image_url: string | null;
  item_name: string;
  category: WasteStreamCategory;
  confidence: number | null; // null if unavailable
  timestamp: string;
  needs_clarification: boolean;
  clarified: boolean;
  confirmed_disposal: boolean;
  is_special_care?: boolean;
  stream?: SwmStream;
  bin?: string;
}

export interface DisposalRule {
  id: string;
  material: string;
  stream: SwmStream;
  category: WasteStreamCategory;
  prep_steps: string[];
  dos: string[];
  donts: string[];
  bin: string;
  aliases: string[];
  source: string;
  bin_source: string;
  needs_verification: boolean;
  verification_notes: string;
}

export interface UserStationProfile {
  device_id: string;
  items_logged: number;
  streak_days: number;
  rank: StationRank;
  total_scans: number;
  organic_count: number;
  recyclable_count: number;
  non_recyclable_count: number;
  special_care_count: number;
  diversion_rate: number; // 0 to 1
  feedback_count?: number;
  co2_saved_estimate_kg?: number | null;
  co2_is_estimate?: boolean;
}

export interface ApiErrorInfo {
  status: number | 'OFFLINE';
  title: string;
  message: string;
}

export interface DashboardPreferences {
  language: SupportedLanguage;
  compactDensity: boolean;
  showConfidenceBars: boolean;
  presenterMode: boolean;
}
