import apiCaller from "@/services/api-caller";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

function createIdempotencyKey() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function getPromptOptions({ includeVersions = true } = {}) {
  const response = await apiCaller.get(
    "/api/v1/proposals/prompt-options",
    includeVersions ? undefined : { include_versions: false },
  );
  return response.data;
}

async function getPromptVersions(promptId) {
  const response = await apiCaller.get(`/api/v1/proposals/prompt-options/${promptId}/versions`);
  return response.data;
}

async function getSimplePromptPreviewHtml(promptId, versionId = null) {
  const response = await apiCaller.get(
    `/api/v1/proposals/prompt-options/${promptId}/simple-preview`,
    versionId ? { version_id: versionId } : undefined,
  );
  return response.data;
}

async function setPromptFavorite(promptId, isFavorite) {
  const response = await apiCaller.put(`/api/v1/proposals/prompt-options/${promptId}/favorite`, {
    is_favorite: isFavorite,
  });
  return response.data;
}

async function getPointBalance() {
  const response = await apiCaller.get("/api/v1/points/me");
  return response.data;
}

async function recommendPrompts({ files, pdfPasswords = [], signal }) {
  const form = new FormData();
  files.forEach((file) => form.append("files", file));
  form.append("pdf_passwords", JSON.stringify(pdfPasswords));
  const response = await apiCaller.post("/api/v1/proposals/recommend-prompts", form, {
    timeout: 60000,
    signal,
  });
  return response.data;
}

async function matchProposalCustomers({ files, pdfPasswords = [], signal }) {
  const form = new FormData();
  files.forEach((file) => form.append("files", file));
  form.append("pdf_passwords", JSON.stringify(pdfPasswords));
  const response = await apiCaller.post("/api/v1/proposals/match-customers", form, {
    timeout: 20000,
    signal,
  });
  return response.data;
}

async function getKbRecentCustomers(limit = 30) {
  const response = await apiCaller.get("/api/v1/proposals/kb-recent-customers", { limit });
  return response.data;
}

async function createProposal({
  title, promptId, files, idempotencyKey, inputValues = {}, fileFields = [],
  attachedGenerationIds = [], attachedGenerationFields = [],
  attachedVaultDocumentIds = [], attachedVaultDocumentFields = [],
  promptVersionId, pdfPasswords = [],
  customerId,
  reportVariant = "detailed",
  simpleOptions = null,
  quickMode = false,
}) {
  const form = new FormData();
  form.append("title", title);
  form.append("prompt_id", String(promptId));
  if (customerId) form.append("customer_id", String(customerId));
  if (quickMode) form.append("quick_mode", "true");
  files.forEach((file) => form.append("files", file));
  form.append("input_values", JSON.stringify(inputValues));
  form.append("file_fields", JSON.stringify(fileFields));
  form.append("pdf_passwords", JSON.stringify(pdfPasswords));
  form.append("attached_generation_ids", JSON.stringify(attachedGenerationIds));
  form.append("attached_generation_fields", JSON.stringify(attachedGenerationFields));
  if (attachedVaultDocumentIds.length) {
    form.append("attached_vault_document_ids", JSON.stringify(attachedVaultDocumentIds));
    form.append("attached_vault_document_fields", JSON.stringify(attachedVaultDocumentFields));
  }
  if (promptVersionId) form.append("prompt_version_id", String(promptVersionId));
  if (reportVariant && reportVariant !== "detailed") {
    form.append("report_variant", reportVariant);
    if (simpleOptions && typeof simpleOptions === "object") {
      form.append("simple_options", JSON.stringify(simpleOptions));
    }
  }
  const response = await apiCaller.post("/api/v1/proposals", form, {
    headers: { "Idempotency-Key": idempotencyKey },
    timeout: 120000,
  });
  return response.data;
}

async function getProposals(page = 1, pageSize = 10, includeFailed = true, query = "") {
  const response = await apiCaller.get("/api/v1/proposals", {
    page,
    page_size: pageSize,
    include_failed: includeFailed,
    q: query || undefined,
  });
  return response.data;
}

async function getProposal(id, admin = false) {
  const response = await apiCaller.get(
    admin ? `/api/v1/admin/proposals/${id}` : `/api/v1/proposals/${id}`,
  );
  return response.data;
}

async function cancelProposal(id) {
  const response = await apiCaller.post(`/api/v1/proposals/${id}/cancel`);
  return response.data;
}

async function updateShareSummary(id, summary) {
  const response = await apiCaller.put(`/api/v1/proposals/${id}/share-summary`, { summary });
  return response.data;
}

async function updateProposalCustomer(id, customerId) {
  const response = await apiCaller.put(`/api/v1/proposals/${id}/customer`, {
    customer_id: customerId ?? null,
  });
  return response.data;
}

export async function downloadProposalCanvas(id, color, scale, revision) {
  const response = await apiCaller.get(`/api/v1/proposals/${id}/output/jpg`, { color, scale, revision }, {
    responseType: "blob",
    timeout: 120000,
  });
  return response.data;
}

async function saveProposalDocument(id, html, revision) {
  const response = await apiCaller.put(`/api/v1/proposals/${id}/output`, { html, revision });
  return response.data;
}

async function retryProposal(id) {
  const response = await apiCaller.post(`/api/v1/proposals/${id}/retry`, {
    idempotency_key: createIdempotencyKey(),
  });
  return response.data;
}

async function deleteProposal(id, admin = false) {
  await apiCaller.delete(
    admin ? `/api/v1/admin/proposals/${id}` : `/api/v1/proposals/${id}`,
  );
}

async function recoverProposal(id) {
  const response = await apiCaller.post(`/api/v1/admin/proposals/${id}/recover`);
  return response.data;
}

async function rerenderProposalShare(id) {
  const response = await apiCaller.post(`/api/v1/admin/proposals/${id}/share-rerender`);
  return response.data;
}

function proposalEventSource(id) {
  return new EventSource(`${API_BASE_URL}/api/v1/proposals/${id}/events`, {
    withCredentials: true,
  });
}

function proposalFileUrl(id, kind, { fileId, admin = false, download = false } = {}) {
  const prefix = admin ? "/api/v1/admin/proposals" : "/api/v1/proposals";
  const action = download ? "download" : "open";
  if (kind === "input") return `${API_BASE_URL}${prefix}/${id}/files/${fileId}/${action}`;
  return `${API_BASE_URL}${prefix}/${id}/output/${action}`;
}

function proposalRawResponseUrl(id, download = false, admin = true) {
  const action = download ? "download" : "open";
  const prefix = admin ? "admin/proposals" : "proposals";
  return `${API_BASE_URL}/api/v1/${prefix}/${id}/response/${action}`;
}

async function getAdminProposals(params) {
  const response = await apiCaller.get("/api/v1/admin/proposals", params);
  return response.data;
}

async function getUsage(params) {
  const response = await apiCaller.get("/api/v1/admin/usage", params);
  return response.data;
}

async function getProposalSettings() {
  const response = await apiCaller.get("/api/v1/admin/proposal-settings");
  return response.data;
}

async function updateProposalSettings(values) {
  const response = await apiCaller.put("/api/v1/admin/proposal-settings", values);
  return response.data;
}

async function getPromptPointCosts() {
  const response = await apiCaller.get("/api/v1/admin/prompt-point-costs");
  return response.data;
}

async function updatePromptPointCost(promptId, pointCost) {
  const response = await apiCaller.put(`/api/v1/admin/prompt-point-costs/${promptId}`, {
    point_cost: Number(pointCost),
  });
  return response.data;
}

async function decideProposalPoints(id, action, reason) {
  const response = await apiCaller.post(`/api/v1/admin/proposals/${id}/point-decision`, {
    action,
    reason,
  });
  return response.data;
}

export {
  cancelProposal,
  createIdempotencyKey,
  createProposal,
  deleteProposal,
  getAdminProposals,
  getPointBalance,
  getPromptPointCosts,
  getPromptOptions,
  getKbRecentCustomers,
  getPromptVersions,
  getSimplePromptPreviewHtml,
  setPromptFavorite,
  getProposal,
  getProposals,
  getProposalSettings,
  getUsage,
  proposalEventSource,
  proposalFileUrl,
  proposalRawResponseUrl,
  matchProposalCustomers,
  recommendPrompts,
  recoverProposal,
  retryProposal,
  decideProposalPoints,
  updatePromptPointCost,
  updateProposalCustomer,
  updateProposalSettings,
  updateShareSummary,
  saveProposalDocument,
  rerenderProposalShare,
};

export async function getPersonalMonthlyPoints() {
  return (await apiCaller.get('/api/v1/admin/personal-monthly-points')).data;
}

export async function updatePersonalMonthlyPoints(amount) {
  return (await apiCaller.put('/api/v1/admin/personal-monthly-points', { amount })).data;
}
