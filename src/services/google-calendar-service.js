import api from "@/services/api-caller";
import {
  buildDefaultCustomerLocation,
  formatAppointmentSyncMessage,
  syncTaskWithGoogleCalendar,
} from "./google-calendar-sync-utils";

const base = "/api/v1/crm/google-calendar";

export const getGoogleCalendarStatus = async () =>
  (await api.get(`${base}/status`)).data;

export const googleCalendarConnectUrl = () => `${api.baseUrl}${base}/connect`;

export const listGoogleCalendars = async () =>
  (await api.get(`${base}/calendars`)).data;

export const updateGoogleCalendarSettings = async (payload) =>
  (await api.patch(`${base}/settings`, payload)).data;

export const disconnectGoogleCalendar = async () =>
  (await api.delete(`${base}/connection`)).data;

export const previewGoogleCalendarSync = async (payload) =>
  (await api.post(`${base}/preview`, payload || {}, { timeout: 60000 })).data;

export const executeGoogleCalendarSync = async (payload) =>
  (await api.post(`${base}/sync`, payload || {}, { timeout: 120000 })).data;

export const getGoogleCalendarLinks = async () =>
  (await api.get(`${base}/links`)).data;

export const getGoogleCalendarLogs = async (limit = 20) =>
  (await api.get(`${base}/logs`, { limit })).data;

export const linkGoogleCalendarTaskCustomer = async (taskId, customerId) =>
  (await api.patch(`${base}/links/${taskId}/customer`, { customer_id: customerId || null })).data;

const errors = {
  crm_google_calendar_forbidden:
    "현재 계정에서는 구글 캘린더 연동을 사용할 수 없습니다.",
  crm_google_calendar_not_configured:
    "서버에 구글 OAuth 설정이 아직 완료되지 않았습니다.",
  crm_google_calendar_not_connected:
    "먼저 구글 캘린더와 연동할 Google 계정을 연결해 주세요.",
  crm_google_calendar_reauth_required:
    "구글 계정 인증이 만료되었거나 권한이 해제되었습니다. Google 계정을 다시 연결해 주세요.",
  crm_google_calendar_refresh_token_missing:
    "구글 새로고침 토큰을 받지 못했습니다. 권한 동의 화면에서 모든 캘린더 권한을 허용해 주세요.",
  crm_google_calendar_oauth_exchange_failed:
    "구글 계정 인증 처리 중 오류가 발생했습니다. 다시 시도해 주세요.",
  crm_google_calendar_userinfo_failed:
    "연결한 Google 계정 정보를 확인하지 못했습니다.",
  crm_google_calendar_api_forbidden:
    "구글 캘린더 접근 권한이 허용되지 않았습니다. Google 계정을 다시 연결해 캘린더 권한을 허용해 주세요.",
  crm_google_calendar_rate_limited:
    "구글 캘린더 API 요청 한도에 잠시 도달했습니다. 잠시 후 다시 시도해 주세요.",
  crm_google_calendar_conflict:
    "구글 캘린더 일정이 방금 다른 곳에서 수정되었습니다. 미리보기를 다시 실행해 주세요.",
  crm_google_calendar_api_error:
    "구글 캘린더와 통신하지 못했습니다. 잠시 후 다시 시도해 주세요.",
  invalid_oauth_state:
    "인증 보안 상태가 만료되었습니다. Google 계정 연결을 다시 시도해 주세요.",
  oauth_denied: "구글 캘린더 계정 연결이 취소되었습니다.",
  crm_schema_required:
    "구글 캘린더 동기화 DB 테이블(130) 적용이 필요합니다.",
  crm_unavailable: "고객·계약관리가 현재 비활성화되어 있습니다.",
};

export function googleCalendarError(error, fallbackCode) {
  const detail = error?.response?.data?.detail || fallbackCode;
  if (typeof detail === "string" && errors[detail]) {
    return errors[detail];
  }
  return "구글 캘린더 동기화 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.";
}

export async function syncAppointmentTaskWithGoogle({
  taskId,
  action = "UPSERT",
  status = null,
  previousSyncedAt = null,
}) {
  return syncTaskWithGoogleCalendar({
    taskId,
    action,
    status,
    previousSyncedAt,
    getStatus: getGoogleCalendarStatus,
    getLinks: getGoogleCalendarLinks,
    executeSync: executeGoogleCalendarSync,
    errorFormatter: googleCalendarError,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  });
}

export { buildDefaultCustomerLocation, formatAppointmentSyncMessage };
