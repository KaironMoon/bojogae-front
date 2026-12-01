import apiCaller from "@/services/api-caller";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

async function getCurrentUser() {
  const response = await apiCaller.get("/api/v1/auth/me");
  return response.data;
}

async function getAuthOptions() {
  const response = await apiCaller.get("/api/v1/auth/options");
  return response.data;
}

export async function reviewAccountLogin(loginId, password) {
  return (await apiCaller.post('/api/v1/auth/review-login', { login_id: loginId, password })).data;
}

async function localEmailLogin(email, planCode = "FREE") {
  const response = await apiCaller.post("/api/v1/auth/local-login", { email, plan_code: planCode });
  return response.data;
}

async function startLocalSignup(displayName, planCode = "FREE") {
  return (await apiCaller.post("/api/v1/auth/local-signup", {
    display_name: displayName, plan_code: planCode,
  })).data;
}

async function logout() {
  await apiCaller.post("/api/v1/auth/logout");
}

export async function getPointGrants(userId, page = 1, grantFilter = 'ACTIVE') {
  return (await apiCaller.get(`/api/v1/admin/users/${userId}/points/grants`, { page, grant_filter: grantFilter })).data;
}

export async function getManualSubscriptions() {
  return (await apiCaller.get('/api/v1/admin/manual-subscriptions')).data;
}

export async function getManualSubscription(userId) {
  return (await apiCaller.get(`/api/v1/admin/users/${userId}/manual-subscription`)).data;
}

export async function confirmManualReceipt(userId, request) {
  return (await apiCaller.post(`/api/v1/admin/users/${userId}/manual-subscription/receipts`, request)).data;
}

export async function changeManualSubscription(userId, request) {
  return (await apiCaller.post(`/api/v1/admin/users/${userId}/manual-subscription`, request)).data;
}

async function getUsers(status, page = 1, pageSize = 20, query = "", userId) {
  const response = await apiCaller.get("/api/v1/admin/users", {
    status: status || undefined,
    page,
    page_size: pageSize,
    q: query || undefined,
    user_id: userId || undefined,
  });
  return response.data;
}

async function updateUserStatus(userId, status, reason = null) {
  const response = await apiCaller.axiosInstance.patch(
    `${API_BASE_URL}/api/v1/admin/users/${userId}/status`,
    { status, reason },
  );
  return response.data;
}

async function updateUserRole(userId, role) {
  const response = await apiCaller.axiosInstance.patch(
    `${API_BASE_URL}/api/v1/admin/users/${userId}/role`,
    { role },
  );
  return response.data;
}

async function decidePersonalPlanRequest(requestId, action, note = null) {
  const response = await apiCaller.axiosInstance.patch(
    `${API_BASE_URL}/api/v1/admin/personal-plan-requests/${requestId}`,
    { action, note },
  );
  return response.data;
}

async function deleteUser(userId) {
  await apiCaller.delete(`/api/v1/admin/users/${userId}`);
}

export async function recoverFreePoints(userId, { grantId, amount, reason, idempotencyKey }) {
  return (await apiCaller.post(`/api/v1/admin/users/${userId}/points/free-recoveries`, {
    grant_id: grantId, amount, reason, idempotency_key: idempotencyKey,
  })).data;
}

async function grantFreePoints(userId, { amount, expirationDate, reason, idempotencyKey }) {
  const response = await apiCaller.post(
    `/api/v1/admin/users/${userId}/points/free-grants`,
    {
      amount: Number(amount),
      expiration_date: expirationDate,
      reason,
      idempotency_key: idempotencyKey,
    },
  );
  return response.data;
}

async function sendSignupEmail(signupToken, email, termsAgreed, planCode, profile, referrer = '') {
  const response = await apiCaller.post("/api/v1/auth/signup/email", {
    ...profile,
    signup_token: signupToken,
    email,
    terms_agreed: termsAgreed === true,
    plan_code: planCode,
    referrer: referrer.trim() || null,
  });
  return response.data;
}

export const socialProviderNames = { KAKAO: "카카오", GOOGLE: "구글", NAVER: "네이버" };

export function completeSocialConnection(signupToken) {
  return apiCaller.post("/api/v1/auth/connections/finish", { signup_token: signupToken });
}

export async function checkConnectionEmail(signupToken, email, confirmation) {
  const response = await apiCaller.post(
    "/api/v1/auth/signup/connection-email",
    { signup_token: signupToken, email, confirmation },
    confirmation ? { timeout: 30_000 } : {},
  );
  return response.data;
}

export async function getSignupProfile(signupToken) {
  return (await apiCaller.post("/api/v1/auth/signup/profile", { signup_token: signupToken })).data;
}

async function verifySignupCode(signupToken, code) {
  const response = await apiCaller.post("/api/v1/auth/signup/verify-code", {
    signup_token: signupToken,
    code,
  });
  return response.data;
}

async function verifySignupLink(token) {
  const response = await apiCaller.post("/api/v1/auth/signup/verify-link", {
    token,
  });
  return response.data;
}

function getOAuthLoginUrl(provider, plan = "FREE") {
  return `${API_BASE_URL}/api/v1/auth/${provider}/login?plan=${encodeURIComponent(plan)}`;
}

export {
  startLocalSignup,
  decidePersonalPlanRequest,
  deleteUser,
  getAuthOptions,
  getCurrentUser,
  getOAuthLoginUrl,
  getUsers,
  grantFreePoints,
  localEmailLogin,
  logout,
  sendSignupEmail,
  updateUserStatus,
  updateUserRole,
  verifySignupCode,
  verifySignupLink,
};
