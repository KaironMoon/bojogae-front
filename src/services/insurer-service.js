import apiCaller from "@/services/api-caller";

const DIRECTORY_CACHE_TTL_MS = 5 * 60 * 1000;
let defaultDirectoryCache = null;
let defaultDirectoryPromise = null;

export function invalidateInsurersCache() {
  defaultDirectoryCache = null;
  defaultDirectoryPromise = null;
}

export async function getInsurers(query, signal, kind = "all") {
  const normalizedQuery = String(query || "").trim();
  if (!normalizedQuery && kind === "all" && !signal) {
    const now = Date.now();
    if (defaultDirectoryCache && now - defaultDirectoryCache.fetchedAt < DIRECTORY_CACHE_TTL_MS) {
      return defaultDirectoryCache.data;
    }
    if (!defaultDirectoryPromise) {
      defaultDirectoryPromise = apiCaller
        .get("/api/v1/insurers", { q: "" })
        .then((res) => {
          defaultDirectoryCache = { fetchedAt: Date.now(), data: res.data };
          return res.data;
        })
        .finally(() => {
          defaultDirectoryPromise = null;
        });
    }
    return defaultDirectoryPromise;
  }
  return (await apiCaller.get("/api/v1/insurers", { q: query, ...(kind !== "all" ? { kind } : {}) }, { signal })).data;
}

export async function getInsurerPreferences(signal) {
  return (await apiCaller.get("/api/v1/insurers/preferences", {}, { signal })).data;
}

export async function saveInsurerPreference(insurerId, update) {
  return (await apiCaller.patch(`/api/v1/insurers/preferences/${encodeURIComponent(insurerId)}`, update)).data;
}

export async function getAdminInsurers() {
  return (await apiCaller.get("/api/v1/admin/insurers")).data;
}

export async function saveInsurer(insurer) {
  const data = (await apiCaller.put(`/api/v1/admin/insurers/${insurer.id}`, insurer)).data;
  invalidateInsurersCache();
  return data;
}

export function insurerError(error) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map(item => `${item.loc.slice(1).join(" · ")}: ${item.msg}`).join(" / ");
  return "보험사 정보를 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.";
}
