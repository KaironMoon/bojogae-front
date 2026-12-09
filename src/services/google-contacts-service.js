import api from "@/services/api-caller";

const base = "/api/v1/crm/google-contacts";

export const getGoogleContactsStatus = async () =>
  (await api.get(`${base}/status`)).data;

export const googleContactsConnectUrl = () =>
  `${api.baseUrl}${base}/connect`;

export const updateGoogleContactsSettings = async (payload) =>
  (await api.patch(`${base}/settings`, payload)).data;

export const disconnectGoogleContacts = async () =>
  (await api.delete(`${base}/connection`)).data;

export const previewGoogleContactsSync = async (customerIds, syncOptions) =>
  (
    await api.post(
      `${base}/preview`,
      {
        customer_ids: customerIds,
        ...(syncOptions ? { sync_options: syncOptions } : {}),
      },
      { timeout: 60000 },
    )
  ).data;

export const executeGoogleContactsSync = async (items, syncOptions) =>
  (
    await api.post(
      `${base}/sync`,
      {
        items,
        ...(syncOptions ? { sync_options: syncOptions } : {}),
      },
      { timeout: 120000 },
    )
  ).data;

export const previewGoogleContactsImport = async (payload = {}) =>
  (
    await api.post(
      `${base}/import/preview`,
      {
        use_ai: payload.use_ai ?? true,
        include_no_phone: payload.include_no_phone ?? false,
        ...(payload.group_resource_name ? { group_resource_name: payload.group_resource_name } : {}),
      },
      { timeout: 180000 },
    )
  ).data;

export const commitGoogleContactsImport = async (payload) =>
  (
    await api.post(`${base}/import/commit`, payload, { timeout: 180000 })
  ).data;

const errors = {
  crm_google_contacts_admin_only:
    "현재 계정에서는 구글 연락처 동기화를 사용할 수 없습니다.",
  crm_google_contacts_not_configured:
    "서버에 구글 OAuth 설정이 아직 완료되지 않았습니다.",
  crm_google_contacts_not_connected:
    "먼저 구글 연락처를 연동할 Gmail 계정을 연결해 주세요.",
  crm_google_contacts_reauth_required:
    "구글 계정 인증이 만료되었거나 권한이 해제되었습니다. Gmail 계정을 다시 연결해 주세요.",
  crm_google_contacts_refresh_token_missing:
    "구글 새로고침 토큰을 받지 못했습니다. 구글 계정 연결 권한 동의 화면에서 모든 권한을 허용해 주세요.",
  crm_google_contacts_oauth_exchange_failed:
    "구글 계정 인증 처리 중 오류가 발생했습니다. 다시 시도해 주세요.",
  crm_google_contacts_userinfo_failed:
    "연결한 Gmail 계정 정보를 확인하지 못했습니다.",
  crm_google_contacts_api_forbidden:
    "Google People API 권한 또는 활성화 상태를 확인해 주세요.",
  crm_google_contacts_rate_limited:
    "구글 API 요청 한도에 잠시 도달했습니다. 잠시 후 다시 시도해 주세요.",
  crm_google_contacts_conflict:
    "구글 연락처가 방금 다른 곳에서 수정되었습니다. 중복 검사를 다시 실행해 주세요.",
  crm_google_contacts_api_error:
    "구글 연락처와 통신하지 못했습니다. 잠시 후 다시 시도해 주세요.",
  crm_google_contacts_no_phone:
    "전화번호가 없는 고객은 구글 연락처에 등록할 수 없습니다.",
  crm_google_contacts_missing_target:
    "수정할 기존 구글 연락처 대상을 찾지 못했습니다. 중복 검사를 다시 실행해 주세요.",
  invalid_oauth_state:
    "인증 보안 상태가 만료되었습니다. Gmail 계정 연결을 다시 시도해 주세요.",
  oauth_denied: "구글 계정 연결이 취소되었습니다.",
  crm_schema_required:
    "구글 연락처 동기화 DB 테이블(109) 적용이 필요합니다.",
  crm_unavailable: "고객·계약관리가 현재 비활성화되어 있습니다.",
  crm_kakao_name_duplicate:
    "이미 사용 중인 카톡대화명이 있어 일부 연락처를 저장하지 못했습니다.",
  crm_google_contacts_import_empty:
    "가져올 수 있는 구글 연락처가 없습니다.",
};

export function googleContactsError(error, fallbackCode) {
  const detail = error?.response?.data?.detail || fallbackCode;
  if (typeof detail === "string" && errors[detail]) {
    return errors[detail];
  }
  return "구글 연락처 동기화 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.";
}
