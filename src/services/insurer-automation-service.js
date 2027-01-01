import api from "@/services/api-caller";
import {
  AIA_LIFE_ARS_PHONE,
  AIA_LIFE_ARS_WAIT_MINUTES,
  AIA_LIFE_FAX_PHONE,
  LIFE_INSURER_ARS_GUIDES,
  SAMSUNG_LIFE_ARS_PHONE,
  SAMSUNG_LIFE_ARS_WAIT_MINUTES,
  SAMSUNG_LIFE_FAX_PHONE,
  SHINHAN_LIFE_ARS_PHONE,
  SHINHAN_LIFE_ARS_WAIT_MINUTES,
  SHINHAN_LIFE_FAX_PHONE,
  TONGYANG_LIFE_ARS_PHONE,
  TONGYANG_LIFE_ARS_WAIT_MINUTES,
  TONGYANG_LIFE_FAX_PHONE,
  buildLifeInsurerCustomerArsGuideText,
  buildSamsungLifeCustomerArsGuideText,
  getLifeInsurerArsFallbackMessage,
  getLifeInsurerArsGuide,
  getLifeInsurerArsSteps,
  getSamsungLifeArsFallbackMessage,
  hasLifeInsurerArsGuide,
  isLifeInsurerArsWaitingJob,
  isSamsungLifeArsWaitingJob,
} from "./samsung-life-ars-guide.js";

export {
  AIA_LIFE_ARS_PHONE,
  AIA_LIFE_ARS_WAIT_MINUTES,
  AIA_LIFE_FAX_PHONE,
  LIFE_INSURER_ARS_GUIDES,
  SAMSUNG_LIFE_ARS_PHONE,
  SAMSUNG_LIFE_ARS_WAIT_MINUTES,
  SAMSUNG_LIFE_FAX_PHONE,
  SHINHAN_LIFE_ARS_PHONE,
  SHINHAN_LIFE_ARS_WAIT_MINUTES,
  SHINHAN_LIFE_FAX_PHONE,
  TONGYANG_LIFE_ARS_PHONE,
  TONGYANG_LIFE_ARS_WAIT_MINUTES,
  TONGYANG_LIFE_FAX_PHONE,
  buildLifeInsurerCustomerArsGuideText,
  buildSamsungLifeCustomerArsGuideText,
  getLifeInsurerArsFallbackMessage,
  getLifeInsurerArsGuide,
  getLifeInsurerArsSteps,
  getSamsungLifeArsFallbackMessage,
  hasLifeInsurerArsGuide,
  isLifeInsurerArsWaitingJob,
  isSamsungLifeArsWaitingJob,
};

export const ACTIVE_JOB_STATUSES = new Set([
  "QUEUED",
  "CLAIMED",
  "RUNNING",
  "WAITING_OTP",
  "FAX_PENDING",
  "FAX_SENT",
]);

export const KB_JOB_PRESETS = [
  { value: "OFFICE_WORKER", label: "회사 사무직 종사자 (코드 B616)", code: "B616" },
  { value: "HOMEMAKER", label: "주부", code: null },
  { value: "PRESCHOOL_CHILD", label: "미취학 아동", code: null },
  { value: "CUSTOM", label: "직접 입력 (보험사 직업명·코드)", code: null },
];

export const VEHICLE_TYPES = [
  "자가용 승용차",
  "영업용",
  "이륜차",
  "화물·승합",
  "비운전",
];

export const INSURER_DIRECTORY_ID_MAP = {
  KB_INSURE: "non-life-kb",
  HYUNDAI_MARINE: "non-life-hyundai",
  SAMSUNG_FIRE: "non-life-samsung",
  MERITZ_FIRE: "non-life-meritz",
  HANWHA_GENERAL: "non-life-hanwha",
  HEUNGKUK_FIRE: "non-life-heungkuk",
  NH_NONGHYUP: "non-life-nh",
  HANA_INSURE: "non-life-hana",
  LOTTE_INSURE: "non-life-lotte",
  DB_INSURE: "non-life-db",
  SAMSUNG_LIFE: "life-samsung",
  MIRAE_ASSET_LIFE: "life-miraeasset",
  SHINHAN_LIFE: "life-shinhan",
  HEUNGKUK_LIFE: "life-heungkuk",
  DB_LIFE: "life-db",
  HANWHA_LIFE: "life-hanwha",
  TONGYANG_LIFE: "life-dongyang",
  METLIFE_LIFE: "life-metlife",
  LINA_LIFE: "life-lina",
  LINA_GENERAL: "non-life-lina",
  NH_LIFE: "life-nh",
  AIA_LIFE: "life-aia",
  AIG_INSURE: "non-life-aig",
};

export const INSURER_CI_COLOR_MAP = {
  KB_INSURE: "#D97706",
  HYUNDAI_MARINE: "#F37321",
  SAMSUNG_FIRE: "#0052A4",
  MERITZ_FIRE: "#E60012",
  HANWHA_GENERAL: "#F37321",
  HEUNGKUK_FIRE: "#C80064",
  NH_NONGHYUP: "#009A44",
  HANA_INSURE: "#008485",
  LOTTE_INSURE: "#E51A36",
  DB_INSURE: "#00854A",
  SAMSUNG_LIFE: "#0052A4",
  MIRAE_ASSET_LIFE: "#F58220",
  SHINHAN_LIFE: "#0046FF",
  HEUNGKUK_LIFE: "#C80064",
  DB_LIFE: "#00854A",
  HANWHA_LIFE: "#F37321",
  TONGYANG_LIFE: "#006DAA",
  METLIFE_LIFE: "#0090DA",
  LINA_LIFE: "#0072CE",
  LINA_GENERAL: "#0072CE",
  NH_LIFE: "#009A44",
  AIA_LIFE: "#D31145",
  AIG_INSURE: "#00205B",
};

export function getInsurerCiColor(code, directoryItem) {
  const dirColor = directoryItem?.ci_color;
  if (typeof dirColor === "string" && /^#[\da-f]{6}$/i.test(dirColor)) {
    return dirColor;
  }
  return INSURER_CI_COLOR_MAP[String(code || "").toUpperCase()] || "#03C75A";
}

export const INSURER_LOGO_MAP = {
  KB_INSURE: "/insurer-assets/non-life-kb.png",
  HYUNDAI_MARINE: "/insurer-assets/non-life-hyundai.png",
  SAMSUNG_FIRE: "/insurer-assets/non-life-samsung.jpg",
  MERITZ_FIRE: "/insurer-assets/non-life-meritz.png",
  HANWHA_GENERAL: "/insurer-assets/non-life-hanwha.png",
  HEUNGKUK_FIRE: "/insurer-assets/non-life-heungkuk.png",
  NH_NONGHYUP: "/insurer-assets/non-life-nh.png",
  HANA_INSURE: "/insurer-assets/non-life-hana.png",
  LOTTE_INSURE: "/insurer-assets/non-life-lotte.jpg",
  DB_INSURE: "/insurer-assets/non-life-db.png",
  SAMSUNG_LIFE: "/insurer-assets/life-samsung.png",
  MIRAE_ASSET_LIFE: "/insurer-assets/life-miraeasset.png",
  SHINHAN_LIFE: "/insurer-assets/life-shinhan.png",
  HEUNGKUK_LIFE: "/insurer-assets/life-heungkuk.png",
  DB_LIFE: "/insurer-assets/life-db.jpg",
  HANWHA_LIFE: "/insurer-assets/life-hanwha.png",
  TONGYANG_LIFE: "/insurer-assets/life-dongyang.png",
  METLIFE_LIFE: "/insurer-assets/life-metlife.png",
  LINA_LIFE: "/insurer-assets/life-lina.png",
  LINA_GENERAL: "/insurer-assets/non-life-lina.jpg",
  NH_LIFE: "/insurer-assets/life-nh.png",
  AIA_LIFE: "/insurer-assets/life-aia.jpg",
  AIG_INSURE: "/insurer-assets/non-life-aig.png",
};

export function getInsurerLogoPath(insurerOrCode) {
  if (insurerOrCode && typeof insurerOrCode === "object") {
    return insurerOrCode.logo_path || INSURER_LOGO_MAP[insurerOrCode.code || insurerOrCode.insurer_code] || "";
  }
  return INSURER_LOGO_MAP[String(insurerOrCode || "").toUpperCase()] || "";
}

export function formatKoreanPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10 && digits.startsWith("02")) {
    return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 10) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return String(raw || "").trim();
}

export function mapCrmCustomerToAutomationForm(detail) {
  const occupation = String(detail?.occupation || "").trim();
  let job_preset = "OFFICE_WORKER";
  let insurer_job_name = "";
  if (occupation) {
    if (/주부|전업주부/.test(occupation)) {
      job_preset = "HOMEMAKER";
    } else if (/미취학|유아|영아/.test(occupation)) {
      job_preset = "PRESCHOOL_CHILD";
    } else if (/사무|회사원|직장인/.test(occupation)) {
      job_preset = "OFFICE_WORKER";
    } else {
      job_preset = "CUSTOM";
      insurer_job_name = occupation;
    }
  }

  return {
    name: String(detail?.name || "").trim(),
    rrn: String(detail?.resident_number || "").trim(),
    phone: formatKoreanPhone(detail?.phone || ""),
    address_base: String(detail?.location?.address || detail?.region || "").trim(),
    address_detail: String(detail?.address_detail || "").trim(),
    job_preset,
    insurer_job_name,
    insurer_job_code: "",
  };
}

export const JOB_STATUS_META = {
  QUEUED: { label: "접수 대기", color: "default" },
  CLAIMED: { label: "진행 준비중", color: "info" },
  RUNNING: { label: "등록 진행중", color: "primary" },
  WAITING_OTP: { label: "인증번호 입력 필요", color: "warning" },
  FAX_PENDING: { label: "동의서 발송중", color: "secondary" },
  FAX_SENT: { label: "동의서 확인중", color: "info" },
  COMPLETED: { label: "등록 완료", color: "success" },
  FAILED: { label: "처리 실패", color: "error" },
};

export const ADMIN_JOB_STATUS_META = {
  QUEUED: { label: "대기열 등록", color: "default" },
  CLAIMED: { label: "워커 할당", color: "info" },
  RUNNING: { label: "자동화 진행중", color: "primary" },
  WAITING_OTP: { label: "SMS 인증 대기", color: "warning" },
  FAX_PENDING: { label: "팩스 발송중", color: "secondary" },
  FAX_SENT: { label: "동의 반영 확인중", color: "info" },
  COMPLETED: { label: "등록 완료", color: "success" },
  FAILED: { label: "실패", color: "error" },
};

export const ADMIN_ERROR_CODE_OPTIONS = [
  { value: "", label: "전체 오류코드" },
  { value: "VALIDATION_ERROR", label: "VALIDATION_ERROR (입력/유효성)" },
  { value: "OTP_TIMEOUT", label: "OTP_TIMEOUT (인증 만료)" },
  { value: "FAX_CONSENT_TIMEOUT", label: "FAX_CONSENT_TIMEOUT (동의 반영 지연)" },
  { value: "LOGIN_FAILED", label: "LOGIN_FAILED (로그인 실패)" },
  { value: "ACCOUNT_LOCKED", label: "ACCOUNT_LOCKED (계정 잠금)" },
  { value: "PASSWORD_EXPIRED", label: "PASSWORD_EXPIRED (비번 만료)" },
  { value: "SECURITY_MODULE_MISSING", label: "SECURITY_MODULE_MISSING (보안모듈)" },
  { value: "PORTAL_CHANGED", label: "PORTAL_CHANGED (포털 UI/변경)" },
  { value: "WORKER_LEASE_EXPIRED", label: "WORKER_LEASE_EXPIRED (워커 리스 만료)" },
  { value: "CANCELLED_BY_USER", label: "CANCELLED_BY_USER (사용자 취소)" },
  { value: "TERMINATED_BY_ADMIN", label: "TERMINATED_BY_ADMIN (관리자 강제 종료)" },
  { value: "UNKNOWN_ERROR", label: "UNKNOWN_ERROR (기타 오류)" },
];

const INTERNAL_MESSAGE_PATTERN =
  /(websquare|playwright|chrome|locator|traceback|exception|cipa\d+|cipm\d+|\(warn\)|\(info\)|\(error\)|worker|lease|bojogae-worker)/i;

export function needsExternalVerificationBeforeRetry(job) {
  if (!job) return false;
  if (job.requires_external_verification) return true;
  const status = String(job.status || "").toUpperCase();
  if (status !== "FAILED") return false;
  const outcome = String(job.outcome || "").toUpperCase();
  const errorCode = String(job.error_code || "").toUpperCase();
  return outcome === "UNKNOWN" || errorCode === "WORKER_LEASE_EXPIRED";
}

export function getCustomerFriendlyJobMessage(job) {
  if (!job) return "";
  const status = String(job.status || "").toUpperCase();
  const outcome = String(job.outcome || "").toUpperCase();
  const errorCode = String(job.error_code || "").toUpperCase();
  const raw = String(job.customer_message || job.message || "").trim();

  if (status === "COMPLETED") {
    if (String(job.coverage_analysis_status || "").toUpperCase() === "CLAIM_HISTORY_ONLY") {
      return "KB손해보험 업계보상력이 고객 문서함에 저장되었습니다.";
    }
    if (outcome === "ALREADY_REGISTERED") {
      return "이미 등록된 고객으로 확인되었습니다.";
    }
    return "보험사 고객등록이 완료되었습니다.";
  }

  if (status === "FAILED") {
    if (errorCode === "TERMINATED_BY_ADMIN") {
      if (outcome === "UNKNOWN") {
        return "관리자에 의해 진행 중인 작업이 강제 종료되었습니다. 중복 등록·팩스 발송 방지를 위해 보험사 포털에서 등록 및 동의서 반영 여부를 먼저 확인한 뒤 필요 시 재신청해 주세요.";
      }
      return "관리자에 의해 대기 중인 요청이 종료되었습니다. 필요 시 다시 신청해 주세요.";
    }
    if (
      raw &&
      !INTERNAL_MESSAGE_PATTERN.test(raw) &&
      /(서약서|금융소비자|금소법|필수\s*서명|전자서명|필수\s*교육|보수교육|의무교육)/.test(raw)
    ) {
      return raw;
    }
    if (errorCode === "CANCELLED_BY_USER") {
      return "요청이 취소되었습니다.";
    }
    if (errorCode === "OTP_TIMEOUT") {
      return "휴대폰 인증번호 입력 시간이 만료되었습니다. 재신청 후 새 인증번호를 입력해 주세요.";
    }
    if (errorCode === "LOGIN_FAILED") {
      return "보험사 계정 로그인에 실패했습니다. [보험사 계정 등록]에서 아이디·비밀번호를 확인해 주세요.";
    }
    if (errorCode === "ACCOUNT_LOCKED") {
      return "보험사 계정이 잠겨 있어 진행할 수 없습니다. 보험사 포털에서 잠금 해제 후 다시 시도해 주세요.";
    }
    if (errorCode === "PASSWORD_EXPIRED") {
      return "보험사 비밀번호 유효기간이 만료되었습니다. 보험사 포털에서 비밀번호를 변경한 뒤 계정을 수정해 주세요.";
    }
    if (errorCode === "FAX_CONSENT_TIMEOUT") {
      const arsGuide = getLifeInsurerArsGuide(job.insurer_code);
      if (arsGuide) {
        if (raw && !INTERNAL_MESSAGE_PATTERN.test(raw) && raw.includes(arsGuide.arsPhone)) {
          return raw;
        }
        return getLifeInsurerArsFallbackMessage(job.insurer_code, "FAILED", errorCode, raw);
      }
      return "가입설계동의서 반영이 지연되고 있습니다. 잠시 후 다시 시도하거나, 이미 동의가 완료된 경우 팩스 발송 옵션을 해제해 재신청해 주세요.";
    }
    if (errorCode === "VALIDATION_ERROR") {
      if (raw && !INTERNAL_MESSAGE_PATTERN.test(raw)) {
        return raw;
      }
      return "입력하신 고객 정보(성함·연락처·주소·직업)를 확인한 뒤 다시 신청해 주세요.";
    }
    if (outcome === "UNKNOWN" || errorCode === "WORKER_LEASE_EXPIRED") {
      return "진행 중 연결이 끊겨 보험사 반영 여부를 확인하지 못했습니다. 중복 등록·팩스 발송 방지를 위해 보험사 포털에서 등록 및 동의서 반영 여부를 먼저 확인한 뒤 필요 시 재신청해 주세요.";
    }
    if (
      errorCode === "SECURITY_MODULE_MISSING" ||
      errorCode === "PORTAL_CHANGED" ||
      errorCode === "UNKNOWN_ERROR"
    ) {
      return "일시적인 처리 오류가 발생했습니다. 잠시 후 다시 신청해 주시고, 문제가 반복되면 고객센터로 문의해 주세요.";
    }
    if (raw && !INTERNAL_MESSAGE_PATTERN.test(raw)) {
      return raw;
    }
    return "일시적인 처리 오류가 발생했습니다. 잠시 후 다시 신청해 주세요.";
  }

  if (raw && !INTERNAL_MESSAGE_PATTERN.test(raw)) {
    return raw;
  }
  if (status === "QUEUED") return "고객등록 요청이 접수되었습니다. 순서대로 자동 진행됩니다.";
  if (status === "WAITING_OTP") return "휴대폰으로 발송된 인증번호를 입력해 주세요.";
  if (status === "FAX_PENDING") return "가입설계동의서 팩스를 발송하고 있습니다.";
  if (status === "FAX_SENT") {
    if (hasLifeInsurerArsGuide(job.insurer_code)) {
      return getLifeInsurerArsFallbackMessage(job.insurer_code, status, errorCode, raw);
    }
    return "동의서 팩스 발송이 완료되어 보험사 반영을 기다리고 있습니다.";
  }
  return "보험사 고객등록을 진행하고 있습니다.";
}

export const FAX_STATUS_META = {
  QUEUED: { label: "팩스 대기", color: "default" },
  CLAIMED: { label: "팩스 할당", color: "info" },
  SENDING: { label: "팩스 전송중", color: "warning" },
  SUCCESS: { label: "팩스 전송완료", color: "success" },
  FAILED: { label: "팩스 실패", color: "error" },
  UNKNOWN: { label: "결과 미상", color: "warning" },
  EXPIRED: { label: "팩스 만료", color: "error" },
};

export const LOGIN_CHECK_META = {
  UNVERIFIED: { label: "미검증", color: "default" },
  VALID: { label: "정상 연동", color: "success" },
  INVALID: { label: "아이디/비번 오류", color: "error" },
  ACCOUNT_LOCKED: { label: "계정 잠김", color: "error" },
  PASSWORD_EXPIRED: { label: "비밀번호 만료", color: "warning" },
  TIMEOUT: { label: "시간 초과", color: "warning" },
};

export function extractAutomationError(
  error,
  fallback = "보험사 자동화 요청 처리 중 오류가 발생했습니다."
) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail.map((item) => item?.msg || JSON.stringify(item)).join(", ");
  }
  return error?.message || fallback;
}

export function getOccupationGradeColor(grade) {
  const g = String(grade || "").trim();
  if (g === "1급" || g === "비위험") return "success";
  if (g === "2급" || g === "중위험") return "warning";
  if (g === "3급" || g === "고위험" || g.includes("제한")) return "error";
  return "default";
}

export const INSURER_JOBS_CHANGED_EVENT = "bojogae:insurer-jobs-changed";

export function notifyInsurerJobsChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(INSURER_JOBS_CHANGED_EVENT));
  }
}

export const INSURER_OPEN_OTP_DIALOG_EVENT = "bojogae:insurer-open-otp-dialog";

export function requestOpenInsurerOtpDialog(jobId = "") {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(INSURER_OPEN_OTP_DIALOG_EVENT, {
        detail: { jobId: jobId || "" },
      })
    );
  }
}

export const INSURER_OPEN_ARS_DIALOG_EVENT = "bojogae:insurer-open-ars-dialog";

export function requestOpenInsurerArsDialog(job) {
  if (typeof window !== "undefined" && job) {
    window.dispatchEvent(
      new CustomEvent(INSURER_OPEN_ARS_DIALOG_EVENT, {
        detail: { job },
      })
    );
  }
}

export function getInsurerRegistrationUnitCost(pricing) {
  if (pricing?.is_beta_free) {
    return 0;
  }
  const apiCost = Number(pricing?.point_cost);
  if (Number.isFinite(apiCost) && apiCost >= 0) {
    return apiCost;
  }
  const kstYear = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Seoul",
      year: "numeric",
    }).format(new Date())
  );
  return kstYear < 2027 ? 3 : 5;
}

export const insurerAutomationApi = {
  listInsurers: () =>
    api.get("/api/v1/insurer-automation/insurers").then((r) => r.data.items || []),
  getPricing: () =>
    api.get("/api/v1/insurer-automation/pricing").then((r) => r.data),
  searchOccupations: (insurerCode, params = {}) =>
    api
      .get(`/api/v1/insurer-automation/insurers/${insurerCode}/occupations`, params)
      .then((r) => r.data),
  listAccounts: () =>
    api.get("/api/v1/insurer-automation/accounts").then((r) => r.data.items || []),
  saveAccount: (insurerCode, body) =>
    api.put(`/api/v1/insurer-automation/accounts/${insurerCode}`, body).then((r) => r.data),
  deleteAccount: (insurerCode) =>
    api.delete(`/api/v1/insurer-automation/accounts/${insurerCode}`),
  getAgentSignature: () =>
    api.get("/api/v1/insurer-automation/agent-signature").then((r) => r.data),
  saveAgentSignature: (signatureDataUrl) =>
    api
      .put("/api/v1/insurer-automation/agent-signature", {
        signature_data_url: signatureDataUrl,
      })
      .then((r) => r.data),
  deleteAgentSignature: () =>
    api.delete("/api/v1/insurer-automation/agent-signature"),
  listJobs: (params = {}) =>
    api.get("/api/v1/insurer-automation/jobs", params).then((r) => r.data.items || []),
  listPendingOtps: () =>
    api.get("/api/v1/insurer-automation/otp-pending").then((r) => r.data),
  createJob: (body) =>
    api.post("/api/v1/insurer-automation/jobs", body).then((r) => r.data),
  getJob: (jobId) =>
    api.get(`/api/v1/insurer-automation/jobs/${jobId}`).then((r) => r.data),
  getFaxReceipt: (jobId) =>
    api.get(`/api/v1/insurer-automation/jobs/${jobId}/fax-receipt`, {}, { responseType: "blob" })
      .then((r) => r.data),
  retryJob: (jobId, body = {}) =>
    api.post(`/api/v1/insurer-automation/jobs/${jobId}/retry`, body).then((r) => r.data),
  applyOtherInsurers: (jobId, body = {}) =>
    api.post(`/api/v1/insurer-automation/jobs/${jobId}/apply-other`, body).then((r) => r.data),
  retryCoverage: (jobId) =>
    api.post(`/api/v1/insurer-automation/jobs/${jobId}/retry-coverage`, {}).then((r) => r.data),
  retryClaimHistory: (jobId) =>
    api.post(`/api/v1/insurer-automation/jobs/${jobId}/retry-claim-history`, {}).then((r) => r.data),
  submitOtp: (jobId, body) =>
    api.post(`/api/v1/insurer-automation/jobs/${jobId}/otp`, body).then((r) => r.data),
  resendOtp: (jobId, body) =>
    api.post(`/api/v1/insurer-automation/jobs/${jobId}/otp/resend`, body).then((r) => r.data),
  cancelJob: (jobId) =>
    api.post(`/api/v1/insurer-automation/jobs/${jobId}/cancel`, {}).then((r) => r.data),
  deleteFailedJob: (jobId) =>
    api.delete(`/api/v1/insurer-automation/jobs/${jobId}`).then((r) => r.data),
  deleteFailedJobs: (params = {}) =>
    api.delete("/api/v1/insurer-automation/jobs/failed", params).then((r) => r.data),
  deleteSelectedFailedJobs: (body) =>
    api.post("/api/v1/insurer-automation/jobs/failed/delete", body).then((r) => r.data),
};

export const adminInsurerAutomationApi = {
  listJobs: (params = {}) =>
    api.get("/api/v1/admin/insurer-automation/jobs", params).then((r) => r.data),
  getJobDetail: (jobId) =>
    api.get(`/api/v1/admin/insurer-automation/jobs/${jobId}`).then((r) => r.data),
  forceTerminateJob: (jobId, body = {}) =>
    api
      .post(`/api/v1/admin/insurer-automation/jobs/${jobId}/force-terminate`, body)
      .then((r) => r.data),
};
