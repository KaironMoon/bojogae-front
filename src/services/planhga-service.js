import apiCaller from "@/services/api-caller";

export const PLANHGA_STATUS_OPTIONS = [
  { code: "20", label: "거절" },
  { code: "30", label: "부재" },
  { code: "40", label: "결번" },
  { code: "50", label: "재연락요청" },
  { code: "60", label: "방문약속" },
  { code: "70", label: "방문" },
  { code: "80", label: "청약진행" },
  { code: "90", label: "계약완료" },
  { code: "99", label: "상담종료" },
];

export function suggestPlanHgaStatus(method, result) {
  if (result === "ABSENT") return "30";
  if (result === "REFUSED") return "20";
  if (result === "WRONG_NUMBER") return "40";
  if (result === "CALLBACK") return "50";
  if (method === "VISIT") return "70";
  return "50";
}

export function planhgaError(err) {
  const detail = err?.response?.data?.detail;
  const map = {
    crm_planhga_access_denied: "현대홈쇼핑 소속 또는 관리자 권한이 필요합니다.",
    crm_planhga_schema_required: "PlanHGA 연동 DB 테이블(115_planhga_integrations.sql)이 적용되지 않았습니다.",
    planhga_encryption_not_configured: "서버 암호화 키 설정이 필요합니다. 관리자에게 문의해 주세요.",
    planhga_not_configured: "먼저 PlanHGA 아이디와 비밀번호를 설정해 주세요.",
    planhga_password_required: "비밀번호를 입력해 주세요.",
    planhga_invalid_credentials: "PlanHGA 아이디 또는 비밀번호가 일치하지 않습니다.",
    planhga_login_rejected: "PlanHGA 로그인에 실패했습니다. 아이디·비밀번호를 확인해 주세요.",
    planhga_2fa_expired: "알림톡 인증 시간이 만료되었습니다. 인증번호를 다시 요청해 주세요.",
    planhga_2fa_code_invalid: "인증번호가 올바르지 않습니다. 다시 확인해 주세요.",
    planhga_2fa_verify_failed: "인증번호 확인에 실패했습니다. 다시 시도해 주세요.",
    planhga_2fa_trigger_failed: "알림톡 인증 요청에 실패했습니다.",
    planhga_auth_check_failed: "PlanHGA 로그인 사전 검증에 실패했습니다. 잠시 후 다시 시도해 주세요.",
    planhga_session_expired: "PlanHGA 로그인 세션이 만료되었습니다. 알림톡 인증을 다시 진행해 주세요.",
    planhga_portal_unavailable: "PlanHGA 서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.",
    planhga_unexpected_html_response: "PlanHGA 서버가 예상과 다른 응답을 반환했습니다. 다시 인증해 주세요.",
    planhga_invalid_json_response: "PlanHGA 응답을 해석하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    planhga_credentials_corrupted: "저장된 PlanHGA 계정 정보를 복호화하지 못했습니다. 계정을 다시 저장해 주세요.",
    planhga_secret_missing: "비밀번호를 입력해 주세요.",
    planhga_date_range_exceeded: "PlanHGA는 최근 120일 이내 분배 고객만 조회할 수 있습니다.",
    planhga_contract_date_range_exceeded: "계약 조회 기간은 최대 5년 이내로 설정해 주세요.",
    planhga_invalid_business_status: "상담 상태 카테고리를 '대기' 외의 항목으로 선택해 주세요.",
    planhga_memo_too_short: "PlanHGA 메모는 5자 이상 입력해야 저장됩니다.",
    planhga_memo_save_failed: "PlanHGA에 상담 메모를 저장하지 못했습니다.",
    planhga_csrf_missing: "PlanHGA 보안 토큰을 확인하지 못했습니다. 다시 인증해 주세요.",
    planhga_gift_post_not_found: "PlanHGA 게시판에서 '사은품-라이브 방송 사은품 안내' 글을 찾지 못했습니다.",
    planhga_gift_images_empty: "PlanHGA 사은품 게시글에서 저장 가능한 이미지 첨부를 찾지 못했습니다.",
    planhga_gift_asset_not_found: "선택한 사은품 이미지를 찾을 수 없습니다. 최신화 후 다시 시도해 주세요.",
    planhga_gift_storage_unavailable: "사은품 이미지 저장소(MinIO)에 연결할 수 없습니다.",
    planhga_gift_image_too_large: "사은품 이미지 용량이 20MB를 초과하여 첨부할 수 없습니다.",
    planhga_gift_invalid_image: "지원하지 않는 이미지 형식입니다.",
    planhga_gift_visittime_required: "방문시간은 필수입력값입니다. (00:00은 선택할 수 없습니다.)",
    planhga_gift_required_fields_missing: "필수 입력 항목을 모두 확인해 주세요.",
    planhga_gift_invalid_zipcd: "우편번호 5자리를 입력하거나 우편번호 검색으로 선택해 주세요.",
    planhga_gift_save_failed: "PlanHGA에 사은품 정보를 저장하지 못했습니다.",
    planhga_gift_already_approved: "이미 승인된 사은품은 변경할 수 없습니다.",
    planhga_customer_not_found: "PlanHGA 분배DB에서 해당 고객을 찾지 못했습니다.",
    planhga_campaign_not_found: "이 고객의 PlanHGA 방송 캠페인 정보를 찾지 못했습니다.",
  };
  return map[detail] || err?.response?.data?.message || "PlanHGA 연동 처리에 실패했습니다.";
}

export async function getPlanHgaStatus() {
  return (await apiCaller.get("/api/v1/crm/planhga/status")).data;
}

export async function savePlanHgaCredentials({ login_id, password, mb_id = "HGA" }) {
  const payload = { login_id, mb_id };
  if (password) payload.password = password;
  return (await apiCaller.put("/api/v1/crm/planhga/credentials", payload)).data;
}

export async function deletePlanHgaCredentials() {
  return (await apiCaller.delete("/api/v1/crm/planhga/credentials")).data;
}

export async function dismissPlanHgaPrompt() {
  return (await apiCaller.post("/api/v1/crm/planhga/prompt-dismiss")).data;
}

export async function startPlanHgaAuth() {
  return (await apiCaller.post("/api/v1/crm/planhga/auth/start", {}, { timeout: 30000 })).data;
}

export async function verifyPlanHgaAuth(code) {
  return (await apiCaller.post("/api/v1/crm/planhga/auth/verify", { code }, { timeout: 30000 })).data;
}

export async function ensurePlanHgaSession() {
  return (await apiCaller.post("/api/v1/crm/planhga/session/ensure", {}, { timeout: 30000 })).data;
}

export async function lookupPlanHgaCustomer(customerId, payload = {}) {
  return (await apiCaller.post(`/api/v1/crm/planhga/customers/${customerId}/lookup`, payload, { timeout: 30000 })).data;
}

export async function pullPlanHgaMemos(customerId, payload) {
  return (await apiCaller.post(`/api/v1/crm/planhga/customers/${customerId}/pull`, payload, { timeout: 30000 })).data;
}

export async function pushPlanHgaMemo(customerId, payload) {
  return (await apiCaller.post(`/api/v1/crm/planhga/customers/${customerId}/push`, payload, { timeout: 30000 })).data;
}

export async function fetchPlanHgaDistributedCustomers(payload = {}) {
  return (await apiCaller.post("/api/v1/crm/planhga/distributed-customers", payload, { timeout: 60000 })).data;
}

export async function importPlanHgaCustomers(items) {
  return (await apiCaller.post("/api/v1/crm/planhga/import-customers", { items }, { timeout: 90000 })).data;
}

export async function fetchPlanHgaContracts(payload = {}) {
  return (await apiCaller.post("/api/v1/crm/planhga/contracts/search", payload, { timeout: 60000 })).data;
}

export async function importPlanHgaContracts(items) {
  return (await apiCaller.post("/api/v1/crm/planhga/contracts/import", { items }, { timeout: 90000 })).data;
}

export const DEFAULT_PLANHGA_GIFT_TITLE = "사은품 안내";
export const DEFAULT_PLANHGA_GIFT_MESSAGE =
  "방송에서 보신 사은품 리스트입니다. 보내드린 사진에서 하나를 골라주시면 접수도와드리겠습니다.\n접수 후 실제 배송은 최대 4주정도 소요될 수도 있으니, 이점 양해바랍니다.";

export async function getPlanHgaGifts() {
  return (await apiCaller.get("/api/v1/crm/planhga/gifts")).data;
}

export async function getCustomerPlanHgaGifts(customerId, { refresh = false } = {}) {
  return (
    await apiCaller.get(
      `/api/v1/crm/planhga/customers/${customerId}/gifts`,
      refresh ? { refresh: true } : {},
      { timeout: 30000 },
    )
  ).data;
}

export async function getCustomerPlanHgaGiftForm(customerId) {
  return (
    await apiCaller.get(
      `/api/v1/crm/planhga/customers/${customerId}/gift-form`,
      {},
      { timeout: 30000 },
    )
  ).data;
}

export async function registerCustomerPlanHgaGift(customerId, payload) {
  return (
    await apiCaller.post(
      `/api/v1/crm/planhga/customers/${customerId}/gift-register`,
      payload,
      { timeout: 30000 },
    )
  ).data;
}

export async function syncPlanHgaGifts() {
  return (await apiCaller.post("/api/v1/crm/planhga/gifts/sync", {}, { timeout: 120000 })).data;
}

export async function updatePlanHgaGiftAsset(assetId, payload) {
  return (await apiCaller.patch(`/api/v1/crm/planhga/gifts/${assetId}`, payload)).data;
}

export async function uploadPlanHgaGiftAsset(formData) {
  return (await apiCaller.upload("/api/v1/crm/planhga/gifts/upload", formData)).data;
}

export function getPlanHgaGiftImageUrl(assetId) {
  const path = `/api/v1/crm/planhga/gifts/${assetId}/image`;
  const base = String(apiCaller.baseUrl || "").replace(/\/+$/, "");
  return base ? `${base}${path}` : path;
}

function normalizeMatchText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[\s\-_·.,:/()[\]]+/g, "");
}

function tokenizeMatchText(value) {
  return String(value || "")
    .toLowerCase()
    .split(/[\s\-_·.,:/()[\]+]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

export function scoreGiftAssetForCustomer(asset, customer) {
  if (!asset || !customer) return { score: 0, matchedTokens: [] };
  const sourceText = String(customer.source || "").trim();
  const contextText = [
    sourceText,
    customer.alias,
    ...(Array.isArray(customer.tags) ? customer.tags : []),
  ]
    .filter(Boolean)
    .join(" ");
  const normSource = normalizeMatchText(sourceText);
  const normContext = normalizeMatchText(contextText);
  const contextTokens = tokenizeMatchText(contextText);
  if (!normContext) return { score: 0, matchedTokens: [] };

  const keywords = Array.isArray(asset.channel_keywords) ? asset.channel_keywords : [];
  const candidates = [
    ...keywords.map((k) => ({ raw: String(k || "").trim(), weight: 10 })),
    { raw: String(asset.display_label || "").trim(), weight: 6 },
    { raw: String(asset.filename || "").replace(/\.[^.]+$/, "").trim(), weight: 4 },
  ];

  let score = 0;
  const matchedTokens = [];
  const seen = new Set();

  for (const cand of candidates) {
    const tokens = tokenizeMatchText(cand.raw);
    for (const tok of tokens) {
      const normTok = normalizeMatchText(tok);
      if (normTok.length < 2) continue;
      const inSource = normSource && (normSource.includes(normTok) || normTok.includes(normSource));
      const inContext = normContext.includes(normTok) || contextTokens.some((ct) => ct.includes(normTok) || normTok.includes(ct));
      if (inSource || inContext) {
        score += inSource ? cand.weight * 2 : cand.weight;
        if (!seen.has(tok)) {
          seen.add(tok);
          matchedTokens.push(tok);
        }
      }
    }
  }
  return { score, matchedTokens };
}

export const PLANHGA_ALIAS_TOKENS = [
  "{이름}",
  "{유입처}",
  "{출생2자리}",
  "{출생4자리}",
  "{지역}",
  "{성별}",
  "{연락처4}",
  "{분배월일}",
];

function extractBirthYears(birthRaw) {
  const digits = String(birthRaw || "").replace(/\D/g, "");
  if (digits.length >= 4 && digits.length !== 6) {
    return { year4: digits.slice(0, 4), year2: digits.slice(2, 4) };
  }
  if (digits.length === 6) {
    const yy = Number(digits.slice(0, 2));
    const century = yy <= 29 ? "20" : "19";
    return { year4: `${century}${digits.slice(0, 2)}`, year2: digits.slice(0, 2) };
  }
  if (digits.length === 2) {
    return { year4: "", year2: digits };
  }
  return { year4: "", year2: "" };
}

export function renderPlanHgaAliasTemplate(template, row, maxLength = 20) {
  const name = String(row?.name || "").trim();
  const sourceShort = String(row?.source_short || row?.source || "").trim();
  const region = String(row?.region || row?.area_nm || "").trim();
  const { year4, year2 } = extractBirthYears(row?.birth_raw || row?.birth_year);
  const genderLabel = row?.gender === "FEMALE" ? "여" : row?.gender === "MALE" ? "남" : "";
  const phoneDigits = String(row?.phone || "").replace(/\D/g, "");
  const phone4 = phoneDigits.length >= 4 ? phoneDigits.slice(-4) : "";
  const received = String(row?.received_raw || row?.new_db_ymd || "").trim();
  const md = received.match(/(\d{2})-(\d{2})$/);
  const monthDay = md ? `${md[1]}${md[2]}` : "";

  let text = String(template || "{이름} {유입처} {출생2자리} {지역}");
  const replacements = {
    "{이름}": name,
    "{유입처}": sourceShort,
    "{출생2자리}": year2,
    "{출생4자리}": year4,
    "{지역}": region,
    "{성별}": genderLabel,
    "{연락처4}": phone4,
    "{분배월일}": monthDay,
  };
  for (const [token, val] of Object.entries(replacements)) {
    text = text.replaceAll(token, val);
  }
  text = text
    .replace(/\(\s*\)/g, "")
    .replace(/\(\s*\/\s*\)/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s/\-|,]+|[\s/\-|,]+$/g, "");
  if (text.length > maxLength) {
    text = text.slice(0, maxLength).trimEnd();
  }
  return text;
}

export function buildBatchPlanHgaAliases(template, rows, selectedSeqs, existingAliases = [], maxLength = 20) {
  const selectedSet = new Set(selectedSeqs);
  const used = new Set(
    (existingAliases || [])
      .map((a) => String(a || "").trim().replace(/\s+/g, " ").toLowerCase())
      .filter(Boolean),
  );
  // Preserve aliases of unselected rows so selected rows don't collide with them
  for (const row of rows) {
    if (!selectedSet.has(row.customer_seq)) {
      const a = String(row.alias || "").trim().replace(/\s+/g, " ").toLowerCase();
      if (a) used.add(a);
    }
  }
  const updates = {};
  for (const row of rows) {
    if (!selectedSet.has(row.customer_seq)) continue;
    const base = renderPlanHgaAliasTemplate(template, row, maxLength);
    if (!base) {
      updates[row.customer_seq] = "";
      continue;
    }
    const norm = base.replace(/\s+/g, " ").toLowerCase();
    if (!used.has(norm)) {
      used.add(norm);
      updates[row.customer_seq] = base;
      continue;
    }
    const digits = String(row.phone || "").replace(/\D/g, "");
    const suffixes = [];
    if (digits.length >= 2) suffixes.push(digits.slice(-2));
    if (digits.length >= 4) suffixes.push(digits.slice(-4));
    for (let i = 2; i < 50; i += 1) suffixes.push(String(i));
    let chosen = base;
    for (const sfx of suffixes) {
      const head = base.slice(0, Math.max(1, maxLength - sfx.length)).trimEnd();
      const cand = `${head}${sfx}`;
      const candNorm = cand.replace(/\s+/g, " ").toLowerCase();
      if (!used.has(candNorm)) {
        used.add(candNorm);
        chosen = cand;
        break;
      }
    }
    updates[row.customer_seq] = chosen;
  }
  return updates;
}
