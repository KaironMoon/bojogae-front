import apiCaller from "@/services/api-caller";

export const KONE_STATUS_OPTIONS = [
  { value: "부재", label: "부재" },
  { value: "거절", label: "거절" },
  { value: "재연락요청", label: "재연락요청" },
  { value: "방문예약", label: "방문예약" },
  { value: "방문", label: "방문" },
  { value: "계약체결", label: "계약체결" },
  { value: "계약완료", label: "계약완료" },
];

export const KONE_DB_SOURCE_OPTIONS = [
  { value: "퍼미션", label: "퍼미션DB" },
  { value: "방송", label: "방송DB" },
  { value: "소개", label: "소개DB" },
];

export const KONE_SEX_OPTIONS = [
  { value: "남", label: "남" },
  { value: "여", label: "여" },
];

export function koneError(err) {
  const detail = err?.response?.data?.detail;
  const message = err?.response?.data?.message;
  const map = {
    crm_kone_access_denied: "현대홈쇼핑 강대한사업단 소속 또는 관리자 권한이 필요합니다.",
    crm_kone_schema_required: "K-one 연동 DB 테이블(154_kone_integrations.sql)이 적용되지 않았습니다.",
    kone_encryption_not_configured: "서버 암호화 키 설정이 필요합니다. 관리자에게 문의해 주세요.",
    kone_not_configured: "먼저 K-one 사번과 비밀번호를 연동해 주세요.",
    kone_login_id_required: "K-one 사번을 입력해 주세요.",
    kone_password_required: "K-one 비밀번호를 입력해 주세요.",
    kone_secret_missing: "비밀번호를 입력해 주세요.",
    kone_invalid_credentials: "K-one 사번 또는 비밀번호가 올바르지 않습니다.",
    kone_session_expired: "K-one 로그인 세션이 만료되었습니다. 다시 시도해 주세요.",
    kone_session_decode_failed: "K-one 로그인 세션을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    kone_portal_unavailable: "K-one 서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.",
    kone_portal_changed: "K-one 사이트 구조가 변경되어 요청을 처리하지 못했습니다. 관리자에게 문의해 주세요.",
    kone_action_failed: "K-one 고객등록 요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    kone_credentials_corrupted: "저장된 K-one 계정 정보를 복호화하지 못했습니다. 계정을 다시 저장해 주세요.",
    kone_register_failed: message || "K-one 고객등록에 실패했습니다.",
  };
  if (typeof detail === "string" && map[detail]) {
    return map[detail];
  }
  if (Array.isArray(detail) && detail[0]?.msg) {
    return String(detail[0].msg).replace(/^Value error,\s*/i, "");
  }
  return message || "K-one 연동 처리에 실패했습니다.";
}

export async function getKoneStatus() {
  return (await apiCaller.get("/api/v1/crm/kone/status")).data;
}

export async function saveKoneCredentials({ login_id, password, verify = true }) {
  const payload = { login_id, verify };
  if (password) payload.password = password;
  return (await apiCaller.put("/api/v1/crm/kone/credentials", payload, { timeout: 30000 })).data;
}

export async function deleteKoneCredentials() {
  return (await apiCaller.delete("/api/v1/crm/kone/credentials")).data;
}

export async function ensureKoneSession() {
  return (await apiCaller.post("/api/v1/crm/kone/session/ensure", {}, { timeout: 30000 })).data;
}

export async function prepareKoneCustomer(customerId) {
  return (await apiCaller.post(`/api/v1/crm/kone/customers/${customerId}/prepare`, {}, { timeout: 30000 })).data;
}

export async function registerKoneCustomer(customerId, payload) {
  return (await apiCaller.post(`/api/v1/crm/kone/customers/${customerId}/register`, payload, { timeout: 30000 })).data;
}
