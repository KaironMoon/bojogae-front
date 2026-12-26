import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatCompactKrw,
  summarizeCustomerPortal,
  summarizeInsurerAutomation,
  summarizeMarketTrends,
  summarizeTaxOverview,
} from "../src/pages/home/home-stats-utils.js";

describe("summarizeInsurerAutomation", () => {
  it("handles empty or null inputs safely", () => {
    assert.deepEqual(summarizeInsurerAutomation(null, undefined), {
      accountCount: 0,
      validAccountCount: 0,
      totalJobs: 0,
      completedCount: 0,
      activeCount: 0,
      otpWaitingCount: 0,
      arsWaitingCount: 0,
      failedCount: 0,
      kbCoverageSavedCount: 0,
      needsAttentionCount: 0,
    });
  });

  it("computes counts including OTP, life ARS waiting, and KB coverage saved", () => {
    const accounts = [
      { insurer_code: "KB_INSURE", login_check_state: "VALID" },
      { insurer_code: "SAMSUNG_LIFE", login_check_state: "valid" },
      { insurer_code: "DB_INSURE", login_check_state: "INVALID" },
    ];
    const jobs = [
      { insurer_code: "KB_INSURE", status: "COMPLETED", coverage_analysis_status: "SAVED" },
      { insurer_code: "HYUNDAI_MARINE", status: "COMPLETED", coverage_analysis_status: null },
      { insurer_code: "DB_INSURE", status: "WAITING_OTP" },
      { insurer_code: "SAMSUNG_LIFE", status: "FAX_SENT" },
      { insurer_code: "AIA_LIFE", status: "FAX_SENT" },
      { insurer_code: "KB_INSURE", status: "FAX_SENT" },
      { insurer_code: "MERITZ_FIRE", status: "QUEUED" },
      { insurer_code: "HANWHA_GENERAL", status: "FAILED" },
    ];

    assert.deepEqual(summarizeInsurerAutomation(accounts, jobs), {
      accountCount: 3,
      validAccountCount: 2,
      totalJobs: 8,
      completedCount: 2,
      activeCount: 5,
      otpWaitingCount: 1,
      arsWaitingCount: 2,
      failedCount: 1,
      kbCoverageSavedCount: 1,
      needsAttentionCount: 3,
    });
  });
});

describe("formatCompactKrw", () => {
  it("formats zero, invalid, small, man-won, eok-won, and negative values", () => {
    assert.equal(formatCompactKrw(0), "0원");
    assert.equal(formatCompactKrw(null), "0원");
    assert.equal(formatCompactKrw(Number.NaN), "0원");
    assert.equal(formatCompactKrw(8500), "8,500원");
    assert.equal(formatCompactKrw(12_500_000), "1,250만원");
    assert.equal(formatCompactKrw(100_000_000), "1억원");
    assert.equal(formatCompactKrw(123_400_000), "1.2억원");
    assert.equal(formatCompactKrw(-450_000), "-45만원");
    assert.equal(formatCompactKrw(-250_000_000), "-2.5억원");
  });
});

describe("summarizeMarketTrends", () => {
  it("handles missing or schema-not-ready responses", () => {
    assert.deepEqual(summarizeMarketTrends(null), {
      ready: false,
      snapshotCount: 0,
      insurerCount: 0,
      latestDate: "",
      topProduct: null,
      topTheme: null,
    });
    assert.equal(summarizeMarketTrends({ schema_ready: false }).ready, false);
  });

  it("extracts overview, top product, and top theme", () => {
    const result = summarizeMarketTrends({
      schema_ready: true,
      overview: {
        snapshot_count: 1420,
        insurer_count: 17,
        latest_quote_date: "2026-12-19",
      },
      top_products: [
        { insurer_name: "KB손해보험", product_name: "KB 3.10.10 건강보험", share_pct: 18.4 },
      ],
      theme_briefings: [
        { label: "비급여 암 통합치료", snapshot_count: 412 },
      ],
    });

    assert.deepEqual(result, {
      ready: true,
      snapshotCount: 1420,
      insurerCount: 17,
      latestDate: "2026-12-19",
      topProduct: {
        insurer_name: "KB손해보험",
        product_name: "KB 3.10.10 건강보험",
        share_pct: 18.4,
      },
      topTheme: {
        label: "비급여 암 통합치료",
        snapshot_count: 412,
      },
    });
  });
});

describe("summarizeTaxOverview", () => {
  it("handles null overview safely", () => {
    assert.deepEqual(summarizeTaxOverview(null), {
      bookkeepingLabel: "간편장부",
      totalIncome: 0,
      confirmedExpense: 0,
      withheldTotal: 0,
      pendingCount: 0,
      expectedRefundOrPayable: null,
      isRefund: false,
    });
  });

  it("extracts totals and refund simulation", () => {
    const result = summarizeTaxOverview({
      bookkeeping_label: "복식부기 의무",
      totals: {
        total_income: 85_000_000,
        confirmed_expense: 32_000_000,
        withheld_total: 2_805_000,
        pending_count: 7,
      },
      tax_simulation: {
        expected_refund_or_payable: 920_000,
        is_refund: true,
      },
    });

    assert.deepEqual(result, {
      bookkeepingLabel: "복식부기 의무",
      totalIncome: 85_000_000,
      confirmedExpense: 32_000_000,
      withheldTotal: 2_805_000,
      pendingCount: 7,
      expectedRefundOrPayable: 920_000,
      isRefund: true,
    });
  });
});

describe("summarizeCustomerPortal", () => {
  it("handles null or undefined overview safely", () => {
    assert.deepEqual(summarizeCustomerPortal(null), {
      ready: false,
      unreadChatCount: 0,
      unreadAlerts: 0,
      linkedCustomers: 0,
      pwaInstalled: 0,
      proposalViews: 0,
      pendingClaims: 0,
      upcomingBookings: 0,
      pendingChecks: 0,
      hasProfile: false,
      hasAvatar: false,
      attentionCount: 0,
    });
    assert.equal(summarizeCustomerPortal(undefined).ready, false);
  });

  it("extracts profile flags, KPI counts, and attentionCount", () => {
    const result = summarizeCustomerPortal({
      profile: { slug: "kim-agent", has_avatar: true },
      stats: {
        unread_chat_messages: 3,
        unread_alerts: 5,
        linked_customers: 48,
        pwa_installed: 31,
        proposal_views: 19,
        pending_claims: 2,
        upcoming_bookings: 4,
        pending_checks: 1,
      },
    });

    assert.deepEqual(result, {
      ready: true,
      unreadChatCount: 3,
      unreadAlerts: 5,
      linkedCustomers: 48,
      pwaInstalled: 31,
      proposalViews: 19,
      pendingClaims: 2,
      upcomingBookings: 4,
      pendingChecks: 1,
      hasProfile: true,
      hasAvatar: true,
      attentionCount: 6,
    });
  });
});
