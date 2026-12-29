import apiCaller from "@/services/api-caller";
import { getAdminFaxAnalytics } from "@/services/admin-fax-service";

async function getAnalyticsOverview(params) {
  const response = await apiCaller.get("/api/v1/admin/analytics/overview", params);
  return response.data;
}

async function getAnalyticsTraffic(params) {
  const response = await apiCaller.get("/api/v1/admin/analytics/traffic", params);
  return response.data;
}

async function getAnalyticsIpDetail(params) {
  const response = await apiCaller.get("/api/v1/admin/analytics/ip-detail", params);
  return response.data;
}

async function getAnalyticsCompanies(params) {
  const response = await apiCaller.get("/api/v1/admin/analytics/companies", params);
  return response.data;
}

async function upsertCompanyAlias(rawLabel, canonicalName) {
  const response = await apiCaller.put("/api/v1/admin/analytics/company-aliases", {
    raw_label: rawLabel,
    canonical_name: canonicalName,
  });
  return response.data;
}

async function deleteCompanyAlias(aliasId) {
  const response = await apiCaller.delete(`/api/v1/admin/analytics/company-aliases/${aliasId}`);
  return response.data;
}

async function getAnalyticsKkomak(params) {
  const response = await apiCaller.get("/api/v1/admin/analytics/kkomak", params);
  return response.data;
}

async function getAnalyticsAssistant(params) {
  const response = await apiCaller.get("/api/v1/admin/analytics/assistant", params);
  return response.data;
}

async function getAnalyticsPortal(params) {
  const response = await apiCaller.get("/api/v1/admin/analytics/portal", params);
  return response.data;
}

async function getAnalyticsPortalMonitor(params) {
  const response = await apiCaller.get("/api/v1/admin/analytics/portal/monitor", params);
  return response.data;
}

async function getAnalyticsSegments(params) {
  const response = await apiCaller.get("/api/v1/admin/analytics/segments", params);
  return response.data;
}

async function downloadAnalyticsSegmentsExport(params) {
  const response = await apiCaller.get("/api/v1/admin/analytics/segments/export", params, {
    responseType: "blob",
    timeout: 60000,
  });
  const disposition = response.headers?.["content-disposition"] || "";
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const ext = params?.format === "csv" ? "csv" : "xlsx";
  const filename = match?.[1] || `bojogae_marketing_${params?.segment || "unused"}.${ext}`;
  const blobUrl = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}

async function triggerAnalyticsRollup(mode = "incremental", resolveGeoLimit = 20) {
  const response = await apiCaller.post(
    "/api/v1/admin/analytics/rollup",
    { mode, resolve_geo_limit: resolveGeoLimit },
    { timeout: 60000 },
  );
  return response.data;
}

async function backfillAnalyticsGeo(limit = 30) {
  const response = await apiCaller.post(`/api/v1/admin/analytics/geo/backfill?limit=${limit}`, {}, {
    timeout: 60000,
  });
  return response.data;
}

async function upsertIpGeoOverride(payload) {
  const response = await apiCaller.put("/api/v1/admin/analytics/geo/override", payload, {
    timeout: 60000,
  });
  return response.data;
}

async function deleteIpGeoOverride(ipAddress) {
  const response = await apiCaller.delete("/api/v1/admin/analytics/geo/override", { ip_address: ipAddress }, {
    timeout: 60000,
  });
  return response.data;
}

async function getAnalyticsFax(params, signal) {
  return getAdminFaxAnalytics(params, signal);
}

export {
  backfillAnalyticsGeo,
  deleteCompanyAlias,
  deleteIpGeoOverride,
  downloadAnalyticsSegmentsExport,
  getAnalyticsAssistant,
  getAnalyticsCompanies,
  getAnalyticsFax,
  getAnalyticsIpDetail,
  getAnalyticsKkomak,
  getAnalyticsOverview,
  getAnalyticsPortal,
  getAnalyticsPortalMonitor,
  getAnalyticsSegments,
  getAnalyticsTraffic,
  triggerAnalyticsRollup,
  upsertCompanyAlias,
  upsertIpGeoOverride,
};
