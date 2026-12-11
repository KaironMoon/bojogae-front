import apiCaller from "./api-caller";

export async function getMarketTaxonomy() {
  const response = await apiCaller.get("/api/v1/proposal-market/taxonomy");
  return response.data;
}

export async function getMarketTrends(params = {}) {
  const response = await apiCaller.get("/api/v1/proposal-market/trends", params);
  return response.data;
}

export async function getRiderBenchmarks(params = {}) {
  const response = await apiCaller.get("/api/v1/proposal-market/rider-benchmarks", params);
  return response.data;
}

export async function getCaregiverFullsetComparison(params = {}) {
  const response = await apiCaller.get("/api/v1/proposal-market/caregiver-fullset", params);
  return response.data;
}

export async function recommendInsuranceByProfile(payload = {}) {
  const response = await apiCaller.post("/api/v1/proposal-market/recommend", payload);
  return response.data;
}

export async function diagnoseProposalGeneration(generationId, windowDays = 30) {
  const response = await apiCaller.get(`/api/v1/proposal-market/diagnose/${generationId}`, {
    window_days: windowDays,
  });
  return response.data;
}

export async function getAdminMarketStatus() {
  const response = await apiCaller.get("/api/v1/admin/proposal-market/status");
  return response.data;
}

export async function getAdminUnmappedRiders(params = {}) {
  const response = await apiCaller.get("/api/v1/admin/proposal-market/unmapped-riders", params);
  return response.data;
}

export async function triggerAdminMarketRollup() {
  const response = await apiCaller.post("/api/v1/admin/proposal-market/rollup");
  return response.data;
}

export async function reclassifyAdminMarketRiders({ dryRun = false, autoRollup = true } = {}) {
  const response = await apiCaller.post("/api/v1/admin/proposal-market/reclassify-riders", null, {
    params: { dry_run: dryRun, auto_rollup: autoRollup },
  });
  return response.data;
}

export async function getAdminUwRules() {
  const response = await apiCaller.get("/api/v1/admin/proposal-market/uw-rules");
  return response.data;
}

export async function createAdminUwRule(payload) {
  const response = await apiCaller.post("/api/v1/admin/proposal-market/uw-rules", payload);
  return response.data;
}

export async function deleteAdminUwRule(ruleId) {
  await apiCaller.delete(`/api/v1/admin/proposal-market/uw-rules/${ruleId}`);
}

export async function getAdminBackfillStatus() {
  const response = await apiCaller.get("/api/v1/admin/proposal-market/backfill/status");
  return response.data;
}

export async function runAdminBackfill(payload = {}) {
  const response = await apiCaller.post("/api/v1/admin/proposal-market/backfill", payload);
  return response.data;
}

export async function autoEnableAnalyticsPrompts(dryRun = false) {
  const response = await apiCaller.post("/api/v1/admin/proposal-market/prompts/auto-enable", null, {
    params: { dry_run: dryRun },
  });
  return response.data;
}

export async function getAdminUwSyncStatus() {
  const response = await apiCaller.get("/api/v1/admin/proposal-market/uw-rules/sync/status");
  return response.data;
}

export async function triggerAdminLocalUwSync() {
  const response = await apiCaller.post("/api/v1/admin/proposal-market/uw-rules/sync/local");
  return response.data;
}
