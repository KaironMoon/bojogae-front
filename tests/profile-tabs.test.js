import test from "node:test";
import assert from "node:assert/strict";
import {
  PROFILE_TABS,
  isProfileSectionVisible,
  resolveProfileTab,
} from "../src/pages/profile/profile-tabs.js";

test("resolveProfileTab은 유효한 tab 쿼리만 반환하고 나머지는 all로 대체한다", () => {
  assert.equal(resolveProfileTab(""), "all");
  assert.equal(resolveProfileTab("?tab=basic"), "basic");
  assert.equal(resolveProfileTab("?tab=portal"), "portal");
  assert.equal(resolveProfileTab("?tab=work"), "work");
  assert.equal(resolveProfileTab("?tab=billing"), "billing");
  assert.equal(resolveProfileTab("?tab=unknown"), "all");
  assert.equal(resolveProfileTab("?foo=bar"), "all");
  assert.equal(PROFILE_TABS.length, 5);
});

test("isProfileSectionVisible은 all에서 모든 섹션을 표시하고 특정 탭에서는 해당 섹션만 표시한다", () => {
  for (const section of ["basic", "portal", "work", "billing"]) {
    assert.equal(isProfileSectionVisible("all", section), true);
  }
  assert.equal(isProfileSectionVisible("portal", "portal"), true);
  assert.equal(isProfileSectionVisible("portal", "basic"), false);
  assert.equal(isProfileSectionVisible("work", "work"), true);
  assert.equal(isProfileSectionVisible("work", "billing"), false);
  assert.equal(isProfileSectionVisible("billing", "billing"), true);
  assert.equal(isProfileSectionVisible("billing", "portal"), false);
});
