import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildPortalChartConfig,
  formatPortalDashboardSubtext,
  formatPortalDuration,
  summarizePortalPending,
} from "../src/pages/admin/analytics/portal-analytics-utils.js";

describe("formatPortalDuration", () => {
  it("formats seconds, minutes, and hours in Korean", () => {
    assert.equal(formatPortalDuration(0), "0초");
    assert.equal(formatPortalDuration(45), "45초");
    assert.equal(formatPortalDuration(60), "1분");
    assert.equal(formatPortalDuration(125), "2분 5초");
    assert.equal(formatPortalDuration(3660), "1시간 1분");
  });
});

describe("buildPortalChartConfig", () => {
  it("returns series for overview, engagement, and actions modes", () => {
    const overview = buildPortalChartConfig("overview");
    assert.deepEqual(
      overview.series.map((s) => s.key),
      ["total_interactions", "links_created", "active_agents"],
    );
    assert.equal(overview.formatter(3, "active_agents"), "3명");
    assert.equal(overview.formatter(5, "links_created"), "5개");
    assert.equal(overview.formatter(12, "total_interactions"), "12건");

    const engagement = buildPortalChartConfig("engagement");
    assert.deepEqual(
      engagement.series.map((s) => s.key),
      ["chat_messages", "customer_sessions", "proposal_views"],
    );
    assert.equal(engagement.formatter(4, "customer_sessions"), "4회");
    assert.equal(engagement.formatter(7, "chat_messages"), "7건");

    const actions = buildPortalChartConfig("actions");
    assert.deepEqual(
      actions.series.map((s) => s.key),
      ["consents", "claims", "bookings", "pension_intakes"],
    );
    assert.equal(actions.formatter(2, "claims"), "2건");
  });
});

describe("summarizePortalPending", () => {
  it("computes safe totals when pending_total is absent or provided", () => {
    assert.deepEqual(summarizePortalPending(null), {
      claims: 0,
      coverage: 0,
      chats: 0,
      pension: 0,
      total: 0,
    });

    assert.deepEqual(
      summarizePortalPending({
        pending_claims: 2,
        pending_coverage_reviews: 1,
        unread_customer_chats: 3,
        pending_pension_intakes: 4,
      }),
      { claims: 2, coverage: 1, chats: 3, pension: 4, total: 10 },
    );

    assert.equal(
      summarizePortalPending({
        pending_claims: 1,
        pending_total: 9,
      }).total,
      9,
    );
  });
});

describe("formatPortalDashboardSubtext", () => {
  it("handles unavailable and active summaries", () => {
    assert.equal(formatPortalDashboardSubtext(null), "고객 포털 데이터를 준비 중입니다");
    assert.equal(
      formatPortalDashboardSubtext({ available: false }),
      "고객 포털 데이터를 준비 중입니다",
    );
    assert.equal(
      formatPortalDashboardSubtext({
        available: true,
        period_links_created: 12,
        total_links: 140,
        period_total_interactions: 35,
      }),
      "링크 +12개 (누적 140) · 상호작용 35건",
    );
  });
});
