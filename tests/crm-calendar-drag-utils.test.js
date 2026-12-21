import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildMovedTaskSchedule,
  buildTaskMovePayload,
  extractTaskStartTime,
  formatCalendarMoveMessage,
  formatMoveDestinationLabel,
  minutesToHhmm,
  snapMinutesFromOffset,
} from "../src/pages/crm/crm-calendar-drag-utils.js";

describe("minutesToHhmm and snapMinutesFromOffset", () => {
  it("formats and clamps minutes within the day", () => {
    assert.equal(minutesToHhmm(0), "00:00");
    assert.equal(minutesToHhmm(540), "09:00");
    assert.equal(minutesToHhmm(1439), "23:59");
    assert.equal(minutesToHhmm(-30), "00:00");
    assert.equal(minutesToHhmm(1600), "23:59");
  });

  it("snaps pixel offsets to 15-minute increments and clamps bounds", () => {
    assert.equal(snapMinutesFromOffset(0, 48), 0);
    assert.equal(snapMinutesFromOffset(48 * 9 + 11, 48), 9 * 60 + 15);
    assert.equal(snapMinutesFromOffset(48 * 14 + 28, 48), 14 * 60 + 30);
    assert.equal(snapMinutesFromOffset(-100, 48), 0);
    assert.equal(snapMinutesFromOffset(48 * 25, 48), 23 * 60 + 45);
  });
});

describe("extractTaskStartTime", () => {
  it("returns KST HH:MM or empty string for all-day tasks", () => {
    assert.equal(extractTaskStartTime({ due_at: null }), "");
    assert.equal(
      extractTaskStartTime({ due_at: "2026-12-21T14:30:00+09:00" }),
      "14:30",
    );
    assert.equal(
      extractTaskStartTime({ due_at: "2026-12-21T00:15:00+09:00" }),
      "00:15",
    );
  });
});

describe("buildMovedTaskSchedule", () => {
  const timedTask = {
    id: 1,
    title: "방문 상담",
    due_date: "2026-12-21",
    due_at: "2026-12-21T10:30:00+09:00",
    duration_minutes: 90,
  };
  const allDayTask = {
    id: 2,
    title: "서류 제출",
    due_date: "2026-12-21",
    due_at: null,
    duration_minutes: null,
  };

  it("preserves original KST time and duration on month-day and mini-day drops", () => {
    assert.deepEqual(
      buildMovedTaskSchedule(timedTask, { kind: "month-day", dateIso: "2026-12-24" }, 60),
      {
        changed: true,
        due_date: "2026-12-24",
        due_at: "2026-12-24T10:30:00+09:00",
        duration_minutes: 90,
        startTime: "10:30",
        isAllDay: false,
      },
    );
    assert.deepEqual(
      buildMovedTaskSchedule(allDayTask, { kind: "mini-day", dateIso: "2026-12-25" }, 60),
      {
        changed: true,
        due_date: "2026-12-25",
        due_at: null,
        duration_minutes: null,
        startTime: "",
        isAllDay: true,
      },
    );
    assert.equal(
      buildMovedTaskSchedule(timedTask, { kind: "month-day", dateIso: "2026-12-21" }, 60).changed,
      false,
    );
  });

  it("converts timed task to all-day when dropped on allday row", () => {
    assert.deepEqual(
      buildMovedTaskSchedule(timedTask, { kind: "allday", dateIso: "2026-12-21" }, 60),
      {
        changed: true,
        due_date: "2026-12-21",
        due_at: null,
        duration_minutes: null,
        startTime: "",
        isAllDay: true,
      },
    );
    assert.equal(
      buildMovedTaskSchedule(allDayTask, { kind: "allday", dateIso: "2026-12-21" }, 60).changed,
      false,
    );
  });

  it("moves timed and all-day tasks onto timegrid slots with snapped time", () => {
    assert.deepEqual(
      buildMovedTaskSchedule(
        timedTask,
        { kind: "timegrid", dateIso: "2026-12-22", startMinutes: 14 * 60 + 30 },
        60,
      ),
      {
        changed: true,
        due_date: "2026-12-22",
        due_at: "2026-12-22T14:30:00+09:00",
        duration_minutes: 90,
        startTime: "14:30",
        isAllDay: false,
      },
    );
    assert.deepEqual(
      buildMovedTaskSchedule(
        allDayTask,
        { kind: "timegrid", dateIso: "2026-12-21", startMinutes: 9 * 60 },
        45,
      ),
      {
        changed: true,
        due_date: "2026-12-21",
        due_at: "2026-12-21T09:00:00+09:00",
        duration_minutes: 45,
        startTime: "09:00",
        isAllDay: false,
      },
    );
    assert.equal(
      buildMovedTaskSchedule(
        timedTask,
        { kind: "timegrid", dateIso: "2026-12-21", startMinutes: 10 * 60 + 30 },
        60,
      ).changed,
      false,
    );
  });
});

describe("buildTaskMovePayload", () => {
  it("preserves customer, contract, location coordinates, and version", () => {
    const task = {
      id: 11,
      customer_id: "7",
      contract_id: "19",
      kind: "VISIT",
      title: "  고객 방문  ",
      note: "자료 지참",
      status: "PENDING",
      version: 4,
      location: {
        address: "  서울 강남구 테헤란로 123 ",
        lat: 37.5,
        lng: 127.03,
        accuracy: "EXACT",
      },
    };
    const moved = {
      due_date: "2026-12-24",
      due_at: "2026-12-24T15:00:00+09:00",
      duration_minutes: 60,
    };
    assert.deepEqual(buildTaskMovePayload(task, moved), {
      customer_id: 7,
      contract_id: 19,
      kind: "VISIT",
      title: "고객 방문",
      note: "자료 지참",
      due_date: "2026-12-24",
      due_at: "2026-12-24T15:00:00+09:00",
      duration_minutes: 60,
      status: "PENDING",
      location: {
        address: "서울 강남구 테헤란로 123",
        lat: 37.5,
        lng: 127.03,
        accuracy: "EXACT",
      },
      version: 4,
    });
  });

  it("drops contract_id without customer_id and normalizes location without coords", () => {
    const task = {
      id: 12,
      customer_id: null,
      contract_id: 19,
      title: "일반 일정",
      location: { address: "본사 회의실", lat: null, lng: null },
      version: 2,
    };
    const moved = {
      due_date: "2026-12-25",
      due_at: null,
      duration_minutes: null,
    };
    assert.deepEqual(buildTaskMovePayload(task, moved), {
      customer_id: null,
      contract_id: null,
      kind: "OTHER",
      title: "일반 일정",
      note: "",
      due_date: "2026-12-25",
      due_at: null,
      duration_minutes: null,
      status: "PENDING",
      location: {
        address: "본사 회의실",
        lat: null,
        lng: null,
        accuracy: "NONE",
      },
      version: 2,
    });
  });
});

describe("formatMoveDestinationLabel and formatCalendarMoveMessage", () => {
  it("formats all-day and timed labels and messages across sync states", () => {
    const timed = {
      due_date: "2026-12-24",
      startTime: "14:30",
      duration_minutes: 60,
      isAllDay: false,
    };
    const allDay = {
      due_date: "2026-12-24",
      startTime: "",
      duration_minutes: null,
      isAllDay: true,
    };

    assert.equal(formatMoveDestinationLabel(timed), "12월 24일 14:30 – 15:30");
    assert.equal(formatMoveDestinationLabel(allDay), "12월 24일 종일");

    assert.equal(
      formatCalendarMoveMessage({
        title: "방문 상담",
        movedSchedule: timed,
        syncResult: { state: "synced" },
      }),
      "‘방문 상담’ 일정을 12월 24일 14:30 – 15:30(으)로 이동하고 구글 캘린더에 자동 동기화했습니다.",
    );
    assert.equal(
      formatCalendarMoveMessage({
        title: "방문 상담",
        movedSchedule: timed,
        syncResult: { state: "failed", message: "권한 만료" },
      }),
      "‘방문 상담’ 일정은 12월 24일 14:30 – 15:30(으)로 이동했지만 구글 캘린더 동기화에 실패했습니다: 권한 만료",
    );
    assert.equal(
      formatCalendarMoveMessage({
        title: "서류 제출",
        movedSchedule: allDay,
        syncResult: null,
      }),
      "‘서류 제출’ 일정을 12월 24일 종일(으)로 이동했습니다.",
    );
  });
});
