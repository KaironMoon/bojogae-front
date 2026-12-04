import apiCaller from "./api-caller";

export async function getAdminFeaturePermissions() {
  const { data } = await apiCaller.get("/api/v1/admin/feature-permissions");
  return data;
}

export async function searchPermissionCandidates(q = "") {
  const { data } = await apiCaller.get("/api/v1/admin/feature-permissions/candidates", {
    q: q || undefined,
  });
  return data?.items || [];
}

export async function grantAdminFeaturePermission(featureKey, { email, note }) {
  const { data } = await apiCaller.post(
    `/api/v1/admin/feature-permissions/${encodeURIComponent(featureKey)}/accounts`,
    { email, note: note?.trim() || null },
  );
  return data;
}

export async function revokeAdminFeaturePermission(featureKey, email) {
  const { data } = await apiCaller.delete(
    `/api/v1/admin/feature-permissions/${encodeURIComponent(featureKey)}/accounts`,
    { email },
  );
  return data;
}
