import api from "@/services/api-caller";

export const ACTIVE_JOB_STATUSES = new Set([
  "QUEUED",
  "CLAIMED",
  "RUNNING",
  "WAITING_OTP",
  "FAX_PENDING",
  "FAX_SENT",
]);

export const KB_JOB_PRESETS = [
  { value: "OFFICE_WORKER", label: "회사 사무직 종사자 (코드 B037)", code: "B037" },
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

export const ACQUIRE_PATHS = ["소개", "지인", "DB", "개척", "기존고객"];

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
  SAMSUNG_LIFE: "life-samsung",
  MIRAE_ASSET_LIFE: "life-miraeasset",
  SHINHAN_LIFE: "life-shinhan",
  HEUNGKUK_LIFE: "life-heungkuk",
  TONGYANG_LIFE: "life-dongyang",
  LINA_LIFE: "life-lina",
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
  SAMSUNG_LIFE: "#0052A4",
  MIRAE_ASSET_LIFE: "#F58220",
  SHINHAN_LIFE: "#0046FF",
  HEUNGKUK_LIFE: "#C80064",
  TONGYANG_LIFE: "#006DAA",
  LINA_LIFE: "#0072CE",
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
  SAMSUNG_LIFE: "/insurer-assets/life-samsung.png",
  MIRAE_ASSET_LIFE: "/insurer-assets/life-miraeasset.png",
  SHINHAN_LIFE: "/insurer-assets/life-shinhan.png",
  HEUNGKUK_LIFE: "/insurer-assets/life-heungkuk.png",
  TONGYANG_LIFE: "/insurer-assets/life-dongyang.png",
  LINA_LIFE: "/insurer-assets/life-lina.png",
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

  const rawSource = String(detail?.source || "").trim();
  const matchedPath = ACQUIRE_PATHS.find((path) => rawSource.includes(path)) || "소개";

  return {
    name: String(detail?.name || "").trim(),
    rrn: String(detail?.resident_number || "").trim(),
    phone: formatKoreanPhone(detail?.phone || ""),
    address_base: String(detail?.location?.address || detail?.region || "").trim(),
    address_detail: String(detail?.address_detail || "").trim(),
    acquire_path: matchedPath,
    job_preset,
    insurer_job_name,
    insurer_job_code: "",
  };
}

export const JOB_STATUS_META = {
  QUEUED: { label: "대기열 등록", color: "default" },
  CLAIMED: { label: "워커 할당", color: "info" },
  RUNNING: { label: "자동화 진행중", color: "primary" },
  WAITING_OTP: { label: "SMS 인증 대기", color: "warning" },
  FAX_PENDING: { label: "팩스 발송중", color: "secondary" },
  FAX_SENT: { label: "동의 반영 확인중", color: "info" },
  COMPLETED: { label: "등록 완료", color: "success" },
  FAILED: { label: "실패", color: "error" },
};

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

export const insurerAutomationApi = {
  listInsurers: () =>
    api.get("/api/v1/insurer-automation/insurers").then((r) => r.data.items || []),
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
  submitOtp: (jobId, body) =>
    api.post(`/api/v1/insurer-automation/jobs/${jobId}/otp`, body).then((r) => r.data),
  cancelJob: (jobId) =>
    api.post(`/api/v1/insurer-automation/jobs/${jobId}/cancel`, {}).then((r) => r.data),
};
