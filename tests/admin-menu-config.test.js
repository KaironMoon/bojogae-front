import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_ADMIN_MENU_ITEMS,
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
