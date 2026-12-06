import apiCaller from "./api-caller";
import {
  buildFallbackFaxAnalytics,
  buildFallbackFaxSummary,
  isEndpointUnavailable,
  mergeAndFilterFaxItems,
  normalizeClaimDetailToFaxDetail,
  normalizeClaimToFaxItem,
  normalizeDedicatedFaxItem,
  normalizeInsurerJobToFaxItem,
} from "./admin-fax-utils";
import { downloadClaimBlob, getAdminClaimDetail, getAdminClaims } from "./claim-service";
import { adminInsurerAutomationApi } from "./insurer-automation-service";

async function fetchFallbackSources({ q = "", signal } = {}) {
  const [claimsRes, insurerRes] = await Promise.allSettled([
    getAdminClaims({ page: 1, page_size: 100, q: q || undefined }, signal),
    adminInsurerAutomationApi.listJobs({ page: 1, page_size: 100, q: q || undefined }),
  ]);

  if (claimsRes.status === "rejected" && insurerRes.status === "rejected") {
    throw claimsRes.reason || insurerRes.reason || new Error("팩스 발송 이력을 불러오지 못했습니다.");
  }

  const claimsData = claimsRes.status === "fulfilled" ? claimsRes.value : null;
  const insurerData = insurerRes.status === "fulfilled" ? insurerRes.value : null;

  const claimItems = (claimsData?.items || []).map(normalizeClaimToFaxItem).filter(Boolean);
  const consentItems = (insurerData?.items || []).map(normalizeInsurerJobToFaxItem).filter(Boolean);

  return {
    claimsData,
    insurerData,
    claimItems,
    consentItems,
    mergedItems: [...claimItems, ...consentItems],
  };
}

export async function getAdminFaxJobs(params = {}, signal) {
  const cleanParams = {
    page: params.page || 1,
    page_size: params.page_size || 20,
    source_type: params.source_type && params.source_type !== "ALL" ? params.source_type : undefined,
    status: params.status || undefined,
    review_only: params.review_only ? true : undefined,
    date_from: params.date_from || undefined,
    date_to: params.date_to || undefined,
    q: params.q?.trim() || undefined,
  };

  try {
    const response = await apiCaller.get("/api/v1/admin/fax-jobs", cleanParams, { signal });
    const data = response.data || {};
    return {
      items: (data.items || []).map(normalizeDedicatedFaxItem).filter(Boolean),
      page: data.page || 1,
      page_size: data.page_size || cleanParams.page_size,
      total: Number(data.total || 0),
      total_pages: Number(data.total_pages || 0),
      summary: data.summary || null,
      source: "dedicated",
      fallback_mode: false,
    };
  } catch (err) {
    if (!isEndpointUnavailable(err)) {
      throw err;
    }
  }

  const { claimsData, claimItems, consentItems, mergedItems } = await fetchFallbackSources({
    q: cleanParams.q,
    signal,
  });

  const filtered = mergeAndFilterFaxItems(mergedItems, cleanParams);
  const summary = buildFallbackFaxSummary(claimsData?.summary || null, consentItems, claimItems);

  return {
    items: filtered.items,
    page: filtered.page,
    page_size: filtered.page_size,
    total: filtered.total,
    total_pages: filtered.total_pages,
    summary,
    source: "fallback",
    fallback_mode: true,
  };
}

export async function getAdminFaxJobDetail(idOrItem, signal) {
  const isObject = idOrItem && typeof idOrItem === "object";
  const rawId = isObject ? String(idOrItem.id || "") : String(idOrItem || "");
  const sourceType = isObject ? idOrItem.source_type : null;
  const sourceRefId = isObject ? idOrItem.source_ref_id : null;
  const skipDedicated =
    (isObject && idOrItem.fallback_mode) ||
    rawId.startsWith("claim:") ||
    rawId.startsWith("consent:");

  if (!skipDedicated && rawId) {
    try {
      const response = await apiCaller.get(`/api/v1/admin/fax-jobs/${encodeURIComponent(rawId)}`, {}, { signal });
      return {
        ...normalizeDedicatedFaxItem(response.data),
        fallback_mode: false,
      };
    } catch (err) {
      if (!isEndpointUnavailable(err) || (!sourceType && !rawId.includes(":"))) {
        throw err;
      }
    }
  }

  if (sourceType === "CLAIM" || rawId.startsWith("claim:")) {
    const claimId = sourceRefId ?? rawId.slice("claim:".length);
    const detail = await getAdminClaimDetail(claimId, signal);
    return normalizeClaimDetailToFaxDetail(detail);
  }

  if (sourceType === "CONSENT" || rawId.startsWith("consent:")) {
    const jobId = sourceRefId ?? rawId.slice("consent:".length);
    const detail = await adminInsurerAutomationApi.getJobDetail(jobId);
    return normalizeInsurerJobToFaxItem(detail);
  }

  throw new Error("팩스 상세 정보를 불러올 수 없습니다.");
}

export async function downloadAdminFaxReceipt(faxJobId) {
  const response = await apiCaller.get(
    `/api/v1/admin/fax-jobs/${encodeURIComponent(faxJobId)}/receipt`,
    {},
    { responseType: "blob", timeout: 120000 }
  );
  const encoded = response.headers?.["content-disposition"]?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  const filename = encoded ? decodeURIComponent(encoded) : `팩스회신_${faxJobId}.pdf`;
  downloadClaimBlob(response.data, filename);
}

export async function getAdminFaxSummary(signal) {
  try {
    const response = await apiCaller.get(
      "/api/v1/admin/fax-jobs",
      { page: 1, page_size: 5 },
      { signal }
    );
    const data = response.data || {};
    return {
      summary: data.summary || null,
      recent_items: (data.items || []).map(normalizeDedicatedFaxItem).filter(Boolean).slice(0, 5),
      source: "dedicated",
      fallback_mode: false,
    };
  } catch (err) {
    if (!isEndpointUnavailable(err)) {
      throw err;
    }
  }

  const [claimsRes, insurerRes] = await Promise.allSettled([
    getAdminClaims({ page: 1, page_size: 20 }, signal),
    adminInsurerAutomationApi.listJobs({ page: 1, page_size: 50 }),
  ]);

  if (claimsRes.status === "rejected" && insurerRes.status === "rejected") {
    throw claimsRes.reason || insurerRes.reason || new Error("팩스 요약 정보를 불러오지 못했습니다.");
  }

  const claimsData = claimsRes.status === "fulfilled" ? claimsRes.value : null;
  const insurerData = insurerRes.status === "fulfilled" ? insurerRes.value : null;
  const claimItems = (claimsData?.items || []).map(normalizeClaimToFaxItem).filter(Boolean);
  const consentItems = (insurerData?.items || []).map(normalizeInsurerJobToFaxItem).filter(Boolean);
  const merged = mergeAndFilterFaxItems([...claimItems, ...consentItems], { page: 1, page_size: 5 });
  const summary = buildFallbackFaxSummary(claimsData?.summary || null, consentItems, claimItems);

  return {
    summary,
    recent_items: merged.items,
    source: "fallback",
    fallback_mode: true,
  };
}

export async function getAdminFaxAnalytics(params = {}, signal) {
  const cleanParams = {
    date_from: params.date_from || undefined,
    date_to: params.date_to || undefined,
    granularity: params.granularity || "day",
    exclude_admins: params.exclude_admins,
  };

  try {
    const response = await apiCaller.get("/api/v1/admin/analytics/fax", cleanParams, { signal });
    return {
      ...(response.data || {}),
      source: "dedicated",
      fallback_mode: false,
    };
  } catch (err) {
    if (!isEndpointUnavailable(err)) {
      throw err;
    }
  }

  const [kkomakRes, claimsRes, insurerRes] = await Promise.allSettled([
    apiCaller.get("/api/v1/admin/analytics/kkomak", { ...cleanParams, limit: 30 }, { signal }).then((r) => r.data),
    getAdminClaims({ page: 1, page_size: 100 }, signal),
    adminInsurerAutomationApi.listJobs({ page: 1, page_size: 100 }),
  ]);

  if (
    kkomakRes.status === "rejected" &&
    claimsRes.status === "rejected" &&
    insurerRes.status === "rejected"
  ) {
    throw new Error("팩스 통계를 불러오지 못했습니다.");
  }

  const kkomakData = kkomakRes.status === "fulfilled" ? kkomakRes.value : null;
  const claimsData = claimsRes.status === "fulfilled" ? claimsRes.value : null;
  const insurerData = insurerRes.status === "fulfilled" ? insurerRes.value : null;

  const claimItems = (claimsData?.items || []).map(normalizeClaimToFaxItem).filter(Boolean);
  const consentItems = (insurerData?.items || []).map(normalizeInsurerJobToFaxItem).filter(Boolean);

  return buildFallbackFaxAnalytics({
    claimItems,
    consentItems,
    claimSummary: claimsData?.summary || null,
    kkomakData,
    params: cleanParams,
  });
}
