import api from "@/services/api-caller";

const BASE = "/api/v1/talk/design-managers";

export async function getTalkDesignManagers(options) {
  let signal;
  let customerId;
  if (options && typeof options === "object" && "aborted" in options) {
    signal = options;
  } else if (options && typeof options === "object") {
    ({ signal, customerId } = options);
  }
  const params = customerId ? { customer_id: customerId } : {};
  const res = await api.get(BASE, params, signal ? { signal } : undefined);
  return res.data;
}

export async function saveTalkDesignManagers(insurerId, managers) {
  const res = await api.put(
    `${BASE}/${encodeURIComponent(insurerId)}`,
    { managers: Array.isArray(managers) ? managers : [] },
  );
  return res.data;
}

export async function deleteTalkDesignManagers(insurerId) {
  const res = await api.delete(`${BASE}/${encodeURIComponent(insurerId)}`);
  return res.data;
}

export function talkDesignManagersError(error, fallback = "설계 매니저 설정을 처리하지 못했습니다.") {
  const detail = error?.response?.data?.detail;
  if (detail === "insurer_not_found") {
    return "선택한 보험사를 찾을 수 없습니다.";
  }
  if (typeof detail === "string" && detail) {
    return detail;
  }
  if (Array.isArray(detail)) {
    return detail.map((item) => item?.msg || "").filter(Boolean).join(" / ") || fallback;
  }
  return fallback;
}
