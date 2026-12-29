export function validateConsentSubmission({
  allRequiredChecked = false,
  signerName = "",
  signature = "",
} = {}) {
  if (!allRequiredChecked) {
    return { ok: false, message: "필수 동의 항목을 모두 체크해 주세요." };
  }
  if (!String(signerName || "").trim()) {
    return { ok: false, message: "동의자 성명을 입력해 주세요." };
  }
  if (!String(signature || "").trim()) {
    return { ok: false, message: "하단 서명란에 손가락으로 자필 서명을 남겨 주세요." };
  }
  return { ok: true };
}
