/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  IconButton,
  Stack,
  Typography,
  useMediaQuery,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ChevronLeftRoundedIcon from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import RadioButtonUncheckedRoundedIcon from "@mui/icons-material/RadioButtonUncheckedRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import NotesRoundedIcon from "@mui/icons-material/NotesRounded";
import SyncRoundedIcon from "@mui/icons-material/SyncRounded";
import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import { crmError, crmGet, crmPost } from "@/services/crm-service";
import { syncAppointmentTaskWithGoogle } from "@/services/google-calendar-service";
import { Directions } from "./CrmShared";
import CrmCalendarEventDialog, {
  CALENDAR_KINDS,
  CALENDAR_KIND_MAP,
} from "./CrmCalendarEventDialog";
import { hasNavigableLocation, localDateTime } from "./crm-utils";
import "./crm-calendar-board.css";

const DOW_LABELS = ["일", "월", "화", "수", "목", "금", "토"];
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const HOUR_HEIGHT = 48;

function pad2(n) {
  return String(n).padStart(2, "0");
}

function toIsoDate(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function parseIsoDate(iso) {
  const [y, m, d] = String(iso).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function addDays(d, delta) {
  const next = new Date(d);
  next.setDate(next.getDate() + delta);
  return next;
}

function seoulTodayIso() {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

function seoulNowMinutes() {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.getUTCHours() * 60 + kst.getUTCMinutes();
}

function getMonthGridDates(anchorDate) {
  const year = anchorDate.getFullYear();
  const month = anchorDate.getMonth();
  const first = new Date(year, month, 1);
  const start = addDays(first, -first.getDay());
  const last = new Date(year, month + 1, 0);
  const end = addDays(last, 6 - last.getDay());
  const cells = [];
  for (let cur = new Date(start); cur <= end; cur = addDays(cur, 1)) {
    cells.push(new Date(cur));
  }
  return cells;
}

function getWeekDates(anchorDate) {
  const start = addDays(anchorDate, -anchorDate.getDay());
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

function eventColor(task) {
  return CALENDAR_KIND_MAP[task.kind]?.color || "#1a73e8";
}

function eventStartTime(task) {
  if (!task?.due_at) return "";
  return localDateTime(task.due_at).slice(11, 16);
}

function formatTimeRange(task, defaultDuration = 60) {
  const start = eventStartTime(task);
  if (!start) return "종일";
  const [h, m] = start.split(":").map(Number);
  const dur = Number(task.duration_minutes) || Number(defaultDuration) || 60;
  const endTotal = Math.min(23 * 60 + 59, h * 60 + m + dur);
  return `${start} – ${pad2(Math.floor(endTotal / 60))}:${pad2(endTotal % 60)}`;
}

export default function CrmCalendarBoard({
  customers = [],
  calendarStatus = null,
  calendarConnected = false,
  autoSyncEnabled = false,
  defaultDuration = 60,
  refreshTrigger = 0,
  onMutated,
}) {
  const effectiveCalendarStatus = useMemo(
    () =>
      calendarStatus || {
        configured: calendarConnected,
        connected: calendarConnected,
        auto_sync_enabled: autoSyncEnabled,
      },
    [calendarStatus, calendarConnected, autoSyncEnabled],
  );
  const mobile = useMediaQuery("(max-width: 900px)");
  const todayIso = useMemo(() => seoulTodayIso(), []);
  const [view, setView] = useState("month"); // month | week | day | agenda
  const [anchorDate, setAnchorDate] = useState(() => parseIsoDate(todayIso));
  const [miniMonthDate, setMiniMonthDate] = useState(() => parseIsoDate(todayIso));
  const [sidebarOpen, setSidebarOpen] = useState(() => !mobile);
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState(() =>
    Object.fromEntries(CALENDAR_KINDS.map((k) => [k.value, true])),
  );
  const [showDone, setShowDone] = useState(true);
  const [showCancelled, setShowCancelled] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tasks, setTasks] = useState([]);
  const [localRev, setLocalRev] = useState(0);

  const [editorState, setEditorState] = useState(null);
  const [detailTask, setDetailTask] = useState(null);
  const [overflowDay, setOverflowDay] = useState(null);
  const [detailBusy, setDetailBusy] = useState(false);

  const timeScrollRef = useRef(null);

  const visibleRange = useMemo(() => {
    if (view === "month") {
      const cells = getMonthGridDates(anchorDate);
      return { start: toIsoDate(cells[0]), end: toIsoDate(cells[cells.length - 1]), cells };
    }
    if (view === "week") {
      const week = getWeekDates(anchorDate);
      return { start: toIsoDate(week[0]), end: toIsoDate(week[6]), cells: week };
    }
    if (view === "day") {
      return { start: toIsoDate(anchorDate), end: toIsoDate(anchorDate), cells: [anchorDate] };
    }
    // agenda: 30 days starting from anchorDate
    const endD = addDays(anchorDate, 30);
    return { start: toIsoDate(anchorDate), end: toIsoDate(endD), cells: [] };
  }, [anchorDate, view]);

  const fetchRange = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await crmGet("/tasks/calendar", {
        start: visibleRange.start,
        end: visibleRange.end,
        include_cancelled: showCancelled,
      });
      setTasks(res.items || []);
    } catch (e) {
      setError(crmError(e));
    } finally {
      setLoading(false);
    }
  }, [visibleRange.start, visibleRange.end, showCancelled]);

  useEffect(() => {
    fetchRange();
  }, [fetchRange, refreshTrigger, localRev]);

  useEffect(() => {
    if ((view === "week" || view === "day") && timeScrollRef.current) {
      timeScrollRef.current.scrollTop = 8 * HOUR_HEIGHT;
    }
  }, [view]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (!kindFilter[t.kind]) return false;
      if (!showDone && t.status === "DONE") return false;
      if (!showCancelled && t.status === "CANCELLED") return false;
      if (!q) return true;
      const text = [t.title, t.note, t.customer_name, t.customer_alias, t.location?.address]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return text.includes(q);
    });
  }, [tasks, kindFilter, showDone, showCancelled, search]);

  const tasksByDate = useMemo(() => {
    const map = new Map();
    for (const t of filteredTasks) {
      const list = map.get(t.due_date) || [];
      list.push(t);
      map.set(t.due_date, list);
    }
    return map;
  }, [filteredTasks]);

  const miniCells = useMemo(() => getMonthGridDates(miniMonthDate), [miniMonthDate]);

  function navigatePeriod(delta) {
    setAnchorDate((prev) => {
      const next = new Date(prev);
      if (view === "month") next.setMonth(next.getMonth() + delta);
      else if (view === "week") next.setDate(next.getDate() + delta * 7);
      else if (view === "day") next.setDate(next.getDate() + delta);
      else next.setDate(next.getDate() + delta * 14);
      setMiniMonthDate(new Date(next.getFullYear(), next.getMonth(), 1));
      return next;
    });
  }

  function jumpToToday() {
    const d = parseIsoDate(todayIso);
    setAnchorDate(d);
    setMiniMonthDate(new Date(d.getFullYear(), d.getMonth(), 1));
  }

  const headerTitle = useMemo(() => {
    const y = anchorDate.getFullYear();
    const m = anchorDate.getMonth() + 1;
    if (view === "month") return `${y}년 ${m}월`;
    if (view === "day") {
      return `${y}년 ${m}월 ${anchorDate.getDate()}일 (${DOW_LABELS[anchorDate.getDay()]})`;
    }
    if (view === "week") {
      const week = visibleRange.cells;
      const s = week[0];
      const e = week[6];
      if (s.getMonth() === e.getMonth()) {
        return `${s.getFullYear()}년 ${s.getMonth() + 1}월 ${s.getDate()}일 – ${e.getDate()}일`;
      }
      return `${s.getFullYear()}년 ${s.getMonth() + 1}월 ${s.getDate()}일 – ${e.getMonth() + 1}월 ${e.getDate()}일`;
    }
    return `${y}년 ${m}월 일정 목록`;
  }, [anchorDate, view, visibleRange.cells]);

  function openCreate(dateIso, time = "") {
    setEditorState({ task: null, defaultDate: dateIso, defaultTime: time });
  }

  function openEdit(task) {
    setDetailTask(null);
    setEditorState({ task, defaultDate: task.due_date, defaultTime: "" });
  }

  async function toggleDetailDone(task) {
    if (!task || detailBusy) return;
    setDetailBusy(true);
    try {
      const nextCommand = task.status === "DONE" ? "PENDING" : "DONE";
      const updated = await crmPost(`/tasks/${task.id}/action`, {
        version: task.version,
        command: nextCommand,
      });
      if (effectiveCalendarStatus?.connected) {
        await syncAppointmentTaskWithGoogle({
          taskId: task.id,
          action: "UPSERT",
          status: effectiveCalendarStatus,
        });
      }
      setDetailTask((prev) =>
        prev ? { ...prev, status: updated.status, version: updated.version } : null,
      );
      setLocalRev((r) => r + 1);
      onMutated?.();
    } catch (e) {
      setError(crmError(e));
    } finally {
      setDetailBusy(false);
    }
  }

  async function deleteFromDetail(task) {
    if (!task || detailBusy) return;
    setDetailBusy(true);
    try {
      await crmPost(`/tasks/${task.id}/action`, {
        version: task.version,
        command: "ARCHIVE",
      });
      if (effectiveCalendarStatus?.connected) {
        await syncAppointmentTaskWithGoogle({
          taskId: task.id,
          action: "DELETE",
          status: effectiveCalendarStatus,
        });
      }
      setDetailTask(null);
      setLocalRev((r) => r + 1);
      onMutated?.();
    } catch (e) {
      setError(crmError(e));
    } finally {
      setDetailBusy(false);
    }
  }

  const nowMinutes = seoulNowMinutes();

  return (
    <div className="gcal-board-shell">
      {/* Toolbar */}
      <div className="gcal-board-toolbar">
        <div className="gcal-board-toolbar-left">
          <IconButton
            size="small"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label="사이드바 토글"
          >
            <MenuRoundedIcon />
          </IconButton>
          <button type="button" className="gcal-today-btn" onClick={jumpToToday}>
            오늘
          </button>
          <button
            type="button"
            className="gcal-nav-btn"
            onClick={() => navigatePeriod(-1)}
            aria-label="이전"
          >
            <ChevronLeftRoundedIcon />
          </button>
          <button
            type="button"
            className="gcal-nav-btn"
            onClick={() => navigatePeriod(1)}
            aria-label="다음"
          >
            <ChevronRightRoundedIcon />
          </button>
          <span className="gcal-range-title">{headerTitle}</span>
          {loading && <CircularProgress size={16} sx={{ ml: 1 }} />}
        </div>

        <div className="gcal-board-toolbar-right">
          <div className="gcal-search-box">
            <SearchRoundedIcon sx={{ fontSize: 17, color: "#5f6368" }} />
            <input
              type="text"
              placeholder="일정·고객 검색"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="달력 일정 검색"
            />
          </div>
          <div className="gcal-view-switcher" role="group" aria-label="달력 보기 전환">
            {[
              ["month", "월"],
              ["week", "주"],
              ["day", "일"],
              ["agenda", "일정"],
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={view === val ? "is-active" : ""}
                onClick={() => setView(val)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <Alert severity="error" sx={{ m: 1.5 }} onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      <div className="gcal-board-body">
        {/* Sidebar */}
        {sidebarOpen && (
          <aside className="gcal-sidebar">
            <button
              type="button"
              className="gcal-create-fab"
              onClick={() => openCreate(toIsoDate(anchorDate))}
            >
              <AddRoundedIcon sx={{ color: "#1a73e8" }} />
              <span>만들기</span>
            </button>

            <div className="gcal-mini-cal">
              <div className="gcal-mini-head">
                <span>
                  {miniMonthDate.getFullYear()}년 {miniMonthDate.getMonth() + 1}월
                </span>
                <div>
                  <button
                    type="button"
                    className="gcal-nav-btn"
                    style={{ width: 24, height: 24 }}
                    onClick={() =>
                      setMiniMonthDate(
                        (d) => new Date(d.getFullYear(), d.getMonth() - 1, 1),
                      )
                    }
                    aria-label="이전 달"
                  >
                    <ChevronLeftRoundedIcon fontSize="small" />
                  </button>
                  <button
                    type="button"
                    className="gcal-nav-btn"
                    style={{ width: 24, height: 24 }}
                    onClick={() =>
                      setMiniMonthDate(
                        (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1),
                      )
                    }
                    aria-label="다음 달"
                  >
                    <ChevronRightRoundedIcon fontSize="small" />
                  </button>
                </div>
              </div>
              <div className="gcal-mini-grid">
                {DOW_LABELS.map((d) => (
                  <div key={d} className="gcal-mini-dow">
                    {d}
                  </div>
                ))}
                {miniCells.map((cell) => {
                  const iso = toIsoDate(cell);
                  const isOutside = cell.getMonth() !== miniMonthDate.getMonth();
                  const isToday = iso === todayIso;
                  const isSelected = iso === toIsoDate(anchorDate);
                  const hasEv = (tasksByDate.get(iso) || []).length > 0;
                  return (
                    <button
                      key={iso}
                      type="button"
                      className={`gcal-mini-day${isOutside ? " is-outside" : ""}${isSelected ? " is-selected" : ""}${isToday ? " is-today" : ""}`}
                      onClick={() => setAnchorDate(cell)}
                    >
                      {cell.getDate()}
                      {hasEv && <span className="gcal-mini-dot" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="gcal-filter-section">
              <div className="gcal-filter-title">내 일정 분류</div>
              {CALENDAR_KINDS.map((k) => (
                <label key={k.value} className="gcal-filter-item">
                  <input
                    type="checkbox"
                    checked={Boolean(kindFilter[k.value])}
                    onChange={(e) =>
                      setKindFilter((prev) => ({ ...prev, [k.value]: e.target.checked }))
                    }
                  />
                  <span className="gcal-filter-swatch" style={{ background: k.color }} />
                  <span>{k.label}</span>
                </label>
              ))}
            </div>

            <div className="gcal-filter-section">
              <div className="gcal-filter-title">표시 옵션</div>
              <label className="gcal-filter-item">
                <input
                  type="checkbox"
                  checked={showDone}
                  onChange={(e) => setShowDone(e.target.checked)}
                />
                <span>완료된 일정 표시</span>
              </label>
              <label className="gcal-filter-item">
                <input
                  type="checkbox"
                  checked={showCancelled}
                  onChange={(e) => setShowCancelled(e.target.checked)}
                />
                <span>취소된 일정 표시</span>
              </label>
            </div>
          </aside>
        )}

        {/* Main View */}
        <main className="gcal-main-area">
          {view === "month" && (
            <>
              <div className="gcal-month-dow-row">
                {DOW_LABELS.map((d, idx) => (
                  <div
                    key={d}
                    className={`gcal-month-dow-cell${idx === 0 ? " is-sun" : idx === 6 ? " is-sat" : ""}`}
                  >
                    {d}
                  </div>
                ))}
              </div>
              <div className="gcal-month-grid">
                {visibleRange.cells.map((cell) => {
                  const iso = toIsoDate(cell);
                  const isOutside = cell.getMonth() !== anchorDate.getMonth();
                  const isToday = iso === todayIso;
                  const dayEvents = tasksByDate.get(iso) || [];
                  const maxShow = 4;
                  const shown = dayEvents.slice(0, maxShow);
                  const overflowCount = dayEvents.length - shown.length;

                  return (
                    <div
                      key={iso}
                      className={`gcal-month-cell${isOutside ? " is-outside" : ""}`}
                      onClick={() => openCreate(iso)}
                    >
                      <div className="gcal-month-day-head">
                        <span className={`gcal-month-day-num${isToday ? " is-today" : ""}`}>
                          {cell.getDate() === 1 ? `${cell.getMonth() + 1}월 1일` : cell.getDate()}
                        </span>
                      </div>

                      {shown.map((ev) => {
                        const time = eventStartTime(ev);
                        const isAllDay = !time;
                        const color = eventColor(ev);
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            className={`gcal-event-pill${isAllDay ? " is-allday" : " is-timed"}${ev.status === "DONE" ? " is-done" : ""}`}
                            style={{ "--ev-color": color }}
                            title={`${ev.title}${ev.location?.address ? ` · ${ev.location.address}` : ""}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setDetailTask(ev);
                            }}
                          >
                            {!isAllDay && <span className="gcal-event-dot" />}
                            {time && <span className="gcal-event-time">{time}</span>}
                            <span className="gcal-event-title">
                              {ev.title}
                              {ev.customer_id && ev.customer_name && !ev.title.includes(ev.customer_name)
                                ? ` (${ev.customer_name})`
                                : ""}
                            </span>
                          </button>
                        );
                      })}

                      {overflowCount > 0 && (
                        <button
                          type="button"
                          className="gcal-more-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOverflowDay({ date: iso, events: dayEvents });
                          }}
                        >
                          +{overflowCount}개 더보기
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {(view === "week" || view === "day") && (
            <div className="gcal-timegrid-wrap">
              <div
                className="gcal-timegrid-header"
                style={{
                  gridTemplateColumns: `58px repeat(${visibleRange.cells.length}, minmax(0, 1fr))`,
                }}
              >
                <div className="gcal-timegrid-gutter-hdr">GMT+9</div>
                {visibleRange.cells.map((cell) => {
                  const iso = toIsoDate(cell);
                  const isToday = iso === todayIso;
                  return (
                    <div
                      key={iso}
                      className={`gcal-timegrid-day-hdr${isToday ? " is-today" : ""}`}
                    >
                      <div className="dow">{DOW_LABELS[cell.getDay()]}</div>
                      <div className="num">{cell.getDate()}</div>
                    </div>
                  );
                })}
              </div>

              <div
                className="gcal-allday-row"
                style={{
                  gridTemplateColumns: `58px repeat(${visibleRange.cells.length}, minmax(0, 1fr))`,
                }}
              >
                <div className="gcal-timegrid-gutter-hdr" style={{ paddingTop: 8 }}>
                  종일
                </div>
                {visibleRange.cells.map((cell) => {
                  const iso = toIsoDate(cell);
                  const allDayEvents = (tasksByDate.get(iso) || []).filter((t) => !t.due_at);
                  return (
                    <div
                      key={iso}
                      className="gcal-allday-cell"
                      onClick={() => openCreate(iso)}
                    >
                      {allDayEvents.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          className={`gcal-event-pill is-allday${ev.status === "DONE" ? " is-done" : ""}`}
                          style={{ "--ev-color": eventColor(ev) }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDetailTask(ev);
                          }}
                        >
                          <span className="gcal-event-title">{ev.title}</span>
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>

              <div className="gcal-timegrid-scroll" ref={timeScrollRef}>
                <div
                  className="gcal-timegrid-body"
                  style={{
                    gridTemplateColumns: `58px repeat(${visibleRange.cells.length}, minmax(0, 1fr))`,
                  }}
                >
                  <div className="gcal-time-axis">
                    {HOURS.map((h) => (
                      <div key={h} className="gcal-time-axis-label">
                        {h === 0 ? "" : `${pad2(h)}:00`}
                      </div>
                    ))}
                  </div>

                  {visibleRange.cells.map((cell) => {
                    const iso = toIsoDate(cell);
                    const isToday = iso === todayIso;
                    const timedEvents = (tasksByDate.get(iso) || []).filter((t) => Boolean(t.due_at));

                    return (
                      <div key={iso} className="gcal-day-col">
                        {HOURS.map((h) => (
                          <div
                            key={h}
                            className="gcal-hour-slot"
                            onClick={() => openCreate(iso, `${pad2(h)}:00`)}
                          />
                        ))}

                        {isToday && (
                          <div
                            className="gcal-now-line"
                            style={{ top: `${(nowMinutes / 60) * HOUR_HEIGHT}px` }}
                          />
                        )}

                        {timedEvents.map((ev) => {
                          const start = eventStartTime(ev);
                          const [sh, sm] = start.split(":").map(Number);
                          const startMins = sh * 60 + sm;
                          const dur = Number(ev.duration_minutes) || Number(defaultDuration) || 60;
                          const top = (startMins / 60) * HOUR_HEIGHT;
                          const height = Math.max(22, (dur / 60) * HOUR_HEIGHT - 2);
                          return (
                            <div
                              key={ev.id}
                              role="button"
                              tabIndex={0}
                              className={`gcal-timed-block${ev.status === "DONE" ? " is-done" : ""}`}
                              style={{
                                top: `${top}px`,
                                height: `${height}px`,
                                "--ev-color": eventColor(ev),
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setDetailTask(ev);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") setDetailTask(ev);
                              }}
                            >
                              <div style={{ fontWeight: 800, lineHeight: 1.2 }}>{ev.title}</div>
                              <div style={{ fontSize: 10.5, opacity: 0.92 }}>
                                {formatTimeRange(ev, defaultDuration)}
                                {ev.customer_id && ev.customer_name ? ` · ${ev.customer_name}` : ""}
                              </div>
                              {ev.location?.address && (
                                <div
                                  style={{
                                    fontSize: 10,
                                    opacity: 0.9,
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  📍 {ev.location.address}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {view === "agenda" && (
            <div className="gcal-agenda-list">
              {tasksByDate.size === 0 ? (
                <Alert severity="info">
                  선택한 기간({visibleRange.start} ~ {visibleRange.end})에 표시할 일정이 없습니다.
                </Alert>
              ) : (
                Array.from(tasksByDate.entries())
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([dateIso, dayEvents]) => {
                    const d = parseIsoDate(dateIso);
                    const isToday = dateIso === todayIso;
                    return (
                      <div key={dateIso} className="gcal-agenda-day">
                        <div className={`gcal-agenda-date-col${isToday ? " is-today" : ""}`}>
                          {d.getMonth() + 1}월 {d.getDate()}일 ({DOW_LABELS[d.getDay()]})
                        </div>
                        <div className="gcal-agenda-events">
                          {dayEvents.map((ev) => (
                            <div
                              key={ev.id}
                              className="gcal-agenda-row"
                              onClick={() => setDetailTask(ev)}
                            >
                              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                                <span
                                  className="gcal-event-dot"
                                  style={{ "--ev-color": eventColor(ev) }}
                                />
                                <Typography variant="caption" fontWeight={700} color="text.secondary">
                                  {formatTimeRange(ev, defaultDuration)}
                                </Typography>
                                <Typography
                                  variant="body2"
                                  fontWeight={800}
                                  sx={{
                                    textDecoration: ev.status === "DONE" ? "line-through" : "none",
                                  }}
                                >
                                  {ev.title}
                                </Typography>
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  label={ev.customer_id ? ev.customer_name : "일반 일정"}
                                />
                                {ev.location?.address && (
                                  <Typography variant="caption" color="text.secondary">
                                    📍 {ev.location.address}
                                  </Typography>
                                )}
                              </Stack>
                              {ev.google_calendar_linked && (
                                <Chip
                                  size="small"
                                  color="success"
                                  variant="outlined"
                                  icon={<SyncRoundedIcon />}
                                  label="구글 연동"
                                />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          )}
        </main>
      </div>

      {/* Event Quick Detail Dialog */}
      <Dialog
        open={Boolean(detailTask)}
        onClose={() => !detailBusy && setDetailTask(null)}
        maxWidth="xs"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: "16px", overflow: "hidden" } } }}
      >
        {detailTask && (
          <>
            <div className="gcal-modal-topbar">
              <Chip
                size="small"
                label={CALENDAR_KIND_MAP[detailTask.kind]?.label || "일정"}
                sx={{
                  bgcolor: eventColor(detailTask),
                  color: "#fff",
                  fontWeight: 800,
                }}
              />
              <Stack direction="row" spacing={0.5}>
                <IconButton
                  size="small"
                  aria-busy={Boolean(detailBusy)} disabled={detailBusy}
                  onClick={() => toggleDetailDone(detailTask)}
                  title={detailTask.status === "DONE" ? "예정으로 되돌리기" : "완료 처리"}
                >
                  {detailTask.status === "DONE" ? (
                    <CheckCircleOutlineRoundedIcon fontSize="small" color="success" />
                  ) : (
                    <RadioButtonUncheckedRoundedIcon fontSize="small" />
                  )}
                </IconButton>
                <IconButton
                  size="small"
                  aria-busy={Boolean(detailBusy)} disabled={detailBusy}
                  onClick={() => openEdit(detailTask)}
                  title="수정"
                >
                  <EditOutlinedIcon fontSize="small" />
                </IconButton>
                <IconButton
                  size="small"
                  aria-busy={Boolean(detailBusy)} disabled={detailBusy}
                  onClick={() => deleteFromDetail(detailTask)}
                  title="삭제"
                >
                  <DeleteOutlineRoundedIcon fontSize="small" />
                </IconButton>
                <IconButton
                  size="small"
                  aria-busy={Boolean(detailBusy)} disabled={detailBusy}
                  onClick={() => setDetailTask(null)}
                  title="닫기"
                >
                  <CloseRoundedIcon fontSize="small" />
                </IconButton>
              </Stack>
            </div>
            <DialogContent sx={{ display: "grid", gap: 1.25, py: 2 }}>
              <Typography
                variant="h6"
                fontWeight={900}
                sx={{
                  textDecoration: detailTask.status === "DONE" ? "line-through" : "none",
                }}
              >
                {detailTask.title}
              </Typography>
              <Stack direction="row" spacing={1} alignItems="center">
                <AccessTimeRoundedIcon fontSize="small" color="action" />
                <Typography variant="body2" fontWeight={700}>
                  {detailTask.due_date} · {formatTimeRange(detailTask, defaultDuration)}
                </Typography>
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                <PersonOutlineRoundedIcon fontSize="small" color="action" />
                <Typography variant="body2">
                  {detailTask.customer_id
                    ? `${detailTask.customer_name}${detailTask.customer_phone ? ` (${detailTask.customer_phone})` : ""}`
                    : "일반 일정 (고객 미지정)"}
                </Typography>
              </Stack>
              {detailTask.location?.address && (
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                  <LocationOnOutlinedIcon fontSize="small" color="action" />
                  <Typography variant="body2" sx={{ flex: 1 }}>
                    {detailTask.location.address}
                  </Typography>
                  {hasNavigableLocation(detailTask.location) && (
                    <Directions label="길찾기" location={detailTask.location} />
                  )}
                </Stack>
              )}
              {detailTask.note && (
                <Stack direction="row" spacing={1} alignItems="flex-start">
                  <NotesRoundedIcon fontSize="small" color="action" sx={{ mt: 0.25 }} />
                  <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                    {detailTask.note}
                  </Typography>
                </Stack>
              )}
              <Box sx={{ pt: 0.5 }}>
                <Chip
                  size="small"
                  icon={<SyncRoundedIcon />}
                  color={detailTask.google_calendar_linked ? "success" : "default"}
                  variant="outlined"
                  label={
                    detailTask.google_calendar_linked
                      ? "구글 캘린더와 연동됨"
                      : "아직 구글 캘린더에 미동기화"
                  }
                />
              </Box>
            </DialogContent>
          </>
        )}
      </Dialog>

      {/* Overflow Day Events Modal */}
      <Dialog
        open={Boolean(overflowDay)}
        onClose={() => setOverflowDay(null)}
        maxWidth="xs"
        fullWidth
      >
        {overflowDay && (
          <>
            <div className="gcal-modal-topbar">
              <Typography variant="subtitle2" fontWeight={800}>
                {overflowDay.date} 전체 일정 ({overflowDay.events.length}건)
              </Typography>
              <IconButton size="small" onClick={() => setOverflowDay(null)}>
                <CloseRoundedIcon fontSize="small" />
              </IconButton>
            </div>
            <DialogContent sx={{ display: "grid", gap: 0.75, py: 1.5 }}>
              {overflowDay.events.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  className={`gcal-event-pill is-allday${ev.status === "DONE" ? " is-done" : ""}`}
                  style={{ "--ev-color": eventColor(ev), padding: "6px 10px" }}
                  onClick={() => {
                    setOverflowDay(null);
                    setDetailTask(ev);
                  }}
                >
                  {eventStartTime(ev) && <span style={{ opacity: 0.9 }}>{eventStartTime(ev)}</span>}
                  <span className="gcal-event-title">{ev.title}</span>
                </button>
              ))}
            </DialogContent>
          </>
        )}
      </Dialog>

      {/* Create / Edit Event Modal */}
      <CrmCalendarEventDialog
        open={Boolean(editorState)}
        task={editorState?.task || null}
        defaultDate={editorState?.defaultDate || todayIso}
        defaultTime={editorState?.defaultTime || ""}
        defaultDuration={defaultDuration}
        customers={customers}
        calendarStatus={effectiveCalendarStatus}
        calendarConnected={calendarConnected}
        autoSyncEnabled={autoSyncEnabled}
        onClose={() => setEditorState(null)}
        onSaved={() => {
          setLocalRev((r) => r + 1);
          onMutated?.();
        }}
        onDeleted={() => {
          setLocalRev((r) => r + 1);
          onMutated?.();
        }}
      />
    </div>
  );
}
