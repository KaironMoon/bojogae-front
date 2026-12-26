import { acceptsFile } from "./prompt-input-utils.js";

export const CREATION_MODE_STORAGE_KEY = "bojogae:proposal-creation-mode:v1";

export function resolveInitialCreationMode(searchParams, storedMode = null) {
  if (searchParams) {
    const hasManualParam = Boolean(
      searchParams.get?.("promptId")
      || searchParams.get?.("promptQuery")
      || searchParams.get?.("tab")
      || searchParams.get?.("pensionIntakeId"),
    );
    if (hasManualParam) return "manual";
  }
  if (storedMode === "auto" || storedMode === "manual") {
    return storedMode;
  }
  return "auto";
}

export function readStoredCreationMode(storage = null) {
  const store = storage ?? (typeof window !== "undefined" ? window.localStorage : null);
  if (!store) return null;
  try {
    const value = store.getItem(CREATION_MODE_STORAGE_KEY);
    return value === "auto" || value === "manual" ? value : null;
  } catch {
    return null;
  }
}

export function persistCreationMode(mode, storage = null) {
  if (mode !== "auto" && mode !== "manual") return;
  const store = storage ?? (typeof window !== "undefined" ? window.localStorage : null);
  if (!store) return;
  try {
    store.setItem(CREATION_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

export function formatRecommendationTier(tier) {
  switch (tier) {
    case "strong":
      return { label: "딱 맞아요", color: "success", bg: "#ECFDF5", border: "#10B981", ink: "#047857" };
    case "recommended":
      return { label: "추천", color: "primary", bg: "#EFF6FF", border: "#3B82F6", ink: "#1D4ED8" };
    case "needs_more_input":
      return { label: "자료 추가 시 추천", color: "warning", bg: "#FFFBEB", border: "#F59E0B", ink: "#B45309" };
    default:
      return { label: "후보", color: "default", bg: "#F8FAFC", border: "#CBD5E1", ink: "#475569" };
  }
}

export function formatRecommendCost(usage) {
  if (!usage || typeof usage.estimated_cost_krw !== "number") return "";
  const latencySec = usage.latency_ms ? `${(usage.latency_ms / 1000).toFixed(1)}초` : "";
  return latencySec ? `분석 ${latencySec}` : "";
}

export function areAutoRecommendFilesDirty(hasResult, analyzedSignature, currentSignature) {
  return Boolean(hasResult && analyzedSignature && analyzedSignature !== currentSignature);
}

export function resolveRecommendedCustomerSelection(
  matchResult,
  { currentCustomerId = null, customerTouched = false } = {},
) {
  const candidates = Array.isArray(matchResult?.customer_matches)
    ? matchResult.customer_matches
    : [];
  const detectedNames = Array.isArray(matchResult?.detected_customer_names)
    ? matchResult.detected_customer_names
    : [];
  const recommendedId = Number.isInteger(matchResult?.recommended_customer_id)
    ? matchResult.recommended_customer_id
    : null;
  const autoSelectedId = !customerTouched && !currentCustomerId && recommendedId
    ? recommendedId
    : null;
  return {
    autoSelectedId,
    candidates,
    detectedNames,
  };
}

export function buildHydratedPromptState(
  recommendation,
  promptOption,
  uploadedFiles = [],
  defaultSimpleSpecs = [],
) {
  const inputSchema = (promptOption?.input_schema || []).filter(
    (field) => field.label !== "진료 기록 파일에 걸린 암호",
  );
  const customInputs = inputSchema.length > 0;
  const maxTotal = Number(promptOption?.max_input_files ?? 10);
  const firstFile = uploadedFiles[0] || null;
  const suggestedTitle = firstFile ? String(firstFile.name || "").replace(/\.[^.]+$/, "") : "";

  const simpleAvailable = Boolean(promptOption?.simple_template_available);
  const reportVariant = simpleAvailable && recommendation?.recommended_variant === "simple"
    ? "simple"
    : "detailed";

  const specs = promptOption?.simple_option_specs?.length
    ? promptOption.simple_option_specs
    : defaultSimpleSpecs;
  const simpleOptions = Object.fromEntries(
    specs.map((item) => {
      const fallback = typeof item.default === "boolean" ? item.default : true;
      const preset = recommendation?.recommended_simple_options;
      const value = preset && Object.prototype.hasOwnProperty.call(preset, item.key)
        ? Boolean(preset[item.key])
        : fallback;
      return [item.key, value];
    }),
  );

  if (!customInputs) {
    return {
      customInputs: false,
      files: uploadedFiles.slice(0, maxTotal),
      fieldUploads: {},
      reportVariant,
      simpleOptions,
      suggestedTitle,
    };
  }

  const fileFields = inputSchema.filter((field) => field.type === "file");
  const fileFieldMap = new Map(fileFields.map((field) => [field.key, field]));
  const fieldUploads = {};
  const usedIndices = new Set();
  let assignedCount = 0;

  for (const mapping of recommendation?.file_mappings || []) {
    const field = fileFieldMap.get(mapping.field_key);
    if (!field) continue;
    const cap = Number(field.max_files ?? 10);
    const bucket = fieldUploads[field.key] ? [...fieldUploads[field.key]] : [];
    for (const rawIndex of mapping.file_indices || []) {
      if (usedIndices.has(rawIndex) || assignedCount >= maxTotal || bucket.length >= cap) continue;
      const file = uploadedFiles[rawIndex];
      if (!file || !acceptsFile(field, file)) continue;
      bucket.push(file);
      usedIndices.add(rawIndex);
      assignedCount += 1;
    }
    if (bucket.length) {
      fieldUploads[field.key] = bucket;
    }
  }

  // Fallback pass: place remaining unmapped files into the first compatible slot with space.
  for (let idx = 0; idx < uploadedFiles.length; idx += 1) {
    if (usedIndices.has(idx) || assignedCount >= maxTotal) continue;
    const file = uploadedFiles[idx];
    for (const field of fileFields) {
      const cap = Number(field.max_files ?? 10);
      const bucket = fieldUploads[field.key] || [];
      if (bucket.length >= cap || !acceptsFile(field, file)) continue;
      fieldUploads[field.key] = [...bucket, file];
      usedIndices.add(idx);
      assignedCount += 1;
      break;
    }
  }

  return {
    customInputs: true,
    files: [],
    fieldUploads,
    reportVariant,
    simpleOptions,
    suggestedTitle,
  };
}
