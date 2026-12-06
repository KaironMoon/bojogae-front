export const FAX_SOURCE_META = {
  CLAIM: { label: "청구 서류 팩스", shortLabel: "청구 팩스", color: "primary" },
  CONSENT: { label: "가입설계동의서 팩스", shortLabel: "동의서 팩스", color: "info" },
  OTHER: { label: "기타 팩스", shortLabel: "기타", color: "default" },
};

export const UNIFIED_FAX_STATUS_META = {
  QUEUED: { label: "대기열", color: "default" },
  CLAIMED: { label: "워커 할당", color: "info" },
  PENDING: { label: "발송 대기", color: "warning" },
  SENDING: { label: "전송 중", color: "warning" },
  SUCCESS: { label: "발송 성공", color: "success" },
  FAILED: { label: "발송 실패", color: "error" },
  UNKNOWN: { label: "결과 미상", color: "warning" },
  EXPIRED: { label: "만료됨", color: "error" },
};

export const FAX_STATUS_FILTER_OPTIONS = [
  { value: "", label: "전체 상태" },
  { value: "ACTIVE", label: "진행 중 (대기·할당·전송)" },
  { value: "SUCCESS", label: "발송 성공" },
  { value: "ISSUE", label: "실패 · 확인 필요" },
  { value: "FAILED", label: "발송 실패" },
  { value: "UNKNOWN", label: "확인 필요 / 결과 미상" },
  { value: "EXPIRED", label: "만료됨" },
];

const PENDING_STATUSES = new Set(["QUEUED", "CLAIMED", "PENDING", "SENDING"]);
const ISSUE_STATUSES = new Set(["FAILED", "UNKNOWN", "EXPIRED"]);

export function classifyFaxStatusGroup(status) {
  const norm = String(status || "").toUpperCase();
  if (norm === "SUCCESS") return "SUCCESS";
  if (PENDING_STATUSES.has(norm)) return "PENDING";
  if (ISSUE_STATUSES.has(norm)) return "ISSUE";
  return "ISSUE";
}

export function isEndpointUnavailable(error) {
  const status = error?.response?.status;
  return status === 404 || status === 405 || status === 501;
}

export function toKstDateKey(isoStr) {
  if (!isoStr) return "";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return "";
  const kst = new Date(d.getTime() + 9 * 3600 * 1000);
  return kst.toISOString().slice(0, 10);
}

export function toBucketKey(kstDateStr, granularity = "day") {
  if (!kstDateStr || kstDateStr.length < 10) return "";
  if (granularity === "month") return kstDateStr.slice(0, 7);
  if (granularity === "week") {
    const [y, m, d] = kstDateStr.split("-").map(Number);
    const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
    const day = dt.getUTCDay(); // 0=Sun..6=Sat
    const diffToMon = day === 0 ? -6 : 1 - day;
    dt.setUTCDate(dt.getUTCDate() + diffToMon);
    return dt.toISOString().slice(0, 10);
  }
  return kstDateStr.slice(0, 10);
}

function summarizeClaimInsurers(deliveries = []) {
  if (!Array.isArray(deliveries) || deliveries.length === 0) return "보험사 미지정";
  if (deliveries.length <= 2) {
    return deliveries.map((d) => d?.insurer_name || d?.insurer_id || "-").join(", ");
  }
  const first = deliveries[0]?.insurer_name || deliveries[0]?.insurer_id || "-";
  const second = deliveries[1]?.insurer_name || deliveries[1]?.insurer_id || "-";
  return `${first}, ${second} 외 ${deliveries.length - 2}곳`;
}

function normalizeStatusCode(rawStatus, fallback = "PENDING") {
  const s = String(rawStatus || "").toUpperCase();
  if (UNIFIED_FAX_STATUS_META[s]) return s;
  if (s === "STORED") return "PENDING";
  return fallback;
}

export function normalizeDedicatedFaxItem(item) {
  if (!item || typeof item !== "object") return null;
  const sourceType = FAX_SOURCE_META[String(item.source_type || "").toUpperCase()]
    ? String(item.source_type).toUpperCase()
    : "OTHER";
  const status = normalizeStatusCode(item.status, "PENDING");
  return {
    id: String(item.id ?? item.fax_job_id ?? `${sourceType.toLowerCase()}:${item.source_ref_id ?? ""}`),
    fax_job_id: item.fax_job_id ?? item.id ?? null,
    source_type: sourceType,
    source_ref_id: item.source_ref_id ?? null,
    status,
    insurer_name: item.insurer_name || "-",
    insurer_code: item.insurer_code || null,
    fax_number_masked: item.fax_number_masked || null,
    pages: Number(item.pages || 0),
    pages_sent: item.pages_sent != null ? Number(item.pages_sent) : null,
    point_cost: Number(item.point_cost || 0),
    refunded_points: Number(item.refunded_points || 0),
    point_status: item.point_status || null,
    has_review_required: Boolean(item.has_review_required || item.point_status === "REVIEW_REQUIRED"),
    error_code: item.error_code || null,
    failure_reason: item.failure_reason || null,
    worker_id: item.worker_id || null,
    receipt_available: Boolean(item.receipt_available),
    user_id: item.user_id ?? null,
    user_name: item.user_name || null,
    user_nickname: item.user_nickname || null,
    user_display_name: item.user_display_name || null,
    user_email: item.user_email || null,
    customer_name: item.customer_name || null,
    customer_rrn_masked: item.customer_rrn_masked || null,
    requested_at: item.requested_at || item.created_at || null,
    completed_at: item.completed_at || null,
    duration_seconds: Number(item.duration_seconds || 0),
    deliveries: Array.isArray(item.deliveries) ? item.deliveries : undefined,
    attempts: Array.isArray(item.attempts) ? item.attempts : undefined,
    raw_message: item.raw_message || null,
    fallback_mode: Boolean(item.fallback_mode),
  };
}

export function normalizeClaimToFaxItem(claim) {
  if (!claim || typeof claim !== "object") return null;
  if (claim.save_mode === "FILE" && claim.status === "STORED") {
    return null;
  }
  const deliveries = Array.isArray(claim.deliveries) ? claim.deliveries : [];
  const insurerNames = deliveries.map((d) => d?.insurer_name).filter(Boolean);
  const status = normalizeStatusCode(claim.status, "PENDING");
  const hasReviewRequired = Boolean(claim.has_review_required);
  return {
    id: `claim:${claim.id}`,
    fax_job_id: null,
    source_type: "CLAIM",
    source_ref_id: claim.id,
    status,
    insurer_name: summarizeClaimInsurers(deliveries),
    insurer_names: insurerNames,
    insurer_code: deliveries[0]?.insurer_id || null,
    fax_number_masked: null,
    pages: Number(claim.total_pages || 0),
    pages_sent: null,
    point_cost: Number(claim.point_cost || 0),
    refunded_points: Number(claim.refunded_points || 0),
    point_status: hasReviewRequired ? "REVIEW_REQUIRED" : claim.refunded_points > 0 ? "REFUNDED" : null,
    has_review_required: hasReviewRequired,
    error_code: null,
    failure_reason: claim.latest_failure_reason || null,
    worker_id: null,
    receipt_available: false,
    user_id: claim.user_id ?? null,
    user_name: claim.user_name || null,
    user_nickname: claim.user_nickname || null,
    user_display_name: claim.user_display_name || null,
    user_email: claim.user_email || null,
    customer_name: null,
    customer_rrn_masked: null,
    requested_at: claim.created_at || null,
    completed_at: null,
    duration_seconds: 0,
    delivery_count: Number(claim.delivery_count || deliveries.length || 0),
    deliveries,
    raw_claim: claim,
    fallback_mode: true,
  };
}

export function normalizeClaimDetailToFaxDetail(detail) {
  if (!detail || typeof detail !== "object") return null;
  const base = normalizeClaimToFaxItem(detail) || {
    id: `claim:${detail.id}`,
    fax_job_id: null,
    source_type: "CLAIM",
    source_ref_id: detail.id,
    status: normalizeStatusCode(detail.status, "PENDING"),
    insurer_name: summarizeClaimInsurers(detail.deliveries),
    insurer_code: detail.deliveries?.[0]?.insurer_id || null,
    pages: Number(detail.total_pages || 0),
    point_cost: Number(detail.point_cost || 0),
    refunded_points: Number(detail.refunded_points || 0),
    has_review_required: Boolean(detail.has_review_required),
    user_id: detail.user_id ?? null,
    user_name: detail.user_name || null,
    user_nickname: detail.user_nickname || null,
    user_display_name: detail.user_display_name || null,
    user_email: detail.user_email || null,
    requested_at: detail.created_at || null,
  };
  const faxHistory = Array.isArray(detail.fax_history) ? detail.fax_history : [];
  const latestAttempt = faxHistory[0] || null;
  return {
    ...base,
    error_code: latestAttempt?.error_code || base.error_code,
    failure_reason: latestAttempt?.failure_reason || base.failure_reason,
    worker_id: latestAttempt?.worker_id || null,
    completed_at: latestAttempt?.completed_at || null,
    receipt_available: Boolean(latestAttempt?.receipt_available),
    deliveries: Array.isArray(detail.deliveries) ? detail.deliveries : [],
    attempts: faxHistory,
    files: Array.isArray(detail.files) ? detail.files : [],
    save_mode: detail.save_mode || null,
    claim_category: detail.claim_category || null,
    accident_type: detail.accident_type || null,
    is_group_silson: Boolean(detail.is_group_silson),
    original_available: Boolean(detail.original_available),
    original_expires_at: detail.original_expires_at || null,
    fallback_mode: true,
  };
}

export function normalizeInsurerJobToFaxItem(job) {
  if (!job || typeof job !== "object") return null;
  const hasFaxActivity =
    Boolean(job.consent_fax_job_id) ||
    Boolean(job.fax_status) ||
    job.status === "FAX_PENDING" ||
    job.status === "FAX_SENT";
  if (!hasFaxActivity) return null;

  const faxStatusObj = job.fax_status || {};
  let derivedStatus;
  if (faxStatusObj.status) {
    derivedStatus = normalizeStatusCode(faxStatusObj.status, "PENDING");
  } else if (job.status === "FAX_PENDING") {
    derivedStatus = "SENDING";
  } else if (job.status === "FAX_SENT") {
    derivedStatus = "SUCCESS";
  } else if (job.status === "FAILED" && job.error_code === "FAX_CONSENT_TIMEOUT") {
    derivedStatus = "FAILED";
  } else {
    derivedStatus = "PENDING";
  }

  const errorCode =
    faxStatusObj.error_code ||
    (job.error_code === "FAX_CONSENT_TIMEOUT" ? job.error_code : null);
  const failureReason =
    faxStatusObj.failure_reason ||
    (derivedStatus === "FAILED" || derivedStatus === "UNKNOWN" || derivedStatus === "EXPIRED"
      ? job.raw_message || job.customer_message || null
      : null);

  return {
    id: `consent:${job.job_id}`,
    fax_job_id: job.consent_fax_job_id || null,
    source_type: "CONSENT",
    source_ref_id: job.job_id,
    status: derivedStatus,
    insurer_name: job.insurer_name || job.insurer_code || "-",
    insurer_code: job.insurer_code || null,
    fax_number_masked: job.fax_number_masked || null,
    pages: Number(faxStatusObj.pages || 0),
    pages_sent: faxStatusObj.pages_sent != null ? Number(faxStatusObj.pages_sent) : null,
    point_cost: 0,
    refunded_points: 0,
    point_status: null,
    has_review_required: false,
    error_code: errorCode,
    failure_reason: failureReason,
    worker_id: job.worker_id || faxStatusObj.worker_id || null,
    receipt_available: Boolean(faxStatusObj.receipt_available),
    user_id: job.user_id ?? null,
    user_name: job.user_name || null,
    user_nickname: job.user_nickname || null,
    user_display_name: job.user_display_name || null,
    user_email: job.user_email || null,
    customer_name: job.customer_name || null,
    customer_rrn_masked: job.customer_rrn_masked || null,
    requested_at: faxStatusObj.created_at || job.created_at || null,
    completed_at: faxStatusObj.completed_at || job.completed_at || null,
    duration_seconds: Number(job.duration_seconds || 0),
    job_status: job.status || null,
    raw_message: job.raw_message || null,
    customer_message: job.customer_message || null,
    raw_job: job,
    fallback_mode: true,
  };
}

function parseTimestamp(iso) {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

export function mergeAndFilterFaxItems(items = [], filters = {}) {
  const {
    source_type: sourceType = "",
    status = "",
    review_only: reviewOnly = false,
    date_from: dateFrom = "",
    date_to: dateTo = "",
    q = "",
    page = 1,
    page_size: pageSize = 20,
  } = filters || {};

  const normSource = String(sourceType || "").toUpperCase();
  const normStatus = String(status || "").toUpperCase();
  const normQuery = String(q || "").trim().toLowerCase();

  const filtered = (items || []).filter((item) => {
    if (!item) return false;
    if (normSource && normSource !== "ALL" && item.source_type !== normSource) {
      return false;
    }
    if (normStatus) {
      if (normStatus === "ACTIVE") {
        if (classifyFaxStatusGroup(item.status) !== "PENDING") return false;
      } else if (normStatus === "ISSUE") {
        if (classifyFaxStatusGroup(item.status) !== "ISSUE") return false;
      } else if (item.status !== normStatus) {
        return false;
      }
    }
    if (reviewOnly && !item.has_review_required) {
      return false;
    }
    if (dateFrom || dateTo) {
      const dateKey = toKstDateKey(item.requested_at);
      if (!dateKey) return false;
      if (dateFrom && dateKey < dateFrom) return false;
      if (dateTo && dateKey > dateTo) return false;
    }
    if (normQuery) {
      const haystacks = [
        item.id,
        item.fax_job_id,
        item.source_ref_id,
        item.insurer_name,
        item.insurer_code,
        item.user_name,
        item.user_nickname,
        item.user_display_name,
        item.user_email,
        item.user_id != null ? String(item.user_id) : "",
        item.customer_name,
        item.error_code,
        item.failure_reason,
        item.worker_id,
      ];
      const matched = haystacks.some((val) =>
        val ? String(val).toLowerCase().includes(normQuery) : false
      );
      if (!matched) return false;
    }
    return true;
  });

  filtered.sort((a, b) => parseTimestamp(b.requested_at) - parseTimestamp(a.requested_at));

  const safePageSize = Math.max(1, Number(pageSize) || 20);
  const total = filtered.length;
  const totalPages = total === 0 ? 0 : Math.ceil(total / safePageSize);
  const safePage = totalPages === 0 ? 1 : Math.min(Math.max(1, Number(page) || 1), totalPages);
  const start = (safePage - 1) * safePageSize;

  return {
    items: filtered.slice(start, start + safePageSize),
    all_filtered: filtered,
    page: safePage,
    page_size: safePageSize,
    total,
    total_pages: totalPages,
  };
}

export function buildFallbackFaxSummary(claimSummary = null, consentItems = [], claimItems = []) {
  const todayStr = toKstDateKey(new Date().toISOString());

  let claimSuccess = Number(claimSummary?.fax_success_count || 0);
  let claimPending = Number(claimSummary?.fax_pending_count || 0);
  let claimIssue = Number(claimSummary?.fax_issue_count || 0);
  let claimTotal = claimSummary
    ? Math.max(
        0,
        Number(claimSummary.total_claims || 0) - Number(claimSummary.stored_only_count || 0)
      )
    : 0;
  let claimToday = Number(claimSummary?.today_claims || 0);

  if (!claimSummary && Array.isArray(claimItems)) {
    claimTotal = claimItems.length;
    claimToday = 0;
    claimSuccess = 0;
    claimPending = 0;
    claimIssue = 0;
    for (const item of claimItems) {
      if (!item) continue;
      if (toKstDateKey(item.requested_at) === todayStr) claimToday += 1;
      const grp = classifyFaxStatusGroup(item.status);
      if (grp === "SUCCESS") claimSuccess += 1;
      else if (grp === "PENDING") claimPending += 1;
      else claimIssue += 1;
    }
  }

  let consentTotal = 0;
  let consentToday = 0;
  let consentSuccess = 0;
  let consentPending = 0;
  let consentFailed = 0;
  let consentUnknown = 0;
  let consentPages = 0;

  for (const item of consentItems || []) {
    if (!item) continue;
    consentTotal += 1;
    if (toKstDateKey(item.requested_at) === todayStr) consentToday += 1;
    consentPages += Number(item.pages || 0);
    const grp = classifyFaxStatusGroup(item.status);
    if (grp === "SUCCESS") consentSuccess += 1;
    else if (grp === "PENDING") consentPending += 1;
    else if (item.status === "UNKNOWN") consentUnknown += 1;
    else consentFailed += 1;
  }

  let claimFailed = 0;
  let claimUnknown = 0;
  let claimPages = 0;
  let claimRefundedPoints = 0;
  for (const item of claimItems || []) {
    if (!item) continue;
    claimPages += Number(item.pages || 0);
    claimRefundedPoints += Number(item.refunded_points || 0);
    if (classifyFaxStatusGroup(item.status) === "ISSUE") {
      if (item.status === "UNKNOWN") claimUnknown += 1;
      else claimFailed += 1;
    }
  }
  if (claimSummary && claimIssue > claimFailed + claimUnknown) {
    claimFailed += claimIssue - (claimFailed + claimUnknown);
  }

  const totalCount = claimTotal + consentTotal;
  const successCount = claimSuccess + consentSuccess;
  const pendingCount = claimPending + consentPending;
  const issueCount = claimIssue + consentFailed + consentUnknown;
  const failedCount = claimFailed + consentFailed;
  const unknownCount = claimUnknown + consentUnknown;
  const completedTotal = successCount + issueCount;
  const successRatePct =
    completedTotal > 0 ? Math.round((successCount / completedTotal) * 1000) / 10 : 0;

  const totalFaxPoints =
    claimSummary?.total_fax_points != null
      ? Number(claimSummary.total_fax_points)
      : (claimItems || []).reduce((acc, item) => acc + Number(item?.point_cost || 0), 0);

  const reviewRequiredCount =
    claimSummary?.review_required_count != null
      ? Number(claimSummary.review_required_count)
      : (claimItems || []).filter((item) => item?.has_review_required).length;

  return {
    total_count: totalCount,
    today_count: claimToday + consentToday,
    claim_count: claimTotal,
    consent_count: consentTotal,
    success_count: successCount,
    pending_count: pendingCount,
    failed_count: failedCount,
    unknown_count: unknownCount,
    issue_count: issueCount,
    success_rate_pct: successRatePct,
    total_pages: claimPages + consentPages,
    total_fax_points: totalFaxPoints,
    refunded_fax_points: claimRefundedPoints,
    review_required_count: reviewRequiredCount,
  };
}

export function buildFallbackFaxAnalytics({
  claimItems = [],
  consentItems = [],
  claimSummary = null,
  kkomakData = null,
  params = {},
} = {}) {
  const { date_from: dateFrom = "", date_to: dateTo = "", granularity = "day" } = params || {};
  const allItems = [...(claimItems || []), ...(consentItems || [])].filter(Boolean);

  const scopedItems = allItems.filter((item) => {
    const dk = toKstDateKey(item.requested_at);
    if (!dk) return false;
    if (dateFrom && dk < dateFrom) return false;
    if (dateTo && dk > dateTo) return false;
    return true;
  });

  const kkomakByLabel = new Map();
  for (const row of kkomakData?.timeseries || []) {
    if (row?.label) kkomakByLabel.set(row.label, Number(row.fax_kkomak || 0));
  }

  let successCount = 0;
  let pendingCount = 0;
  let failedCount = 0;
  let unknownCount = 0;
  let claimCount = 0;
  let consentCount = 0;
  let totalPages = 0;
  let itemFaxKkomak = 0;
  let reviewRequiredCount = 0;

  const bucketMap = new Map();
  const insurerMap = new Map();
  const errorMap = new Map();
  const senderMap = new Map();

  for (const item of scopedItems) {
    const grp = classifyFaxStatusGroup(item.status);
    if (grp === "SUCCESS") successCount += 1;
    else if (grp === "PENDING") pendingCount += 1;
    else if (item.status === "UNKNOWN") unknownCount += 1;
    else failedCount += 1;

    if (item.source_type === "CLAIM") claimCount += 1;
    else if (item.source_type === "CONSENT") consentCount += 1;

    const pages = Number(item.pages || 0);
    const pts = Number(item.point_cost || 0);
    totalPages += pages;
    itemFaxKkomak += pts;
    if (item.has_review_required) reviewRequiredCount += 1;

    const dk = toKstDateKey(item.requested_at);
    const bk = toBucketKey(dk, granularity);
    if (bk) {
      if (!bucketMap.has(bk)) {
        bucketMap.set(bk, {
          label: bk,
          total_count: 0,
          success_count: 0,
          failed_count: 0,
          pending_count: 0,
          claim_count: 0,
          consent_count: 0,
          total_pages: 0,
          fax_kkomak: kkomakByLabel.get(bk) || 0,
          _item_kkomak: 0,
        });
      }
      const b = bucketMap.get(bk);
      b.total_count += 1;
      if (grp === "SUCCESS") b.success_count += 1;
      else if (grp === "PENDING") b.pending_count += 1;
      else b.failed_count += 1;
      if (item.source_type === "CLAIM") b.claim_count += 1;
      else if (item.source_type === "CONSENT") b.consent_count += 1;
      b.total_pages += pages;
      b._item_kkomak += pts;
    }

    const insNames =
      Array.isArray(item.insurer_names) && item.insurer_names.length > 0
        ? item.insurer_names
        : [item.insurer_name || "미지정"];
    for (const insName of insNames) {
      if (!insurerMap.has(insName)) {
        insurerMap.set(insName, {
          label: insName,
          sessions: 0,
          success_count: 0,
          issue_count: 0,
          pages: 0,
        });
      }
      const ins = insurerMap.get(insName);
      ins.sessions += 1;
      if (grp === "SUCCESS") ins.success_count += 1;
      else if (grp === "ISSUE") ins.issue_count += 1;
      ins.pages += pages;
    }

    if (grp === "ISSUE") {
      const errLabel = item.error_code || item.failure_reason || (item.status === "UNKNOWN" ? "결과 미상 (UNKNOWN)" : "기타 발송 실패");
      errorMap.set(errLabel, (errorMap.get(errLabel) || 0) + 1);
    }

    if (item.user_id != null) {
      const uid = String(item.user_id);
      if (!senderMap.has(uid)) {
        senderMap.set(uid, {
          user_id: item.user_id,
          name: item.user_name || item.user_nickname || item.user_display_name || `회원 #${item.user_id}`,
          email: item.user_email || "",
          total_count: 0,
          claim_count: 0,
          consent_count: 0,
          success_count: 0,
          issue_count: 0,
          total_pages: 0,
          fax_kkomak: 0,
        });
      }
      const u = senderMap.get(uid);
      u.total_count += 1;
      if (item.source_type === "CLAIM") u.claim_count += 1;
      else if (item.source_type === "CONSENT") u.consent_count += 1;
      if (grp === "SUCCESS") u.success_count += 1;
      else if (grp === "ISSUE") u.issue_count += 1;
      u.total_pages += pages;
      u.fax_kkomak += pts;
    }
  }

  // Merge kkomak timeseries buckets that have fax_kkomak even if recent items didn't hit them
  for (const [bk, kVal] of kkomakByLabel.entries()) {
    if (!bucketMap.has(bk)) {
      bucketMap.set(bk, {
        label: bk,
        total_count: 0,
        success_count: 0,
        failed_count: 0,
        pending_count: 0,
        claim_count: 0,
        consent_count: 0,
        total_pages: 0,
        fax_kkomak: kVal,
        _item_kkomak: 0,
      });
    }
  }

  const timeseries = Array.from(bucketMap.values())
    .map((b) => ({
      label: b.label,
      total_count: b.total_count,
      success_count: b.success_count,
      failed_count: b.failed_count,
      pending_count: b.pending_count,
      claim_count: b.claim_count,
      consent_count: b.consent_count,
      total_pages: b.total_pages,
      fax_kkomak: b.fax_kkomak || b._item_kkomak,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const totalCount = scopedItems.length;
  const issueCount = failedCount + unknownCount;
  const completedTotal = successCount + issueCount;
  const successRatePct =
    completedTotal > 0 ? Math.round((successCount / completedTotal) * 1000) / 10 : 0;

  const kkomakFaxTotal =
    kkomakData?.totals?.fax_kkomak != null
      ? Number(kkomakData.totals.fax_kkomak)
      : itemFaxKkomak;

  const byInsurer = Array.from(insurerMap.values())
    .sort((a, b) => b.sessions - a.sessions)
    .slice(0, 15)
    .map((row) => ({
      ...row,
      share_pct: totalCount > 0 ? Math.round((row.sessions / totalCount) * 1000) / 10 : 0,
      extra: `성공 ${row.success_count} · 실패/미상 ${row.issue_count} · ${row.pages.toLocaleString()}쪽`,
    }));

  const byErrorCode = Array.from(errorMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([label, count]) => ({
      label,
      sessions: count,
      share_pct: issueCount > 0 ? Math.round((count / issueCount) * 1000) / 10 : 0,
    }));

  const topSenders = Array.from(senderMap.values())
    .sort((a, b) => b.total_count - a.total_count || b.total_pages - a.total_pages)
    .slice(0, 20);

  return {
    source: "fallback",
    fallback_mode: true,
    schema_ready: true,
    totals: {
      total_count: totalCount,
      success_count: successCount,
      pending_count: pendingCount,
      failed_count: failedCount,
      unknown_count: unknownCount,
      issue_count: issueCount,
      success_rate_pct: successRatePct,
      claim_count: claimCount,
      consent_count: consentCount,
      total_pages: totalPages,
      fax_kkomak: kkomakFaxTotal,
      review_required_count:
        claimSummary?.review_required_count != null
          ? Number(claimSummary.review_required_count)
          : reviewRequiredCount,
      unique_senders: senderMap.size,
    },
    timeseries,
    by_source: [
      {
        label: "청구 서류 팩스",
        source_type: "CLAIM",
        sessions: claimCount,
        share_pct: totalCount > 0 ? Math.round((claimCount / totalCount) * 1000) / 10 : 0,
      },
      {
        label: "가입설계동의서 팩스",
        source_type: "CONSENT",
        sessions: consentCount,
        share_pct: totalCount > 0 ? Math.round((consentCount / totalCount) * 1000) / 10 : 0,
      },
    ],
    by_insurer: byInsurer,
    by_error_code: byErrorCode,
    top_senders: topSenders,
  };
}
