import test from "node:test";
import assert from "node:assert/strict";

import {
  formatKoreanWonSummary,
  REVENUE_PRESETS,
  resolveRevenueTier,
} from "../src/pages/tax/tax-revenue-guide.js";

test("formatKoreanWonSummary formats KRW amounts in Korean units", () => {
  assert.equal(formatKoreanWonSummary(0), "0원 (신규/미입력)");
  assert.equal(formatKoreanWonSummary(5_500), "5,500원");
  assert.equal(formatKoreanWonSummary(24_000_000), "2,400만 원");
  assert.equal(formatKoreanWonSummary(75_500_000), "7,550만 원");
  assert.equal(formatKoreanWonSummary(150_000_000), "1억 5,000만 원");
});

test("resolveRevenueTier classifies all four revenue tiers and boundary rules", () => {
  const fresh = resolveRevenueTier(0, 0);
  assert.equal(fresh.tier, "SIMPLE_EASY");
  assert.equal(fresh.simpleRateExcludedByCurrentYear, false);

  const justUnder24m = resolveRevenueTier(23_999_999, 10_000_000);
  assert.equal(justUnder24m.tier, "SIMPLE_EASY");

  // 직전연도 2,400만 미만이어도 당해연도 수입금액 7,500만 이상이면 단순경비율 배제
  const highCurrentYear = resolveRevenueTier(15_000_000, 75_000_000);
  assert.equal(highCurrentYear.tier, "SIMPLE_STANDARD");
  assert.equal(highCurrentYear.simpleRateExcludedByCurrentYear, true);

  const at24m = resolveRevenueTier(24_000_000);
  assert.equal(at24m.tier, "SIMPLE_STANDARD");
  assert.equal(at24m.simpleRateExcludedByCurrentYear, false);

  const under75m = resolveRevenueTier(74_999_999);
  assert.equal(under75m.tier, "SIMPLE_STANDARD");

  const at75m = resolveRevenueTier(75_000_000);
  assert.equal(at75m.tier, "DOUBLE_SELF");

  const under150m = resolveRevenueTier(149_999_999);
  assert.equal(under150m.tier, "DOUBLE_SELF");

  const at150m = resolveRevenueTier(150_000_000);
  assert.equal(at150m.tier, "DOUBLE_EXTERNAL");
  assert.equal(at150m.sincereFilingNotice, false);

  const at500m = resolveRevenueTier(500_000_000);
  assert.equal(at500m.tier, "DOUBLE_EXTERNAL");
  assert.equal(at500m.sincereFilingNotice, true);
});

test("every tier and preset returns 4 valid workflow steps", () => {
  for (const preset of REVENUE_PRESETS) {
    const resolved = resolveRevenueTier(preset.amount);
    assert.equal(resolved.tier, preset.key);
    assert.equal(resolved.steps.length, 4);
    for (const step of resolved.steps) {
      assert.ok(step.title.length > 0);
      assert.ok(step.detail.length > 0);
      assert.ok(step.actionLabel.length > 0);
      assert.ok(step.tabIndex >= 0 && step.tabIndex <= 4);
    }
  }
});
