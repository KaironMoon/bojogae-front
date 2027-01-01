import api from "@/services/api-caller";

const CRM_BASE = "/api/v1/crm/portal";
const PUBLIC_BASE = "/api/v1/portal";

const PORTAL_ERRORS = {
  portal_schema_required: "고객 포털 DB 준비가 필요합니다. 160_customer_portal.sql 적용 여부를 확인해 주세요.",
  portal_agent_not_found: "설계사 명함 페이지를 찾을 수 없습니다.",
  portal_slug_taken: "이미 사용 중인 명함 주소입니다. 다른 영문 주소를 입력해 주세요.",
  portal_link_not_found: "유효하지 않거나 만료된 고객 포털 링크입니다.",
  portal_consent_required: "개인정보 수집·이용 동의가 필요합니다.",
  portal_verification_failed: "본인확인 정보가 일치하지 않습니다. 휴대폰 뒷자리 4자리 또는 생년월일 6자리를 다시 확인해 주세요.",
  portal_verify_rate_limited: "본인확인 시도가 너무 많습니다. 15분 후 다시 시도하거나 담당 설계사에게 문의해 주세요.",
  portal_ai_rate_limited: "잠시 요청이 많습니다. 몇 분 후 다시 시도해 주세요.",
  portal_booking_rate_limited: "상담 예약 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
  portal_rate_limited: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
  portal_encryption_not_configured: "보안 설정 점검 중입니다. 잠시 후 다시 시도해 주세요.",
  portal_auth_required: "본인확인 후 이용해 주세요.",
  portal_claim_not_found: "청구 접수 건을 찾을 수 없습니다.",
  portal_claim_files_required: "청구 서류 사진 또는 PDF를 1개 이상 첨부해 주세요.",
  portal_claim_too_many_files: "서류는 최대 20개까지 첨부할 수 있습니다.",
  portal_claim_file_size: "첨부 파일 용량이 허용 범위를 초과했습니다.",
  portal_unsupported_file_type: "JPG, PNG, WEBP 이미지 또는 PDF 파일만 첨부할 수 있습니다.",
  portal_invalid_signature: "전자서명 이미지 형식이 올바르지 않습니다. 다시 서명해 주세요.",
  portal_document_not_found: "문서를 찾을 수 없거나 접근 권한이 없습니다.",
  portal_document_customer_required: "먼저 CRM 고객을 연결해야 고객 포털에 공개할 수 있습니다.",
  portal_booking_slot_taken: "방금 다른 고객이 예약한 시간입니다. 다른 시간을 선택해 주세요.",
  portal_booking_not_found: "예약 내역을 찾을 수 없습니다.",
  portal_referral_not_found: "소개 내역을 찾을 수 없습니다.",
  portal_coverage_check_not_found: "확인 요청 내역을 찾을 수 없습니다.",
  portal_file_not_found: "첨부 파일을 찾을 수 없습니다.",
  portal_avatar_invalid: "JPG, PNG, WEBP 형식의 이미지 파일만 등록할 수 있습니다.",
  portal_avatar_too_large: "프로필 사진은 10MB 이하 파일만 등록할 수 있습니다.",
  portal_signer_name_required: "동의자 성명을 입력해 주세요.",
  portal_signature_required: "하단 서명란에 손가락으로 자필 서명을 남겨 주세요.",
  portal_consent_not_found: "기록된 전자동의 내역을 찾을 수 없습니다.",
  portal_chat_empty: "메시지 내용이나 사진·파일을 하나 이상 입력해 주세요.",
  portal_chat_too_long: "메시지는 한 번에 최대 4,000자까지 보낼 수 있습니다.",
  portal_chat_too_many_files: "한 번에 최대 10개의 사진·파일을 첨부할 수 있습니다.",
  portal_chat_file_size: "첨부 파일 용량이 허용 범위(파일당 20MB, 합계 50MB)를 초과했습니다.",
  portal_chat_unsupported_file: "사진(JPG·PNG·WEBP·GIF) 또는 문서(PDF·HWP·Word·Excel·PPT·TXT·ZIP) 파일만 전송할 수 있습니다.",
  portal_chat_message_not_found: "해당 채팅 메시지를 찾을 수 없습니다.",
  portal_chat_forbidden: "본인이 보낸 메시지만 수정하거나 삭제할 수 있습니다.",
  portal_chat_already_deleted: "이미 삭제된 메시지입니다.",
  portal_feature_disabled: "현재 준비 중인 기능입니다.",
  portal_pension_input_required: "첨부 파일(캡처·엑셀·PDF) 또는 간단 메모를 하나 이상 입력해 주세요.",
  portal_pension_too_many_files: "연금 자료 파일은 최대 5개까지 첨부할 수 있습니다.",
  portal_pension_unsupported_file: "사진(JPG·PNG·WEBP), PDF 또는 엑셀(.xlsx·.xls) 파일만 첨부할 수 있습니다.",
  portal_pension_intake_not_found: "은퇴·연금 접수 내역을 찾을 수 없습니다.",
};

export function portalError(error) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === "string" && PORTAL_ERRORS[detail]) {
    return PORTAL_ERRORS[detail];
  }
  if (typeof detail === "string" && detail) return detail;
  return error?.message || "처리하지 못했습니다. 잠시 후 다시 시도해 주세요.";
}

export const portalManifestUrl = (kind, id, version = "") => {
  const base = `${api.baseUrl}${PUBLIC_BASE}/${kind}/${encodeURIComponent(id)}/manifest.webmanifest`;
  return version ? `${base}?v=${encodeURIComponent(version)}` : base;
};

export const portalAssetUrl = (path) =>
  !path || /^https?:\/\//i.test(path) ? path : `${api.baseUrl}${path}`;

// --- CRM Agent Hub API ---
export const crmPortalOverview = async () => (await api.get(`${CRM_BASE}/overview`)).data;
export const crmPortalPreviewDashboard = async () => (await api.get(`${CRM_BASE}/preview-dashboard`)).data;
export const crmPortalGetProfile = async () => (await api.get(`${CRM_BASE}/profile`)).data;
export const crmPortalUpdateProfile = async (payload) => (await api.put(`${CRM_BASE}/profile`, payload)).data;
export const crmPortalUploadAvatar = async (file) => {
  const form = new FormData();
  form.append("file", file);
  return (await api.post(`${CRM_BASE}/profile/avatar`, form, { timeout: 60000 })).data;
};
export const crmPortalDeleteAvatar = async () => (await api.delete(`${CRM_BASE}/profile/avatar`)).data;
export const crmPortalListAlerts = async (limit = 50) => (await api.get(`${CRM_BASE}/alerts`, { limit })).data;
export const crmPortalMarkAlertsRead = async (alertIds = null) =>
  (await api.post(`${CRM_BASE}/alerts/read`, { alert_ids: alertIds })).data;

export const crmPortalListLinks = async () => (await api.get(`${CRM_BASE}/links`)).data;
export const crmPortalCreateLink = async (customerId, passcode = null) =>
  (await api.post(`${CRM_BASE}/links`, { customer_id: customerId, passcode })).data;
export const crmPortalRotateLink = async (linkId) => (await api.post(`${CRM_BASE}/links/${linkId}/rotate`)).data;
export const crmPortalRevokeLink = async (linkId) => api.delete(`${CRM_BASE}/links/${linkId}`);

export const crmPortalListEngagements = async (generationId = null, limit = 100) =>
  (await api.get(`${CRM_BASE}/proposals/engagements`, {
    ...(generationId ? { generation_id: generationId } : {}),
    limit,
  })).data;

export const crmPortalListClaims = async (params = {}) => (await api.get(`${CRM_BASE}/claims`, params)).data;
export const crmPortalGetClaim = async (submissionId) => (await api.get(`${CRM_BASE}/claims/${submissionId}`)).data;
export const crmPortalClaimFileUrl = (submissionId, fileId) =>
  `${api.baseUrl}${CRM_BASE}/claims/${submissionId}/files/${fileId}`;
export const crmPortalUpdateClaimStatus = async (submissionId, status, statusNote = "") =>
  (await api.patch(`${CRM_BASE}/claims/${submissionId}/status`, { status, status_note: statusNote })).data;
export const crmPortalClaimToDraft = async (submissionId) =>
  (await api.post(`${CRM_BASE}/claims/${submissionId}/to-draft`)).data;

export const crmPortalDocumentVisibility = async (customerId = null) =>
  (await api.get(`${CRM_BASE}/documents/visibility`, customerId ? { customer_id: customerId } : undefined)).data;
export const crmPortalSetDocumentVisibility = async (docId, visible, customerId = null) =>
  (await api.put(`${CRM_BASE}/documents/${docId}/visibility`, { visible, customer_id: customerId })).data;

export const crmPortalListBookings = async () => (await api.get(`${CRM_BASE}/bookings`)).data;
export const crmPortalUpdateBookingStatus = async (bookingId, status) =>
  (await api.patch(`${CRM_BASE}/bookings/${bookingId}/status`, { status })).data;

export const crmPortalListReferrals = async () => (await api.get(`${CRM_BASE}/referrals`)).data;
export const crmPortalUpdateReferralStatus = async (referralId, status, note = "") =>
  (await api.patch(`${CRM_BASE}/referrals/${referralId}/status`, { status, note })).data;

export const crmPortalListCoverageChecks = async () => (await api.get(`${CRM_BASE}/coverage-checks`)).data;
export const crmPortalReplyCoverageCheck = async (checkId, reply) =>
  (await api.post(`${CRM_BASE}/coverage-checks/${checkId}/reply`, { reply })).data;
export const crmPortalGetCustomerConsent = async (customerId) =>
  (await api.get(`${CRM_BASE}/customers/${customerId}/consent`)).data;

export const crmPortalListChatThreads = async () =>
  (await api.get(`${CRM_BASE}/chat/threads`)).data;
export const crmPortalListChatMessages = async (customerId, params = {}) =>
  (await api.get(`${CRM_BASE}/chat/${customerId}/messages`, params)).data;
export const crmPortalSendChatMessage = async (customerId, { body = "", files = [] } = {}) => {
  const form = new FormData();
  form.append("body", body);
  files.forEach((f) => form.append("files", f));
  return (await api.post(`${CRM_BASE}/chat/${customerId}/messages`, form, { timeout: 120000 })).data;
};
export const crmPortalMarkChatRead = async (customerId) =>
  (await api.post(`${CRM_BASE}/chat/${customerId}/read`)).data;
export const crmPortalUpdateChatMessage = async (customerId, messageId, body) =>
  (await api.patch(`${CRM_BASE}/chat/${customerId}/messages/${messageId}`, { body })).data;
export const crmPortalDeleteChatMessage = async (customerId, messageId) =>
  (await api.delete(`${CRM_BASE}/chat/${customerId}/messages/${messageId}`)).data;

export const crmPortalListPensionIntakes = async (customerId = null) =>
  (await api.get(`${CRM_BASE}/pension-intakes`, customerId ? { customer_id: customerId } : undefined)).data;

export const crmPortalGetPensionIntake = async (intakeId) =>
  (await api.get(`${CRM_BASE}/pension-intakes/${intakeId}`)).data;

export const crmPortalDownloadPensionIntakeFile = async (intakeId, fileId, filename, contentType = "") => {
  const res = await api.get(`${CRM_BASE}/pension-intakes/${intakeId}/files/${fileId}`, undefined, {
    responseType: "blob",
    timeout: 60000,
  });
  const blob = res.data;
  return new File([blob], filename || `pension_doc_${fileId}`, {
    type: contentType || blob?.type || "application/octet-stream",
  });
};

export const crmPortalMarkPensionIntakeLinked = async (intakeId, generationId) =>
  (await api.patch(`${CRM_BASE}/pension-intakes/${intakeId}/linked`, { generation_id: generationId })).data;

// --- Public Agent Card & Customer Portal API ---
export const publicPortalAgentCard = async (slug, ref = "") =>
  (await api.get(`${PUBLIC_BASE}/m/${encodeURIComponent(slug)}`, ref ? { ref } : undefined)).data;
export const publicPortalAgentSlots = async (slug, days = 14) =>
  (await api.get(`${PUBLIC_BASE}/m/${encodeURIComponent(slug)}/slots`, { days })).data;
export const publicPortalCreateBooking = async (slug, payload) =>
  (await api.post(`${PUBLIC_BASE}/m/${encodeURIComponent(slug)}/bookings`, payload)).data;

export const customerPortalBootstrap = async (token) =>
  (await api.get(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}`)).data;
export const customerPortalVerify = async (token, verifier, consentAgreed) =>
  (await api.post(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/verify`, {
    verifier,
    consent_agreed: consentAgreed,
  })).data;
export const customerPortalMarkPwaInstalled = async (token) =>
  (await api.post(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/pwa-installed`)).data;
export const customerPortalDashboard = async (token) =>
  (await api.get(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/dashboard`)).data;
export const customerPortalEngageProposal = async (token, generationId, payload) =>
  (await api.post(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/proposals/${generationId}/engage`, payload)).data;

export const customerPortalPrecheckClaim = async (token, visitType, files, docKinds) => {
  const form = new FormData();
  form.append("visit_type", visitType);
  form.append("doc_kinds", JSON.stringify(docKinds));
  files.forEach((f) => form.append("files", f));
  return (await api.post(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/claims/precheck`, form, { timeout: 60000 })).data;
};

export const customerPortalSubmitClaim = async (token, payload, files, docKinds) => {
  const form = new FormData();
  Object.entries(payload).forEach(([k, v]) => form.append(k, String(v ?? "")));
  form.append("doc_kinds", JSON.stringify(docKinds));
  files.forEach((f) => form.append("files", f));
  return (await api.post(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/claims`, form, { timeout: 120000 })).data;
};

export const customerPortalClaimFileUrl = (token, submissionId, fileId) =>
  `${api.baseUrl}${PUBLIC_BASE}/c/${encodeURIComponent(token)}/claims/${submissionId}/files/${fileId}`;

export const customerPortalDocumentUrl = (token, docId) =>
  `${api.baseUrl}${PUBLIC_BASE}/c/${encodeURIComponent(token)}/documents/${docId}/file`;

export const customerPortalUploadFamilyDoc = async (token, { file, familyRelation, familyMemberName, memo }) => {
  const form = new FormData();
  form.append("file", file);
  form.append("family_relation", familyRelation || "가족");
  form.append("family_member_name", familyMemberName || "");
  form.append("memo", memo || "");
  return (await api.post(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/family-documents`, form, { timeout: 120000 })).data;
};

export const customerPortalCreateBooking = async (token, payload) =>
  (await api.post(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/bookings`, payload)).data;

export const customerPortalCoverageCheck = async (token, question) =>
  (await api.post(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/coverage-check`, { question }, { timeout: 60000 })).data;

export const customerPortalRequestCoverageReview = async (token, checkId) =>
  (await api.post(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/coverage-check/${checkId}/request-review`)).data;

export const customerPortalPushConfig = async (token) =>
  (await api.get(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/push/configuration`)).data;

export const customerPortalPushState = async (token, endpoint) =>
  (await api.post(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/push/state`, { endpoint })).data;

export const customerPortalPushSubscribe = async (token, subscriptionJson) =>
  (await api.post(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/push/subscribe`, subscriptionJson)).data;

export const customerPortalPushUnsubscribe = async (token, endpoint) =>
  (await api.post(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/push/unsubscribe`, { endpoint })).data;

export const customerPortalGetConsent = async (token) =>
  (await api.get(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/consent`)).data;

export const customerPortalSubmitConsent = async (token, payload) =>
  (await api.post(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/consent`, payload)).data;

export const customerPortalRevokeConsent = async (token, scope = "CARE_ALERTS", reason = "") =>
  (await api.post(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/consent/revoke`, { scope, reason })).data;

export const customerPortalListChatMessages = async (token, params = {}) =>
  (await api.get(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/chat/messages`, params)).data;

export const customerPortalSendChatMessage = async (token, { body = "", files = [] } = {}) => {
  const form = new FormData();
  form.append("body", body);
  files.forEach((f) => form.append("files", f));
  return (
    await api.post(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/chat/messages`, form, { timeout: 120000 })
  ).data;
};

export const customerPortalMarkChatRead = async (token) =>
  (await api.post(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/chat/read`)).data;

export const customerPortalUpdateChatMessage = async (token, messageId, body) =>
  (await api.patch(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/chat/messages/${messageId}`, { body })).data;

export const customerPortalDeleteChatMessage = async (token, messageId) =>
  (await api.delete(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/chat/messages/${messageId}`)).data;

export const customerPortalSubmitPensionIntake = async (token, formFields = {}, files = []) => {
  const form = new FormData();
  Object.entries(formFields).forEach(([k, v]) => {
    if (v !== undefined && v !== null) form.append(k, String(v));
  });
  files.forEach((f) => form.append("files", f));
  return (
    await api.post(`${PUBLIC_BASE}/c/${encodeURIComponent(token)}/pension-intakes`, form, {
      timeout: 120000,
    })
  ).data;
};
