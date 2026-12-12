import type { Category } from "./types";

export const CAT: Record<Category, { label: string; color: string; soft: string }> = {
  ORGANIC: { label: "Organic", color: "#6FBF73", soft: "rgba(111,191,115,0.12)" },
  RECYCLABLE: { label: "Recyclable", color: "#4FA8D8", soft: "rgba(79,168,216,0.12)" },
  NON_RECYCLABLE: { label: "Non-recyclable", color: "#D97757", soft: "rgba(217,119,87,0.12)" },
};
export const CATEGORIES: Category[] = ["ORGANIC", "RECYCLABLE", "NON_RECYCLABLE"];
export const NEUTRAL = "#92a69a";
