export const ADMIN_PERMISSIONS = {
  BILLING: "billing_management",
  TAX: "tax_automation",
  PERMISSIONS: "permission_management",
};

export function hasAdminPermission(user, permission) {
  if (!permission) return true;
  if (!user || user.role !== "ADMIN" || user.status !== "ACTIVE" || user.must_change_password) {
    return false;
  }
  return Array.isArray(user.admin_permissions) && user.admin_permissions.includes(permission);
}
