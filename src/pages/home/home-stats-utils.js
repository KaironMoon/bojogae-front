import { isLifeInsurerArsWaitingJob } from "../../services/samsung-life-ars-guide.js";

const ACTIVE_INSURER_JOB_STATUSES = new Set([
  "QUEUED",
  "CLAIMED",
  "RUNNING",
  "WAITING_OTP",
  "FAX_PENDING",
  "FAX_SENT",
]);

export function summarizeInsurerAutomation(accounts, jobs) {
  const accountList = Array.isArray(accounts) ? accounts : [];
  const jobList = Array.isArray(jobs) ? jobs : [];

  let validAccountCount = 0;
  for (const account of accountList) {
    const loginState = String(
      account?.login_check_state || account?.login_status || "",
    ).toUpperCase();
    if (loginState === "VALID") {
      validAccountCount += 1;
    }
  }

  let completedCount = 0;
  let activeCount = 0;
  let otpWaitingCount = 0;
  let arsWaitingCount = 0;
  let failedCount = 0;
  let kbCoverageSavedCount = 0;

  for (const job of jobList) {
    const status = String(job?.status || "").toUpperCase();
    if (status === "COMPLETED") completedCount += 1;
    if (ACTIVE_INSURER_JOB_STATUSES.has(status)) activeCount += 1;
    if (status === "WAITING_OTP") otpWaitingCount += 1;
    if (isLifeInsurerArsWaitingJob(job)) arsWaitingCount += 1;
    if (status === "FAILED") failedCount += 1;
    if (String(job?.coverage_analysis_status || "").toUpperCase() === "SAVED") {
      kbCoverageSavedCount += 1;
    }
  }

  return {
    accountCount: accountList.length,
    validAccountCount,
    totalJobs: jobList.length,
    completedCount,
    activeCount,
    otpWaitingCount,
    arsWaitingCount,
    failedCount,
    kbCoverageSavedCount,
    needsAttentionCount: otpWaitingCount + arsWaitingCount,
  };
}

export function formatCompactKrw(amount) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric === 0) {
    return "0원";
  }

  const sign = numeric < 0 ? "-" : "";
  const abs = Math.abs(numeric);

  if (abs >= 100_000_000) {
    const eok = (abs / 100_000_000).toFixed(1).replace(/\.0$/, "");
    return `${sign}${eok}억원`;
  }

  if (abs >= 10_000) {
    const man = Math.round(abs / 10_000);
    return `${sign}${man.toLocaleString("ko-KR")}만원`;
  }

  return `${sign}${Math.round(abs).toLocaleString("ko-KR")}원`;
}

export function summarizeMarketTrends(trends) {
  const ready = Boolean(trends && trends.schema_ready !== false);
  const overview = trends?.overview || {};
  const firstProduct = Array.isArray(trends?.top_products)
    ? trends.top_products[0] || null
    : null;
  const firstTheme = Array.isArray(trends?.theme_briefings)
    ? trends.theme_briefings[0] || null
    : null;

  return {
    ready,
    snapshotCount: Number(overview.snapshot_count || 0),
    insurerCount: Number(overview.insurer_count || 0),
    latestDate: String(overview.latest_quote_date || ""),
    topProduct: firstProduct
      ? {
          insurer_name: firstProduct.insurer_name || "",
          product_name: firstProduct.product_name || "",
          share_pct: firstProduct.share_pct ?? null,
        }
      : null,
    topTheme: firstTheme
      ? {
          label: firstTheme.label || "",
          snapshot_count: Number(firstTheme.snapshot_count || 0),
        }
      : null,
  };
}

export function summarizeTaxOverview(overview) {
  const totals = overview?.totals || {};
  const sim = overview?.tax_simulation || null;

  return {
    bookkeepingLabel: overview?.bookkeeping_label || "간편장부",
    totalIncome: Number(totals.total_income || 0),
    confirmedExpense: Number(totals.confirmed_expense || 0),
    withheldTotal: Number(totals.withheld_total || 0),
    pendingCount: Number(totals.pending_count || 0),
    expectedRefundOrPayable:
      sim && sim.expected_refund_or_payable !== undefined && sim.expected_refund_or_payable !== null
        ? Number(sim.expected_refund_or_payable)
        : null,
    isRefund: Boolean(sim?.is_refund),
  };
}

export function summarizeCustomerPortal(overview) {
  const stats = overview?.stats || {};
  const profile = overview?.profile || null;
  const unreadChatCount = Number(stats.unread_chat_messages || 0);
  const pendingClaims = Number(stats.pending_claims || 0);
  const pendingChecks = Number(stats.pending_checks || 0);

  return {
    ready: Boolean(overview),
    unreadChatCount,
    unreadAlerts: Number(stats.unread_alerts || 0),
    linkedCustomers: Number(stats.linked_customers || 0),
    pwaInstalled: Number(stats.pwa_installed || 0),
    proposalViews: Number(stats.proposal_views || 0),
    pendingClaims,
    upcomingBookings: Number(stats.upcoming_bookings || 0),
    pendingChecks,
    hasProfile: Boolean(profile?.slug),
    hasAvatar: Boolean(profile?.has_avatar),
    attentionCount: unreadChatCount + pendingClaims + pendingChecks,
  };
}
