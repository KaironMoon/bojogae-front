import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildDefaultCustomerLocation,
  formatAppointmentSyncMessage,
  syncTaskWithGoogleCalendar,
} from "../src/services/google-calendar-sync-utils.js";

const noopSleep = async () => {};
const formatErr = (_err, code) => (code ? `err:${code}` : "err:unknown");

describe("buildDefaultCustomerLocation", () => {
  it("combines road address and address_detail without duplication", () => {
    assert.deepEqual(
      buildDefaultCustomerLocation({
        location: {
          address: "서울 강남구 테헤란로 123",
          lat: 37.5,
          lng: 127.03,
          accuracy: "EXACT",
        },
        address_detail: "101동 502호",
      }),
      {
        address: "서울 강남구 테헤란로 123 101동 502호",
        lat: 37.5,
        lng: 127.03,
        accuracy: "EXACT",
      },
    );

    assert.deepEqual(
      buildDefaultCustomerLocation({
        location: {
          address: "서울 강남구 테헤란로 123 101동 502호",
          lat: 37.5,
          lng: 127.03,
          accuracy: "EXACT",
        },
        address_detail: "101동 502호",
      }),
      {
        address: "서울 강남구 테헤란로 123 101동 502호",
        lat: 37.5,
        lng: 127.03,
        accuracy: "EXACT",
      },
    );
  });

  it("handles missing location and falls back safely", () => {
    assert.deepEqual(buildDefaultCustomerLocation(null), {
      address: "",
      lat: null,
      lng: null,
      accuracy: "NONE",
    });

    assert.deepEqual(
      buildDefaultCustomerLocation({
        address_detail: "강남파이낸스센터 12층",
      }),
      {
        address: "강남파이낸스센터 12층",
        lat: null,
        lng: null,
        accuracy: "NONE",
      },
    );
  });
});

describe("syncTaskWithGoogleCalendar", () => {
  it("returns not_configured, not_connected, or unavailable as appropriate", async () => {
    assert.deepEqual(
      await syncTaskWithGoogleCalendar({
        taskId: 1,
        getStatus: async () => {
          throw new Error("network");
        },
        getLinks: async () => ({ items: [] }),
        executeSync: async () => ({}),
        errorFormatter: formatErr,
        sleep: noopSleep,
      }),
      { state: "unavailable" },
    );

    assert.deepEqual(
      await syncTaskWithGoogleCalendar({
        taskId: 1,
        status: { configured: false, connected: false },
        getLinks: async () => ({ items: [] }),
        executeSync: async () => ({}),
        errorFormatter: formatErr,
        sleep: noopSleep,
      }),
      { state: "not_configured" },
    );

    assert.deepEqual(
      await syncTaskWithGoogleCalendar({
        taskId: 1,
        status: { configured: true, connected: false },
        getLinks: async () => ({ items: [] }),
        executeSync: async () => ({}),
        errorFormatter: formatErr,
        sleep: noopSleep,
      }),
      { state: "not_connected" },
    );
  });

  it("polls links for auto_sync_enabled UPSERT without calling executeSync", async () => {
    let linkCalls = 0;
    let syncCalls = 0;
    const result = await syncTaskWithGoogleCalendar({
      taskId: 42,
      action: "UPSERT",
      status: {
        configured: true,
        connected: true,
        auto_sync_enabled: true,
        sync_direction: "BIDIRECTIONAL",
        google_email: "agent@example.com",
      },
      getStatus: async () => ({}),
      getLinks: async () => {
        linkCalls += 1;
        return {
          items: linkCalls >= 2 ? [{ task_id: 42 }] : [],
        };
      },
      executeSync: async () => {
        syncCalls += 1;
        return { summary: { failed_count: 0 } };
      },
      errorFormatter: formatErr,
      sleep: noopSleep,
      pollDelaysMs: [10, 10, 10],
    });

    assert.equal(linkCalls, 2);
    assert.equal(syncCalls, 0);
    assert.deepEqual(result, {
      state: "synced",
      mode: "auto",
      googleEmail: "agent@example.com",
    });
  });

  it("polls links for auto_sync_enabled DELETE until link is removed", async () => {
    let linkCalls = 0;
    let syncCalls = 0;
    const result = await syncTaskWithGoogleCalendar({
      taskId: 77,
      action: "DELETE",
      status: {
        configured: true,
        connected: true,
        auto_sync_enabled: true,
        sync_direction: "PUSH_ONLY",
        google_email: "agent@example.com",
      },
      getStatus: async () => ({}),
      getLinks: async () => {
        linkCalls += 1;
        return {
          items: linkCalls === 1 ? [{ task_id: 77 }] : [],
        };
      },
      executeSync: async () => {
        syncCalls += 1;
        return { summary: { failed_count: 0 } };
      },
      errorFormatter: formatErr,
      sleep: noopSleep,
      pollDelaysMs: [10, 10, 10],
    });

    assert.equal(linkCalls, 2);
    assert.equal(syncCalls, 0);
    assert.deepEqual(result, {
      state: "synced",
      mode: "auto",
      googleEmail: "agent@example.com",
    });
  });

  it("returns failed without fallback executeSync when polling times out and last_error is present", async () => {
    let syncCalls = 0;
    const result = await syncTaskWithGoogleCalendar({
      taskId: 99,
      action: "UPSERT",
      status: {
        configured: true,
        connected: true,
        auto_sync_enabled: true,
        sync_direction: "BIDIRECTIONAL",
        google_email: "agent@example.com",
      },
      getStatus: async () => ({
        last_error: "crm_google_calendar_reauth_required",
      }),
      getLinks: async () => ({ items: [] }),
      executeSync: async () => {
        syncCalls += 1;
        return { summary: { failed_count: 0 } };
      },
      errorFormatter: formatErr,
      sleep: noopSleep,
      pollDelaysMs: [10, 10],
    });

    assert.equal(syncCalls, 0);
    assert.deepEqual(result, {
      state: "failed",
      errorCode: "crm_google_calendar_reauth_required",
      message: "err:crm_google_calendar_reauth_required",
    });
  });

  it("falls back to manual PUSH_ONLY sync when polling times out without last_error", async () => {
    const syncPayloads = [];
    const result = await syncTaskWithGoogleCalendar({
      taskId: 100,
      action: "UPSERT",
      status: {
        configured: true,
        connected: true,
        auto_sync_enabled: true,
        sync_direction: "BIDIRECTIONAL",
        google_email: "agent@example.com",
      },
      getStatus: async () => ({ last_error: null }),
      getLinks: async () => ({ items: [] }),
      executeSync: async (payload) => {
        syncPayloads.push(payload);
        return { summary: { failed_count: 0 }, results: [] };
      },
      errorFormatter: formatErr,
      sleep: noopSleep,
      pollDelaysMs: [10, 10],
    });

    assert.deepEqual(syncPayloads, [{ direction: "PUSH_ONLY" }]);
    assert.deepEqual(result, {
      state: "synced",
      mode: "manual_push",
      googleEmail: "agent@example.com",
    });
  });

  it("calls PUSH_ONLY directly when auto_sync_enabled is false or sync_direction is PULL_ONLY", async () => {
    for (const status of [
      {
        configured: true,
        connected: true,
        auto_sync_enabled: false,
        sync_direction: "BIDIRECTIONAL",
        google_email: "a@example.com",
      },
      {
        configured: true,
        connected: true,
        auto_sync_enabled: true,
        sync_direction: "PULL_ONLY",
        google_email: "a@example.com",
      },
    ]) {
      let linkCalls = 0;
      const syncPayloads = [];
      const result = await syncTaskWithGoogleCalendar({
        taskId: 15,
        action: "DELETE",
        status,
        getStatus: async () => status,
        getLinks: async () => {
          linkCalls += 1;
          return { items: [] };
        },
        executeSync: async (payload) => {
          syncPayloads.push(payload);
          return { summary: { failed_count: 0 } };
        },
        errorFormatter: formatErr,
        sleep: noopSleep,
      });

      assert.equal(linkCalls, 0);
      assert.deepEqual(syncPayloads, [{ direction: "PUSH_ONLY" }]);
      assert.equal(result.state, "synced");
      assert.equal(result.mode, "manual_push");
    }
  });

  it("returns failed when executeSync throws or reports failed_count > 0", async () => {
    const failedThrow = await syncTaskWithGoogleCalendar({
      taskId: 5,
      status: {
        configured: true,
        connected: true,
        auto_sync_enabled: false,
      },
      getLinks: async () => ({ items: [] }),
      executeSync: async () => {
        throw new Error("boom");
      },
      errorFormatter: formatErr,
      sleep: noopSleep,
    });
    assert.deepEqual(failedThrow, {
      state: "failed",
      message: "err:unknown",
    });

    const failedItem = await syncTaskWithGoogleCalendar({
      taskId: 5,
      status: {
        configured: true,
        connected: true,
        auto_sync_enabled: false,
      },
      getLinks: async () => ({ items: [] }),
      executeSync: async () => ({
        summary: { failed_count: 1 },
        results: [{ status: "FAILED", error: "crm_google_calendar_api_error" }],
      }),
      errorFormatter: formatErr,
      sleep: noopSleep,
    });
    assert.deepEqual(failedItem, {
      state: "failed",
      errorCode: "crm_google_calendar_api_error",
      message: "err:crm_google_calendar_api_error",
    });
  });

  it("waits for last_synced_at to change when previousSyncedAt is provided for UPSERT", async () => {
    let linkCalls = 0;
    let syncCalls = 0;
    const result = await syncTaskWithGoogleCalendar({
      taskId: 42,
      action: "UPSERT",
      previousSyncedAt: "2026-12-21T00:00:00Z",
      status: {
        configured: true,
        connected: true,
        auto_sync_enabled: true,
        sync_direction: "BIDIRECTIONAL",
        google_email: "agent@example.com",
      },
      getStatus: async () => ({ last_error: null }),
      getLinks: async () => {
        linkCalls += 1;
        return {
          items: [
            {
              task_id: 42,
              last_synced_at:
                linkCalls >= 2
                  ? "2026-12-21T00:05:00Z"
                  : "2026-12-21T00:00:00Z",
            },
          ],
        };
      },
      executeSync: async () => {
        syncCalls += 1;
        return { summary: { failed_count: 0 } };
      },
      errorFormatter: formatErr,
      sleep: noopSleep,
      pollDelaysMs: [10, 10, 10],
    });

    assert.equal(linkCalls, 2);
    assert.equal(syncCalls, 0);
    assert.deepEqual(result, {
      state: "synced",
      mode: "auto",
      googleEmail: "agent@example.com",
    });
  });

  it("falls back to PUSH_ONLY when previousSyncedAt never advances during polling", async () => {
    let linkCalls = 0;
    const syncPayloads = [];
    const result = await syncTaskWithGoogleCalendar({
      taskId: 42,
      action: "UPSERT",
      previousSyncedAt: "2026-12-21T00:00:00Z",
      status: {
        configured: true,
        connected: true,
        auto_sync_enabled: true,
        sync_direction: "BIDIRECTIONAL",
        google_email: "agent@example.com",
      },
      getStatus: async () => ({ last_error: null }),
      getLinks: async () => {
        linkCalls += 1;
        return {
          items: [
            {
              task_id: 42,
              last_synced_at: "2026-12-21T00:00:00Z",
            },
          ],
        };
      },
      executeSync: async (payload) => {
        syncPayloads.push(payload);
        return { summary: { failed_count: 0 }, results: [] };
      },
      errorFormatter: formatErr,
      sleep: noopSleep,
      pollDelaysMs: [10, 10],
    });

    assert.equal(linkCalls, 2);
    assert.deepEqual(syncPayloads, [{ direction: "PUSH_ONLY" }]);
    assert.deepEqual(result, {
      state: "synced",
      mode: "manual_push",
      googleEmail: "agent@example.com",
    });
  });
});

describe("formatAppointmentSyncMessage", () => {
  it("formats CREATE, UPDATE, DELETE, CANCEL, RESTORE across states", () => {
    assert.equal(
      formatAppointmentSyncMessage({
        customerName: "홍길동",
        kind: "VISIT",
        action: "CREATE",
        syncResult: { state: "synced" },
      }),
      "홍길동님 약속(일정·장소)을 캘린더에 등록하고 구글 캘린더 동기화까지 완료했습니다.",
    );
    assert.equal(
      formatAppointmentSyncMessage({
        customerName: "홍길동",
        kind: "VISIT",
        action: "CREATE",
        syncResult: { state: "not_connected" },
      }),
      "홍길동님 약속(일정·장소)을 캘린더에 등록했습니다. (구글 캘린더 미연결)",
    );
    assert.equal(
      formatAppointmentSyncMessage({
        customerName: "홍길동",
        kind: "VISIT",
        action: "CREATE",
        syncResult: { state: "failed", message: "권한 만료" },
      }),
      "홍길동님 약속(일정·장소)은 캘린더에 등록했지만 구글 캘린더 동기화에 실패했습니다: 권한 만료",
    );
    assert.equal(
      formatAppointmentSyncMessage({
        customerName: "홍길동",
        kind: "VISIT",
        action: "DELETE",
        syncResult: { state: "synced" },
      }),
      "홍길동님 약속과 캘린더 일정을 삭제하고 구글 캘린더 동기화까지 완료했습니다.",
    );
    assert.equal(
      formatAppointmentSyncMessage({
        customerName: "홍길동",
        kind: "VISIT",
        action: "CANCEL",
        syncResult: { state: "synced" },
      }),
      "홍길동님 방문 약속을 취소하고 캘린더·구글 캘린더 일정을 삭제했습니다.",
    );
    assert.equal(
      formatAppointmentSyncMessage({
        customerName: "홍길동",
        kind: "CALL",
        action: "RESTORE",
        syncResult: { state: "synced" },
      }),
      "홍길동님 일정을 다시 예정으로 복구하고 구글 캘린더에 동기화했습니다.",
    );
    assert.equal(
      formatAppointmentSyncMessage({
        customerName: "",
        kind: "OTHER",
        action: "UPDATE",
        syncResult: { state: "synced" },
      }),
      "일정을 수정하고 구글 캘린더 동기화까지 완료했습니다.",
    );
  });
});
