export const CLAIM_FAX_CHANGED_EVENT = "bojogae:claim-fax-changed";
export const CLAIM_FAX_STATUS_UPDATED_EVENT = "bojogae:claim-fax-status-updated";
export const CLAIM_FAX_OPEN_PROGRESS_EVENT = "bojogae:claim-fax-open-progress";

export const CLAIM_FAX_ACTIVE_STATUSES = new Set([
  "PENDING",
  "QUEUED",
  "CLAIMED",
  "SENDING",
]);

export const CLAIM_FAX_TERMINAL_STATUSES = new Set([
  "SUCCESS",
  "FAILED",
  "UNKNOWN",
]);

export const CLAIM_FAX_STATUS_META = {
  PENDING: { label: "발송 처리 중", color: "warning" },
  QUEUED: { label: "발송 대기", color: "default" },
  CLAIMED: { label: "발송 준비 중", color: "info" },
  SENDING: { label: "팩스 전송 중", color: "warning" },
  SUCCESS: { label: "발송 성공", color: "success" },
  FAILED: { label: "발송 실패", color: "error" },
  UNKNOWN: { label: "결과 확인 필요", color: "warning" },
  STORED: { label: "파일 저장 · 미전송", color: "default" },
};

const TRACKED_STORAGE_PREFIX = "bojogae.claimFaxTracked.v1:";
const ACKNOWLEDGED_STORAGE_PREFIX = "bojogae.claimFaxAcknowledged.v1:";
const BROWSER_NOTIFIED_STORAGE_PREFIX = "bojogae.claimFaxBrowserNotified.v1:";
const TRACKED_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_TRACKED_ENTRIES = 30;
const MAX_KEY_ENTRIES = 100;

export function normalizeFaxStatus(status) {
  return String(status || "").trim().toUpperCase();
}

export function isActiveFaxStatus(status) {
  return CLAIM_FAX_ACTIVE_STATUSES.has(normalizeFaxStatus(status));
}

export function isTerminalFaxStatus(status) {
  return CLAIM_FAX_TERMINAL_STATUSES.has(normalizeFaxStatus(status));
}

function defaultStorage() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function trackedStorageKey(userId) {
  return `${TRACKED_STORAGE_PREFIX}${userId || "anon"}`;
}

export function acknowledgedStorageKey(userId) {
  return `${ACKNOWLEDGED_STORAGE_PREFIX}${userId || "anon"}`;
}

export function browserNotifiedStorageKey(userId) {
  return `${BROWSER_NOTIFIED_STORAGE_PREFIX}${userId || "anon"}`;
}

function pickNewestAttempt(matches) {
  if (!matches.length) return null;
  let best = matches[0];
  let bestId = Number(best?.id);
  for (let i = 1; i < matches.length; i += 1) {
    const candidate = matches[i];
    const cid = Number(candidate?.id);
    if (Number.isFinite(cid) && (!Number.isFinite(bestId) || cid > bestId)) {
      best = candidate;
      bestId = cid;
    }
  }
  return best;
}

function findMatchingAttempt(delivery, faxHistory) {
  if (!Array.isArray(faxHistory) || faxHistory.length === 0) return null;
  const byDelivery = faxHistory.filter(
    (attempt) =>
      attempt &&
      attempt.delivery_id != null &&
      delivery.id != null &&
      String(attempt.delivery_id) === String(delivery.id)
  );
  if (byDelivery.length) return pickNewestAttempt(byDelivery);
  const byInsurerId = faxHistory.filter(
    (attempt) =>
      attempt &&
      attempt.insurer_id != null &&
      delivery.insurer_id != null &&
      String(attempt.insurer_id) === String(delivery.insurer_id)
  );
  if (byInsurerId.length) return pickNewestAttempt(byInsurerId);
  const byName = faxHistory.filter(
    (attempt) =>
      attempt &&
      attempt.insurer_name &&
      delivery.insurer_name &&
      attempt.insurer_name === delivery.insurer_name
  );
  return pickNewestAttempt(byName);
}

function resolveFallbackInsurer(fallbackInsurers, idx, deliveryOrAttempt) {
  if (!Array.isArray(fallbackInsurers) || fallbackInsurers.length === 0) return null;
  const targetId = deliveryOrAttempt?.insurer_id;
  if (targetId != null) {
    const byId = fallbackInsurers.find(
      (ins) => ins?.id != null && String(ins.id) === String(targetId)
    );
    if (byId) return byId;
  }
  return fallbackInsurers[idx] || null;
}

export function normalizeClaimFaxRequest(rawRequest, fallbackMeta = {}) {
  if (!rawRequest || rawRequest.id == null || String(rawRequest.id).trim() === "") {
    return null;
  }

  const id = String(rawRequest.id);
  const insuredName =
    String(
      rawRequest.insured_name ||
        rawRequest.claim?.insured_name ||
        fallbackMeta.insuredName ||
        ""
    ).trim() || "고객";
  const accidentDate = String(
    rawRequest.accident_date ||
      rawRequest.claim?.accident_date ||
      fallbackMeta.accidentDate ||
      ""
  ).trim();
  const createdAt = rawRequest.created_at || fallbackMeta.createdAt || "";
  const saveMode = rawRequest.save_mode || fallbackMeta.saveMode || "FAX";

  const deliveries = Array.isArray(rawRequest.deliveries) ? rawRequest.deliveries : [];
  const faxHistory = Array.isArray(rawRequest.fax_history) ? rawRequest.fax_history : [];
  const fallbackInsurers = Array.isArray(fallbackMeta.insurers)
    ? fallbackMeta.insurers
    : [];
  const fallbackFaxNumbers = fallbackMeta.faxNumbers || {};
  const fallbackItems = Array.isArray(fallbackMeta.items) ? fallbackMeta.items : [];

  let items = [];

  if (deliveries.length > 0) {
    const nonStored = deliveries.filter(
      (d) => normalizeFaxStatus(d?.status) !== "STORED"
    );
    const targetDeliveries =
      nonStored.length > 0
        ? nonStored
        : faxHistory.length > 0
          ? deliveries
          : [];

    items = targetDeliveries
      .map((d, idx) => {
        const attempt = findMatchingAttempt(d, faxHistory);
        const status = normalizeFaxStatus(attempt?.status || d?.status);
        const fallbackIns = resolveFallbackInsurer(fallbackInsurers, idx, d);
        const fallbackItem = fallbackItems[idx] || null;
        const insurerId = d?.insurer_id ?? attempt?.insurer_id ?? fallbackIns?.id ?? fallbackItem?.insurerId ?? null;
        const insurerName =
          String(
            d?.insurer_name ||
              attempt?.insurer_name ||
              fallbackIns?.name ||
              fallbackItem?.insurerName ||
              ""
          ).trim() || `보험사 ${idx + 1}`;
        const faxNumber = String(
          attempt?.fax_number ||
            d?.fax_number ||
            (insurerId != null ? fallbackFaxNumbers[insurerId] : "") ||
            fallbackIns?.fax_numbers?.[0] ||
            fallbackItem?.faxNumber ||
            ""
        ).trim();

        return {
          key: String(d?.id ?? attempt?.id ?? insurerId ?? `${insurerName}-${idx}`),
          deliveryId: d?.id ?? attempt?.delivery_id ?? null,
          attemptId: attempt?.id ?? null,
          insurerId,
          insurerName,
          faxNumber,
          pages: Number(d?.pages ?? attempt?.pages ?? fallbackItem?.pages ?? 0) || 0,
          status,
          requestedAt: attempt?.requested_at || d?.requested_at || "",
          completedAt: attempt?.completed_at || d?.completed_at || "",
          failureReason: String(
            attempt?.failure_reason || d?.failure_reason || ""
          ).trim(),
          pointCost: Number(attempt?.point_cost ?? d?.point_cost ?? 0) || 0,
          refundedPoints: Number(attempt?.refunded_points ?? d?.refunded_points ?? 0) || 0,
          pointStatus: String(attempt?.point_status || d?.point_status || "").trim(),
        };
      })
      .filter((item) => item.status && (nonStored.length === 0 || item.status !== "STORED"));
  } else if (faxHistory.length > 0) {
    items = faxHistory
      .map((attempt, idx) => {
        const status = normalizeFaxStatus(attempt?.status);
        const fallbackIns = resolveFallbackInsurer(fallbackInsurers, idx, attempt);
        const fallbackItem = fallbackItems[idx] || null;
        const insurerId =
          attempt?.insurer_id ?? fallbackIns?.id ?? fallbackItem?.insurerId ?? null;
        const insurerName =
          String(
            attempt?.insurer_name ||
              fallbackIns?.name ||
              fallbackItem?.insurerName ||
              ""
          ).trim() || `보험사 ${idx + 1}`;
        const faxNumber = String(
          attempt?.fax_number ||
            (insurerId != null ? fallbackFaxNumbers[insurerId] : "") ||
            fallbackIns?.fax_numbers?.[0] ||
            fallbackItem?.faxNumber ||
            ""
        ).trim();

        return {
          key: String(attempt?.delivery_id ?? attempt?.id ?? insurerId ?? `${insurerName}-${idx}`),
          deliveryId: attempt?.delivery_id ?? null,
          attemptId: attempt?.id ?? null,
          insurerId,
          insurerName,
          faxNumber,
          pages: Number(attempt?.pages ?? fallbackItem?.pages ?? 0) || 0,
          status,
          requestedAt: attempt?.requested_at || "",
          completedAt: attempt?.completed_at || "",
          failureReason: String(attempt?.failure_reason || "").trim(),
          pointCost: Number(attempt?.point_cost ?? 0) || 0,
          refundedPoints: Number(attempt?.refunded_points ?? 0) || 0,
          pointStatus: String(attempt?.point_status || "").trim(),
        };
      })
      .filter((item) => Boolean(item.status));
  }

  if (items.length === 0) {
    return null;
  }

  let pendingCount = 0;
  let successCount = 0;
  let failedCount = 0;
  let unknownCount = 0;

  for (const item of items) {
    if (isActiveFaxStatus(item.status)) {
      pendingCount += 1;
    } else if (item.status === "SUCCESS") {
      successCount += 1;
    } else if (item.status === "FAILED") {
      failedCount += 1;
    } else if (item.status === "UNKNOWN") {
      unknownCount += 1;
    }
  }

  const totalCount = items.length;
  const isActive = pendingCount > 0;
  const isFinished =
    totalCount > 0 &&
    pendingCount === 0 &&
    successCount + failedCount + unknownCount > 0;

  let overallOutcome = "SUCCESS";
  if (isActive) {
    overallOutcome = "PENDING";
  } else if (failedCount > 0 && successCount > 0) {
    overallOutcome = "PARTIAL_FAILED";
  } else if (failedCount > 0) {
    overallOutcome = "FAILED";
  } else if (unknownCount > 0) {
    overallOutcome = "UNKNOWN";
  }

  return {
    id,
    insuredName,
    accidentDate,
    createdAt,
    saveMode,
    items,
    pendingCount,
    successCount,
    failedCount,
    unknownCount,
    totalCount,
    isActive,
    isFinished,
    overallOutcome,
    updatedAt: Date.now(),
  };
}

export function makeClaimFaxResultKey(normalizedRequest) {
  if (!normalizedRequest || !normalizedRequest.id) return "";
  const items = Array.isArray(normalizedRequest.items) ? normalizedRequest.items : [];
  const suffix = items
    .map(
      (item) =>
        `${item.deliveryId ?? item.attemptId ?? item.insurerId ?? item.insurerName}=${item.status}`
    )
    .join(",");
  return `${normalizedRequest.id}:${suffix}`;
}

export function buildClaimFaxNotificationPayload(normalizedRequest) {
  if (!normalizedRequest) return null;
  const {
    insuredName,
    items = [],
    successCount = 0,
    failedCount = 0,
    unknownCount = 0,
    overallOutcome,
  } = normalizedRequest;

  const firstInsurer = items[0]?.insurerName || "보험사";
  const insurerSummary =
    items.length <= 1 ? firstInsurer : `${firstInsurer} 외 ${items.length - 1}곳`;
  const tag = `claim-fax-result:${makeClaimFaxResultKey(normalizedRequest)}`;

  if (overallOutcome === "FAILED") {
    const singleReason = items.length === 1 ? items[0]?.failureReason : "";
    return {
      title: "보험금 청구 팩스 발송 실패",
      body: singleReason
        ? `${insuredName} · ${firstInsurer} - ${singleReason}`
        : `${insuredName} · ${insurerSummary} 팩스 발송에 실패했습니다. 상세 사유를 확인해 주세요.`,
      tag,
      severity: "error",
      requireInteraction: true,
    };
  }

  if (overallOutcome === "PARTIAL_FAILED") {
    return {
      title: "보험금 청구 팩스 일부 실패",
      body: `${insuredName} · 성공 ${successCount}곳, 실패 ${failedCount}곳${
        unknownCount ? `, 확인 필요 ${unknownCount}곳` : ""
      } — 결과를 확인해 주세요.`,
      tag,
      severity: "warning",
      requireInteraction: true,
    };
  }

  if (overallOutcome === "UNKNOWN") {
    return {
      title: "보험금 청구 팩스 결과 확인 필요",
      body: `${insuredName} · ${insurerSummary} 팩스 전송 결과 확인이 필요합니다.`,
      tag,
      severity: "warning",
      requireInteraction: true,
    };
  }

  return {
    title: "보험금 청구 팩스 발송 완료",
    body: `${insuredName} · ${insurerSummary} 팩스 발송이 완료되었습니다.`,
    tag,
    severity: "success",
    requireInteraction: false,
  };
}

export function loadTrackedClaimFaxEntries(
  userId,
  storage = defaultStorage(),
  nowMs = Date.now()
) {
  if (!storage) return [];
  try {
    const raw = storage.getItem(trackedStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry) =>
        entry &&
        entry.id != null &&
        String(entry.id).trim() !== "" &&
        Array.isArray(entry.items) &&
        entry.items.length > 0 &&
        (!entry.updatedAt || nowMs - Number(entry.updatedAt) <= TRACKED_TTL_MS)
    );
  } catch {
    return [];
  }
}

export function saveTrackedClaimFaxEntries(
  userId,
  entries,
  storage = defaultStorage()
) {
  if (!storage) return;
  try {
    const list = Array.isArray(entries) ? entries.slice(-MAX_TRACKED_ENTRIES) : [];
    storage.setItem(trackedStorageKey(userId), JSON.stringify(list));
  } catch {
    // 저장 불가 환경 무시
  }
}

export function upsertTrackedClaimFaxEntry(
  userId,
  normalizedRequest,
  storage = defaultStorage(),
  nowMs = Date.now()
) {
  if (!normalizedRequest?.id) return [];
  const existing = loadTrackedClaimFaxEntries(userId, storage, nowMs);
  const filtered = existing.filter((entry) => String(entry.id) !== String(normalizedRequest.id));
  const next = [...filtered, { ...normalizedRequest, updatedAt: nowMs }];
  saveTrackedClaimFaxEntries(userId, next, storage);
  return next;
}

export function removeTrackedClaimFaxEntries(
  userId,
  requestIds,
  storage = defaultStorage()
) {
  const idSet = new Set((Array.isArray(requestIds) ? requestIds : [requestIds]).map(String));
  const existing = loadTrackedClaimFaxEntries(userId, storage);
  const next = existing.filter((entry) => !idSet.has(String(entry.id)));
  saveTrackedClaimFaxEntries(userId, next, storage);
  return next;
}

export function loadKeySet(storageKey, storage = defaultStorage()) {
  if (!storage || !storageKey) return new Set();
  try {
    const raw = storage.getItem(storageKey);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.map((item) => String(item)));
  } catch {
    return new Set();
  }
}

export function saveKeySet(
  storageKey,
  keysSet,
  storage = defaultStorage(),
  maxEntries = MAX_KEY_ENTRIES
) {
  if (!storage || !storageKey) return;
  try {
    const capped = Array.from(keysSet || []).slice(-maxEntries);
    storage.setItem(storageKey, JSON.stringify(capped));
  } catch {
    // 저장 불가 환경 무시
  }
}

export function trackClaimFaxRequest(rawRequest, fallbackMeta = {}, userId = "") {
  const normalized = normalizeClaimFaxRequest(rawRequest, fallbackMeta);
  if (!normalized) return null;
  upsertTrackedClaimFaxEntry(userId, normalized);
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(CLAIM_FAX_CHANGED_EVENT, {
        detail: { request: normalized },
      })
    );
  }
  return normalized;
}

export function untrackClaimFaxRequest(requestId, userId = "") {
  if (requestId == null || String(requestId).trim() === "") return;
  const id = String(requestId);
  removeTrackedClaimFaxEntries(userId, [id]);
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(CLAIM_FAX_CHANGED_EVENT, {
        detail: { removedId: id },
      })
    );
  }
}

export function notifyClaimFaxStatusUpdated(requestIds = []) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(CLAIM_FAX_STATUS_UPDATED_EVENT, {
        detail: {
          requestIds: (Array.isArray(requestIds) ? requestIds : [requestIds]).map(String),
        },
      })
    );
  }
}

export function requestOpenClaimFaxProgressDialog(requestId = "") {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(CLAIM_FAX_OPEN_PROGRESS_EVENT, {
        detail: { requestId: requestId ? String(requestId) : "" },
      })
    );
  }
}
