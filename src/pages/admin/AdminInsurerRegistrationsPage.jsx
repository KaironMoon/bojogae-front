import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import FaxOutlinedIcon from "@mui/icons-material/FaxOutlined";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import StopCircleOutlinedIcon from "@mui/icons-material/StopCircleOutlined";
import SyncOutlinedIcon from "@mui/icons-material/SyncOutlined";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  Link,
  MenuItem,
  Pagination,
  Paper,
  Stack,
  Step,
  StepLabel,
  Stepper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";

import { useAuth } from "@/auth/AuthContext";
import { ADMIN_PERMISSIONS, hasAdminPermission } from "@/auth/admin-permissions";
import { planName } from "@/constants/plans";
import InsurerLogoBadge from "@/pages/insurer-automation/InsurerLogoBadge";
import { customerError, signalIdentityChange, startImpersonation } from "@/services/customer-service";
import {
  ACTIVE_JOB_STATUSES,
  ADMIN_ERROR_CODE_OPTIONS,
  ADMIN_JOB_STATUS_META,
  FAX_STATUS_META,
  INSURER_DIRECTORY_ID_MAP,
  INSURER_JOBS_CHANGED_EVENT,
  LOGIN_CHECK_META,
  adminInsurerAutomationApi,
  extractAutomationError,
  insurerAutomationApi,
  notifyInsurerJobsChanged,
} from "@/services/insurer-automation-service";
import { getInsurers } from "@/services/insurer-service";
import CustomerDetailDialog from "./CustomerDetailDialog";
import GrantFreePointsDialog, { createPointRequestKey } from "./GrantFreePointsDialog";
import ManualSubscriptionDialog from "./ManualSubscriptionDialog";
import {
  AdminEmptyState,
  AdminFilterBar,
  AdminPageContainer,
  AdminPageHeader,
  AdminStatCard,
  AdminStatGrid,
  AdminTableCard,
} from "./components/AdminPageShell";

const STATUS_OPTIONS = [
  { value: "", label: "전체 상태" },
  { value: "ACTIVE", label: "진행중 전체 (대기·실행·OTP·팩스)" },
  { value: "WAITING_OTP", label: "SMS 인증 대기" },
  { value: "RUNNING", label: "자동화 진행중" },
  { value: "FAX_PENDING", label: "팩스 발송중" },
  { value: "FAX_SENT", label: "동의 반영 확인중" },
  { value: "QUEUED", label: "대기열 등록" },
  { value: "CLAIMED", label: "워커 할당" },
  { value: "COMPLETED", label: "등록 완료" },
  { value: "FAILED", label: "실패" },
];

const PIPELINE_STEPS = [
  "대기열 등록",
  "포털 로그인·SMS",
  "동의서 팩스",
  "동의 반영 확인",
  "고객 등록 완료",
];

const EMPTY_SUMMARY = {
  total_jobs: 0,
  today_jobs: 0,
  active_count: 0,
  waiting_otp_count: 0,
  completed_count: 0,
  failed_count: 0,
  consumed_kkomak: 0,
  reserved_kkomak: 0,
  refunded_kkomak: 0,
  consumed_count: 0,
  refunded_count: 0,
};

function formatKst(value) {
  return value ? new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false }) : "-";
}

function shortId(id) {
  return id ? String(id).slice(0, 8) : "-";
}

function getPipelineStepIndex(job) {
  if (!job) return 0;
  if (job.status === "QUEUED") return 0;
  if (job.status === "CLAIMED" || job.status === "WAITING_OTP") return 1;
  if (job.status === "FAX_PENDING") return 2;
  if (job.status === "FAX_SENT") return 3;
  if (job.status === "RUNNING") {
    if (job.fax_status?.status === "SUCCESS") return 4;
    if (job.consent_fax_job_id) return 2;
    return 1;
  }
  if (job.status === "COMPLETED") return 5;
  if (job.status === "FAILED") {
    if (job.error_code === "FAX_CONSENT_TIMEOUT") return 3;
    if (job.consent_fax_job_id) return 2;
    return 1;
  }
  return 0;
}

/* eslint-disable react/prop-types */
function JobStatusChip({ status, errorCode }) {
  if (status === "FAILED" && errorCode === "CANCELLED_BY_USER") {
    return <Chip size="small" label="사용자 취소" color="default" sx={{ fontWeight: 750 }} />;
  }
  if (status === "FAILED" && errorCode === "TERMINATED_BY_ADMIN") {
    return <Chip size="small" label="강제 종료" color="warning" sx={{ fontWeight: 750 }} />;
  }
  const meta = ADMIN_JOB_STATUS_META[status] || { label: status || "미확인", color: "default" };
  return <Chip size="small" label={meta.label} color={meta.color} sx={{ fontWeight: 750 }} />;
}

function isJobActive(job) {
  return Boolean(job && ACTIVE_JOB_STATUSES.has(job.status));
}

function getErrorCodeChipColor(errorCode) {
  if (errorCode === "CANCELLED_BY_USER") return "default";
  if (errorCode === "TERMINATED_BY_ADMIN") return "warning";
  return "error";
}

function OwnerLinks({ item, onSelectUser }) {
  const primaryName =
    item.user_name && item.user_nickname && item.user_name !== item.user_nickname
      ? `${item.user_name} (${item.user_nickname})`
      : item.user_name || item.user_nickname || item.user_display_name;
  const linkProps = {
    component: "button",
    type: "button",
    underline: "hover",
    color: "primary",
    onClick: (event) => {
      event.stopPropagation();
      onSelectUser(item);
    },
    sx: { font: "inherit", fontWeight: 700, verticalAlign: "baseline" },
  };
  return (
    <>
      {primaryName && (
        <>
          <Link {...linkProps}>{primaryName}</Link>
          {" · "}
        </>
      )}
      <Link {...linkProps}>ID {item.user_id}</Link>
      {item.user_email ? ` · ${item.user_email}` : ""}
    </>
  );
}
/* eslint-enable react/prop-types */

export default function AdminInsurerRegistrationsPage() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const { user: authUser, clearIdentity } = useAuth();
  const canViewBilling = hasAdminPermission(authUser, ADMIN_PERMISSIONS.BILLING);

  const [result, setResult] = useState({
    items: [],
    page: 1,
    total_pages: 0,
    total: 0,
    summary: EMPTY_SUMMARY,
  });
  const [insurers, setInsurers] = useState([]);
  const [directoryItems, setDirectoryItems] = useState([]);

  const [status, setStatus] = useState("");
  const [insurerCode, setInsurerCode] = useState("");
  const [errorCode, setErrorCode] = useState("");
  const [draftQuery, setDraftQuery] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [terminateTarget, setTerminateTarget] = useState(null);
  const [terminateReason, setTerminateReason] = useState("");
  const [terminating, setTerminating] = useState(false);
  const [terminateError, setTerminateError] = useState("");

  const pageRef = useRef(result.page);
  pageRef.current = result.page;
  const detailJobIdRef = useRef(detail?.job_id || "");
  detailJobIdRef.current = detail?.job_id || "";
  const suppressNextChangedEventRef = useRef(false);

  const [customerTarget, setCustomerTarget] = useState(null);
  const [customerRefreshKey, setCustomerRefreshKey] = useState(0);
  const [customerActionMessage, setCustomerActionMessage] = useState("");
  const [customerActionError, setCustomerActionError] = useState("");
  const [customerWorking, setCustomerWorking] = useState(false);
  const [grantTarget, setGrantTarget] = useState(null);
  const [manualTarget, setManualTarget] = useState(null);

  useEffect(() => {
    Promise.all([
      insurerAutomationApi.listInsurers().catch(() => []),
      getInsurers("").catch(() => ({ items: [] })),
    ]).then(([catalogRes, dirRes]) => {
      setInsurers(Array.isArray(catalogRes) ? catalogRes : []);
      setDirectoryItems(dirRes?.items || []);
    });
  }, []);

  const directoryByCode = useMemo(() => {
    const byId = {};
    for (const item of directoryItems) {
      if (item?.id) byId[item.id] = item;
    }
    const map = {};
    for (const [code, dirId] of Object.entries(INSURER_DIRECTORY_ID_MAP)) {
      if (byId[dirId]) map[code] = byId[dirId];
    }
    return map;
  }, [directoryItems]);

  const load = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError("");
      try {
        const data = await adminInsurerAutomationApi.listJobs({
          page,
          page_size: 20,
          status: status || undefined,
          insurer_code: insurerCode || undefined,
          error_code: errorCode || undefined,
          q: query || undefined,
        });
        setResult({
          items: data.items || [],
          page: data.page || 1,
          total_pages: data.total_pages || 0,
          total: data.total || 0,
          summary: { ...EMPTY_SUMMARY, ...(data.summary || {}) },
        });
      } catch (err) {
        setError(extractAutomationError(err, "고객등록 자동화 상세 이력을 불러오지 못했습니다."));
      } finally {
        setLoading(false);
      }
    },
    [status, insurerCode, errorCode, query],
  );

  useEffect(() => {
    load(1);
  }, [load]);

  useEffect(() => {
    const handleJobsChanged = () => {
      if (suppressNextChangedEventRef.current) {
        suppressNextChangedEventRef.current = false;
        return;
      }
      load(pageRef.current || 1);
      if (detailJobIdRef.current) {
        adminInsurerAutomationApi
          .getJobDetail(detailJobIdRef.current)
          .then(setDetail)
          .catch(() => {});
      }
    };
    window.addEventListener(INSURER_JOBS_CHANGED_EVENT, handleJobsChanged);
    return () => window.removeEventListener(INSURER_JOBS_CHANGED_EVENT, handleJobsChanged);
  }, [load]);

  const handleSearch = (event) => {
    event.preventDefault();
    const nextQuery = draftQuery.trim();
    if (nextQuery === query) load(1);
    else setQuery(nextQuery);
  };

  const openDetail = async (jobId) => {
    setDetailLoading(true);
    setError("");
    try {
      setDetail(await adminInsurerAutomationApi.getJobDetail(jobId));
    } catch (err) {
      setError(extractAutomationError(err, "자동화 작업 상세 정보를 불러오지 못했습니다."));
    } finally {
      setDetailLoading(false);
    }
  };

  const openTerminateDialog = (job) => {
    if (!isJobActive(job)) return;
    setTerminateError("");
    setTerminateReason("");
    setTerminateTarget(job);
  };

  const handleConfirmTerminate = async () => {
    if (!terminateTarget || terminating) return;
    setTerminating(true);
    setTerminateError("");
    setError("");
    try {
      const updated = await adminInsurerAutomationApi.forceTerminateJob(terminateTarget.job_id, {
        reason: terminateReason.trim(),
      });
      if (detailJobIdRef.current === updated.job_id) {
        setDetail(updated);
      }
      const refundNote =
        updated.refunded_points > 0
          ? ` (${updated.refunded_points.toLocaleString()}꼬막 즉시 반환)`
          : "";
      setNotice(
        `#${shortId(updated.job_id)} ${updated.customer_name} (${updated.insurer_name}) 작업을 강제 종료했습니다.${refundNote}`,
      );
      setTerminateTarget(null);
      setTerminateReason("");
      const nextPage =
        result.items.length === 1 && (pageRef.current || 1) > 1
          ? (pageRef.current || 1) - 1
          : pageRef.current || 1;
      suppressNextChangedEventRef.current = true;
      notifyInsurerJobsChanged();
      await load(nextPage);
    } catch (err) {
      setTerminateError(extractAutomationError(err, "작업 강제 종료에 실패했습니다."));
    } finally {
      setTerminating(false);
    }
  };

  const openCustomerDetail = (item) => {
    if (!item?.user_id) return;
    setCustomerActionMessage("");
    setCustomerActionError("");
    setCustomerTarget({
      id: item.user_id,
      name: item.user_name,
      nickname: item.user_nickname,
      display_name: item.user_display_name,
      email: item.user_email,
    });
  };

  const impersonate = async (member) => {
    setCustomerWorking(true);
    setCustomerActionError("");
    try {
      await startImpersonation(member.id);
      clearIdentity();
      signalIdentityChange();
      window.location.assign("/home");
    } catch (err) {
      setCustomerActionError(customerError(err));
    } finally {
      setCustomerWorking(false);
    }
  };

  const summary = result.summary || EMPTY_SUMMARY;

  return (
    <AdminPageContainer maxWidth={1440}>
      <AdminPageHeader
        icon={SmartToyOutlinedIcon}
        badge={`총 ${(summary.total_jobs || 0).toLocaleString()}건`}
        title="고객등록 자동화 상세 이력"
        description="보험사별 고객등록 자동화 작업의 전체 단계, 포털 원문 로그·오류 코드, SMS 인증 이력, 팩스 연동 상태 및 워커 실행 내역을 운영자 전용으로 조회합니다."
        actions={
          <Button
            variant="outlined"
            size="small"
            startIcon={<RefreshRoundedIcon />}
            onClick={() => load(result.page)}
          >
            새로고침
          </Button>
        }
      />

      <AdminStatGrid>
        <AdminStatCard
          label="전체 자동화 신청"
          value={`${summary.total_jobs.toLocaleString()}건`}
          subtext={`오늘 +${summary.today_jobs.toLocaleString()}건`}
          icon={SmartToyOutlinedIcon}
          color="#0F172A"
          bg="#F1F5F9"
          active={status === ""}
          onClick={() => setStatus("")}
        />
        <AdminStatCard
          label="진행중 · OTP 대기"
          value={`${summary.active_count.toLocaleString()}건`}
          subtext={`OTP 대기 ${summary.waiting_otp_count.toLocaleString()}건`}
          icon={SyncOutlinedIcon}
          color="#2563EB"
          bg="#EFF6FF"
          active={status === "ACTIVE"}
          onClick={() => setStatus(status === "ACTIVE" ? "" : "ACTIVE")}
        />
        <AdminStatCard
          label="등록 완료"
          value={`${summary.completed_count.toLocaleString()}건`}
          subtext={`확정 차감 ${(summary.consumed_kkomak || 0).toLocaleString()}꼬막`}
          icon={CheckCircleOutlineRoundedIcon}
          color="#087A43"
          bg="#ECFDF5"
          active={status === "COMPLETED"}
          onClick={() => setStatus(status === "COMPLETED" ? "" : "COMPLETED")}
        />
        <AdminStatCard
          label="실패 · 점검 필요"
          value={`${summary.failed_count.toLocaleString()}건`}
          subtext={`즉시 환불 ${(summary.refunded_kkomak || 0).toLocaleString()}꼬막`}
          icon={ErrorOutlineRoundedIcon}
          color="#DC2626"
          bg="#FEF2F2"
          active={status === "FAILED"}
          onClick={() => setStatus(status === "FAILED" ? "" : "FAILED")}
        />
      </AdminStatGrid>

      {notice && (
        <Alert severity="success" onClose={() => setNotice("")} sx={{ mb: 2, borderRadius: 2.5 }}>
          {notice}
        </Alert>
      )}

      {error && (
        <Alert severity="error" onClose={() => setError("")} sx={{ mb: 2, borderRadius: 2.5 }}>
          {error}
        </Alert>
      )}

      <AdminFilterBar>
        <Stack
          component="form"
          onSubmit={handleSearch}
          direction={{ xs: "column", md: "row" }}
          gap={1.25}
          alignItems={{ xs: "stretch", md: "center" }}
        >
          <TextField
            select
            size="small"
            label="작업 상태"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            sx={{ minWidth: { xs: "100%", md: 185 } }}
          >
            {STATUS_OPTIONS.map((opt) => (
              <MenuItem key={opt.value || "ALL"} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="보험사"
            value={insurerCode}
            onChange={(e) => setInsurerCode(e.target.value)}
            sx={{ minWidth: { xs: "100%", md: 155 } }}
          >
            <MenuItem value="">전체 보험사</MenuItem>
            {insurers.map((ins) => (
              <MenuItem key={ins.code} value={ins.code}>
                {ins.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="오류 코드"
            value={errorCode}
            onChange={(e) => setErrorCode(e.target.value)}
            sx={{ minWidth: { xs: "100%", md: 210 } }}
          >
            {ADMIN_ERROR_CODE_OPTIONS.map((opt) => (
              <MenuItem key={opt.value || "ALL"} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            size="small"
            label="검색"
            placeholder="Job ID, 고객명, 설계사 ID·이름·이메일, 포털ID, 워커ID, 오류원문"
            value={draftQuery}
            inputProps={{ maxLength: 100 }}
            onChange={(e) => setDraftQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon fontSize="small" />
                </InputAdornment>
              ),
            }}
            fullWidth
          />
          <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
            <Button type="submit" variant="contained" size="small" sx={{ minHeight: 40, px: 2.5 }}>
              조회
            </Button>
            {(query || status || insurerCode || errorCode) && (
              <Button
                size="small"
                variant="outlined"
                sx={{ minHeight: 40 }}
                onClick={() => {
                  setDraftQuery("");
                  setQuery("");
                  setStatus("");
                  setInsurerCode("");
                  setErrorCode("");
                }}
              >
                초기화
              </Button>
            )}
          </Stack>
        </Stack>
      </AdminFilterBar>

      {loading ? (
        <Box sx={{ py: 10, display: "grid", placeItems: "center" }}>
          <CircularProgress />
        </Box>
      ) : !result.items.length ? (
        <AdminEmptyState
          icon={SmartToyOutlinedIcon}
          title={
            query || status || insurerCode || errorCode
              ? "검색 조건에 맞는 고객등록 자동화 이력이 없습니다."
              : "등록된 고객등록 자동화 이력이 없습니다."
          }
          description="검색어나 상태·보험사·오류 코드 필터를 확인해 주세요."
        />
      ) : (
        <>
          <Stack spacing={1.25} sx={{ display: { xs: "flex", md: "none" } }}>
            {result.items.map((item) => {
              const faxMeta = item.fax_status
                ? FAX_STATUS_META[item.fax_status.status] || {
                    label: item.fax_status.status,
                    color: "default",
                  }
                : null;
              return (
                <Paper key={item.job_id} variant="outlined" sx={{ p: 1.75, borderRadius: 3 }}>
                  <Stack spacing={1}>
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <InsurerLogoBadge
                          logo={directoryByCode[item.insurer_code]?.logo}
                          code={item.insurer_code}
                          name={item.insurer_name}
                          size="sm"
                        />
                        <Box>
                          <Typography variant="subtitle2" fontWeight={850}>
                            {item.customer_name} ({item.customer_rrn_masked})
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {item.insurer_name} · #{shortId(item.job_id)}
                          </Typography>
                        </Box>
                      </Stack>
                      <JobStatusChip status={item.status} errorCode={item.error_code} />
                    </Stack>

                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                      {item.error_code && (
                        <Chip
                          size="small"
                          color={getErrorCodeChipColor(item.error_code)}
                          variant="outlined"
                          label={item.error_code}
                        />
                      )}
                      {item.outcome && (
                        <Chip size="small" variant="outlined" label={`결과: ${item.outcome}`} />
                      )}
                      {faxMeta && (
                        <Chip
                          size="small"
                          icon={<FaxOutlinedIcon />}
                          color={faxMeta.color}
                          label={`팩스 ${faxMeta.label}`}
                        />
                      )}
                      {item.retry_of_job_id && (
                        <Chip size="small" variant="outlined" label={`재신청 <- ${shortId(item.retry_of_job_id)}`} />
                      )}
                      {item.point_cost > 0 && (
                        <Chip
                          size="small"
                          variant="outlined"
                          color={
                            item.point_status === "REFUNDED"
                              ? "info"
                              : item.point_status === "RESERVED"
                                ? "warning"
                                : "success"
                          }
                          label={
                            item.point_status === "REFUNDED"
                              ? `${item.point_cost}꼬막 환불`
                              : item.point_status === "RESERVED"
                                ? `${item.point_cost}꼬막 예약`
                                : `${item.point_cost}꼬막 차감`
                          }
                        />
                      )}
                    </Stack>

                    <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                      <OwnerLinks item={item} onSelectUser={openCustomerDetail} />
                      {item.agent_id ? ` · 계정 ${item.agent_id}` : ""}
                    </Typography>

                    <Typography variant="caption" color="text.secondary">
                      신청 {formatKst(item.created_at)}
                      {item.completed_at ? ` · 완료 ${formatKst(item.completed_at)}` : ""}
                      {item.duration_seconds > 0 ? ` · ${item.duration_seconds}초` : ""}
                      {item.worker_id ? ` · 워커 ${item.worker_id}` : ""}
                    </Typography>

                    {item.raw_message && (
                      <Typography
                        variant="caption"
                        color={item.status === "FAILED" ? "error" : "text.secondary"}
                        sx={{ overflowWrap: "anywhere" }}
                      >
                        원문: {item.raw_message}
                      </Typography>
                    )}

                    <Stack
                      direction="row"
                      justifyContent="flex-end"
                      spacing={1}
                      sx={{ pt: 0.5, borderTop: "1px solid #F1F5F9" }}
                    >
                      {isJobActive(item) && (
                        <Button
                          size="small"
                          variant="outlined"
                          color="error"
                          startIcon={<StopCircleOutlinedIcon />}
                          onClick={() => openTerminateDialog(item)}
                        >
                          강제 종료
                        </Button>
                      )}
                      <Button size="small" variant="outlined" onClick={() => openDetail(item.job_id)}>
                        상세 로그 보기
                      </Button>
                    </Stack>
                  </Stack>
                </Paper>
              );
            })}
          </Stack>

          <AdminTableCard sx={{ display: { xs: "none", md: "block" } }}>
            <Table size="small" aria-label="관리자 고객등록 자동화 상세 이력 목록">
              <TableHead>
                <TableRow>
                  <TableCell>고객 · 보험사 · 작업</TableCell>
                  <TableCell>설계사 · 포털 계정</TableCell>
                  <TableCell>상태 · 오류코드 · 팩스</TableCell>
                  <TableCell>원문 메시지 · 워커</TableCell>
                  <TableCell align="right">일시 · 소요</TableCell>
                  <TableCell align="right">관리</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {result.items.map((item) => {
                  const faxMeta = item.fax_status
                    ? FAX_STATUS_META[item.fax_status.status] || {
                        label: item.fax_status.status,
                        color: "default",
                      }
                    : null;
                  const acctMeta = item.account_login_check_state
                    ? LOGIN_CHECK_META[item.account_login_check_state] || null
                    : null;
                  return (
                    <TableRow
                      key={item.job_id}
                      hover
                      onClick={() => openDetail(item.job_id)}
                      sx={{ cursor: "pointer" }}
                    >
                      <TableCell sx={{ py: 1.5, minWidth: 210 }}>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <InsurerLogoBadge
                            logo={directoryByCode[item.insurer_code]?.logo}
                            code={item.insurer_code}
                            name={item.insurer_name}
                            size="sm"
                          />
                          <Box>
                            <Typography variant="body2" fontWeight={850}>
                              {item.customer_name}{" "}
                              <Typography component="span" variant="caption" color="text.secondary">
                                ({item.customer_rrn_masked})
                              </Typography>
                            </Typography>
                            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                              {item.insurer_name} · #{shortId(item.job_id)}
                              {item.retry_of_job_id ? ` · 재신청(${shortId(item.retry_of_job_id)})` : ""}
                            </Typography>
                          </Box>
                        </Stack>
                      </TableCell>

                      <TableCell sx={{ maxWidth: 240, overflowWrap: "anywhere" }}>
                        <Typography variant="body2" color="text.secondary">
                          <OwnerLinks item={item} onSelectUser={openCustomerDetail} />
                        </Typography>
                        <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mt: 0.25 }} flexWrap="wrap" useFlexGap>
                          {item.agent_id && (
                            <Typography variant="caption" color="text.secondary">
                              계정: {item.agent_id}
                            </Typography>
                          )}
                          {acctMeta && (
                            <Chip
                              size="small"
                              label={acctMeta.label}
                              color={acctMeta.color}
                              variant="outlined"
                              sx={{ height: 18, fontSize: "0.68rem" }}
                            />
                          )}
                        </Stack>
                      </TableCell>

                      <TableCell sx={{ minWidth: 170 }}>
                        <Stack spacing={0.5} alignItems="flex-start">
                          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                            <JobStatusChip status={item.status} errorCode={item.error_code} />
                            {item.outcome === "ALREADY_REGISTERED" && (
                              <Chip size="small" color="info" variant="outlined" label="기등록" />
                            )}
                          </Stack>
                          {item.error_code && (
                            <Chip
                              size="small"
                              color={getErrorCodeChipColor(item.error_code)}
                              variant="outlined"
                              label={item.error_code}
                              sx={{ height: 20, fontSize: "0.7rem" }}
                            />
                          )}
                          {faxMeta && (
                            <Chip
                              size="small"
                              icon={<FaxOutlinedIcon />}
                              color={faxMeta.color}
                              variant="outlined"
                              label={`팩스 ${faxMeta.label}${item.fax_status?.error_code ? ` (${item.fax_status.error_code})` : ""}`}
                              sx={{ height: 20, fontSize: "0.7rem" }}
                            />
                          )}
                          {item.point_cost > 0 && (
                            <Chip
                              size="small"
                              variant="outlined"
                              color={
                                item.point_status === "REFUNDED"
                                  ? "info"
                                  : item.point_status === "RESERVED"
                                    ? "warning"
                                    : "success"
                              }
                              label={
                                item.point_status === "REFUNDED"
                                  ? `${item.point_cost}꼬막 환불`
                                  : item.point_status === "RESERVED"
                                    ? `${item.point_cost}꼬막 예약`
                                    : `${item.point_cost}꼬막 차감`
                              }
                              sx={{ height: 20, fontSize: "0.7rem" }}
                            />
                          )}
                        </Stack>
                      </TableCell>

                      <TableCell sx={{ maxWidth: 320, overflowWrap: "anywhere" }}>
                        <Typography
                          variant="caption"
                          color={item.status === "FAILED" ? "error.main" : "text.primary"}
                          sx={{
                            display: "-webkit-box",
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: "vertical",
                            overflow: "hidden",
                            whiteSpace: "pre-line",
                          }}
                        >
                          {item.raw_message || "-"}
                        </Typography>
                        {item.worker_id && (
                          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.25 }}>
                            워커: {item.worker_id}
                          </Typography>
                        )}
                      </TableCell>

                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        <Typography variant="caption" color="text.secondary" display="block">
                          신청 {formatKst(item.created_at)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" display="block">
                          {item.completed_at ? `완료 ${formatKst(item.completed_at)}` : "-"}
                          {item.duration_seconds > 0 ? ` (${item.duration_seconds}초)` : ""}
                        </Typography>
                      </TableCell>

                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        <Stack direction="row" spacing={0.75} justifyContent="flex-end">
                          {isJobActive(item) && (
                            <Button
                              size="small"
                              variant="outlined"
                              color="error"
                              startIcon={<StopCircleOutlinedIcon />}
                              onClick={(e) => {
                                e.stopPropagation();
                                openTerminateDialog(item);
                              }}
                            >
                              강제 종료
                            </Button>
                          )}
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={(e) => {
                              e.stopPropagation();
                              openDetail(item.job_id);
                            }}
                          >
                            상세
                          </Button>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </AdminTableCard>

          {result.total_pages > 1 && (
            <Stack alignItems="center" sx={{ mt: 2.5 }}>
              <Pagination
                count={result.total_pages}
                page={result.page}
                color="primary"
                onChange={(_, value) => load(value)}
              />
            </Stack>
          )}
        </>
      )}

      {/* Detailed Job Modal */}
      <Dialog
        open={Boolean(detail) || detailLoading}
        onClose={() => {
          if (!detailLoading) setDetail(null);
        }}
        fullWidth
        maxWidth="md"
        fullScreen={isMobile}
      >
        <DialogTitle sx={{ fontWeight: 850, overflowWrap: "anywhere" }}>
          {detail
            ? `${detail.insurer_name} 고객등록 상세 · ${detail.customer_name} (${detail.customer_rrn_masked})`
            : "상세 로그 불러오는 중"}
        </DialogTitle>
        <DialogContent dividers>
          {detailLoading && !detail ? (
            <Box sx={{ py: 6, display: "grid", placeItems: "center" }}>
              <CircularProgress />
            </Box>
          ) : (
            detail && (
              <Stack spacing={2.25}>
                <Stepper activeStep={getPipelineStepIndex(detail)} alternativeLabel>
                  {PIPELINE_STEPS.map((label, idx) => (
                    <Step
                      key={label}
                      completed={detail.status === "COMPLETED" || idx < getPipelineStepIndex(detail)}
                    >
                      <StepLabel
                        error={detail.status === "FAILED" && idx === getPipelineStepIndex(detail)}
                      >
                        {label}
                      </StepLabel>
                    </Step>
                  ))}
                </Stepper>

                <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 2.5, bgcolor: "#F8FAFC" }}>
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                      gap: 1,
                    }}
                  >
                    <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                      <strong>Job ID:</strong> {detail.job_id}
                    </Typography>
                    <Typography variant="body2">
                      <strong>설계사:</strong> <OwnerLinks item={detail} onSelectUser={openCustomerDetail} />
                    </Typography>
                    <Typography variant="body2">
                      <strong>보험사 · 계정:</strong> {detail.insurer_name} ({detail.insurer_code}) /{" "}
                      {detail.agent_id || "-"}
                      {detail.account_login_check_state ? ` [${detail.account_login_check_state}]` : ""}
                    </Typography>
                    <Typography variant="body2">
                      <strong>상태 · 결과:</strong> {detail.status}
                      {detail.outcome ? ` · ${detail.outcome}` : ""}
                      {detail.error_code ? ` · ${detail.error_code}` : ""}
                    </Typography>
                    <Typography variant="body2">
                      <strong>워커 ID:</strong> {detail.worker_id || "-"}
                    </Typography>
                    <Typography variant="body2">
                      <strong>소요 시간:</strong> {detail.duration_seconds}초
                    </Typography>
                    <Typography variant="body2">
                      <strong>신청 일시:</strong> {formatKst(detail.created_at)}
                    </Typography>
                    <Typography variant="body2">
                      <strong>시작 / 완료:</strong> {formatKst(detail.started_at)} / {formatKst(detail.completed_at)}
                    </Typography>
                    <Typography variant="body2">
                      <strong>리스 만료:</strong> {formatKst(detail.lease_until)}
                    </Typography>
                    <Typography variant="body2">
                      <strong>동의서 옵션 · 서명:</strong>{" "}
                      {detail.require_fax_consent ? "팩스 동의 포함" : "팩스 생략"} ·{" "}
                      {detail.has_saved_signature ? "암호화 서명 보존중" : "폐기/없음"}
                    </Typography>
                    <Typography variant="body2">
                      <strong>꼬막 과금:</strong>{" "}
                      {detail.point_cost > 0
                        ? `${detail.point_cost}꼬막 (${
                            detail.point_status === "REFUNDED"
                              ? "즉시 환불"
                              : detail.point_status === "RESERVED"
                                ? "차감(진행중)"
                                : "확정 차감"
                          })`
                        : ["CLAIM_HISTORY_ONLY", "COVERAGE_ONLY"].includes(
                              String(detail.coverage_analysis_status || "").toUpperCase()
                            )
                          ? "과금 없음 (팩스 미발송 · 무료)"
                          : "과금 없음 (이전 이력)"}
                    </Typography>
                  </Box>
                </Paper>

                <Box>
                  <Typography variant="subtitle2" fontWeight={850} sx={{ mb: 1 }}>
                    포털·워커 원문 로그 vs 고객 노출 안내
                  </Typography>
                  <Stack spacing={1}>
                    <Alert
                      severity={detail.status === "FAILED" ? "error" : detail.status === "COMPLETED" ? "success" : "info"}
                      variant="outlined"
                    >
                      <Typography variant="caption" fontWeight={800} display="block" sx={{ mb: 0.25 }}>
                        [운영자용 원문 메시지]{detail.error_code ? ` error_code=${detail.error_code}` : ""}
                      </Typography>
                      <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                        {detail.raw_message || "(원문 메시지 없음)"}
                      </Typography>
                    </Alert>
                    <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: "#F8FAFC" }}>
                      <Typography variant="caption" fontWeight={800} color="text.secondary" display="block" sx={{ mb: 0.25 }}>
                        [고객 화면 노출 메시지]
                      </Typography>
                      <Typography variant="body2">{detail.customer_message || "-"}</Typography>
                    </Paper>
                  </Stack>
                </Box>

                {detail.consent_fax_job_id && (
                  <Box>
                    <Typography variant="subtitle2" fontWeight={850} sx={{ mb: 1 }}>
                      가입설계동의서 팩스 연동 정보
                    </Typography>
                    <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                      <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                        <strong>Fax Job ID:</strong> {detail.consent_fax_job_id}
                        {detail.fax_number_masked ? ` · 수신번호: ${detail.fax_number_masked}` : ""}
                      </Typography>
                      {detail.fax_status && (
                        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                          상태: {detail.fax_status.status}
                          {detail.fax_status.pages ? ` · ${detail.fax_status.pages}쪽` : ""}
                          {detail.fax_status.error_code ? ` · 오류코드: ${detail.fax_status.error_code}` : ""}
                          {detail.fax_status.receipt_available ? " · 회신 PDF 보유" : ""}
                          {` · 생성 ${formatKst(detail.fax_status.created_at)} · 완료 ${formatKst(detail.fax_status.completed_at)}`}
                        </Typography>
                      )}
                    </Paper>
                  </Box>
                )}

                <Box>
                  <Typography variant="subtitle2" fontWeight={850} sx={{ mb: 1 }}>
                    실시간 SMS 인증 요청 이력 ({(detail.otp_challenges || []).length}건)
                  </Typography>
                  {(detail.otp_challenges || []).length ? (
                    <Stack spacing={1}>
                      {detail.otp_challenges.map((ch) => (
                        <Paper key={ch.challenge_id} variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                          <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
                            <Typography variant="caption" fontWeight={700}>
                              #{shortId(ch.challenge_id)} · {ch.prompt}
                            </Typography>
                            <Chip size="small" label={ch.status} variant="outlined" />
                          </Stack>
                          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.25 }}>
                            생성 {formatKst(ch.created_at)} · 만료 {formatKst(ch.expires_at)}
                            {ch.submitted_at ? ` · 제출 ${formatKst(ch.submitted_at)}` : ""}
                          </Typography>
                        </Paper>
                      ))}
                    </Stack>
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      SMS 인증 요청 기록이 없습니다.
                    </Typography>
                  )}
                </Box>

                {(detail.retry_chain || []).length > 0 && (
                  <Box>
                    <Typography variant="subtitle2" fontWeight={850} sx={{ mb: 1 }}>
                      재신청 연결 작업 ({detail.retry_chain.length}건)
                    </Typography>
                    <Stack spacing={1}>
                      {detail.retry_chain.map((rel) => (
                        <Paper key={rel.job_id} variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                          <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
                            <Box>
                              <Typography variant="body2" fontWeight={700}>
                                {rel.relation === "PARENT" ? "이전 원본 작업" : "후속 재신청 작업"} · #{shortId(rel.job_id)}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {rel.status}
                                {rel.outcome ? ` · ${rel.outcome}` : ""}
                                {rel.error_code ? ` · ${rel.error_code}` : ""}
                                {` · 생성 ${formatKst(rel.created_at)}`}
                              </Typography>
                            </Box>
                            <Button size="small" variant="outlined" onClick={() => openDetail(rel.job_id)}>
                              해당 작업 보기
                            </Button>
                          </Stack>
                        </Paper>
                      ))}
                    </Stack>
                  </Box>
                )}
              </Stack>
            )
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, justifyContent: "space-between" }}>
          <Box>
            {isJobActive(detail) && (
              <Button
                variant="contained"
                color="error"
                startIcon={<StopCircleOutlinedIcon />}
                onClick={() => openTerminateDialog(detail)}
              >
                강제 종료
              </Button>
            )}
          </Box>
          <Button variant="outlined" onClick={() => setDetail(null)}>
            닫기
          </Button>
        </DialogActions>
      </Dialog>

      {/* Force Terminate Confirmation Modal */}
      <Dialog
        open={Boolean(terminateTarget)}
        onClose={() => {
          if (!terminating) setTerminateTarget(null);
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle sx={{ fontWeight: 850 }}>자동화 작업 강제 종료</DialogTitle>
        <DialogContent dividers>
          {terminateTarget && (
            <Stack spacing={2}>
              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: "#F8FAFC" }}>
                <Stack spacing={0.5}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                    <Typography variant="subtitle2" fontWeight={850}>
                      {terminateTarget.customer_name} ({terminateTarget.customer_rrn_masked})
                    </Typography>
                    <JobStatusChip
                      status={terminateTarget.status}
                      errorCode={terminateTarget.error_code}
                    />
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    {terminateTarget.insurer_name} · #{shortId(terminateTarget.job_id)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                    설계사: {terminateTarget.user_name || terminateTarget.user_display_name || `ID ${terminateTarget.user_id}`}
                    {terminateTarget.worker_id ? ` · 워커: ${terminateTarget.worker_id}` : ""}
                    {` · 신청: ${formatKst(terminateTarget.created_at)}`}
                  </Typography>
                  {terminateTarget.point_cost > 0 && (
                    <Typography variant="caption" color="text.secondary">
                      과금 상태: {terminateTarget.point_cost.toLocaleString()}꼬막 ({terminateTarget.point_status || "RESERVED"})
                    </Typography>
                  )}
                </Stack>
              </Paper>

              <Alert severity="warning" variant="outlined">
                <Typography variant="body2" sx={{ mb: 0.5 }}>
                  강제 종료 시 작업은 즉시 <strong>FAILED (TERMINATED_BY_ADMIN)</strong> 상태로 전환되며,
                  진행 중이던 OTP 인증 요청은 만료 처리되고 예약된 꼬막은 즉시 반환됩니다.
                  워커가 연결된 작업이라면 다음 하트비트·폴링 시 자동으로 브라우저 작업이 중단됩니다.
                </Typography>
                {["RUNNING", "FAX_PENDING", "FAX_SENT"].includes(terminateTarget.status) && (
                  <Typography variant="body2" fontWeight={700}>
                    포털·팩스 단계가 이미 시작되었으므로 결과가 UNKNOWN으로 기록되며, 설계사 재신청 시 보험사 포털 반영 여부 확인 체크가 요구됩니다.
                  </Typography>
                )}
              </Alert>

              {terminateError && <Alert severity="error">{terminateError}</Alert>}

              <TextField
                label="강제 종료 사유 (선택)"
                placeholder="예: 무한 대기 상태 해소 / 워커 무응답으로 강제 종료"
                value={terminateReason}
                onChange={(e) => setTerminateReason(e.target.value)}
                inputProps={{ maxLength: 250 }}
                multiline
                minRows={2}
                fullWidth
                disabled={terminating}
              />
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button
            variant="outlined"
            aria-busy={Boolean(terminating)} disabled={terminating}
            onClick={() => setTerminateTarget(null)}
          >
            취소
          </Button>
          <Button
            variant="contained"
            color="error"
            aria-busy={Boolean(terminating)} disabled={terminating}
            startIcon={terminating ? <CircularProgress size={16} color="inherit" /> : <StopCircleOutlinedIcon />}
            onClick={handleConfirmTerminate}
          >
            {terminating ? "강제 종료 처리 중..." : "강제 종료 실행"}
          </Button>
        </DialogActions>
      </Dialog>

      <CustomerDetailDialog
        customer={customerTarget}
        onClose={() => setCustomerTarget(null)}
        onImpersonate={impersonate}
        onGrantPoints={(targetUser) => {
          setCustomerActionMessage("");
          setCustomerActionError("");
          setGrantTarget(targetUser);
        }}
        onManualSubscription={
          canViewBilling
            ? (targetUser) => {
                setCustomerActionMessage("");
                setCustomerActionError("");
                setManualTarget({ user: targetUser, requestKey: createPointRequestKey() });
              }
            : undefined
        }
        refreshKey={customerRefreshKey}
        actionMessage={customerActionMessage}
        working={customerWorking}
        actionError={customerActionError}
      />
      {grantTarget && (
        <GrantFreePointsDialog
          member={grantTarget}
          onClose={() => setGrantTarget(null)}
          onDone={async ({ member, amount, action }) => {
            setGrantTarget(null);
            setCustomerActionMessage(
              `${member.name || member.display_name} 설계사에게 ${amount.toLocaleString()}꼬막을 ${action === "RECOVER" ? "회수" : "지급"}했습니다.`,
            );
            setCustomerRefreshKey((v) => v + 1);
          }}
        />
      )}
      {manualTarget && (
        <ManualSubscriptionDialog
          member={manualTarget.user}
          requestKey={manualTarget.requestKey}
          onClose={() => setManualTarget(null)}
          onDone={async (outcome) => {
            setManualTarget(null);
            setCustomerActionMessage(
              outcome.plan_code === "FREE"
                ? "수동 구독을 종료했습니다."
                : `${planName(outcome.plan_code)} 수동 구독을 적용했습니다.`,
            );
            setCustomerRefreshKey((v) => v + 1);
          }}
        />
      )}
    </AdminPageContainer>
  );
}
