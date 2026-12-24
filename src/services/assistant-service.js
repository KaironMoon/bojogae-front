import api from "@/services/api-caller";

export const ASSISTANT_DISCLAIMER =
  "본 답변은 보험 실무 참고용 AI 안내이며, 최종 보장 내용·면책·인수 기준은 해당 보험사의 최신 약관 및 공식 안내를 반드시 확인해 주세요.";

export const ASSISTANT_DISCLAIMER_SHORT =
  "AI 실무 참고용 · 최종 기준은 원수사 약관 확인";

export const KAKAO_WEATHER_REGION_KEY = "bojogae_kakao_weather_region";

export function readSavedWeatherRegion() {
  try {
    return window.localStorage.getItem(KAKAO_WEATHER_REGION_KEY) || "";
  } catch {
    return "";
  }
}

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

function buildApiUrl(path) {
  const base = api.baseUrl || "";
  if (!base) return path;
  if (path.startsWith("/") && base.endsWith("/")) return `${base}${path.slice(1)}`;
  return `${base}${path}`;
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
  sendMessage: (conversationId, content, region = null) => {
    const resolvedRegion = region ?? readSavedWeatherRegion();
    const payload = { content };
    if (resolvedRegion && resolvedRegion.trim()) payload.region = resolvedRegion.trim();
    return api
      .post(`/api/v1/assistant/conversations/${conversationId}/messages`, payload, { timeout: 100000 })
      .then((r) => r.data);
  },

  sendMessageWithFiles: (conversationId, content, files = [], region = null) => {
    const resolvedRegion = region ?? readSavedWeatherRegion();
    const formData = new FormData();
    formData.append("content", content);
    if (resolvedRegion && resolvedRegion.trim()) {
      formData.append("region", resolvedRegion.trim());
    }
    for (const file of files) {
      formData.append("files", file);
    }
    return api
      .post(`/api/v1/assistant/conversations/${conversationId}/messages-with-files`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 120000,
      })
      .then((r) => r.data);
  },

  sendMessageStream: async (conversationId, content, { region = null, onStatus, signal } = {}) => {
    const resolvedRegion = region ?? readSavedWeatherRegion();
    const payload = { content };
    if (resolvedRegion && resolvedRegion.trim()) payload.region = resolvedRegion.trim();

    const response = await fetch(
      buildApiUrl(`/api/v1/assistant/conversations/${conversationId}/messages/stream`),
      {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify(payload),
        signal,
      },
    );

    if (!response.ok) {
      let detail = "답변 생성 중 오류가 발생했습니다.";
      try {
        const errJson = await response.json();
        detail = errJson?.detail || detail;
      } catch {
        /* ignore non-JSON error body */
      }
      const err = new Error(detail);
      err.status = response.status;
      throw err;
    }

    if (!response.body || typeof response.body.getReader !== "function") {
      return assistantApi.sendMessage(conversationId, content, resolvedRegion);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    let doneResult = null;
    let streamError = null;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const chunks = buffer.split("\n\n");
      buffer = chunks.pop() || "";

      for (const chunk of chunks) {
        const lines = chunk.split("\n");
        let eventName = "message";
        const dataLines = [];
        for (const line of lines) {
          if (line.startsWith("event:")) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            dataLines.push(line.slice(5).trim());
          }
        }
        if (!dataLines.length) continue;
        let parsed = null;
        try {
          parsed = JSON.parse(dataLines.join("\n"));
        } catch {
          continue;
        }
        if (eventName === "status") {
          onStatus?.(parsed);
        } else if (eventName === "done") {
          doneResult = parsed;
        } else if (eventName === "error") {
          const err = new Error(parsed?.detail || "답변 생성 중 오류가 발생했습니다.");
          err.status = parsed?.status || 500;
          streamError = err;
        }
      }
    }

    if (streamError) throw streamError;
    if (!doneResult) {
      throw new Error("응답 스트림이 완료되지 않았습니다. 다시 시도해 주세요.");
    }
    return doneResult;
  },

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
