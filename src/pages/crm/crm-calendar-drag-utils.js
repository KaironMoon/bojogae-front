import { localDateTime } from "./crm-utils.js";

export const DRAG_SNAP_MINUTES = 15;

function pad2(n) {
  return String(n).padStart(2, "0");
}

export function minutesToHhmm(totalMinutes) {
  const numeric = Number(totalMinutes);
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Number.isFinite(numeric) ? Math.round(numeric) : 0));
  return `${pad2(Math.floor(clamped / 60))}:${pad2(clamped % 60)}`;
}

export function snapMinutesFromOffset(offsetY, hourHeight, snapMinutes = DRAG_SNAP_MINUTES) {
  const safeHourHeight = Number(hourHeight) > 0 ? Number(hourHeight) : 48;
  const safeSnap = Number(snapMinutes) > 0 ? Number(snapMinutes) : DRAG_SNAP_MINUTES;
  const rawMinutes = (Number(offsetY) / safeHourHeight) * 60;
  const snapped = Math.round(rawMinutes / safeSnap) * safeSnap;
  return Math.max(0, Math.min(23 * 60 + 45, snapped));
}

export function extractTaskStartTime(task) {
  if (!task?.due_at) return "";
  const raw = localDateTime(task.due_at).slice(11, 16);
  if (raw.startsWith("24:")) {
    return `00:${raw.slice(3)}`;
  }
  return raw;
}

export function buildMovedTaskSchedule(task, target, defaultDuration = 60) {
  const origDate = task?.due_date || "";
  const origTime = extractTaskStartTime(task);
  const targetDate = target?.dateIso || origDate;

  if (target?.kind === "month-day" || target?.kind === "mini-day") {
    const isAllDay = !task?.due_at;
    const dueAt = isAllDay ? null : `${targetDate}T${origTime}:00+09:00`;
    const durationMinutes = isAllDay
      ? null
      : task.duration_minutes != null
        ? Number(task.duration_minutes)
        : null;
    return {
      changed: targetDate !== origDate,
      due_date: targetDate,
      due_at: dueAt,
      duration_minutes: durationMinutes,
      startTime: isAllDay ? "" : origTime,
      isAllDay,
    };
  }

  if (target?.kind === "allday") {
    return {
      changed: targetDate !== origDate || Boolean(task?.due_at),
      due_date: targetDate,
      due_at: null,
      duration_minutes: null,
      startTime: "",
      isAllDay: true,
    };
  }

  if (target?.kind === "timegrid") {
    const startTime = minutesToHhmm(target.startMinutes);
    const durationMinutes = Number(task?.duration_minutes) || Number(defaultDuration) || 60;
    return {
      changed: !task?.due_at || targetDate !== origDate || startTime !== origTime,
      due_date: targetDate,
      due_at: `${targetDate}T${startTime}:00+09:00`,
      duration_minutes: durationMinutes,
      startTime,
      isAllDay: false,
    };
  }

  return {
    changed: false,
    due_date: origDate,
    due_at: task?.due_at || null,
    duration_minutes: task?.duration_minutes != null ? Number(task.duration_minutes) : null,
    startTime: origTime,
    isAllDay: !task?.due_at,
  };
}

export function buildTaskMovePayload(task, movedSchedule) {
  const trimmedAddr = String(task?.location?.address || "").trim();
  const hasCoords = task?.location && task.location.lat != null && task.location.lng != null;
  const location = hasCoords
    ? {
        address: trimmedAddr,
        lat: task.location.lat,
        lng: task.location.lng,
        accuracy: task.location.accuracy || "EXACT",
      }
    : {
        address: trimmedAddr,
        lat: null,
        lng: null,
        accuracy: "NONE",
      };

  const customerId = task?.customer_id ? Number(task.customer_id) : null;
  const contractId =
    customerId && task?.contract_id ? Number(task.contract_id) : null;

  return {
    customer_id: customerId,
    contract_id: contractId,
    kind: task?.kind || "OTHER",
    title: String(task?.title || "").trim(),
    note: task?.note || "",
    due_date: movedSchedule.due_date,
    due_at: movedSchedule.due_at,
    duration_minutes: movedSchedule.duration_minutes,
    status: task?.status || "PENDING",
    location,
    version: task?.version,
  };
}

export function formatMoveDestinationLabel(movedSchedule, defaultDuration = 60) {
  const parts = String(movedSchedule?.due_date || "").split("-").map(Number);
  const dateLabel =
    parts.length === 3 && parts[1] && parts[2]
      ? `${parts[1]}월 ${parts[2]}일`
      : String(movedSchedule?.due_date || "");

  if (movedSchedule?.isAllDay || !movedSchedule?.startTime) {
    return `${dateLabel} 종일`;
  }

  const [sh, sm] = movedSchedule.startTime.split(":").map(Number);
  const dur = Number(movedSchedule.duration_minutes) || Number(defaultDuration) || 60;
  const endTime = minutesToHhmm(sh * 60 + sm + dur);
  return `${dateLabel} ${movedSchedule.startTime} – ${endTime}`;
}

export function formatCalendarMoveMessage({
  title,
  movedSchedule,
  defaultDuration = 60,
  syncResult = null,
}) {
  const dest = formatMoveDestinationLabel(movedSchedule, defaultDuration);
  const safeTitle = String(title || "일정").trim() || "일정";
  const state = syncResult?.state;

  if (state === "synced") {
    return `‘${safeTitle}’ 일정을 ${dest}(으)로 이동하고 구글 캘린더에 자동 동기화했습니다.`;
  }
  if (state === "failed") {
    return `‘${safeTitle}’ 일정은 ${dest}(으)로 이동했지만 구글 캘린더 동기화에 실패했습니다: ${syncResult.message}`;
  }
  return `‘${safeTitle}’ 일정을 ${dest}(으)로 이동했습니다.`;
}
