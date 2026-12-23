/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ShareOutlinedIcon from "@mui/icons-material/ShareOutlined";
import {
  Button,
  Checkbox,
  Dialog,
  FormControlLabel,
  Stack,
  Typography,
} from "@mui/material";
import BojogaeTalkButton from "@/components/BojogaeTalkButton";
import ErrorNoticeDialog from "@/components/ErrorNoticeDialog";
import { crmError, crmGet, crmPost, crmPut } from "@/services/crm-service";
import {
  buildDefaultCustomerLocation,
  formatAppointmentSyncMessage,
  getGoogleCalendarLinks,
  getGoogleCalendarStatus,
  syncAppointmentTaskWithGoogle,
} from "@/services/google-calendar-service";
import { PLANHGA_STATUS_OPTIONS } from "@/services/planhga-service";
import {
  MAX_TALK_COMPOSE_CHARS,
  createTalkComposeHandoff,
  isMobileShareEnvironment,
  launchBojogaeTalk,
  shareMessageOnMobile,
  talkComposeError,
} from "@/services/talk-compose";
import {
  getTalkDesignManagers,
  talkDesignManagersError,
} from "@/services/talk-design-managers-service";
import { CustomerField, CustomerPopupHeader } from "./CustomerReference";
import { Directions, LocationFields, emptyLocation } from "./CrmShared";
import { customerDefaults } from "./customer-defaults";
import { METHODS, RESULTS, dateTime, formatPhone, hasNavigableLocation, today } from "./crm-utils";
import {
  CONSENT_STATUS_META,
  SensitiveInfoNotice,
  hasFullResidentNumber,
  maskResidentNumbers,
} from "./CrmPrivacyControls";

function shiftSeoulDate(days = 0) {
  const [year, month, day] = today().split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return dt.toISOString().slice(0, 10);
}

const CONSULTATION_STATUS_ORDER = ["30", "50", "60", "70", "80", "90", "20", "40", "99"];

const ORDERED_CONSULTATION_STATUSES = [
  ...CONSULTATION_STATUS_ORDER
    .map((code) => PLANHGA_STATUS_OPTIONS.find((opt) => opt.code === code))
    .filter(Boolean),
  ...PLANHGA_STATUS_OPTIONS.filter((opt) => !CONSULTATION_STATUS_ORDER.includes(opt.code)),
];

function mapPlanHgaStatusToCrm(code) {
  if (code === "30") return { method: "PHONE", result: "ABSENT" };
  if (code === "50") return { method: "PHONE", result: "CALLBACK" };
  if (code === "20") return { method: "PHONE", result: "REFUSED" };
  if (code === "40") return { method: "PHONE", result: "WRONG_NUMBER" };
  if (code === "60" || code === "70") return { method: "VISIT", result: "CONNECTED" };
  return { method: "PHONE", result: "CONNECTED" };
}

export const MEDICATION_OPTIONS = [
  { key: "hypertension", label: "고혈압약" },
  { key: "hyperlipidemia", label: "고지혈증약" },
  { key: "diabetes", label: "당뇨약" },
];

export function normalizeMedications(value) {
  return {
    hypertension: Boolean(value?.hypertension),
    hyperlipidemia: Boolean(value?.hyperlipidemia),
    diabetes: Boolean(value?.diabetes),
  };
}

export function hasMedicalInfo(customer) {
  const meds = normalizeMedications(customer?.medical_medications);
  return (
    Boolean(customer?.medical_history?.trim())
    || MEDICATION_OPTIONS.some((opt) => meds[opt.key])
  );
}

export function formatDisclosureText(medications, medicalHistory) {
  const meds = normalizeMedications(medications);
  const activeLabels = MEDICATION_OPTIONS.filter((opt) => meds[opt.key]).map((opt) => opt.label);
  const extra = String(medicalHistory || "").trim();
  const medLine = activeLabels.length
    ? `현재 복용 중인 약: ${activeLabels.join(", ")}`
    : "현재 복용 중인 약(고혈압·고지혈증·당뇨): 없음";
  if (extra) return `${medLine}\n${extra}`;
  return activeLabels.length ? medLine : `${medLine}\n특이 병력 없음`;
}

const MEDICAL_QUICK_CHIPS = [
  { label: "오늘 날짜", value: () => today() },
  { label: "5년내 입원·수술", value: () => "5년 내 입원·수술 이력" },
  { label: "통원치료", value: () => "통원치료 중" },
  { label: "용종 제거", value: () => "내시경 용종 제거" },
  { label: "MRI·CT 검사", value: () => "MRI·CT 정밀검사 이력" },
  { label: "특이사항 없음", value: () => "특이 병력 없음" },
];

const DESIGN_SPECIAL_TERM_CHIPS = [
  "비통치1억+비특치2천+중입자",
  "순통치 5천",
  "1-5종 수술비 (최대 1천만원)",
  "암진단 3천",
  "뇌혈관/허혈성 심장 2천",
  "간병인·입원일당",
  "운전자",
  "주택화재",
  "치아보험",
];

const DESIGN_TERM_CHIPS = [
  "20년납 100세만기",
  "20년납 90세만기",
  "30년납 100세만기",
  "20년납 80세만기",
];

const CONSULTATION_QUICK_NOTES = [
  "부재중 통화 안됨",
  "추후 재연락 요청",
  "방문 일정 조율",
  "보장분석 안내",
];

function appendQuickText(prev, addition) {
  const trimmed = String(prev || "").trimEnd();
  if (!trimmed) return addition;
  const sep = trimmed.endsWith("\n") ? "" : "\n";
  return `${trimmed}${sep}${addition}`;
}

function RecentHistorySection({ title, loading, emptyText, items = [], renderItem }) {
  return (
    <section className="crm-customer-form-section crm-quick-history">
      <div className="crm-quick-section-head">
        <h3>{title}</h3>
        <small>최근 3건</small>
      </div>
      {loading ? (
        <p className="crm-quick-history-empty">최근 이력을 불러오는 중입니다…</p>
      ) : !items.length ? (
        <p className="crm-quick-history-empty">{emptyText}</p>
      ) : (
        <ul className="crm-quick-history-list">
          {items.slice(0, 3).map((item, idx) => (
            <li key={item.id ?? item.recorded_at ?? idx} className="crm-quick-history-item">
              {renderItem(item)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function QuickAppointmentDialog({ customer, onClose, onSaved, onChanged }) {
  const [dueDate, setDueDate] = useState(() => today());
  const [dueTime, setDueTime] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [location, setLocation] = useState(() => buildDefaultCustomerLocation(customer));
  const [note, setNote] = useState("");
  const [recentVisits, setRecentVisits] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [calendarStatus, setCalendarStatus] = useState(null);
  const [linkedTaskIds, setLinkedTaskIds] = useState(() => new Set());
  const [syncToGoogle, setSyncToGoogle] = useState(true);
  const [actionBusyId, setActionBusyId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [busyPhase, setBusyPhase] = useState("");
  const [error, setError] = useState("");

  async function handleVisitStatusAction(visit, command) {
    if (!visit?.id || actionBusyId || busy) return;
    setActionBusyId(visit.id);
    setError("");
    try {
      const updated = await crmPost(`/tasks/${visit.id}/action`, {
        version: visit.version,
        command,
      });
      if (command === "ARCHIVE") {
        setRecentVisits((prev) => prev.filter((item) => item.id !== visit.id));
        setConfirmDeleteId(null);
      } else {
        setRecentVisits((prev) =>
          prev.map((item) => (item.id === visit.id ? { ...item, ...updated } : item)),
        );
      }

      const syncResult = calendarStatus?.connected
        ? await syncAppointmentTaskWithGoogle({
            taskId: visit.id,
            action: command === "PENDING" ? "UPSERT" : "DELETE",
            status: calendarStatus,
          })
        : { state: calendarStatus ? "not_connected" : "unavailable" };

      setLinkedTaskIds((prev) => {
        const next = new Set(prev);
        if (command === "CANCEL" || command === "ARCHIVE") {
          next.delete(visit.id);
        } else if (command === "PENDING" && syncResult?.state === "synced") {
          next.add(visit.id);
        }
        return next;
      });

      const actionKind =
        command === "ARCHIVE"
          ? "DELETE"
          : command === "CANCEL"
            ? "CANCEL"
            : "RESTORE";
      onChanged?.(
        formatAppointmentSyncMessage({
          customerName: customer.name,
          kind: "VISIT",
          action: actionKind,
          syncResult,
        }),
      );
    } catch (e) {
      setError(crmError(e));
    } finally {
      setActionBusyId(null);
    }
  }

  useEffect(() => {
    let active = true;
    setHistoryLoading(true);
    Promise.all([
      crmGet(`/customers/${customer.id}`).catch(() => null),
      getGoogleCalendarStatus().catch(() => null),
    ])
      .then(async ([c, calStatus]) => {
        if (!active) return;
        if (c) {
          const visits = (c.tasks?.items || [])
            .filter((t) => t.kind === "VISIT")
            .sort((a, b) => (b.id || 0) - (a.id || 0))
            .slice(0, 3);
          setRecentVisits(visits);
        }
        if (calStatus) {
          setCalendarStatus(calStatus);
          if (calStatus.connected) {
            setDurationMinutes(Number(calStatus.default_event_duration_minutes) || 60);
            const linksRes = await getGoogleCalendarLinks().catch(() => ({ items: [] }));
            if (active && Array.isArray(linksRes?.items)) {
              setLinkedTaskIds(new Set(linksRes.items.map((item) => item.task_id)));
            }
          }
        }
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [customer.id]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy || !dueDate) return;
    setBusy(true);
    setBusyPhase("saving");
    setError("");
    const effectiveLocation = hasNavigableLocation(location)
      ? location
      : buildDefaultCustomerLocation(customer);
    const trimmedAddr = (effectiveLocation?.address || "").trim();
    const firstNoteLine = note.trim().split(/\r?\n/)[0]?.trim() || "";
    const title = trimmedAddr
      ? `방문 약속 · ${trimmedAddr.slice(0, 60)}`
      : firstNoteLine
        ? firstNoteLine.slice(0, 60)
        : "방문 약속";

    try {
      const created = await crmPost("/tasks", {
        customer_id: customer.id,
        contract_id: null,
        kind: "VISIT",
        title: maskResidentNumbers(title),
        note: maskResidentNumbers(note.trim()),
        due_date: dueDate,
        due_at: dueTime ? `${dueDate}T${dueTime}:00+09:00` : null,
        duration_minutes: dueTime ? Number(durationMinutes) || 60 : null,
        status: "PENDING",
        location: effectiveLocation || emptyLocation(),
      });

      let syncResult = null;
      if (syncToGoogle && calendarStatus?.connected && created?.id) {
        setBusyPhase("syncing");
        syncResult = await syncAppointmentTaskWithGoogle({
          taskId: created.id,
          action: "UPSERT",
          status: calendarStatus,
        });
      } else if (calendarStatus) {
        syncResult = {
          state: calendarStatus.connected ? "skipped" : "not_connected",
        };
      }

      onSaved?.(
        formatAppointmentSyncMessage({
          customerName: customer.name,
          kind: "VISIT",
          action: "CREATE",
          syncResult,
        }),
        created,
      );
    } catch (e) {
      setError(crmError(e));
    } finally {
      setBusy(false);
      setBusyPhase("");
    }
  }

  return (
    <>
      <Dialog
        open
        onClose={busy ? undefined : onClose}
        fullWidth
        maxWidth="sm"
        aria-labelledby="quick-appointment-title"
        slotProps={{ paper: { className: "crm-customer-dialog" } }}
      >
        <CustomerPopupHeader
          id="quick-appointment-title"
          title={`${customer.name}님 약속 등록`}
          icon="calendar"
          description="약속 일정·장소를 캘린더에 등록하고 연결된 구글 캘린더에도 동기화합니다."
          onClose={onClose}
          busy={busy}
        />
        <form onSubmit={handleSubmit}>
          <div className="customer-ref-modal-body">
            <section className="crm-customer-form-section">
              <div className="crm-quick-section-head">
                <h3>약속 일시</h3>
                <div className="crm-quick-chips">
                  {[
                    ["오늘", 0],
                    ["내일", 1],
                    ["+3일", 3],
                    ["+1주", 7],
                  ].map(([label, offset]) => (
                    <button
                      key={label}
                      type="button"
                      className="crm-quick-chip"
                      onClick={() => setDueDate(shiftSeoulDate(offset))}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="crm-customer-form-grid">
                <CustomerField data-guide-field="date"
                  label="약속 날짜"
                  type="date"
                  required
                  value={dueDate}
                  onChange={setDueDate}
                />
                <CustomerField
                  label="약속 시간 (선택)"
                  type="time"
                  value={dueTime}
                  onChange={setDueTime}
                />
                {dueTime && (
                  <CustomerField
                    label="예상 소요 시간"
                    value={String(durationMinutes)}
                    options={{
                      30: "30분",
                      60: "1시간",
                      90: "1시간 30분",
                      120: "2시간",
                    }}
                    onChange={(v) => setDurationMinutes(Number(v) || 60)}
                  />
                )}
              </div>
            </section>

            <section className="crm-customer-form-section">
              <div className="crm-quick-section-head">
                <h3>약속 장소</h3>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  {(customer?.location?.address || customer?.address_detail) && (
                    <Button
                      type="button"
                      size="small"
                      variant="text"
                      sx={{ py: 0, minHeight: 24, fontSize: 12, fontWeight: 800 }}
                      onClick={() => setLocation(buildDefaultCustomerLocation(customer))}
                    >
                      고객 기본 주소 채우기
                    </Button>
                  )}
                  <Directions label="길찾기" location={location} />
                </div>
              </div>
              <LocationFields
                customerDesign
                compact
                value={location}
                onChange={setLocation}
              />
              <Typography variant="caption" color="text.secondary">
                장소를 비워두면 고객 기본 주소·위치 좌표가 자동 적용되며 캘린더 장소에도 함께 저장됩니다.
              </Typography>
            </section>

            <section className="crm-customer-form-section">
              <CustomerField
                label="약속 메모"
                multiline
                minRows={3}
                inputProps={{ maxLength: 5000 }}
                placeholder="약속 목적, 준비 서류, 미팅 참고사항 등을 입력하세요."
                value={note}
                onChange={setNote}
              />
            </section>

            {calendarStatus?.connected ? (
              <div className="crm-appointment-gcal-bar is-connected">
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={syncToGoogle}
                      disabled={busy}
                      onChange={(e) => setSyncToGoogle(e.target.checked)}
                    />
                  }
                  label={
                    <span>
                      캘린더 등록 후 구글 캘린더 동기화 완료 (
                      {calendarStatus.google_email} ·{" "}
                      {calendarStatus.calendar_summary || "기본 캘린더"})
                    </span>
                  }
                />
                <Link
                  to="/crm/calendar-sync"
                  onClick={() => onClose?.()}
                >
                  캘린더 보기
                </Link>
              </div>
            ) : calendarStatus?.configured ? (
              <div className="crm-appointment-gcal-bar">
                <span>
                  약속 일시·장소는 보조개 캘린더에 자동 등록됩니다. 구글 캘린더를 연결하면 구글에도 자동 동기화됩니다.
                </span>
                <Link
                  to="/crm/calendar-sync"
                  onClick={() => onClose?.()}
                >
                  구글 캘린더 연결
                </Link>
              </div>
            ) : null}

            <RecentHistorySection
              title="최근 약속 이력"
              loading={historyLoading}
              emptyText="등록된 방문 약속 이력이 없습니다."
              items={recentVisits}
              renderItem={(visit) => {
                const when = visit.due_at
                  ? dateTime(visit.due_at)
                  : visit.due_date || "일시 미확인";
                const visitLocation = hasNavigableLocation(visit.location)
                  ? visit.location
                  : buildDefaultCustomerLocation(customer);
                const place = visitLocation?.address || visit.title || "방문 약속";
                const canNavigate = hasNavigableLocation(visitLocation);
                const isCancelled = visit.status === "CANCELLED";
                const statusLabel = visit.status === "DONE" ? "완료" : isCancelled ? "취소됨" : "예정";
                const statusClass = isCancelled
                  ? "crm-quick-history-pill crm-quick-history-pill--cancelled"
                  : "crm-quick-history-pill";
                const isGoogleLinked = linkedTaskIds.has(visit.id);
                const confirmingDelete = confirmDeleteId === visit.id;
                return (
                  <>
                    <div className="crm-quick-history-meta">
                      <span className={statusClass}>
                        {statusLabel}
                      </span>
                      {isGoogleLinked && !isCancelled && (
                        <span className="crm-quick-history-pill crm-quick-history-pill--gcal">
                          구글 연동
                        </span>
                      )}
                      <time>{when}</time>
                    </div>
                    <strong className={`crm-quick-history-title${isCancelled ? " is-cancelled" : ""}`}>{place}</strong>
                    {visitLocation?.address && visitLocation.address !== place && (
                      <p className="crm-quick-history-body">{visitLocation.address}</p>
                    )}
                    {visit.note && <p className="crm-quick-history-body">{visit.note}</p>}
                    <div className="crm-quick-history-actions">
                      {canNavigate && !isCancelled && (
                        <Directions
                          className="crm-quick-history-directions"
                          label="네이버 길찾기"
                          location={visitLocation}
                          title={visitLocation?.address || "약속 장소 네이버 길찾기"}
                        />
                      )}
                      {visit.status === "PENDING" && (
                        <button
                          type="button"
                          className="crm-quick-history-cancel"
                          aria-busy={Boolean(busy || actionBusyId === visit.id)} disabled={busy || actionBusyId === visit.id}
                          onClick={() => handleVisitStatusAction(visit, "CANCEL")}
                        >
                          {actionBusyId === visit.id ? "처리 중…" : "약속 취소"}
                        </button>
                      )}
                      {isCancelled && (
                        <button
                          type="button"
                          className="crm-quick-history-restore"
                          aria-busy={Boolean(busy || actionBusyId === visit.id)} disabled={busy || actionBusyId === visit.id}
                          onClick={() => handleVisitStatusAction(visit, "PENDING")}
                        >
                          {actionBusyId === visit.id ? "처리 중…" : "다시 예정으로"}
                        </button>
                      )}
                      {!confirmingDelete ? (
                        <button
                          type="button"
                          className="crm-quick-history-delete"
                          aria-busy={Boolean(busy || actionBusyId === visit.id)} disabled={busy || actionBusyId === visit.id}
                          onClick={() => setConfirmDeleteId(visit.id)}
                        >
                          약속 삭제
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="crm-quick-history-cancel"
                            aria-busy={Boolean(busy || actionBusyId === visit.id)} disabled={busy || actionBusyId === visit.id}
                            onClick={() => handleVisitStatusAction(visit, "ARCHIVE")}
                          >
                            {actionBusyId === visit.id ? "삭제 중…" : "삭제 확인"}
                          </button>
                          <button
                            type="button"
                            className="crm-quick-history-restore"
                            aria-busy={Boolean(busy || actionBusyId === visit.id)} disabled={busy || actionBusyId === visit.id}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            취소
                          </button>
                        </>
                      )}
                    </div>
                  </>
                );
              }}
            />
          </div>
          <footer className="customer-ref-modal-footer">
            <span>약속 일정·장소는 캘린더·내 업무·주변 고객 지도·구글 캘린더에 연동됩니다.</span>
            <button type="button" aria-busy={busy} disabled={busy} onClick={onClose}>
              취소
            </button>
            <button type="submit" className="customer-ref-primary" aria-busy={Boolean(busy)} data-disabled-reason="약속 날짜를 입력해 주세요." data-focus-field="date" disabled={busy || !dueDate}>
              {busyPhase === "syncing"
                ? "구글 캘린더 동기화 중…"
                : busy
                  ? "저장 중…"
                  : calendarStatus?.connected && syncToGoogle
                    ? "캘린더 등록 · 구글 동기화"
                    : "약속 저장"}
            </button>
          </footer>
        </form>
      </Dialog>
      <ErrorNoticeDialog message={error} onClose={() => setError("")} />
    </>
  );
}

export function QuickMedicalHistoryDialog({ customer, onClose, onSaved }) {
  const [loading, setLoading] = useState(true);
  const [fullData, setFullData] = useState(null);
  const [version, setVersion] = useState(null);
  const [medications, setMedications] = useState(() =>
    normalizeMedications(customer?.medical_medications),
  );
  const [text, setText] = useState(customer?.medical_history || "");
  const [recentLogs, setRecentLogs] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    crmGet(`/customers/${customer.id}`)
      .then((c) => {
        if (!active) return;
        setFullData(
          Object.fromEntries(
            Object.entries(customerDefaults).map(([key, fallback]) => [
              key,
              c[key] ?? fallback,
            ]),
          ),
        );
        setVersion(c.version);
        setMedications(normalizeMedications(c.medical_medications));
        setText(c.medical_history ?? "");
        const logs = Array.isArray(c.medical_history_logs) ? c.medical_history_logs.slice(0, 3) : [];
        if (logs.length) {
          setRecentLogs(logs);
        } else if (hasMedicalInfo(c)) {
          setRecentLogs([
            {
              recorded_at: c.updated_at || c.created_at || "",
              medical_medications: normalizeMedications(c.medical_medications),
              medical_history: c.medical_history || "",
            },
          ]);
        } else {
          setRecentLogs([]);
        }
      })
      .catch((e) => {
        if (active) setError(crmError(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [customer.id]);

  function toggleMedication(key) {
    setMedications((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy || loading || !fullData || !version) return;
    setBusy(true);
    setError("");
    try {
      await crmPut(`/customers/${customer.id}`, {
        ...fullData,
        medical_medications: medications,
        medical_history: maskResidentNumbers(text.trim()),
        version,
      });
      onSaved?.(`${customer.name}님 병력 및 복약 정보를 저장했습니다.`);
    } catch (e) {
      setError(crmError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Dialog
        open
        onClose={busy ? undefined : onClose}
        fullWidth
        maxWidth="sm"
        aria-labelledby="quick-medical-title"
        slotProps={{ paper: { className: "crm-customer-dialog" } }}
      >
        <CustomerPopupHeader
          id="quick-medical-title"
          title={`${customer.name}님 병력 · 복약 이력`}
          icon="document"
          description="현재 기준 고고당(고혈압·고지혈증·당뇨) 복용 여부와 추가 병력을 관리합니다."
          onClose={onClose}
          busy={busy}
        />
        <form onSubmit={handleSubmit}>
          <div className="customer-ref-modal-body">
            {loading ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
                고객 정보를 불러오는 중입니다…
              </Typography>
            ) : (
              <>
                <section className="crm-customer-form-section">
                  <div className="crm-quick-section-head">
                    <h3>현재 복용 중인 약 (현재 기준)</h3>
                    {(() => {
                      const consentKey = fullData?.sensitive_consent_status || customer?.sensitive_consent_status || "NONE";
                      const meta = CONSENT_STATUS_META[consentKey] || CONSENT_STATUS_META.NONE;
                      return (
                        <span className={`crm-consent-badge crm-consent-badge--${meta.tone}`}>
                          {meta.label}
                        </span>
                      );
                    })()}
                  </div>
                  <div className="crm-med-toggles" role="group" aria-label="현재 복용 중인 약">
                    {MEDICATION_OPTIONS.map((opt) => {
                      const active = Boolean(medications[opt.key]);
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          className="crm-med-toggle"
                          aria-pressed={active}
                          onClick={() => toggleMedication(opt.key)}
                        >
                          <span className="crm-med-check" aria-hidden="true">
                            {active ? "✓" : ""}
                          </span>
                          <span>{opt.label}</span>
                          <small>{active ? "복용 중" : "미복용"}</small>
                        </button>
                      );
                    })}
                  </div>
                </section>
                <section className="crm-customer-form-section">
                  <div className="crm-quick-section-head">
                    <h3>추가 병력 메모</h3>
                  </div>
                  <div className="crm-quick-chips">
                    {MEDICAL_QUICK_CHIPS.map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        className="crm-quick-chip"
                        onClick={() => setText((prev) => appendQuickText(prev, chip.value()))}
                      >
                        + {chip.label}
                      </button>
                    ))}
                  </div>
                  <CustomerField
                    label="추가 병력 · 세부 복약 내용"
                    multiline
                    minRows={4}
                    inputProps={{ maxLength: 5000 }}
                    placeholder="예: 2022년 내시경 용종 제거 / 추가 병력이나 수술·입원·검사 이력을 입력하세요."
                    value={text}
                    onChange={setText}
                  />
                  <SensitiveInfoNotice
                    compact
                    hasRrnWarning={hasFullResidentNumber(text)}
                    onMaskRrn={() => setText((prev) => maskResidentNumbers(prev))}
                  />
                </section>
                <RecentHistorySection
                  title="최근 병력 · 복약 변경 이력"
                  loading={false}
                  emptyText="저장된 병력·복약 변경 이력이 없습니다."
                  items={recentLogs}
                  renderItem={(entry) => {
                    const entryMeds = normalizeMedications(entry.medical_medications);
                    const activeMeds = MEDICATION_OPTIONS.filter((opt) => entryMeds[opt.key]);
                    return (
                      <>
                        <div className="crm-quick-history-meta">
                          <span className="crm-quick-history-pill crm-quick-history-pill--amber">
                            {activeMeds.length
                              ? activeMeds.map((m) => m.label).join(" · ")
                              : "고고당 복용 없음"}
                          </span>
                          <time>{entry.recorded_at ? dateTime(entry.recorded_at) : "기존 기록"}</time>
                        </div>
                        <p className="crm-quick-history-body">
                          {entry.medical_history || "추가 병력 메모 없음"}
                        </p>
                      </>
                    );
                  }}
                />
              </>
            )}
          </div>
          <footer className="customer-ref-modal-footer">
            <span>저장된 복약·병력 정보는 설계 의뢰 고지사항 작성에도 자동 반영됩니다.</span>
            <button type="button" aria-busy={busy} disabled={busy} onClick={onClose}>
              취소
            </button>
            <button
              type="submit"
              className="customer-ref-primary"
              data-disabled-reason={busy || loading ? '고객 정보를 불러오고 있습니다.' : '저장에 필요한 고객 정보를 가져오지 못했습니다. 고객을 다시 열어 주세요.'} disabled={busy || loading || !fullData || !version}
            >
              {busy ? "저장 중…" : "병력 저장"}
            </button>
          </footer>
        </form>
      </Dialog>
      <ErrorNoticeDialog message={error} onClose={() => setError("")} />
    </>
  );
}

export function QuickConsultationDialog({
  customer,
  canUsePlanHga = false,
  planhgaConfigured = false,
  onClose,
  onSaved,
  onRequestPlanHgaPush,
}) {
  const [statusCode, setStatusCode] = useState("30");
  const [memo, setMemo] = useState("");
  const [syncToPlanHga, setSyncToPlanHga] = useState(false);
  const [recentConsultations, setRecentConsultations] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setHistoryLoading(true);
    crmGet(`/customers/${customer.id}`)
      .then((c) => {
        if (active) setRecentConsultations((c.consultations || []).slice(0, 3));
      })
      .catch(() => {
        /* History section is supplemental. */
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [customer.id]);

  const selectedOption =
    ORDERED_CONSULTATION_STATUSES.find((opt) => opt.code === statusCode) ||
    ORDERED_CONSULTATION_STATUSES[0];
  const statusLabel = selectedOption?.label || "부재";

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const { method, result } = mapPlanHgaStatusToCrm(statusCode);
    const content = maskResidentNumbers(memo.trim()) || statusLabel;

    try {
      const created = await crmPost(`/customers/${customer.id}/consultations`, {
        occurred_at: new Date().toISOString(),
        method,
        result,
        content,
        contract_id: null,
        status_code: statusCode,
        status_label: statusLabel,
      });
      if (syncToPlanHga && canUsePlanHga && planhgaConfigured && onRequestPlanHgaPush) {
        onRequestPlanHgaPush(customer, created);
      }
      onSaved?.(`${customer.name}님 상담(${statusLabel})을 등록했습니다.`);
    } catch (e) {
      setError(crmError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Dialog
        open
        onClose={busy ? undefined : onClose}
        fullWidth
        maxWidth="sm"
        aria-labelledby="quick-consultation-title"
        slotProps={{ paper: { className: "crm-customer-dialog" } }}
      >
        <CustomerPopupHeader
          id="quick-consultation-title"
          title={`${customer.name}님 상담 등록`}
          icon="message_plus"
          description="상담 상태(부재·재연락요청 등)를 선택하고 상담 메모를 바로 기록하세요."
          onClose={onClose}
          busy={busy}
        />
        <form onSubmit={handleSubmit}>
          <div className="customer-ref-modal-body">
            <section className="crm-customer-form-section">
              <div className="crm-quick-section-head">
                <h3>상담 상태</h3>
                <small>{statusLabel}</small>
              </div>
              <div className="crm-quick-status-pills" role="group" aria-label="상담 상태 선택">
                {ORDERED_CONSULTATION_STATUSES.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    className="crm-quick-status-pill"
                    aria-pressed={statusCode === opt.code}
                    onClick={() => setStatusCode(opt.code)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </section>

            <section className="crm-customer-form-section">
              <div className="crm-quick-section-head">
                <h3>빠른 메모 추가</h3>
              </div>
              <div className="crm-quick-chips">
                {CONSULTATION_QUICK_NOTES.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    className="crm-quick-chip"
                    onClick={() => setMemo((prev) => appendQuickText(prev, phrase))}
                  >
                    + {phrase}
                  </button>
                ))}
              </div>
              <CustomerField
                label="상담 메모"
                multiline
                minRows={4}
                inputProps={{ maxLength: 10000 }}
                placeholder={`상담 내용을 입력하세요. (비워두면 '${statusLabel}' 상태로만 저장됩니다)`}
                value={memo}
                onChange={setMemo}
              />
              <SensitiveInfoNotice
                compact
                hasRrnWarning={hasFullResidentNumber(memo)}
                onMaskRrn={() => setMemo((prev) => maskResidentNumbers(prev))}
              />
              {canUsePlanHga && planhgaConfigured && (
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={syncToPlanHga}
                      onChange={(e) => setSyncToPlanHga(e.target.checked)}
                    />
                  }
                  label={
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      <span>저장 후 PlanHGA에도 동기화</span>
                    </Stack>
                  }
                />
              )}
            </section>
            <RecentHistorySection
              title="최근 상담 이력"
              loading={historyLoading}
              emptyText="등록된 상담 이력이 없습니다."
              items={recentConsultations}
              renderItem={(item) => (
                <>
                  <div className="crm-quick-history-meta">
                    {item.status_label && (
                      <span className="crm-consultation-status-pill">{item.status_label}</span>
                    )}
                    <small>
                      {[METHODS[item.method], RESULTS[item.result]].filter(Boolean).join(" · ")}
                    </small>
                    <time>{dateTime(item.occurred_at)}</time>
                  </div>
                  <p className="crm-quick-history-body">{item.content}</p>
                </>
              )}
            />
          </div>
          <footer className="customer-ref-modal-footer">
            <span>상담 이력은 고객 상세 타임라인에 저장됩니다.</span>
            <button type="button" aria-busy={busy} disabled={busy} onClick={onClose}>
              취소
            </button>
            <button type="submit" className="customer-ref-primary" aria-busy={busy} disabled={busy}>
              {busy ? "저장 중…" : "상담 저장"}
            </button>
          </footer>
        </form>
      </Dialog>
      <ErrorNoticeDialog message={error} onClose={() => setError("")} />
    </>
  );
}

function buildDesignRequestText(customer, mode, specialTerms, termPeriod) {
  const name = (customer?.name || "").trim() || "고객명";
  const terms = (specialTerms || "").trim() || "요청할 보험 특약";
  const period = (termPeriod || "").trim() || "20년납 100세만기";
  const disclosure = formatDisclosureText(
    customer?.medical_medications,
    customer?.medical_history,
  );

  if (mode === "manager") {
    const phone = formatPhone(customer?.phone) || (customer?.phone || "").trim() || "미입력";
    const resident =
      (customer?.resident_number || "").trim()
      || (customer?.birth_raw || "").trim()
      || "미입력";
    const address =
      [customer?.location?.address, customer?.address_detail]
        .map((part) => (part || "").trim())
        .filter(Boolean)
        .join(" ")
      || "미입력";
    const occupation = (customer?.occupation || "").trim() || "미입력";

    return [
      `이름: ${name}`,
      `전화번호: ${phone}`,
      `주민번호: ${resident}`,
      `주소: ${address}`,
      `직업: ${occupation}`,
      "",
      terms,
      "",
      period,
      "",
      "고지사항",
      disclosure,
    ].join("\n");
  }

  return [
    name,
    terms,
    "",
    period,
    "",
    "고지사항",
    disclosure,
  ].join("\n");
}

export function DesignRequestDialog({ customer, onClose, onSaved }) {
  const isMobileShare = isMobileShareEnvironment();
  const [loading, setLoading] = useState(true);
  const [loadedCustomer, setLoadedCustomer] = useState(customer);
  const [formatMode, setFormatMode] = useState("simple");
  const [specialTerms, setSpecialTerms] = useState("");
  const [termPeriod, setTermPeriod] = useState("20년납 100세만기");
  const [edited, setEdited] = useState(false);
  const [draftText, setDraftText] = useState(() =>
    buildDesignRequestText(customer, "simple", "", "20년납 100세만기"),
  );
  const [recentLogs, setRecentLogs] = useState([]);
  const [saving, setSaving] = useState(false);
  const [sendingTalk, setSendingTalk] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");
  const [talkNotice, setTalkNotice] = useState("");
  const [lastSavedSignature, setLastSavedSignature] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [managerItems, setManagerItems] = useState([]);
  const [managersLoading, setManagersLoading] = useState(true);
  const [managersError, setManagersError] = useState("");
  const [selectedManagers, setSelectedManagers] = useState([]);

  const loadManagers = useCallback((signal) => {
    setManagersLoading(true);
    setManagersError("");
    return getTalkDesignManagers({ signal, customerId: customer.id })
      .then((data) => {
        if (signal?.aborted) return;
        const nextItems = Array.isArray(data?.items)
          ? data.items.filter((item) => Array.isArray(item?.managers) && item.managers.length > 0)
          : [];
        setManagerItems(nextItems);
        setSelectedManagers((prev) => {
          if (!prev.length) return prev;
          const validKeys = new Set();
          for (const item of nextItems) {
            for (const m of item.managers) {
              validKeys.add(`${item.insurer_id}::${m.kakao_name}`);
            }
          }
          return prev.filter((sel) => validKeys.has(`${sel.insurerId}::${sel.kakaoName}`));
        });
      })
      .catch((err) => {
        if (!signal?.aborted) {
          setManagersError(talkDesignManagersError(err, "설계 매니저 목록을 불러오지 못했습니다."));
        }
      })
      .finally(() => {
        if (!signal?.aborted) setManagersLoading(false);
      });
  }, [customer.id]);

  useEffect(() => {
    const controller = new AbortController();
    loadManagers(controller.signal);
    return () => controller.abort();
  }, [loadManagers]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    crmGet(`/customers/${customer.id}`)
      .then((c) => {
        if (!active) return;
        setLoadedCustomer(c);
        setRecentLogs(Array.isArray(c.design_request_logs) ? c.design_request_logs.slice(0, 3) : []);
      })
      .catch((e) => {
        if (active) setError(crmError(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [customer.id]);

  useEffect(() => {
    if (edited) return;
    setDraftText(
      buildDesignRequestText(loadedCustomer, formatMode, specialTerms, termPeriod),
    );
  }, [loadedCustomer, formatMode, specialTerms, termPeriod, edited]);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    if (!savedNotice) return undefined;
    const timer = setTimeout(() => setSavedNotice(""), 3000);
    return () => clearTimeout(timer);
  }, [savedNotice]);

  useEffect(() => {
    if (!talkNotice) return undefined;
    const timer = setTimeout(() => setTalkNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [talkNotice]);

  const selectedManagerKeySet = useMemo(
    () => new Set(selectedManagers.map((m) => `${m.insurerId}::${m.kakaoName}`)),
    [selectedManagers],
  );

  const uniqueFriendNames = useMemo(() => {
    const names = [];
    const seen = new Set();
    for (const item of selectedManagers) {
      if (!item.kakaoName || seen.has(item.kakaoName)) continue;
      seen.add(item.kakaoName);
      names.push(item.kakaoName);
    }
    return names;
  }, [selectedManagers]);

  function toggleManagerSelection(insurerItem, manager) {
    const key = `${insurerItem.insurer_id}::${manager.kakao_name}`;
    setTalkNotice("");
    setSelectedManagers((prev) => {
      if (prev.some((m) => `${m.insurerId}::${m.kakaoName}` === key)) {
        return prev.filter((m) => `${m.insurerId}::${m.kakaoName}` !== key);
      }
      return [
        ...prev,
        {
          insurerId: insurerItem.insurer_id,
          insurerName: insurerItem.insurer_name,
          kakaoName: manager.kakao_name,
          label: manager.label || "",
        },
      ];
    });
  }

  function handleFormatChange(nextMode) {
    setFormatMode(nextMode);
    setEdited(false);
    setCopied(false);
    setSavedNotice("");
  }

  function handleRegenerate() {
    setEdited(false);
    setCopied(false);
    setSavedNotice("");
    setDraftText(
      buildDesignRequestText(loadedCustomer, formatMode, specialTerms, termPeriod),
    );
  }

  function currentSignature(maskedDraft) {
    return JSON.stringify([formatMode, specialTerms.trim(), termPeriod.trim(), maskedDraft]);
  }

  async function persistDesignRequest(maskedDraft) {
    const res = await crmPost(`/customers/${customer.id}/design-requests`, {
      format_mode: formatMode,
      special_terms: specialTerms.trim(),
      term_period: termPeriod.trim(),
      content: maskedDraft,
    });
    if (Array.isArray(res?.items)) {
      setRecentLogs(res.items.slice(0, 3));
    }
    setLastSavedSignature(currentSignature(maskedDraft));
    onSaved?.();
    return res;
  }

  async function handleSave() {
    if (saving || !draftText.trim()) return;
    const maskedDraft = maskResidentNumbers(draftText);
    if (maskedDraft !== draftText) setDraftText(maskedDraft);
    setSaving(true);
    setError("");
    setSavedNotice("");
    try {
      await persistDesignRequest(maskedDraft);
      setSavedNotice("설계 의뢰 이력을 저장했습니다.");
    } catch (e) {
      setError(crmError(e));
    } finally {
      setSaving(false);
    }
  }

  async function copyText(value) {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return;
    }
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
  }

  async function handleCopy() {
    if (!draftText.trim()) return;
    const maskedDraft = maskResidentNumbers(draftText);
    if (maskedDraft !== draftText) setDraftText(maskedDraft);
    try {
      await copyText(maskedDraft);
      setCopied(true);
    } catch {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = maskedDraft;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
        setCopied(true);
      } catch {
        setError("클립보드 복사에 실패했습니다. 텍스트를 직접 선택해 복사해 주세요.");
        return;
      }
    }
    if (currentSignature(maskedDraft) === lastSavedSignature) {
      return;
    }
    persistDesignRequest(maskedDraft).catch(() => {
      /* Copy succeeded; history logging is best-effort. */
    });
  }

  async function handleSendToTalk() {
    if (sendingTalk || saving || !draftText.trim()) return;
    const maskedDraft = maskResidentNumbers(draftText);
    if (maskedDraft !== draftText) setDraftText(maskedDraft);
    if (maskedDraft.length > MAX_TALK_COMPOSE_CHARS) {
      setError(`보조개톡에는 최대 ${MAX_TALK_COMPOSE_CHARS.toLocaleString()}자까지 전달할 수 있습니다.`);
      return;
    }
    setSendingTalk(true);
    setError("");
    setTalkNotice("");
    try {
      if (isMobileShare) {
        const result = await shareMessageOnMobile({ text: maskedDraft });
        if (result.status === "cancelled") {
          return;
        }
        if (currentSignature(maskedDraft) !== lastSavedSignature) {
          persistDesignRequest(maskedDraft).catch(() => {});
        }
        setTalkNotice(
          result.status === "copied"
            ? "브라우저에서 바로 공유를 지원하지 않아 설계 의뢰 내용을 클립보드에 복사했습니다."
            : "공유 창을 열었습니다. 카카오톡에서 설계 매니저 채팅방을 선택해 전송해 주세요.",
        );
        return;
      }
      const customerName = loadedCustomer?.name || customer.name || "고객";
      const handoff = await createTalkComposeHandoff({
        text: maskedDraft,
        title: `${customerName}님 설계 의뢰`,
        friendNames: uniqueFriendNames,
        replaceDraft: true,
      });
      launchBojogaeTalk(handoff.launch_url);
      if (currentSignature(maskedDraft) !== lastSavedSignature) {
        persistDesignRequest(maskedDraft).catch(() => {});
      }
      setTalkNotice(
        uniqueFriendNames.length > 0
          ? `보조개톡에 발송 대상 ${uniqueFriendNames.length}명(${uniqueFriendNames.join(", ")})과 설계 의뢰 내용을 전달했습니다.`
          : "보조개톡에 설계 의뢰 내용을 전달했습니다. 앱에서 발송할 매니저를 선택해 주세요.",
      );
    } catch (err) {
      setError(talkComposeError(err));
    } finally {
      setSendingTalk(false);
    }
  }

  const activeMeds = MEDICATION_OPTIONS.filter(
    (opt) => normalizeMedications(loadedCustomer?.medical_medications)[opt.key],
  );

  return (
    <>
      <Dialog
        open
        onClose={saving || sendingTalk ? undefined : onClose}
        fullWidth
        maxWidth="sm"
        aria-labelledby="design-request-title"
        slotProps={{ paper: { className: "crm-customer-dialog" } }}
      >
        <CustomerPopupHeader
          id="design-request-title"
          title={`${loadedCustomer?.name || customer.name}님 설계 의뢰`}
          icon="sparkles"
          description="고고당 복약·병력과 고객 정보를 바탕으로 설계 의뢰 문구를 자동 생성합니다."
          onClose={onClose}
          busy={saving || sendingTalk}
        />
        <div className="customer-ref-modal-body">
          <section className="crm-customer-form-section">
            <div className="crm-quick-section-head">
              <h3>의뢰 양식 선택</h3>
              <button
                type="button"
                className="crm-quick-chip"
                onClick={handleRegenerate}
              >
                ↻ 양식 다시 생성
              </button>
            </div>
            <div className="crm-design-format-tabs" role="tablist" aria-label="설계 의뢰 양식">
              <button
                type="button"
                role="tab"
                aria-selected={formatMode === "simple"}
                className={`crm-design-format-tab${formatMode === "simple" ? " active" : ""}`}
                onClick={() => handleFormatChange("simple")}
              >
                <strong>간편형 (기존 고객)</strong>
                <small>이름 · 특약 · 납기만기 · 고지사항</small>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={formatMode === "manager"}
                className={`crm-design-format-tab${formatMode === "manager" ? " active" : ""}`}
                onClick={() => handleFormatChange("manager")}
              >
                <strong>매니저 고객등록 포함</strong>
                <small>이름·연락처·주민번호·주소·직업 포함</small>
              </button>
            </div>
          </section>

          <section className="crm-customer-form-section">
            <CustomerField
              label="요청할 보험 특약"
              placeholder="예: 종합보험(암·뇌·심 진단비 + 수술비), 운전자보험 등"
              value={specialTerms}
              onChange={(v) => {
                setSpecialTerms(v);
                setCopied(false);
                setSavedNotice("");
              }}
            />
            <div className="crm-quick-chips">
              {DESIGN_SPECIAL_TERM_CHIPS.map((term) => (
                <button
                  key={term}
                  type="button"
                  className="crm-quick-chip"
                  onClick={() => {
                    setSpecialTerms((prev) => {
                      const trimmed = prev.trim();
                      return trimmed ? `${trimmed}, ${term}` : term;
                    });
                    setCopied(false);
                    setSavedNotice("");
                  }}
                >
                  + {term}
                </button>
              ))}
            </div>
            <CustomerField
              label="납기 · 만기"
              placeholder="20년납 100세만기"
              value={termPeriod}
              onChange={(v) => {
                setTermPeriod(v);
                setCopied(false);
                setSavedNotice("");
              }}
            />
            <div className="crm-quick-chips">
              {DESIGN_TERM_CHIPS.map((period) => (
                <button
                  key={period}
                  type="button"
                  className="crm-quick-chip"
                  onClick={() => {
                    setTermPeriod(period);
                    setCopied(false);
                    setSavedNotice("");
                  }}
                >
                  {period}
                </button>
              ))}
            </div>
          </section>

          <section className="crm-design-manager-compact">
            <div className="crm-design-manager-bar-head">
              <div className="crm-design-manager-bar-title">
                <span>설계 매니저</span>
                {uniqueFriendNames.length > 0 && (
                  <span className="crm-design-manager-count">{uniqueFriendNames.length}명</span>
                )}
              </div>
              <div className="crm-design-manager-bar-actions">
                {selectedManagers.length > 0 && (
                  <button
                    type="button"
                    className="crm-design-manager-link-btn"
                    onClick={() => setSelectedManagers([])}
                  >
                    해제
                  </button>
                )}
                <button
                  type="button"
                  className="crm-design-manager-link-btn"
                  title="매니저 목록 새로고침"
                  data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={managersLoading}
                  onClick={() => loadManagers()}
                >
                  ↻
                </button>
                <Link
                  to="/kakao-message-templates/design-managers"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="crm-design-manager-link-btn"
                >
                  설정 ↗
                </Link>
              </div>
            </div>

            {managersError && (
              <p className="crm-design-manager-error">{managersError}</p>
            )}

            {managersLoading && !managerItems.length ? (
              <p className="crm-design-manager-empty">매니저 불러오는 중…</p>
            ) : managerItems.length === 0 ? (
              <p className="crm-design-manager-empty">
                등록된 매니저가 없습니다. 우측 <strong>설정 ↗</strong> 또는 보조개톡에서 등록하세요.
              </p>
            ) : (
              <div className="crm-design-manager-inline-list" role="group" aria-label="설계 매니저 선택">
                {managerItems.map((item) => (
                  <div
                    key={item.insurer_id}
                    className={`crm-design-insurer-pill-group${item.customer_registered ? " is-registered" : ""}`}
                  >
                    <span className="crm-design-insurer-label">
                      {item.insurer_name}
                      {item.customer_registered && (
                        <small className="crm-design-insurer-reg-tag">등록</small>
                      )}
                    </span>
                    {item.managers.map((m) => {
                      const key = `${item.insurer_id}::${m.kakao_name}`;
                      const active = selectedManagerKeySet.has(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={active}
                          className={`crm-design-manager-chip${active ? " is-selected" : ""}`}
                          onClick={() => toggleManagerSelection(item, m)}
                        >
                          {active && (
                            <span className="crm-design-manager-check" aria-hidden="true">
                              ✓
                            </span>
                          )}
                          <span>{m.kakao_name}</span>
                          {m.label && <small>{m.label}</small>}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="crm-customer-form-section">
            <div className="crm-quick-section-head">
              <h3>자동 생성된 설계 의뢰 내용 (직접 수정 가능)</h3>
              <Typography variant="caption" color="text.secondary">
                {loading
                  ? "최신 고객 정보 불러오는 중…"
                  : activeMeds.length
                    ? `고고당: ${activeMeds.map((m) => m.label).join(", ")}`
                    : "고고당 복용 없음"}
              </Typography>
            </div>
            <CustomerField data-guide-field="message"
              multiline
              minRows={8}
              inputProps={{ "aria-label": "설계 의뢰 내용" }}
              value={draftText}
              onChange={(v) => {
                setDraftText(v);
                setEdited(true);
                setCopied(false);
                setSavedNotice("");
              }}
            />
            <SensitiveInfoNotice
              compact
              hasRrnWarning={hasFullResidentNumber(draftText)}
              onMaskRrn={() => setDraftText((prev) => maskResidentNumbers(prev))}
            />
            {savedNotice && (
              <p className="crm-design-notice" role="status">
                {savedNotice}
              </p>
            )}
            {copied && (
              <p className="crm-design-notice" role="status">
                설계 의뢰 내용을 클립보드에 복사했습니다.
              </p>
            )}
            {talkNotice && (
              <p className="crm-design-notice" role="status">
                {talkNotice}
              </p>
            )}
          </section>
          <RecentHistorySection
            title="최근 설계 의뢰 이력"
            loading={loading && !recentLogs.length}
            emptyText="저장된 설계 의뢰 이력이 없습니다."
            items={recentLogs}
            renderItem={(entry) => (
              <>
                <div className="crm-quick-history-meta">
                  <span className="crm-quick-history-pill crm-quick-history-pill--blue">
                    {entry.format_mode === "manager" ? "매니저 등록 포함" : "간편형"}
                  </span>
                  {(entry.special_terms || entry.term_period) && (
                    <small>
                      {[entry.special_terms, entry.term_period].filter(Boolean).join(" · ")}
                    </small>
                  )}
                  <time>{dateTime(entry.recorded_at)}</time>
                </div>
                <p className="crm-quick-history-body crm-quick-history-body--clamp">
                  {entry.content}
                </p>
                <div className="crm-quick-history-actions">
                  <button
                    type="button"
                    className="crm-quick-chip"
                    onClick={() => {
                      setDraftText(entry.content || "");
                      setEdited(true);
                      setCopied(false);
                      setSavedNotice("");
                    }}
                  >
                    이 내용 불러오기
                  </button>
                  <button
                    type="button"
                    className="crm-quick-chip"
                    onClick={() => {
                      if (!entry.content) return;
                      void copyText(entry.content)
                        .then(() => setCopied(true))
                        .catch(() => setError("클립보드 복사에 실패했습니다."));
                    }}
                  >
                    다시 복사
                  </button>
                </div>
              </>
            )}
          />
        </div>
        <footer className="customer-ref-modal-footer crm-design-modal-footer">
          <span>
            {edited ? "직접 수정된 내용이 저장·전달됩니다." : "매니저를 선택한 뒤 보조개톡으로 보내거나 복사하세요."}
          </span>
          <div className="crm-design-footer-actions">
            <button type="button" data-disabled-reason="저장 중입니다. 저장이 끝난 후 다시 시도해 주세요." disabled={saving || sendingTalk} onClick={onClose}>
              닫기
            </button>
            <button
              type="button"
              className="customer-ref-save"
              aria-busy={Boolean(saving)} data-disabled-reason={sendingTalk ? '메시지를 전송 중입니다.' : "설계 의뢰 내용을 입력해 주세요."} data-focus-field="message"
              disabled={saving || sendingTalk || !draftText.trim()}
              onClick={handleSave}
            >
              {saving ? "저장 중…" : "설계의뢰 저장"}
            </button>
            <button
              type="button"
              className="customer-ref-primary"
              aria-busy={Boolean(saving)} data-disabled-reason={sendingTalk ? '메시지를 전송 중입니다.' : "설계 의뢰 내용을 입력해 주세요."} data-focus-field="message"
              disabled={saving || sendingTalk || !draftText.trim()}
              onClick={handleCopy}
            >
              {copied ? "✓ 복사 완료" : "클립보드 복사"}
            </button>
            <BojogaeTalkButton
              size="small"
              icon={isMobileShare ? <ShareOutlinedIcon sx={{ fontSize: 15 }} /> : null}
              loading={sendingTalk}
              aria-busy={Boolean(saving)} data-disabled-reason="설계 의뢰 내용을 입력해 주세요." data-focus-field="message"
              disabled={saving || !draftText.trim()}
              onClick={handleSendToTalk}
            >
              {sendingTalk
                ? isMobileShare
                  ? "공유 중…"
                  : "전달 중…"
                : isMobileShare
                  ? "카톡 공유하기"
                  : uniqueFriendNames.length > 0
                    ? `보조개톡으로 보내기 (${uniqueFriendNames.length}명)`
                    : "보조개톡으로 보내기"}
            </BojogaeTalkButton>
          </div>
        </footer>
      </Dialog>
      <ErrorNoticeDialog message={error} onClose={() => setError("")} />
    </>
  );
}
