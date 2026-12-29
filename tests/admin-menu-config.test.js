import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_ADMIN_MENU_ITEMS,
  isAdminChildEligible,
  isAdminMenuEligible,
  mergeAdminMenuConfig,
} from "../src/services/admin-menu-config.js";

test("DEFAULT_ADMIN_MENU_ITEMS includes admin_claims next to admin_proposals", () => {
  const proposalsIndex = DEFAULT_ADMIN_MENU_ITEMS.findIndex((item) => item.key === "admin_proposals");
  const claimsIndex = DEFAULT_ADMIN_MENU_ITEMS.findIndex((item) => item.key === "admin_claims");

  assert.ok(proposalsIndex >= 0);
  assert.equal(claimsIndex, proposalsIndex + 1);

  const claimsItem = DEFAULT_ADMIN_MENU_ITEMS[claimsIndex];
  assert.equal(claimsItem.label, "청구 서류 관리");
  assert.equal(claimsItem.path, "/admin/claims");
  assert.equal(claimsItem.icon_key, "receipt_long");
  assert.equal(claimsItem.visible, true);
});

test("mergeAdminMenuConfig appends admin_claims when missing and preserves custom config when present", () => {
  const mergedWithMissing = mergeAdminMenuConfig([
    { key: "admin_dashboard", label: "대시보드", visible: true },
    { key: "admin_proposals", label: "보고서 관리", visible: true },
  ]);
  const appended = mergedWithMissing.find((item) => item.key === "admin_claims");
  assert.ok(appended);
  assert.equal(appended.path, "/admin/claims");
  assert.equal(appended.visible, true);

  const mergedWithCustom = mergeAdminMenuConfig([
    { key: "admin_claims", label: "청구 모니터링", visible: false },
  ]);
  const customized = mergedWithCustom.find((item) => item.key === "admin_claims");
  assert.equal(customized.label, "청구 모니터링");
  assert.equal(customized.visible, false);
});

test("admin billing and tax menus require matching admin_permissions when user has role", () => {
  const merged = mergeAdminMenuConfig([]);
  const billingItem = merged.find((item) => item.key === "admin_billing");
  const taxItem = merged.find((item) => item.key === "admin_tax_automation");
  const pointsGroup = merged.find((item) => item.key === "admin_points_group");
  const reservationsItem = merged.find((item) => item.key === "admin_payment_reservations");

  assert.equal(billingItem?.path, "/admin/billing");
  assert.equal(billingItem?.required_permission, "billing_management");
  assert.equal(taxItem?.required_permission, "tax_automation");

  const fullAdmin = {
    role: "ADMIN",
    status: "ACTIVE",
    admin_permissions: ["billing_management", "tax_automation"],
  };
  const basicAdmin = {
    role: "ADMIN",
    status: "ACTIVE",
    admin_permissions: [],
  };

  assert.equal(isAdminMenuEligible(billingItem, fullAdmin), true);
  assert.equal(isAdminMenuEligible(taxItem, fullAdmin), true);
  assert.equal(isAdminMenuEligible(reservationsItem, fullAdmin), true);

  assert.equal(isAdminMenuEligible(billingItem, basicAdmin), false);
  assert.equal(isAdminMenuEligible(taxItem, basicAdmin), false);
  assert.equal(isAdminMenuEligible(reservationsItem, basicAdmin), false);

  // admin_points_group stays visible via admin_points child, while billing-only children are hidden
  assert.equal(isAdminMenuEligible(pointsGroup, basicAdmin), true);
  const eligibleChildrenForBasic = pointsGroup.children.filter((c) => isAdminChildEligible(c, basicAdmin));
  assert.deepEqual(eligibleChildrenForBasic.map((c) => c.key), ["admin_points"]);
});

test("DEFAULT_ADMIN_MENU_ITEMS includes admin_fax_history after admin_insurer_registrations and merges cleanly", () => {
  const insurerIdx = DEFAULT_ADMIN_MENU_ITEMS.findIndex((item) => item.key === "admin_insurer_registrations");
  const faxIdx = DEFAULT_ADMIN_MENU_ITEMS.findIndex((item) => item.key === "admin_fax_history");

  assert.ok(insurerIdx >= 0);
  assert.equal(faxIdx, insurerIdx + 1);

  const faxItem = DEFAULT_ADMIN_MENU_ITEMS[faxIdx];
  assert.equal(faxItem.label, "팩스 발송 모니터링");
  assert.equal(faxItem.path, "/admin/fax-history");
  assert.equal(faxItem.icon_key, "fax");
  assert.equal(faxItem.visible, true);

  const mergedWithMissing = mergeAdminMenuConfig([
    { key: "admin_dashboard", label: "대시보드", visible: true },
  ]);
  const appended = mergedWithMissing.find((item) => item.key === "admin_fax_history");
  assert.ok(appended);
  assert.equal(appended.path, "/admin/fax-history");
  assert.equal(appended.visible, true);

  const mergedWithCustom = mergeAdminMenuConfig([
    { key: "admin_fax_history", label: "통합 팩스 이력", visible: false },
  ]);
  const customized = mergedWithCustom.find((item) => item.key === "admin_fax_history");
  assert.equal(customized.label, "통합 팩스 이력");
  assert.equal(customized.visible, false);
});

test("DEFAULT_ADMIN_MENU_ITEMS includes admin_portal after admin_fax_history and merges cleanly", () => {
  const faxIdx = DEFAULT_ADMIN_MENU_ITEMS.findIndex((item) => item.key === "admin_fax_history");
  const portalIdx = DEFAULT_ADMIN_MENU_ITEMS.findIndex((item) => item.key === "admin_portal");

  assert.ok(faxIdx >= 0);
  assert.equal(portalIdx, faxIdx + 1);

  const portalItem = DEFAULT_ADMIN_MENU_ITEMS[portalIdx];
  assert.equal(portalItem.label, "고객 포털 모니터링");
  assert.equal(portalItem.path, "/admin/portal");
  assert.equal(portalItem.icon_key, "contact_page");
  assert.equal(portalItem.visible, true);

  const mergedWithMissing = mergeAdminMenuConfig([
    { key: "admin_dashboard", label: "대시보드", visible: true },
  ]);
  const appended = mergedWithMissing.find((item) => item.key === "admin_portal");
  assert.ok(appended);
  assert.equal(appended.path, "/admin/portal");
  assert.equal(appended.visible, true);

  const mergedWithCustom = mergeAdminMenuConfig([
    { key: "admin_portal", label: "포털 운영 현황", visible: false },
  ]);
  const customized = mergedWithCustom.find((item) => item.key === "admin_portal");
  assert.equal(customized.label, "포털 운영 현황");
  assert.equal(customized.visible, false);
});
