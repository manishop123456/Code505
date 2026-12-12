export type Category = "ORGANIC" | "RECYCLABLE" | "NON_RECYCLABLE";

export interface Rules {
  found: boolean;
  message?: string;
  item?: string;
  category?: Category;
  bin?: string;
  prep_steps?: string[];
  do?: string[];
  dont?: string[];
  source?: string;
  needs_verification?: boolean;
  verification_notes?: string;
}

export interface Prediction {
  scan_id: string;
  fine_class: string | null;
  category: Category;
  confidence: number;
  top3: { category: Category; confidence: number }[];
  needs_clarification: boolean;
  is_dummy_model: boolean;
  model: string;
  rules: Rules | null;
}

export interface Scan {
  previewUrl: string;
  result: Prediction;
}

export interface Metrics {
  totals: Record<Category, number>;
  total_items: number;
  diversion_rate: number;
  co2_saved_kg_estimate: number;
  co2_is_estimate: boolean;
  co2_note: string;
  recent: { ts: number; item: string; category: Category }[];
}

export interface ChatMsg {
  role: "user" | "assistant";
  text: string;
  imageUrl?: string;
}
