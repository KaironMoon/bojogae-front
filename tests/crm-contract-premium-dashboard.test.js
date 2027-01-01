import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  OTHER_INSURER_COLOR,
  buildInsurerColorMap,
  computeChartSeries,
  computeDashboardMetrics,
  computeNiceAxisMax,
  formatCompactWon,
  formatMonthLabel,
  monthDateRange,
} from "../src/pages/crm/contract-premium-dashboard-utils.js";

describe("contract-premium-dashboard-utils", () => {
  it("computes accurate month date ranges including leap years", () => {
    assert.deepEqual(monthDateRange("2024-02"), {
      dateFrom: "2024-02-01",
      dateTo: "2024-02-29",
    });
    assert.deepEqual(monthDateRange("2026-02"), {
      dateFrom: "2026-02-01",
      dateTo: "2026-02-28",
    });
    assert.deepEqual(monthDateRange("2026-11"), {
      dateFrom: "2026-11-01",
      dateTo: "2026-11-30",
    });
    assert.deepEqual(monthDateRange("2027-01"), {
      dateFrom: "2027-01-01",
      dateTo: "2027-01-31",
    });
    assert.deepEqual(monthDateRange("invalid"), { dateFrom: "", dateTo: "" });
  });

  it("formats compact Korean won labels cleanly", () => {
    assert.equal(formatCompactWon(0), "0");
    assert.equal(formatCompactWon(800), "800원");
    assert.equal(formatCompactWon(5000), "5천");
    assert.equal(formatCompactWon(150000), "15만");
    assert.equal(formatCompactWon(155000), "15.5만");
    assert.equal(formatCompactWon(155000, true), "16만");
    assert.equal(formatCompactWon(1255000), "126만");
    assert.equal(formatMonthLabel("2026-11"), "11월");
    assert.equal(formatMonthLabel("2026-11", true), "2026년 11월");
  });

  it("computes readable axis maxima and 5 ticks", () => {
    const zero = computeNiceAxisMax(0);
    assert.equal(zero.ticks.length, 5);
    assert.ok(zero.max > 0);

    const small = computeNiceAxisMax(550000);
    assert.ok(small.max >= 550000 * 1.15);
    assert.equal(small.ticks[0], 0);
    assert.equal(small.ticks[4], small.max);

    const high = computeNiceAxisMax(12500000);
    assert.ok(high.max >= 12500000 * 1.15);
    assert.equal(high.ticks[4], high.max);
  });

  it("caps chart series to top 5 insurers plus 기타", () => {
    const four = [
      { insurer: "삼성화재" },
      { insurer: "DB손해보험" },
      { insurer: "현대해상" },
      { insurer: "KB손해보험" },
    ];
    const colorMap4 = buildInsurerColorMap(four);
    const res4 = computeChartSeries(four, colorMap4, 5);
    assert.equal(res4.hasOther, false);
    assert.equal(res4.series.length, 4);

    const seven = [
      ...four,
      { insurer: "메리츠화재" },
      { insurer: "한화생명" },
      { insurer: "교보생명" },
    ];
    const colorMap7 = buildInsurerColorMap(seven);
    const res7 = computeChartSeries(seven, colorMap7, 5);
    assert.equal(res7.hasOther, true);
    assert.equal(res7.series.length, 6);
    assert.equal(res7.series[5].name, "기타");
    assert.equal(res7.series[5].color, OTHER_INSURER_COLOR);
    assert.deepEqual(res7.topNames, ["삼성화재", "DB손해보험", "현대해상", "KB손해보험", "메리츠화재"]);
  });

  it("computes dashboard metrics for full period, selected month, and empty summary", () => {
    const summary = {
      totals: {
        premium_monthly: 650000,
        contract_count: 4,
        priced_count: 4,
        previous_month_premium: 200000,
      },
      monthly: [
        {
          month: "2026-11",
          premium_monthly: 250000,
          contract_count: 2,
          by_insurer: [
            { insurer: "DB손해보험", premium_monthly: 150000, contract_count: 1 },
            { insurer: "삼성화재", premium_monthly: 100000, contract_count: 1 },
          ],
        },
        {
          month: "2026-12",
          premium_monthly: 400000,
          contract_count: 2,
          by_insurer: [
            { insurer: "삼성화재", premium_monthly: 300000, contract_count: 1 },
            { insurer: "현대해상", premium_monthly: 100000, contract_count: 1 },
          ],
        },
      ],
      by_insurer: [
        { insurer: "삼성화재", premium_monthly: 400000, contract_count: 2, share_pct: 61.5 },
        { insurer: "DB손해보험", premium_monthly: 150000, contract_count: 1, share_pct: 23.1 },
        { insurer: "현대해상", premium_monthly: 100000, contract_count: 1, share_pct: 15.4 },
      ],
    };

    const full = computeDashboardMetrics(summary, null);
    assert.equal(full.totalAmount, 650000);
    assert.equal(full.avgMonthly, 325000);
    assert.equal(full.avgPerContract, 162500);
    assert.equal(full.focusMonth, "2026-12");
    assert.equal(full.deltaPct, 60.0);
    assert.equal(full.topInsurer.insurer, "삼성화재");
    assert.equal(full.topSharePct, 61.5);
    assert.equal(full.activeInsurerRanking.length, 3);

    const nov = computeDashboardMetrics(summary, "2026-11");
    assert.equal(nov.focusMonth, "2026-11");
    assert.equal(nov.focusAmount, 250000);
    assert.equal(nov.deltaPct, 25.0);
    assert.equal(nov.activeInsurerRanking[0].insurer, "DB손해보험");

    const empty = computeDashboardMetrics(null, null);
    assert.equal(empty.totalAmount, 0);
    assert.equal(empty.deltaPct, null);
    assert.equal(empty.topInsurer, null);
  });
});
