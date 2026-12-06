import test from "node:test";
import assert from "node:assert/strict";

import {
  buildFallbackFaxAnalytics,
  buildFallbackFaxSummary,
  classifyFaxStatusGroup,
  isEndpointUnavailable,
  mergeAndFilterFaxItems,
  normalizeClaimDetailToFaxDetail,
  normalizeClaimToFaxItem,
  normalizeDedicatedFaxItem,
  normalizeInsurerJobToFaxItem,
  toBucketKey,
  toKstDateKey,
} from "../src/services/admin-fax-utils.js";

test("classifyFaxStatusGroup maps unified statuses to SUCCESS, PENDING, or ISSUE", () => {
  assert.equal(classifyFaxStatusGroup("SUCCESS"), "SUCCESS");
  assert.equal(classifyFaxStatusGroup("QUEUED"), "PENDING");
  assert.equal(classifyFaxStatusGroup("CLAIMED"), "PENDING");
  assert.equal(classifyFaxStatusGroup("PENDING"), "PENDING");
  assert.equal(classifyFaxStatusGroup("SENDING"), "PENDING");
  assert.equal(classifyFaxStatusGroup("FAILED"), "ISSUE");
  assert.equal(classifyFaxStatusGroup("UNKNOWN"), "ISSUE");
  assert.equal(classifyFaxStatusGroup("EXPIRED"), "ISSUE");
});

test("isEndpointUnavailable detects 404, 405, and 501 only", () => {
  assert.equal(isEndpointUnavailable({ response: { status: 404 } }), true);
  assert.equal(isEndpointUnavailable({ response: { status: 405 } }), true);
  assert.equal(isEndpointUnavailable({ response: { status: 501 } }), true);
  assert.equal(isEndpointUnavailable({ response: { status: 500 } }), false);
  assert.equal(isEndpointUnavailable({ response: { status: 403 } }), false);
  assert.equal(isEndpointUnavailable(new Error("Network Error")), false);
});

test("normalizeClaimToFaxItem excludes FILE+STORED claims and normalizes fax claims", () => {
  assert.equal(
    normalizeClaimToFaxItem({ id: 10, save_mode: "FILE", status: "STORED", deliveries: [] }),
    null
  );

  const normalized = normalizeClaimToFaxItem({
    id: 42,
    save_mode: "FAX",
    status: "FAILED",
    total_pages: 5,
    point_cost: 3,
    refunded_points: 0,
    has_review_required: true,
    latest_failure_reason: "응답 없음",
    created_at: "2026-12-06T03:00:00Z",
    user_id: 7,
    user_name: "홍길동",
    user_email: "hong@example.com",
    deliveries: [
      { id: 1, insurer_id: "samsung", insurer_name: "삼성화재", pages: 3, status: "SUCCESS" },
      { id: 2, insurer_id: "kb", insurer_name: "KB손해보험", pages: 2, status: "FAILED" },
    ],
  });

  assert.equal(normalized.id, "claim:42");
  assert.equal(normalized.source_type, "CLAIM");
  assert.equal(normalized.source_ref_id, 42);
  assert.equal(normalized.status, "FAILED");
  assert.equal(normalized.insurer_name, "삼성화재, KB손해보험");
  assert.equal(normalized.pages, 5);
  assert.equal(normalized.has_review_required, true);
  assert.equal(normalized.failure_reason, "응답 없음");
});

test("normalizeClaimDetailToFaxDetail maps deliveries and fax_history attempts", () => {
  const detail = normalizeClaimDetailToFaxDetail({
    id: 99,
    save_mode: "FAX",
    status: "SUCCESS",
    total_pages: 4,
    point_cost: 2,
    refunded_points: 0,
    created_at: "2026-12-06T03:00:00Z",
    user_id: 11,
    user_name: "김철수",
    deliveries: [{ id: 5, insurer_id: "meritz", insurer_name: "메리츠화재", pages: 4, status: "SUCCESS" }],
    fax_history: [
      {
        id: 101,
        insurer_name: "메리츠화재",
        pages: 4,
        status: "SUCCESS",
        worker_id: "fax-worker-1",
        receipt_available: true,
        requested_at: "2026-12-06T03:00:10Z",
        completed_at: "2026-12-06T03:01:10Z",
      },
    ],
  });

  assert.equal(detail.worker_id, "fax-worker-1");
  assert.equal(detail.receipt_available, true);
  assert.equal(detail.attempts.length, 1);
  assert.equal(detail.deliveries.length, 1);
});

test("normalizeInsurerJobToFaxItem excludes non-fax jobs and normalizes consent fax jobs", () => {
  assert.equal(
    normalizeInsurerJobToFaxItem({ job_id: "job-none", status: "COMPLETED", consent_fax_job_id: null }),
    null
  );

  const pendingJob = normalizeInsurerJobToFaxItem({
    job_id: "job-1",
    status: "FAX_PENDING",
    insurer_name: "현대해상",
    insurer_code: "HYUNDAI_MARINE",
    created_at: "2026-12-06T05:00:00Z",
    user_id: 8,
    user_name: "이영희",
    customer_name: "박고객",
  });
  assert.equal(pendingJob.id, "consent:job-1");
  assert.equal(pendingJob.source_type, "CONSENT");
  assert.equal(pendingJob.status, "SENDING");

  const finishedJob = normalizeInsurerJobToFaxItem({
    job_id: "job-2",
    status: "COMPLETED",
    consent_fax_job_id: "fax-999",
    insurer_name: "KB손해보험",
    insurer_code: "KB_INSURE",
    fax_number_masked: "02-***-1234",
    created_at: "2026-12-06T06:00:00Z",
    fax_status: {
      status: "SUCCESS",
      pages: 2,
      receipt_available: true,
      created_at: "2026-12-06T06:01:00Z",
      completed_at: "2026-12-06T06:02:00Z",
    },
  });
  assert.equal(finishedJob.status, "SUCCESS");
  assert.equal(finishedJob.fax_job_id, "fax-999");
  assert.equal(finishedJob.pages, 2);
  assert.equal(finishedJob.receipt_available, true);
});

test("mergeAndFilterFaxItems filters by source, status groups, dates, query, and paginates descending", () => {
  const items = [
    normalizeDedicatedFaxItem({
      id: "1",
      source_type: "CLAIM",
      source_ref_id: 1,
      status: "SUCCESS",
      insurer_name: "삼성화재",
      user_name: "김설계",
      requested_at: "2026-12-05T14:00:00Z", // 2026-12-05 23:00 KST
    }),
    normalizeDedicatedFaxItem({
      id: "2",
      source_type: "CONSENT",
      source_ref_id: "abc",
      status: "FAILED",
      insurer_name: "현대해상",
      user_name: "박설계",
      error_code: "NO_ANSWER",
      has_review_required: false,
      requested_at: "2026-12-05T16:00:00Z", // 2026-12-06 01:00 KST
    }),
    normalizeDedicatedFaxItem({
      id: "3",
      source_type: "CLAIM",
      source_ref_id: 3,
      status: "SENDING",
      insurer_name: "메리츠화재",
      user_name: "최설계",
      has_review_required: true,
      requested_at: "2026-12-06T02:00:00Z", // 2026-12-06 11:00 KST
    }),
  ];

  const all = mergeAndFilterFaxItems(items, { page: 1, page_size: 2 });
  assert.equal(all.total, 3);
  assert.equal(all.total_pages, 2);
  assert.deepEqual(all.items.map((i) => i.id), ["3", "2"]);

  const issues = mergeAndFilterFaxItems(items, { status: "ISSUE" });
  assert.deepEqual(issues.items.map((i) => i.id), ["2"]);

  const active = mergeAndFilterFaxItems(items, { status: "ACTIVE" });
  assert.deepEqual(active.items.map((i) => i.id), ["3"]);

  const kstDec06 = mergeAndFilterFaxItems(items, { date_from: "2026-12-06", date_to: "2026-12-06" });
  assert.deepEqual(kstDec06.items.map((i) => i.id), ["3", "2"]);

  const queryMatch = mergeAndFilterFaxItems(items, { q: "no_answer" });
  assert.deepEqual(queryMatch.items.map((i) => i.id), ["2"]);

  const reviewOnly = mergeAndFilterFaxItems(items, { review_only: true });
  assert.deepEqual(reviewOnly.items.map((i) => i.id), ["3"]);
});

test("buildFallbackFaxSummary and buildFallbackFaxAnalytics aggregate counts and KST buckets", () => {
  assert.equal(toKstDateKey("2026-12-05T16:00:00Z"), "2026-12-06");
  assert.equal(toBucketKey("2026-12-06", "week"), "2026-11-30"); // Monday of that week
  assert.equal(toBucketKey("2026-12-06", "month"), "2026-12");

  const claimItems = [
    normalizeClaimToFaxItem({
      id: 1,
      save_mode: "FAX",
      status: "SUCCESS",
      total_pages: 4,
      point_cost: 2,
      refunded_points: 0,
      created_at: "2026-12-06T01:00:00Z",
      user_id: 10,
      user_name: "김설계",
      deliveries: [{ insurer_id: "samsung", insurer_name: "삼성화재" }],
    }),
  ];
  const consentItems = [
    normalizeInsurerJobToFaxItem({
      job_id: "j1",
      status: "FAILED",
      error_code: "FAX_CONSENT_TIMEOUT",
      consent_fax_job_id: "fj1",
      insurer_name: "현대해상",
      insurer_code: "HYUNDAI_MARINE",
      created_at: "2026-12-06T03:00:00Z",
      user_id: 10,
      user_name: "김설계",
      fax_status: { status: "FAILED", pages: 2, error_code: "BUSY", created_at: "2026-12-06T03:00:00Z" },
    }),
  ];

  const summary = buildFallbackFaxSummary(
    {
      total_claims: 3,
      stored_only_count: 2,
      today_claims: 1,
      fax_success_count: 1,
      fax_pending_count: 0,
      fax_issue_count: 0,
      total_fax_points: 2,
      review_required_count: 0,
    },
    consentItems,
    claimItems
  );
  assert.equal(summary.total_count, 2);
  assert.equal(summary.claim_count, 1);
  assert.equal(summary.consent_count, 1);
  assert.equal(summary.success_count, 1);
  assert.equal(summary.issue_count, 1);
  assert.equal(summary.success_rate_pct, 50);
  assert.equal(summary.total_pages, 6);

  const analytics = buildFallbackFaxAnalytics({
    claimItems,
    consentItems,
    kkomakData: {
      totals: { fax_kkomak: 2 },
      timeseries: [{ label: "2026-12-06", fax_kkomak: 2 }],
    },
    params: { date_from: "2026-12-01", date_to: "2026-12-07", granularity: "day" },
  });

  assert.equal(analytics.fallback_mode, true);
  assert.equal(analytics.totals.total_count, 2);
  assert.equal(analytics.totals.success_rate_pct, 50);
  assert.equal(analytics.totals.fax_kkomak, 2);
  assert.equal(analytics.timeseries.length, 1);
  assert.equal(analytics.timeseries[0].label, "2026-12-06");
  assert.equal(analytics.by_insurer.length, 2);
  assert.equal(analytics.by_error_code[0].label, "BUSY");
  assert.equal(analytics.top_senders[0].total_count, 2);
});
