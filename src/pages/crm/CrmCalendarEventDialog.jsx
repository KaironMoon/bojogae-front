/* eslint-disable react/prop-types */
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  FormControlLabel,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import NotesRoundedIcon from "@mui/icons-material/NotesRounded";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import SyncRoundedIcon from "@mui/icons-material/SyncRounded";
import { crmError, crmPost, crmPut } from "@/services/crm-service";
import { syncAppointmentTaskWithGoogle } from "@/services/google-calendar-service";
import CrmLocationPicker from "./CrmLocationPicker";
import { emptyLocation } from "./CrmShared";
import { localDateTime } from "./crm-utils";

export const CALENDAR_KINDS = [
  { value: "CALL", label: "재통화", color: "#1a73e8" },
  { value: "VISIT", label: "방문상담", color: "#8e24aa" },
  { value: "DOCUMENT", label: "제안·리포트", color: "#00897b" },
  { value: "REVIEW", label: "이벤트케어", color: "#f4511e" },
  { value: "OTHER", label: "기타 일정", color: "#0b8043" },
];

export const CALENDAR_KIND_MAP = Object.fromEntries(
  CALENDAR_KINDS.map((k) => [k.value, k]),
);

function pad2(n) {
  return String(n).padStart(2, "0");
}

function addMinutesToTime(hhmm, minutes) {
  const [hStr, mStr] = (hhmm || "09:00").split(":");
  const total = Math.min(23 * 60 + 59, Number(hStr) * 60 + Number(mStr) + minutes);
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

function diffMinutes(startHhmm, endHhmm) {
  const [sh, sm] = (startHhmm || "09:00").split(":").map(Number);
  const [eh, em] = (endHhmm || "10:00").split(":").map(Number);
  const diff = eh * 60 + em - (sh * 60 + sm);
  return Math.max(15, Math.min(1440, diff > 0 ? diff : 60));
}

function buildInitialState(initialTask, defaultDate, defaultTime, defaultDuration) {
  if (initialTask) {
    const startTime = initialTask.due_at
      ? localDateTime(initialTask.due_at).slice(11, 16)
      : "";
    const dur = Number(initialTask.duration_minutes) || Number(defaultDuration) || 60;
    return {
      title: initialTask.title || "",
      kind: initialTask.kind || "OTHER",
      due_date: initialTask.due_date || defaultDate,
      all_day: !initialTask.due_at,
      start_time: startTime || "09:00",
      end_time: addMinutesToTime(startTime || "09:00", dur),
      customer_id: initialTask.customer_id ? String(initialTask.customer_id) : "",
      location: {
        ...emptyLocation(),
        ...(initialTask.location || {}),
      },
      note: initialTask.note || "",
      status: initialTask.status || "PENDING",
    };
  }
  const dur = Number(defaultDuration) || 60;
  const start = defaultTime || "";
  return {
    title: "",
    kind: "OTHER",
    due_date: defaultDate,
    all_day: !start,
    start_time: start || "09:00",
    end_time: addMinutesToTime(start || "09:00", dur),
    customer_id: "",
    location: emptyLocation(),
    note: "",
    status: "PENDING",
  };
}

export default function CrmCalendarEventDialog({
  open,
  task = null,
  defaultDate,
  defaultTime = "",
  defaultDuration = 60,
  customers = [],
  calendarStatus = null,
  calendarConnected = false,
  autoSyncEnabled = false,
  onClose,
  onSaved,
  onDeleted,
}) {
  const isEdit = Boolean(task?.id);
  const [form, setForm] = useState(() =>
    buildInitialState(task, defaultDate, defaultTime, defaultDuration),
  );
  const [customerSearch, setCustomerSearch] = useState("");
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");
  const effectiveCalendarStatus = useMemo(
    () =>
      calendarStatus || {
        configured: calendarConnected,
        connected: calendarConnected,
        auto_sync_enabled: autoSyncEnabled,
      },
    [calendarStatus, calendarConnected, autoSyncEnabled],
  );

  useEffect(() => {
    if (!open) return;
    setForm(buildInitialState(task, defaultDate, defaultTime, defaultDuration));
    setCustomerSearch("");
    setLocationPickerOpen(false);
    setConfirmDelete(false);
    setError("");
  }, [open, task, defaultDate, defaultTime, defaultDuration]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => {
      const text = [c.name, c.alias, c.phone].filter(Boolean).join(" ").toLowerCase();
      return text.includes(q);
    });
  }, [customers, customerSearch]);

  const selectedCustomerStillMissing = useMemo(() => {
    if (!form.customer_id) return false;
    return !filteredCustomers.some((c) => String(c.id) === String(form.customer_id));
  }, [filteredCustomers, form.customer_id]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (busy) return;
    const trimmedTitle = form.title.trim();
    if (!trimmedTitle) {
      setError("일정 제목을 입력해 주세요.");
      return;
    }
    if (!form.due_date) {
      setError("날짜를 선택해 주세요.");
      return;
    }

    let dueAt = null;
    let durationMinutes = null;
    if (!form.all_day) {
      const start = form.start_time || "09:00";
      dueAt = `${form.due_date}T${start}:00+09:00`;
      durationMinutes = diffMinutes(start, form.end_time);
    }

    const trimmedAddr = String(form.location?.address || "").trim();
    const location =
      form.location &&
      form.location.lat != null &&
      form.location.lng != null
        ? { ...form.location, address: trimmedAddr }
        : { address: trimmedAddr, lat: null, lng: null, accuracy: "NONE" };

    const customerId = form.customer_id ? Number(form.customer_id) : null;
    const contractId =
      customerId && task?.customer_id === customerId ? task?.contract_id || null : null;

    const body = {
      customer_id: customerId,
      contract_id: contractId,
      kind: form.kind,
      title: trimmedTitle,
      note: form.note,
      due_date: form.due_date,
      due_at: dueAt,
      duration_minutes: durationMinutes,
      status: form.status,
      location,
    };

    if (!form.all_day && form.start_time && form.end_time) {
      const [sh, sm] = form.start_time.split(":").map(Number);
      const [eh, em] = form.end_time.split(":").map(Number);
      if (eh * 60 + em <= sh * 60 + sm) {
        setError("종료 시각은 시작 시각보다 늦어야 합니다.");
        return;
      }
    }
    setBusy(true);
    setError("");
    try {
      let saved;
      if (isEdit) {
        saved = await crmPut(`/tasks/${task.id}`, { ...body, version: task.version });
      } else {
        saved = await crmPost("/tasks", body);
      }
      if (
        effectiveCalendarStatus?.connected &&
        saved?.id &&
        (effectiveCalendarStatus.auto_sync_enabled || form.kind === "VISIT")
      ) {
        const syncResult = await syncAppointmentTaskWithGoogle({
          taskId: saved.id,
          action: saved.status === "CANCELLED" ? "DELETE" : "UPSERT",
          status: effectiveCalendarStatus,
        });
        if (syncResult?.failed || syncResult?.error) {
          setError(syncResult.error || "일정은 저장되었으나 Google 캘린더 동기화에 실패했습니다.");
        }
      }
      onSaved?.(saved, isEdit ? "UPDATE" : "CREATE");
      onClose?.();
    } catch (err) {
      setError(crmError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!isEdit || busy) return;
    setBusy(true);
    setError("");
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
      onDeleted?.(task);
      onClose?.();
    } catch (err) {
      setError(crmError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="gcal-event-dialog-title"
      slotProps={{
        paper: {
          sx: { borderRadius: "16px", overflow: "hidden" },
        },
      }}
    >
      <form onSubmit={handleSubmit}>
        <div className="gcal-modal-topbar">
          <Typography
            id="gcal-event-dialog-title"
            variant="subtitle2"
            fontWeight={800}
            color="#3c4043"
          >
            {isEdit ? "일정 수정" : "새 일정 만들기"}
          </Typography>
          <IconButton size="small" onClick={onClose} aria-busy={busy} disabled={busy} aria-label="닫기">
            <CloseRoundedIcon fontSize="small" />
          </IconButton>
        </div>

        <DialogContent sx={{ pt: 1.5, pb: 2, display: "grid", gap: 2 }}>
          {error && (
            <Alert severity="error" onClose={() => setError("")}>
              {error}
            </Alert>
          )}

          <input
            type="text"
            autoFocus
            maxLength={200}
            placeholder="제목 추가"
            aria-label="일정 제목"
            className="gcal-modal-title-input"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            required
          />

          <div className="gcal-kind-pills" role="group" aria-label="일정 종류">
            {CALENDAR_KINDS.map((k) => {
              const active = form.kind === k.value;
              return (
                <button
                  key={k.value}
                  type="button"
                  aria-busy={busy} disabled={busy}
                  className={`gcal-kind-pill${active ? " is-active" : ""}`}
                  style={{
                    "--pill-color": k.color,
                  }}
                  onClick={() => setForm((f) => ({ ...f, kind: k.value }))}
                >
                  <span className="gcal-kind-dot" style={{ backgroundColor: k.color }} />
                  {k.label}
                </button>
              );
            })}
          </div>

          <div className="gcal-modal-field-row">
            <AccessTimeRoundedIcon className="gcal-modal-field-icon" />
            <div className="gcal-modal-field-body">
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <TextField
                  type="date"
                  size="small"
                  label="날짜"
                  value={form.due_date}
                  disabled={busy}
                  onChange={(e) => setForm((f) => ({ ...f, due_date: e.target.value }))}
                  InputLabelProps={{ shrink: true }}
                  required
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={form.all_day}
                      disabled={busy}
                      onChange={(e) => setForm((f) => ({ ...f, all_day: e.target.checked }))}
                    />
                  }
                  label="종일"
                />
              </Stack>

              {!form.all_day && (
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                  <TextField
                    type="time"
                    size="small"
                    label="시작"
                    value={form.start_time}
                    disabled={busy}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setForm((f) => ({
                        ...f,
                        start_time: nextStart,
                        end_time: addMinutesToTime(
                          nextStart,
                          diffMinutes(f.start_time, f.end_time),
                        ),
                      }));
                    }}
                    InputLabelProps={{ shrink: true }}
                  />
                  <Typography variant="body2" color="text.secondary">
                    ~
                  </Typography>
                  <TextField
                    type="time"
                    size="small"
                    label="종료"
                    value={form.end_time}
                    disabled={busy}
                    onChange={(e) => setForm((f) => ({ ...f, end_time: e.target.value }))}
                    InputLabelProps={{ shrink: true }}
                  />
                </Stack>
              )}
            </div>
          </div>

          <div className="gcal-modal-field-row">
            <PersonOutlineRoundedIcon className="gcal-modal-field-icon" />
            <div className="gcal-modal-field-body">
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                <TextField
                  size="small"
                  placeholder="고객명·연락처 검색"
                  value={customerSearch}
                  disabled={busy}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  sx={{ minWidth: 160 }}
                />
                <TextField
                  select
                  size="small"
                  fullWidth
                  label="고객 연결 (선택)"
                  value={form.customer_id}
                  disabled={busy}
                  onChange={(e) => setForm((f) => ({ ...f, customer_id: e.target.value }))}
                >
                  <MenuItem value="">일반 일정 (고객 미지정)</MenuItem>
                  {selectedCustomerStillMissing && task && (
                    <MenuItem value={form.customer_id}>
                      {task.customer_name || `고객 #${form.customer_id}`}
                    </MenuItem>
                  )}
                  {filteredCustomers.map((c) => (
                    <MenuItem key={c.id} value={String(c.id)}>
                      {c.name}
                      {c.alias ? ` (${c.alias})` : ""}
                      {c.phone ? ` · ${c.phone}` : ""}
                    </MenuItem>
                  ))}
                </TextField>
              </Stack>
            </div>
          </div>

          <div className="gcal-modal-field-row">
            <LocationOnOutlinedIcon className="gcal-modal-field-icon" />
            <div className="gcal-modal-field-body">
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                <TextField
                  size="small"
                  fullWidth
                  placeholder="위치 또는 방문 주소 추가"
                  value={form.location?.address || ""}
                  disabled={busy}
                  inputProps={{ maxLength: 500 }}
                  onChange={(e) => {
                    const nextAddr = e.target.value;
                    setForm((f) => ({
                      ...f,
                      location:
                        f.location?.lat != null && f.location?.lng != null && f.location?.address === nextAddr
                          ? f.location
                          : { ...emptyLocation(), address: nextAddr },
                    }));
                  }}
                />
                <Button
                  type="button"
                  variant="outlined"
                  size="small"
                  aria-busy={busy} disabled={busy}
                  sx={{ whiteSpace: "nowrap" }}
                  onClick={() => setLocationPickerOpen(true)}
                >
                  지도·주소 검색
                </Button>
              </Stack>
            </div>
          </div>

          <div className="gcal-modal-field-row">
            <NotesRoundedIcon className="gcal-modal-field-icon" />
            <div className="gcal-modal-field-body">
              <TextField
                size="small"
                fullWidth
                multiline
                minRows={2}
                maxRows={5}
                placeholder="설명 또는 상담 메모 추가"
                value={form.note}
                disabled={busy}
                inputProps={{ maxLength: 5000 }}
                onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
              />
            </div>
          </div>

          {isEdit && (
            <Box sx={{ pl: 4.2 }}>
              <TextField
                select
                size="small"
                label="처리 상태"
                value={form.status}
                disabled={busy}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                sx={{ minWidth: 160 }}
              >
                <MenuItem value="PENDING">예정</MenuItem>
                <MenuItem value="DONE">완료</MenuItem>
                <MenuItem value="CANCELLED">취소</MenuItem>
              </TextField>
            </Box>
          )}

          {calendarConnected && autoSyncEnabled && (
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ pl: 4.2 }}>
              <SyncRoundedIcon sx={{ fontSize: 15, color: "#0b8043" }} />
              <Typography variant="caption" color="#0b8043" fontWeight={700}>
                저장 또는 삭제 시 연결된 구글 캘린더에 자동 반영됩니다.
              </Typography>
            </Stack>
          )}
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 1.75, borderTop: "1px solid #dadce0" }}>
          {isEdit && (
            <Box sx={{ mr: "auto" }}>
              {!confirmDelete ? (
                <Button
                  size="small"
                  color="error"
                  startIcon={<DeleteOutlineRoundedIcon />}
                  aria-busy={busy} disabled={busy}
                  onClick={() => setConfirmDelete(true)}
                >
                  삭제
                </Button>
              ) : (
                <Stack direction="row" spacing={0.75}>
                  <Button
                    size="small"
                    color="error"
                    variant="contained"
                    aria-busy={busy} disabled={busy}
                    onClick={handleDelete}
                  >
                    삭제 확인
                  </Button>
                  <Button size="small" aria-busy={busy} disabled={busy} onClick={() => setConfirmDelete(false)}>
                    취소
                  </Button>
                </Stack>
              )}
            </Box>
          )}
          <Button onClick={onClose} aria-busy={busy} disabled={busy}>
            취소
          </Button>
          <Button
            type="submit"
            variant="contained"
            aria-busy={busy} disabled={busy}
            sx={{
              bgcolor: "#1a73e8",
              "&:hover": { bgcolor: "#1765cc" },
              borderRadius: "999px",
              px: 3,
              fontWeight: 800,
            }}
          >
            {busy ? <CircularProgress size={18} color="inherit" /> : "저장"}
          </Button>
        </DialogActions>
      </form>
      {locationPickerOpen && (
        <CrmLocationPicker
          value={form.location || emptyLocation()}
          onClose={() => setLocationPickerOpen(false)}
          onSelect={(loc) => {
            setForm((f) => ({ ...f, location: loc }));
            setLocationPickerOpen(false);
          }}
        />
      )}
    </Dialog>
  );
}
