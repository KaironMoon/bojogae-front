import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Divider,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
} from "@mui/material";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import SyncRoundedIcon from "@mui/icons-material/SyncRounded";
import PreviewRoundedIcon from "@mui/icons-material/PreviewRounded";
import LinkOffRoundedIcon from "@mui/icons-material/LinkOffRounded";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import { Link, useSearchParams } from "react-router-dom";
import { crmGet } from "@/services/crm-service";
import CrmCalendarBoard from "./CrmCalendarBoard";
import {
  disconnectGoogleCalendar,
  executeGoogleCalendarSync,
  getGoogleCalendarLinks,
  getGoogleCalendarLogs,
  getGoogleCalendarStatus,
  googleCalendarConnectUrl,
  googleCalendarError,
  linkGoogleCalendarTaskCustomer,
  listGoogleCalendars,
  previewGoogleCalendarSync,
  updateGoogleCalendarSettings,
} from "@/services/google-calendar-service";
import "./crm-google-calendar.css";

function formatDateTime(value) {
  if (!value) return "아직 없음";
  try {
    return new Date(value).toLocaleString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(value);
  }
}

function actionBadge(action) {
  switch (action) {
    case "PUSH_CREATE":
      return { label: "보조개 → 구글 신규", color: "success", tone: "push" };
    case "PUSH_UPDATE":
      return { label: "보조개 → 구글 수정", color: "success", tone: "push" };
    case "PUSH_DELETE":
      return { label: "보조개 삭제 → 구글 삭제", color: "error", tone: "delete" };
    case "PULL_CREATE":
      return { label: "구글 → 보조개 가져오기", color: "info", tone: "pull" };
    case "PULL_UPDATE":
      return { label: "구글 → 보조개 수정", color: "info", tone: "pull" };
    case "PULL_DELETE":
      return { label: "구글 삭제 → 보조개 취소", color: "error", tone: "delete" };
    case "CONFLICT_PUSH":
      return { label: "충돌 해결 (보조개 우선)", color: "warning", tone: "conflict" };
    case "CONFLICT_PULL":
      return { label: "충돌 해결 (구글 우선)", color: "warning", tone: "conflict" };
    default:
      return { label: action, color: "default", tone: "" };
  }
}

export default function CrmGoogleCalendarPage() {
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState(null);
  const [calendars, setCalendars] = useState([]);
  const [links, setLinks] = useState([]);
  const [logs, setLogs] = useState([]);
  const [customers, setCustomers] = useState([]);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [disconnectConfirm, setDisconnectConfirm] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const [previewLoading, setPreviewLoading] = useState(false);
  const [preview, setPreview] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState(null);
  const [pageTab, setPageTab] = useState("calendar");
  const [calendarRevision, setCalendarRevision] = useState(0);
  const [bottomTab, setBottomTab] = useState("links");
  const [linkingTaskId, setLinkingTaskId] = useState(null);

  const loadAll = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
      setError("");
    }
    try {
      const [st, custRes] = await Promise.all([
        getGoogleCalendarStatus(),
        crmGet("/customers", { page_size: 200 }).catch(() => ({ items: [] })),
      ]);
      setStatus(st);
      setCustomers(custRes.items || []);
      if (st.connected) {
        const [calRes, linkRes, logRes] = await Promise.all([
          listGoogleCalendars().catch(() => ({ items: [] })),
          getGoogleCalendarLinks().catch(() => ({ items: [] })),
          getGoogleCalendarLogs().catch(() => ({ items: [] })),
        ]);
        setCalendars(calRes.items || []);
        setLinks(linkRes.items || []);
        setLogs(logRes.items || []);
      } else {
        setCalendars([]);
        setLinks([]);
        setLogs([]);
      }
    } catch (e) {
      if (!silent) {
        setError(googleCalendarError(e));
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const param = searchParams.get("google_calendar");
    if (!param) return;
    if (param === "connected") {
      setError("");
      setNotice("구글 캘린더 계정이 연결되었습니다. 대상 캘린더를 확인한 뒤 양방향 동기화를 실행해 보세요.");
    } else if (param === "error") {
      setError(googleCalendarError(null, searchParams.get("reason") || ""));
    }
    const next = new URLSearchParams(searchParams);
    next.delete("google_calendar");
    next.delete("reason");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  async function handleSettingsPatch(patch) {
    if (!status?.connected || saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await updateGoogleCalendarSettings(patch);
      setStatus(updated);
      setNotice("구글 캘린더 동기화 설정을 저장했습니다.");
      setPreview(null);
    } catch (e) {
      setError(googleCalendarError(e));
    } finally {
      setSaving(false);
    }
  }

  async function handleDisconnect() {
    setDisconnecting(true);
    setError("");
    setNotice("");
    try {
      const updated = await disconnectGoogleCalendar();
      setStatus(updated);
      setCalendars([]);
      setLinks([]);
      setLogs([]);
      setPreview(null);
      setSyncResult(null);
      setDisconnectConfirm(false);
      setNotice("구글 캘린더 연동이 해제되었습니다.");
    } catch (e) {
      setError(googleCalendarError(e));
    } finally {
      setDisconnecting(false);
    }
  }

  async function handlePreview() {
    if (previewLoading || syncing) return;
    setPreviewLoading(true);
    setError("");
    setSyncResult(null);
    try {
      const data = await previewGoogleCalendarSync();
      setPreview(data);
    } catch (e) {
      setError(googleCalendarError(e));
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleExecuteSync() {
    if (syncing || previewLoading) return;
    setSyncing(true);
    setError("");
    setNotice("");
    try {
      const res = await executeGoogleCalendarSync();
      setSyncResult(res);
      setPreview(null);
      setCalendarRevision((r) => r + 1);
      const s = res?.summary || {};
      setNotice(
        `동기화 완료: 보조개→구글 ${(s.pushed_created || 0) + (s.pushed_updated || 0) + (s.pushed_deleted || 0)}건 · 구글→보조개 ${(s.pulled_created || 0) + (s.pulled_updated || 0) + (s.pulled_deleted || 0)}건`,
      );
      await loadAll();
    } catch (e) {
      setError(googleCalendarError(e));
    } finally {
      setSyncing(false);
    }
  }

  async function handleCustomerAssign(taskId, customerId) {
    setLinkingTaskId(taskId);
    setError("");
    try {
      await linkGoogleCalendarTaskCustomer(taskId, customerId ? Number(customerId) : null);
      const linkRes = await getGoogleCalendarLinks();
      setLinks(linkRes.items || []);
      setNotice("연동 일정의 고객 연결을 변경했습니다.");
    } catch (e) {
      setError(googleCalendarError(e));
    } finally {
      setLinkingTaskId(null);
    }
  }

  const previewCounts = useMemo(() => {
    const s = preview?.summary;
    if (!s) return null;
    return {
      push: (s.push_create || 0) + (s.push_update || 0) + (s.push_delete || 0),
      pull: (s.pull_create || 0) + (s.pull_update || 0) + (s.pull_delete || 0),
      conflict: (s.conflict_push || 0) + (s.conflict_pull || 0),
      unchanged: s.unchanged || 0,
    };
  }, [preview]);

  return (
    <div className="gcal-page">
      <section className="gcal-hero">
        <div className="gcal-hero-left">
          <div className="gcal-hero-icon">
            <CalendarMonthRoundedIcon />
          </div>
          <div>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography variant="h5" fontWeight={900}>
                캘린더(달력)
              </Typography>
              {status?.connected ? (
                <Chip size="small" color="success" label={`연동됨 · ${status.google_email}`} sx={{ fontWeight: 800 }} />
              ) : (
                <Chip size="small" variant="outlined" label="미연결" sx={{ fontWeight: 700 }} />
              )}
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              달력에서 일정을 클릭해 등록·수정·삭제하거나 드래그해서 이동할 수 있으며, 구글 캘린더와 자동으로 양방향 동기화됩니다.
            </Typography>
          </div>
        </div>

        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button
            component={Link}
            to="/crm/tasks"
            variant="outlined"
            startIcon={<ArrowBackRoundedIcon />}
          >
            할 일 목록
          </Button>
          {status?.configured && !status?.connected && (
            <Button
              variant="contained"
              color="success"
              startIcon={<SyncRoundedIcon />}
              onClick={() => {
                window.location.href = googleCalendarConnectUrl();
              }}
            >
              Google 캘린더 연결하기
            </Button>
          )}
          {status?.connected && (
            <Button
              variant="contained"
              color="success"
              startIcon={syncing ? <CircularProgress size={16} color="inherit" /> : <SyncRoundedIcon />}
              data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={syncing || previewLoading}
              onClick={handleExecuteSync}
            >
              {syncing ? "동기화 중…" : "지금 양방향 동기화"}
            </Button>
          )}
        </Stack>
      </section>

      {error && (
        <Alert severity="error" onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert severity="success" onClose={() => setNotice("")}>
          {notice}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ py: 6, display: "flex", justifyContent: "center", alignItems: "center", gap: 1.5 }}>
          <CircularProgress size={24} />
          <Typography variant="body2" color="text.secondary">
            구글 캘린더 연동 상태를 확인하고 있습니다…
          </Typography>
        </Box>
      ) : !status?.configured ? (
        <Alert severity="info">
          서버에 구글 OAuth 설정이 아직 등록되지 않았습니다. 관리자에게 문의해 주세요.
        </Alert>
      ) : (
        <>
          <Box sx={{ bgcolor: "#fff", border: "1px solid #dadce0", borderRadius: "14px", px: 1.5 }}>
            <Tabs
              value={pageTab}
              onChange={(_, val) => setPageTab(val)}
              variant="scrollable"
              scrollButtons="auto"
            >
              <Tab
                value="calendar"
                icon={<CalendarMonthRoundedIcon fontSize="small" />}
                iconPosition="start"
                label={isMobile ? "달력 보기" : "달력 보기 (일정 등록·수정·삭제)"}
                sx={{ fontWeight: 800 }}
              />
              <Tab
                value="settings"
                icon={<SettingsRoundedIcon fontSize="small" />}
                iconPosition="start"
                label={isMobile ? "구글 연동 · 이력" : "구글 연동 설정 · 미리보기 · 이력"}
                sx={{ fontWeight: 800 }}
              />
            </Tabs>
          </Box>

          {pageTab === "calendar" && (
            <>
              {!status?.connected && status?.configured && (
                <Alert
                  severity="info"
                  action={
                    <Button
                      color="inherit"
                      size="small"
                      variant="outlined"
                      onClick={() => {
                        window.location.href = googleCalendarConnectUrl();
                      }}
                    >
                      Google 캘린더 연결하기
                    </Button>
                  }
                >
                  Google 캘린더를 연결하면 이 달력에 등록·수정한 일정이 내 구글 캘린더와 양방향으로 동기화됩니다.
                </Alert>
              )}
              <CrmCalendarBoard
                customers={customers}
                calendarStatus={status}
                calendarLinks={links}
                calendarConnected={Boolean(status?.connected)}
                autoSyncEnabled={Boolean(status?.auto_sync_enabled)}
                defaultDuration={status?.default_event_duration_minutes || 60}
                refreshTrigger={calendarRevision}
                onMutated={() => {
                  if (status?.connected) {
                    loadAll({ silent: true });
                  }
                }}
              />
            </>
          )}

          {pageTab === "settings" && (
            <>
          <div className="gcal-two-col">
            {/* Connection & Target Calendar Card */}
            <section className="gcal-card">
              <div className="gcal-card-head">
                <div>
                  <Typography variant="subtitle1" fontWeight={900}>
                    연동 Google 계정 및 대상 캘린더
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    구글 연락처와 별도로 캘린더를 동기화할 Google 계정을 선택할 수 있습니다.
                  </Typography>
                </div>
                {status.connected && (
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => {
                        window.location.href = googleCalendarConnectUrl();
                      }}
                    >
                      계정 변경
                    </Button>
                    {!disconnectConfirm ? (
                      <Button
                        size="small"
                        color="error"
                        variant="outlined"
                        startIcon={<LinkOffRoundedIcon />}
                        onClick={() => setDisconnectConfirm(true)}
                      >
                        연결 해제
                      </Button>
                    ) : (
                      <>
                        <Button
                          size="small"
                          color="error"
                          variant="contained"
                          data-disabled-reason="연결을 해제하고 있습니다. 완료 후 다시 시도해 주세요." disabled={disconnecting}
                          onClick={handleDisconnect}
                        >
                          {disconnecting ? "해제 중…" : "해제 확인"}
                        </Button>
                        <Button
                          size="small"
                          data-disabled-reason="연결을 해제하고 있습니다. 완료 후 다시 시도해 주세요." disabled={disconnecting}
                          onClick={() => setDisconnectConfirm(false)}
                        >
                          취소
                        </Button>
                      </>
                    )}
                  </Stack>
                )}
              </div>

              {status.connected ? (
                <Stack spacing={1.5}>
                  <div className="gcal-meta-strip">
                    <Chip
                      icon={<CheckCircleOutlineRoundedIcon />}
                      color="success"
                      variant="outlined"
                      size="small"
                      label={status.google_email}
                    />
                    <span>연동 일정: {status.linked_count || 0}건</span>
                    <span>최근 동기화: {formatDateTime(status.last_synced_at)}</span>
                  </div>

                  <TextField
                    select
                    size="small"
                    label="동기화할 구글 캘린더"
                    value={status.calendar_id || "primary"}
                    disabled={saving}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      const found = calendars.find((c) => c.id === nextId);
                      handleSettingsPatch({
                        calendar_id: nextId,
                        calendar_summary: found?.summary || nextId,
                      });
                    }}
                  >
                    {calendars.length === 0 ? (
                      <MenuItem value={status.calendar_id || "primary"}>
                        {status.calendar_summary || "기본 캘린더"}
                      </MenuItem>
                    ) : (
                      calendars.map((c) => (
                        <MenuItem key={c.id} value={c.id}>
                          {c.summary} {c.primary ? "(기본 캘린더)" : ""}
                        </MenuItem>
                      ))
                    )}
                  </TextField>

                  {status.last_error && (
                    <Alert
                      severity="warning"
                      action={
                        status.last_error === "crm_google_calendar_reauth_required" ? (
                          <Button
                            color="inherit"
                            size="small"
                            onClick={() => {
                              window.location.href = googleCalendarConnectUrl();
                            }}
                          >
                            다시 연결
                          </Button>
                        ) : undefined
                      }
                    >
                      {googleCalendarError(null, status.last_error)}
                    </Alert>
                  )}
                </Stack>
              ) : (
                <div className="gcal-guide-box">
                  <strong>연동 안내 및 필요한 구글 권한</strong>
                  <ul>
                    <li>
                      <strong>요청 스코프</strong>: <code>calendar.events</code> (일정 읽기/쓰기),{" "}
                      <code>calendar.calendarlist.readonly</code> (캘린더 목록 조회)
                    </li>
                    <li>
                      <strong>양방향 반영</strong>: 보조개의 할 일·방문 일정이 구글 캘린더로 올라가고, 구글
                      캘린더의 일정도 보조개 할 일로 들어옵니다.
                    </li>
                    <li>
                      <strong>언제든 연동 해제</strong>: 연동을 해제하면 보조개에 저장된 구글 인증 토큰만 삭제되며,
                      기존 구글 캘린더 일정은 그대로 유지됩니다.
                    </li>
                  </ul>
                </div>
              )}
            </section>

            {/* Sync Policy Settings Card */}
            <section className="gcal-card">
              <div className="gcal-card-head">
                <div>
                  <Typography variant="subtitle1" fontWeight={900}>
                    양방향 동기화 정책
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    동기화 방향, 충돌 우선순위, 동기화 기간 범위를 설정합니다.
                  </Typography>
                </div>
              </div>

              {status.connected ? (
                <div className="gcal-settings-row">
                  <FormControlLabel
                    control={
                      <Switch
                        checked={Boolean(status.auto_sync_enabled)}
                        disabled={saving}
                        onChange={(e) =>
                          handleSettingsPatch({ auto_sync_enabled: e.target.checked })
                        }
                      />
                    }
                    label={
                      <span>
                        <strong>보조개 할 일 등록·수정·완료 시 구글 캘린더 자동 반영</strong>
                      </span>
                    }
                  />

                  <div>
                    <Typography variant="caption" fontWeight={800} color="text.secondary" display="block" sx={{ mb: 0.75 }}>
                      동기화 방향
                    </Typography>
                    <ToggleButtonGroup
                      exclusive
                      size="small"
                      aria-busy={saving} disabled={saving}
                      value={status.sync_direction || "BIDIRECTIONAL"}
                      onChange={(_, val) => {
                        if (val) handleSettingsPatch({ sync_direction: val });
                      }}
                    >
                      <ToggleButton value="BIDIRECTIONAL">양방향 (권장)</ToggleButton>
                      <ToggleButton value="PUSH_ONLY">보조개 → 구글만</ToggleButton>
                      <ToggleButton value="PULL_ONLY">구글 → 보조개만</ToggleButton>
                    </ToggleButtonGroup>
                  </div>

                  <div>
                    <Typography variant="caption" fontWeight={800} color="text.secondary" display="block" sx={{ mb: 0.75 }}>
                      양쪽 동시 수정 시 충돌 처리
                    </Typography>
                    <ToggleButtonGroup
                      exclusive
                      size="small"
                      aria-busy={saving} disabled={saving}
                      value={status.conflict_policy || "LATEST_WINS"}
                      onChange={(_, val) => {
                        if (val) handleSettingsPatch({ conflict_policy: val });
                      }}
                    >
                      <ToggleButton value="LATEST_WINS">최신 수정 우선</ToggleButton>
                      <ToggleButton value="BOJOGAE_WINS">보조개 우선</ToggleButton>
                      <ToggleButton value="GOOGLE_WINS">구글 캘린더 우선</ToggleButton>
                    </ToggleButtonGroup>
                  </div>

                  <Divider />

                  <div className="gcal-field-grid">
                    <TextField
                      select
                      size="small"
                      label="과거 범위"
                      value={status.sync_window_past_days ?? 30}
                      disabled={saving}
                      onChange={(e) =>
                        handleSettingsPatch({ sync_window_past_days: Number(e.target.value) })
                      }
                    >
                      <MenuItem value={7}>최근 7일</MenuItem>
                      <MenuItem value={30}>최근 30일</MenuItem>
                      <MenuItem value={90}>최근 90일</MenuItem>
                      <MenuItem value={180}>최근 180일</MenuItem>
                    </TextField>

                    <TextField
                      select
                      size="small"
                      label="향후 범위"
                      value={status.sync_window_future_days ?? 180}
                      disabled={saving}
                      onChange={(e) =>
                        handleSettingsPatch({ sync_window_future_days: Number(e.target.value) })
                      }
                    >
                      <MenuItem value={30}>향후 30일</MenuItem>
                      <MenuItem value={90}>향후 90일</MenuItem>
                      <MenuItem value={180}>향후 180일</MenuItem>
                      <MenuItem value={365}>향후 1년</MenuItem>
                    </TextField>

                    <TextField
                      select
                      size="small"
                      label="기본 일정 길이"
                      value={status.default_event_duration_minutes ?? 60}
                      disabled={saving}
                      onChange={(e) =>
                        handleSettingsPatch({
                          default_event_duration_minutes: Number(e.target.value),
                        })
                      }
                    >
                      <MenuItem value={30}>30분</MenuItem>
                      <MenuItem value={60}>1시간</MenuItem>
                      <MenuItem value={90}>1시간 30분</MenuItem>
                      <MenuItem value={120}>2시간</MenuItem>
                    </TextField>
                  </div>

                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={Boolean(status.sync_completed_tasks)}
                        disabled={saving}
                        onChange={(e) =>
                          handleSettingsPatch({ sync_completed_tasks: e.target.checked })
                        }
                      />
                    }
                    label="완료된 할 일도 구글 캘린더에 ([완료] 표시로) 동기화"
                  />
                </div>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  Google 계정을 연결하면 동기화 방향과 충돌 처리 정책을 설정할 수 있습니다.
                </Typography>
              )}
            </section>
          </div>

          {/* Preview & Execute Card */}
          {status.connected && (
            <section className="gcal-card">
              <div className="gcal-card-head">
                <div>
                  <Typography variant="subtitle1" fontWeight={900}>
                    변경 사항 미리보기 및 수동 동기화
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    반영될 항목을 먼저 확인한 뒤 양방향 동기화를 실행할 수 있습니다.
                  </Typography>
                </div>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Button
                    variant="outlined"
                    startIcon={
                      previewLoading ? <CircularProgress size={16} /> : <PreviewRoundedIcon />
                    }
                    data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={previewLoading || syncing}
                    onClick={handlePreview}
                  >
                    {previewLoading ? "비교 중…" : "변경 사항 미리보기"}
                  </Button>
                  <Button
                    variant="contained"
                    color="success"
                    startIcon={
                      syncing ? <CircularProgress size={16} color="inherit" /> : <SyncRoundedIcon />
                    }
                    data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={syncing || previewLoading}
                    onClick={handleExecuteSync}
                  >
                    {syncing ? "동기화 실행 중…" : "지금 동기화 실행"}
                  </Button>
                </Stack>
              </div>

              {syncResult && (
                <Alert
                  severity={syncResult.summary?.failed_count > 0 ? "warning" : "success"}
                  sx={{ mb: 2 }}
                  onClose={() => setSyncResult(null)}
                >
                  동기화 완료 — 보조개→구글 (신규 {syncResult.summary?.pushed_created || 0} · 수정{" "}
                  {syncResult.summary?.pushed_updated || 0} · 삭제{" "}
                  {syncResult.summary?.pushed_deleted || 0}) / 구글→보조개 (신규{" "}
                  {syncResult.summary?.pulled_created || 0} · 수정{" "}
                  {syncResult.summary?.pulled_updated || 0} · 취소{" "}
                  {syncResult.summary?.pulled_deleted || 0})
                  {syncResult.summary?.conflicts_resolved > 0
                    ? ` · 충돌 해결 ${syncResult.summary.conflicts_resolved}건`
                    : ""}
                  {syncResult.summary?.failed_count > 0
                    ? ` · 실패 ${syncResult.summary.failed_count}건`
                    : ""}
                </Alert>
              )}

              {preview && previewCounts && (
                <div>
                  <div className="gcal-summary-pills">
                    <Chip
                      size="small"
                      color="success"
                      label={`보조개 → 구글 ${previewCounts.push}건`}
                    />
                    <Chip
                      size="small"
                      color="info"
                      label={`구글 → 보조개 ${previewCounts.pull}건`}
                    />
                    {previewCounts.conflict > 0 && (
                      <Chip
                        size="small"
                        color="warning"
                        label={`충돌 해결 ${previewCounts.conflict}건`}
                      />
                    )}
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`변경 없음 ${previewCounts.unchanged}건`}
                    />
                    <Typography variant="caption" color="text.secondary" sx={{ alignSelf: "center" }}>
                      범위: {preview.window?.start} ~ {preview.window?.end}
                    </Typography>
                  </div>

                  {preview.items?.length === 0 ? (
                    <Alert severity="info">
                      현재 변경된 일정이 없습니다. 모든 일정이 최신 상태입니다.
                    </Alert>
                  ) : (
                    <div className="gcal-preview-list">
                      {preview.items.map((item, idx) => {
                        const badge = actionBadge(item.action);
                        return (
                          <div
                            key={`${item.action}-${item.task_id || item.google_event_id || idx}`}
                            className={`gcal-item-row gcal-item-row--${badge.tone}`}
                          >
                            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                              <Chip size="small" color={badge.color} label={badge.label} />
                              <strong>{item.title}</strong>
                              {item.due_date && (
                                <Chip size="small" variant="outlined" label={item.due_date} />
                              )}
                              {item.customer_name && (
                                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                                  {item.customer_name}
                                </Typography>
                              )}
                            </Stack>
                            <Typography variant="caption" color="text.secondary">
                              {item.reason}
                            </Typography>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Bottom Tabs: Linked Tasks & Sync Logs */}
          {status.connected && (
            <section className="gcal-card">
              <Tabs
                value={bottomTab}
                onChange={(_, val) => setBottomTab(val)}
                sx={{ borderBottom: 1, borderColor: "divider", mb: 2 }}
              >
                <Tab value="links" label={`연동된 일정 (${links.length})`} sx={{ fontWeight: 800 }} />
                <Tab value="logs" label={`동기화 이력 (${logs.length})`} sx={{ fontWeight: 800 }} />
              </Tabs>

              {bottomTab === "links" && (
                <div className="gcal-links-list">
                  {links.length === 0 ? (
                    <Alert severity="info">
                      아직 동기화된 일정이 없습니다. 상단의 [지금 양방향 동기화]를 실행해 보세요.
                    </Alert>
                  ) : (
                    links.map((item) => (
                      <div key={item.id} className="gcal-item-row">
                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                          <Chip
                            size="small"
                            color={item.status === "DONE" ? "default" : "success"}
                            label={item.status === "DONE" ? "완료" : "예정"}
                          />
                          <Chip
                            size="small"
                            variant="outlined"
                            label={item.last_direction === "PULL" ? "구글에서 가져옴" : "보조개에서 보냄"}
                          />
                          <strong>{item.title}</strong>
                          <Typography variant="caption" fontFamily="monospace" color="text.secondary">
                            {item.due_date}
                          </Typography>
                        </Stack>

                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                          <TextField
                            select
                            size="small"
                            label="고객 연결"
                            value={item.customer_id || ""}
                            disabled={linkingTaskId === item.task_id}
                            onChange={(e) => handleCustomerAssign(item.task_id, e.target.value)}
                            sx={{ minWidth: 180 }}
                          >
                            <MenuItem value="">일반 일정 (고객 미지정)</MenuItem>
                            {customers.map((c) => (
                              <MenuItem key={c.id} value={c.id}>
                                {c.name}
                                {c.alias ? ` (${c.alias})` : ""}
                              </MenuItem>
                            ))}
                          </TextField>
                          <Typography variant="caption" color="text.secondary">
                            {formatDateTime(item.last_synced_at)}
                          </Typography>
                        </Stack>
                      </div>
                    ))
                  )}
                </div>
              )}

              {bottomTab === "logs" && (
                <div className="gcal-links-list">
                  {logs.length === 0 ? (
                    <Alert severity="info">아직 동기화 실행 이력이 없습니다.</Alert>
                  ) : (
                    logs.map((log) => (
                      <div key={log.id} className="gcal-item-row">
                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                          <Chip
                            size="small"
                            color={log.failed_count > 0 ? "warning" : "success"}
                            label={log.direction}
                          />
                          <Typography variant="body2" fontWeight={700}>
                            보조개→구글 {log.pushed_created + log.pushed_updated + log.pushed_deleted}건 ·
                            구글→보조개 {log.pulled_created + log.pulled_updated + log.pulled_deleted}건
                            {log.conflicts_resolved > 0 ? ` · 충돌 ${log.conflicts_resolved}건` : ""}
                            {log.failed_count > 0 ? ` · 실패 ${log.failed_count}건` : ""}
                          </Typography>
                        </Stack>
                        <Typography variant="caption" color="text.secondary">
                          {formatDateTime(log.created_at)}
                        </Typography>
                      </div>
                    ))
                  )}
                </div>
              )}
            </section>
          )}
            </>
          )}
        </>
      )}
    </div>
  );
}
