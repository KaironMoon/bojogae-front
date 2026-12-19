import apiCaller from "@/services/api-caller";

export const MAX_PREVIEW_IMAGES = 20;

function promptPreviewImageUrl(promptId, revision = "", imageId = "", variant = "detailed") {
  const base = import.meta.env.VITE_API_BASE_URL || "";
  const variantParam = variant && variant !== "detailed" ? `&variant=${encodeURIComponent(variant)}` : "";
  return `${base}/api/v1/prompts/${promptId}/preview-image?revision=${encodeURIComponent(revision || "")}&image_id=${encodeURIComponent(imageId || "")}${variantParam}`;
}

function getPromptPreviewSlides(promptOption, variant = "detailed") {
  if (!promptOption) return [];
  if (variant === "simple") {
    return promptOption.simple_preview_image_available ? (promptOption.simple_preview_images || []) : [];
  }
  if (!promptOption.preview_image_available) return [];
  if (promptOption.preview_images?.length) return promptOption.preview_images;
  return [{ id: "legacy", filename: promptOption.preview_image_filename }];
}

function resolvePreviewImageExtension(contentType = "", originalFilename = "") {
  const normalizedType = String(contentType || "").toLowerCase().split(";")[0].trim();
  if (normalizedType === "image/jpeg" || normalizedType === "image/jpg") return "jpg";
  if (normalizedType === "image/webp") return "webp";
  if (normalizedType === "image/png") return "png";
  const matchedExt = String(originalFilename || "").match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
  if (matchedExt && ["png", "jpg", "jpeg", "webp"].includes(matchedExt)) {
    return matchedExt === "jpeg" ? "jpg" : matchedExt;
  }
  return "png";
}

function buildPromptPreviewFilename(title, variant, index, total, contentType = "", originalFilename = "") {
  const cleanTitle = String(title || "프롬프트")
    .replace(/[\\/:*?"<>|]/g, " ")
    .trim()
    .replace(/\s+/g, "_")
    .slice(0, 60) || "프롬프트";
  const variantLabel = variant === "simple" ? "간소화" : "상세";
  const width = Math.max(2, String(Math.max(1, total)).length);
  const pageLabel = String(index + 1).padStart(width, "0");
  const ext = resolvePreviewImageExtension(contentType, originalFilename);
  return `${cleanTitle}_${variantLabel}_${pageLabel}.${ext}`;
}

async function downloadPromptPreviewImageBlob(promptId, revision = "", imageId = "", variant = "detailed", signal) {
  const params = {
    revision: revision || "",
    image_id: imageId || "",
  };
  if (variant && variant !== "detailed") {
    params.variant = variant;
  }
  const response = await apiCaller.get(`/api/v1/prompts/${promptId}/preview-image`, params, {
    responseType: "blob",
    timeout: 60000,
    signal,
  });
  return {
    blob: response.data,
    contentType: response.headers?.["content-type"] || response.data?.type || "",
  };
}

function triggerBlobDownload(blob, filename) {
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
}

function waitWithSignal(ms, signal) {
  if (!ms || ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function downloadPromptPreviewImages(promptOption, variant = "detailed", { onProgress, signal, delayMs = 280 } = {}) {
  const slides = getPromptPreviewSlides(promptOption, variant);
  const total = slides.length;
  let downloaded = 0;
  let failed = 0;
  for (let idx = 0; idx < slides.length; idx += 1) {
    if (signal?.aborted) break;
    const slide = slides[idx];
    onProgress?.({ current: idx + 1, total });
    try {
      const { blob, contentType } = await downloadPromptPreviewImageBlob(
        promptOption.id,
        promptOption.preview_image_revision,
        slide.id,
        variant,
        signal,
      );
      if (signal?.aborted) break;
      const filename = buildPromptPreviewFilename(
        promptOption.title,
        variant,
        idx,
        total,
        contentType,
        slide.filename,
      );
      triggerBlobDownload(blob, filename);
      downloaded += 1;
      if (idx + 1 < slides.length) {
        await waitWithSignal(delayMs, signal);
      }
    } catch (error) {
      if (signal?.aborted || error?.name === "CanceledError" || error?.name === "AbortError") {
        break;
      }
      failed += 1;
    }
  }
  return { total, downloaded, failed };
}

async function uploadPromptPreviewImage(promptId, images, retainedIds = [], variant = "detailed") {
  const data = new FormData();
  images.forEach((image) => data.append("images", image));
  data.append("retained_ids", JSON.stringify(retainedIds));
  if (variant && variant !== "detailed") {
    data.append("variant", variant);
  }
  return (await apiCaller.put(`/api/v1/admin/prompts/${promptId}/preview-images`, data)).data;
}

async function deletePromptPreviewImage(promptId, variant = "detailed") {
  return (
    await apiCaller.delete(
      `/api/v1/admin/prompts/${promptId}/preview-image`,
      variant && variant !== "detailed" ? { variant } : undefined,
    )
  ).data;
}

async function getPrompts(includeDeleted = false, page = 1, pageSize = 20) {
  const response = await apiCaller.get("/api/v1/admin/prompts", {
    include_deleted: includeDeleted,
    page,
    page_size: pageSize,
  });
  return response.data;
}

async function getPrompt(promptId) {
  const response = await apiCaller.get(`/api/v1/admin/prompts/${promptId}`);
  return response.data;
}

async function createPrompt(title, body, categoryIds = [], inputSchema = [], description = "", commonPromptIds = [], maxInputFiles = 10, releaseFlags = {}, reportTemplate = null) {
  const response = await apiCaller.post("/api/v1/admin/prompts", {
    title,
    body,
    category_ids: categoryIds,
    input_schema: inputSchema,
    max_input_files: maxInputFiles,
    description: description || null,
    common_prompt_ids: commonPromptIds,
    report_template: reportTemplate,
    is_new: releaseFlags.is_new ?? false,
    is_recently_updated: releaseFlags.is_recently_updated ?? false,
    is_simple_enabled: releaseFlags.is_simple_enabled ?? true,
    is_contract_application_enabled: releaseFlags.is_contract_application_enabled ?? false,
    ...(releaseFlags.analytics_extraction_mode
      ? { analytics_extraction_mode: releaseFlags.analytics_extraction_mode }
      : {}),
    ...(Object.prototype.hasOwnProperty.call(releaseFlags, "recommendation_criteria")
      ? { recommendation_criteria: releaseFlags.recommendation_criteria || null }
      : {}),
  });
  return response.data;
}

async function updatePrompt(promptId, title, body, categoryIds = [], inputSchema = [], description = "", commonPromptIds = [], maxInputFiles = 10, releaseFlags = {}, reportTemplate = null) {
  const response = await apiCaller.put(`/api/v1/admin/prompts/${promptId}`, {
    title,
    body,
    category_ids: categoryIds,
    input_schema: inputSchema,
    max_input_files: maxInputFiles,
    description: description || null,
    common_prompt_ids: commonPromptIds,
    report_template: reportTemplate,
    is_new: releaseFlags.is_new ?? false,
    is_recently_updated: releaseFlags.is_recently_updated ?? false,
    is_simple_enabled: releaseFlags.is_simple_enabled ?? true,
    is_contract_application_enabled: releaseFlags.is_contract_application_enabled ?? false,
    ...(releaseFlags.analytics_extraction_mode
      ? { analytics_extraction_mode: releaseFlags.analytics_extraction_mode }
      : {}),
    ...(Object.prototype.hasOwnProperty.call(releaseFlags, "recommendation_criteria")
      ? { recommendation_criteria: releaseFlags.recommendation_criteria || null }
      : {}),
  });
  return response.data;
}

async function setPromptDefaultFavorite(promptId, isDefaultFavorite) {
  const response = await apiCaller.put(`/api/v1/admin/prompts/${promptId}/default-favorite`, {
    is_default_favorite: isDefaultFavorite,
  });
  return response.data;
}

async function getSimpleFeatureState() {
  const response = await apiCaller.get("/api/v1/admin/prompts/simple-feature");
  return response.data;
}

async function setSimpleFeatureState(simpleReportEnabled) {
  const response = await apiCaller.put("/api/v1/admin/prompts/simple-feature", {
    simple_report_enabled: simpleReportEnabled,
  });
  return response.data;
}

async function setPromptSimpleEnabled(promptId, isSimpleEnabled) {
  const response = await apiCaller.put(`/api/v1/admin/prompts/${promptId}/simple-enabled`, {
    is_simple_enabled: isSimpleEnabled,
  });
  return response.data;
}

async function setPromptContractApplicationEnabled(promptId, isContractApplicationEnabled) {
  const response = await apiCaller.put(`/api/v1/admin/prompts/${promptId}/contract-application-enabled`, {
    is_contract_application_enabled: isContractApplicationEnabled,
  });
  return response.data;
}

async function setPromptAnalyticsMode(promptId, analyticsExtractionMode) {
  const response = await apiCaller.put(`/api/v1/admin/prompts/${promptId}/analytics-mode`, {
    analytics_extraction_mode: analyticsExtractionMode,
  });
  return response.data;
}

async function getPromptCategories() {
  const response = await apiCaller.get("/api/v1/admin/prompt-categories");
  return response.data;
}

async function createPromptCategory(values) {
  const response = await apiCaller.post("/api/v1/admin/prompt-categories", values);
  return response.data;
}

async function updatePromptCategory(categoryId, values) {
  const response = await apiCaller.put(
    `/api/v1/admin/prompt-categories/${categoryId}`,
    values,
  );
  return response.data;
}

async function deletePromptCategory(categoryId) {
  await apiCaller.delete(`/api/v1/admin/prompt-categories/${categoryId}`);
}

async function deletePrompt(promptId) {
  await apiCaller.delete(`/api/v1/admin/prompts/${promptId}`);
}

async function recoverPrompt(promptId) {
  const response = await apiCaller.post(`/api/v1/admin/prompts/${promptId}/recover`);
  return response.data;
}

async function getPromptVersions(promptId, includeDeleted = false) {
  const response = await apiCaller.get(`/api/v1/admin/prompts/${promptId}/versions`, {
    include_deleted: includeDeleted,
  });
  return response.data;
}

async function restorePromptVersion(promptId, versionId) {
  const response = await apiCaller.post(
    `/api/v1/admin/prompts/${promptId}/versions/${versionId}/restore`,
  );
  return response.data;
}

async function deletePromptVersion(promptId, versionId) {
  await apiCaller.delete(`/api/v1/admin/prompts/${promptId}/versions/${versionId}`);
}

async function recoverPromptVersion(promptId, versionId) {
  const response = await apiCaller.post(
    `/api/v1/admin/prompts/${promptId}/versions/${versionId}/recover`,
  );
  return response.data;
}

export {
  buildPromptPreviewFilename,
  downloadPromptPreviewImageBlob,
  downloadPromptPreviewImages,
  getPromptPreviewSlides,
  promptPreviewImageUrl,
  uploadPromptPreviewImage,
  deletePromptPreviewImage,
  createPrompt,
  createPromptCategory,
  deletePrompt,
  deletePromptCategory,
  deletePromptVersion,
  getPrompt,
  getPromptCategories,
  getPrompts,
  getPromptVersions,
  getSimpleFeatureState,
  recoverPrompt,
  recoverPromptVersion,
  restorePromptVersion,
  setPromptAnalyticsMode,
  setPromptContractApplicationEnabled,
  setPromptDefaultFavorite,
  setPromptSimpleEnabled,
  setSimpleFeatureState,
  updatePrompt,
  updatePromptCategory,
};

export async function getCommonPrompts() {
  return (await apiCaller.get("/api/v1/admin/prompts/common")).data;
}

export async function saveCommonPrompt(values, id = null) {
  const url = `/api/v1/admin/prompts/common${id ? `/${id}` : ""}`;
  return (await (id ? apiCaller.put(url, values) : apiCaller.post(url, values))).data;
}

export async function deleteCommonPrompt(id) {
  await apiCaller.delete(`/api/v1/admin/prompts/common/${id}`);
}

export function commonPromptError(error) {
  return {
    common_prompt_schema_required: "공통 프롬프트 DB 설정이 필요합니다. 059_common_prompts.sql 적용 후 다시 시도해 주세요.",
    common_prompt_limit_reached: "공통 프롬프트는 최대 5개까지 만들 수 있습니다.",
    common_prompt_not_available: "사용할 수 없는 공통 프롬프트가 있습니다. 적용 목록에서 제외하고 다시 저장해 주세요.",
    common_prompt_in_use: "적용 중인 공통 프롬프트입니다. 각 프롬프트의 적용 목록에서 제외하고 저장한 뒤 삭제해 주세요.",
    common_prompt_not_found: "공통 프롬프트를 찾을 수 없습니다. 목록을 새로고침해 주세요.",
  }[error.response?.data?.detail] || "공통 프롬프트 처리에 실패했습니다. 다시 시도해 주세요.";
}

export async function publishPromptVersion(promptId, values) {
  return (await apiCaller.put(`/api/v1/admin/prompts/${promptId}/published-version`, values)).data;
}

export async function setPromptReportMapping(promptId, folder) {
  return (await apiCaller.put(`/api/v1/admin/prompts/${promptId}/report-mapping`, { report_folder: folder })).data;
}
