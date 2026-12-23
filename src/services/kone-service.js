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

export const KONE_CALENDAR_CATEGORIES = [
  { value: "AP", label: "AP", color: "#eab308" },
  { value: "PC", label: "PT/PC", color: "#dc2626" },
  { value: "회의", label: "증권전달", color: "#7c3aed" },
  { value: "신입교육", label: "회의", color: "#d97706" },
  { value: "원수사교육", label: "교육", color: "#059669" },
  { value: "OT/CIS", label: "OT/CIS", color: "#c026d3" },
  { value: "기타", label: "얼찍/소개/기타", color: "#64748b" },
];

export const KONE_CALENDAR_VISIBILITIES = [
  { value: "shared", label: "전체 공개", hint: "팀 전체에 공개되고 등록 시 팀원에게 알림이 갑니다." },
  { value: "personal", label: "나만 보기", hint: "나만 보여요 — 다른 사람에겐 안 보이고 팀 알림도 안 갑니다." },
];

export const KONE_CALENDAR_REPEAT_RULES = [
  { value: "none", label: "안 함" },
  { value: "weekly", label: "매주" },
  { value: "biweekly", label: "격주" },
  { value: "monthly", label: "매월" },
];

export const KONE_CALENDAR_DURATIONS = [
  { label: "30분", minutes: 30 },
  { label: "1시간", minutes: 60 },
  { label: "1시간 30분", minutes: 90 },
  { label: "2시간", minutes: 120 },
];

export function addMinutesToHhmm(hhmm, minutes = 60) {
  const [hStr, mStr] = String(hhmm || "10:00").split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  const base = Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : 10 * 60;
  const total = ((base + Number(minutes || 60)) % 1440 + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function diffHhmmMinutes(startHhmm, endHhmm) {
  const [sh, sm] = String(startHhmm || "10:00").split(":").map(Number);
  const [eh, em] = String(endHhmm || "11:00").split(":").map(Number);
  if (![sh, sm, eh, em].every(Number.isFinite)) return 60;
  let diff = eh * 60 + em - (sh * 60 + sm);
  if (diff < 0) diff += 1440;
  return diff;
}

function extractKstHhmm(isoString) {
  if (!isoString) return "";
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(dt);
  return /^\d{2}:\d{2}$/.test(parts) ? parts : "";
}

function extractKstTodayIso() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function buildKoneScheduleDraftFromTask(task, { customerName = "" } = {}) {
  const cleanCustomer = String(customerName || task?.customer_name || "").trim();
  const rawTitle = String(task?.title || "").trim();
  let title = rawTitle;
  if (cleanCustomer) {
    if (!rawTitle || rawTitle === "방문 약속") {
      title = `${cleanCustomer} 고객 미팅`;
    } else if (!rawTitle.includes(cleanCustomer)) {
      title = `${cleanCustomer} · ${rawTitle}`;
    }
  } else if (!rawTitle) {
    title = "새 일정";
  }

  const eventDate = /^\d{4}-\d{2}-\d{2}$/.test(String(task?.due_date || ""))
    ? String(task.due_date)
    : extractKstTodayIso();
  const startTime = extractKstHhmm(task?.due_at) || "10:00";
  const duration = Number(task?.duration_minutes) > 0 ? Number(task.duration_minutes) : 60;
  const endTime = addMinutesToHhmm(startTime, duration);
  const category = task?.kind === "VISIT" || cleanCustomer ? "AP" : "기타";

  return {
    task_id: task?.id || null,
    title: title.slice(0, 200),
    event_date: eventDate,
    start_time: startTime,
    end_time: endTime,
    category,
    visibility: "shared",
    repeat_rule: "none",
  };
}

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
    kone_calendar_create_failed: message || "K-one 일정 등록에 실패했습니다.",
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

export async function createKoneCalendarEvent(payload) {
  return (await apiCaller.post("/api/v1/crm/kone/calendar-events", payload, { timeout: 30000 })).data;
}
