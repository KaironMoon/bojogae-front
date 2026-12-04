import apiCaller from "@/services/api-caller";

export const POLICY_KINDS = [
  { value: "terms", label: "서비스이용약관", path: "/terms" },
  { value: "privacy", label: "개인정보처리방침", path: "/privacy" },
];

export function policyKindLabel(kind) {
  return POLICY_KINDS.find((item) => item.value === kind)?.label || kind;
}

export async function getPublicPolicy(kind, versionId = null) {
  const params = versionId ? { version_id: versionId } : undefined;
  return (await apiCaller.get(`/api/v1/policies/${kind}`, params)).data;
}

export async function listAdminPolicies(kind) {
  return (await apiCaller.get(`/api/v1/admin/policies/${kind}`)).data;
}

export async function createAdminPolicy(kind, payload) {
  return (await apiCaller.post(`/api/v1/admin/policies/${kind}`, payload)).data;
}

export async function updateAdminPolicy(kind, docId, payload) {
  return (await apiCaller.put(`/api/v1/admin/policies/${kind}/${docId}`, payload)).data;
}

export async function activateAdminPolicy(kind, docId) {
  return (await apiCaller.post(`/api/v1/admin/policies/${kind}/${docId}/activate`)).data;
}

export async function deleteAdminPolicy(kind, docId) {
  await apiCaller.delete(`/api/v1/admin/policies/${kind}/${docId}`);
}

export function policyError(error) {
  const messages = {
    policy_not_found: "지원하지 않는 약관/정책 종류입니다.",
    policy_version_not_found: "해당 버전 문서를 찾을 수 없거나 삭제되었습니다.",
    invalid_policy_document: "버전명, 제목, 본문 내용을 모두 입력해 주세요.",
    policy_schema_required: "약관/정책 DB 테이블 설정이 필요합니다. 관리자에게 문의해 주세요.",
  };
  return messages[error?.response?.data?.detail] || "약관/정책 요청을 처리하지 못했습니다. 다시 시도해 주세요.";
}
