import api from "@/services/api-caller";

export const ASSISTANT_DISCLAIMER =
  "본 답변은 보험 실무 참고용 AI 안내이며, 최종 보장 내용·면책·인수 기준은 해당 보험사의 최신 약관 및 공식 안내를 반드시 확인해 주세요.";

export function extractAssistantError(error, fallback = "요청 처리 중 오류가 발생했습니다.") {
  return error?.response?.data?.detail || error?.message || fallback;
}

async function downloadBlob(url, params, fallbackFilename) {
  const response = await api.get(url, params, { responseType: "blob", timeout: 60000 });
  const disposition = response.headers?.["content-disposition"] || "";
  const match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  const filename = match ? decodeURIComponent(match[1]) : fallbackFilename;
  const blobUrl = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(blobUrl);
}

export const assistantApi = {
  getConfig: () => api.get("/api/v1/assistant/config").then((r) => r.data),
  listConversations: (limit = 50) => api.get("/api/v1/assistant/conversations", { limit }).then((r) => r.data),
  createConversation: (title = null) =>
    api.post("/api/v1/assistant/conversations", title ? { title } : {}).then((r) => r.data),
  getConversation: (conversationId) =>
    api.get(`/api/v1/assistant/conversations/${conversationId}`).then((r) => r.data),
  renameConversation: (conversationId, title) =>
    api.patch(`/api/v1/assistant/conversations/${conversationId}`, { title }).then((r) => r.data),
  deleteConversation: (conversationId) =>
    api.delete(`/api/v1/assistant/conversations/${conversationId}`),
  sendMessage: (conversationId, content) =>
    api.post(`/api/v1/assistant/conversations/${conversationId}/messages`, { content }, { timeout: 100000 }).then((r) => r.data),

  downloadExport: (conversationId, format, messageId = null, fallbackTitle = "보조개_AI_대화") => {
    const params = { format };
    if (messageId) params.message_id = messageId;
    return downloadBlob(
      `/api/v1/assistant/conversations/${conversationId}/export`,
      params,
      `${fallbackTitle}.${format}`,
    );
  },

  listKakaoSuggestions: ({ period = "daily", category = "", q = "", region = "" } = {}) => {
    const params = { period };
    if (category && category !== "ALL") params.category = category;
    if (q && q.trim()) params.q = q.trim();
    if (region && region.trim()) params.region = region.trim();
    return api.get("/api/v1/assistant/kakao-suggestions", params, { timeout: 30000 }).then((r) => r.data);
  },
  refreshKakaoSuggestions: (period = "daily", count = 5, region = "") => {
    const payload = { period, count };
    if (region && region.trim()) payload.region = region.trim();
    return api.post("/api/v1/assistant/kakao-suggestions/refresh", payload, { timeout: 95000 }).then((r) => r.data);
  },
  generateWeeklyFromYoutube: (youtubeUrl, count = 10, period = "weekly", region = "") => {
    const payload = { youtube_url: youtubeUrl, count, period };
    if (region && region.trim()) payload.region = region.trim();
    return api
      .post(
        "/api/v1/assistant/kakao-suggestions/weekly-from-youtube",
        payload,
        { timeout: 95000 },
      )
      .then((r) => r.data);
  },
};
