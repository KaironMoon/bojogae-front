export const DEFAULT_CUSTOMER_CATEGORIES = [
  "가족",
  "지인",
  "소개",
  "신규분배",
  "재분배",
  "개척",
  "기타",
];

export const UNSET_CATEGORY_TOKEN = "__UNSET__";

const CATEGORY_TONES = {
  가족: "rose",
  지인: "amber",
  소개: "violet",
  신규분배: "green",
  재분배: "teal",
  개척: "blue",
  기타: "slate",
};

export function categoryTone(value) {
  const cleaned = String(value || "").trim();
  if (!cleaned) return "muted";
  return CATEGORY_TONES[cleaned] || "indigo";
}

export function mergeCategoryOptions(categoriesData, currentValue = "") {
  const defaults = Array.isArray(categoriesData?.defaults) && categoriesData.defaults.length
    ? categoriesData.defaults
    : DEFAULT_CUSTOMER_CATEGORIES;
  const custom = Array.isArray(categoriesData?.custom) ? categoriesData.custom : [];
  const merged = [];
  const seen = new Set();
  for (const item of [...defaults, ...custom, currentValue]) {
    const cleaned = String(item || "").trim();
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    merged.push(cleaned);
  }
  return merged;
}
