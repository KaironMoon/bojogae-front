import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import AnalyticsOutlinedIcon from "@mui/icons-material/AnalyticsOutlined";
import AutorenewRoundedIcon from "@mui/icons-material/AutorenewRounded";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import FaxOutlinedIcon from "@mui/icons-material/FaxOutlined";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import TollOutlinedIcon from "@mui/icons-material/TollOutlined";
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
  FormControlLabel,
  InputAdornment,
  Link,
  MenuItem,
  Pagination,
  Paper,
  Stack,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";

import { useAuth } from "@/auth/AuthContext";
import { ADMIN_PERMISSIONS, hasAdminPermission } from "@/auth/admin-permissions";
import { planName } from "@/constants/plans";
import {
  downloadAdminFaxReceipt,
  getAdminFaxJobDetail,
  getAdminFaxJobs,
} from "@/services/admin-fax-service";
import {
  FAX_SOURCE_META,
  FAX_STATUS_FILTER_OPTIONS,
  UNIFIED_FAX_STATUS_META,
} from "@/services/admin-fax-utils";
import {
  claimError,
  downloadAdminClaimDeliveryPdf,
  downloadAdminClaimDocument,
} from "@/services/claim-service";
import { customerError, signalIdentityChange, startImpersonation } from "@/services/customer-service";
import CustomerDetailDialog from "./CustomerDetailDialog";
import FaxRefundReviewQueue from "./FaxRefundReviewQueue";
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

const EMPTY_SUMMARY = {
  total_count: 0,
  today_count: 0,
  claim_count: 0,
  consent_count: 0,
  success_count: 0,
  pending_count: 0,
  failed_count: 0,
  unknown_count: 0,
  issue_count: 0,
  success_rate_pct: 0,
  total_pages: 0,
  total_fax_points: 0,
  refunded_fax_points: 0,
  review_required_count: 0,
};

function formatKst(value) {
  return value ? new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false }) : "-";
}

function formatBytes(value) {
  if (!value) return "0 B";
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 / 1024).toFixed(2)} MB`;
}

function shortRefId(item) {
  if (!item?.source_ref_id) return "-";
  const raw = String(item.source_ref_id);
  if (item.source_type === "CLAIM") return `청구 #${raw}`;
  return `작업 #${raw.slice(0, 8)}`;
}

/* eslint-disable react/prop-types */
function FaxSourceChip({ sourceType }) {
  const meta = FAX_SOURCE_META[sourceType] || FAX_SOURCE_META.OTHER;
  return (
    <Chip
      size="small"
      variant="outlined"
      color={meta.color}
      label={meta.shortLabel}
      sx={{ height: 21, fontWeight: 750, fontSize: "0.72rem" }}
    />
  );
}

function FaxStatusChip({ status }) {
  const meta = UNIFIED_FAX_STATUS_META[status] || { label: status || "미확인", color: "default" };
  return <Chip size="small" label={meta.label} color={meta.color} sx={{ fontWeight: 750 }} />;
}

function OwnerLinks({ item, onSelectUser }) {
  if (!item?.user_id) {
    return <span>-</span>;
  }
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

export default function AdminFaxHistoryPage() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const { user: authUser, clearIdentity } = useAuth();
  const canViewBilling = hasAdminPermission(authUser, ADMIN_PERMISSIONS.BILLING);

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab") || "all";
  const allowedTabs = useMemo(
    () => (canViewBilling ? ["all", "claim", "consent", "refund"] : ["all", "claim", "consent"]),
    [canViewBilling]
  );
  const initialTab = allowedTabs.includes(rawTab) ? rawTab : "all";

  const [activeTab, setActiveTab] = useState(initialTab);
  const [status, setStatus] = useState(() => searchParams.get("status") || "");
  const [reviewOnly, setReviewOnly] = useState(() => searchParams.get("review_only") === "true");
  const [dateFrom, setDateFrom] = useState(() => searchParams.get("date_from") || "");
  const [dateTo, setDateTo] = useState(() => searchParams.get("date_to") || "");
  const [draftQuery, setDraftQuery] = useState(() => searchParams.get("q") || "");
  const [query, setQuery] = useState(() => searchParams.get("q") || "");
  const [autoRefresh, setAutoRefresh] = useState(false);

  const [result, setResult] = useState({
    items: [],
    page: 1,
    total_pages: 0,
    total: 0,
    summary: EMPTY_SUMMARY,
    fallback_mode: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState("");

  const [customerTarget, setCustomerTarget] = useState(null);
  const [customerRefreshKey, setCustomerRefreshKey] = useState(0);
  const [customerActionMessage, setCustomerActionMessage] = useState("");
  const [customerActionError, setCustomerActionError] = useState("");
  const [customerWorking, setCustomerWorking] = useState(false);
  const [grantTarget, setGrantTarget] = useState(null);
  const [manualTarget, setManualTarget] = useState(null);

  const pageRef = useRef(result.page);
  pageRef.current = result.page;

  const sourceTypeParam = useMemo(() => {
    if (activeTab === "claim") return "CLAIM";
    if (activeTab === "consent") return "CONSENT";
    return "ALL";
  }, [activeTab]);

  useEffect(() => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (activeTab && activeTab !== "all") next.set("tab", activeTab);
      else next.delete("tab");
      if (status) next.set("status", status);
      else next.delete("status");
      if (reviewOnly) next.set("review_only", "true");
      else next.delete("review_only");
      if (dateFrom) next.set("date_from", dateFrom);
      else next.delete("date_from");
      if (dateTo) next.set("date_to", dateTo);
      else next.delete("date_to");
      if (query) next.set("q", query);
      else next.delete("q");
      return next;
    }, { replace: true });
  }, [activeTab, status, reviewOnly, dateFrom, dateTo, query, setSearchParams]);

  const load = useCallback(
    async (page = 1) => {
      if (activeTab === "refund") return;
      setLoading(true);
      setError("");
      try {
        const data = await getAdminFaxJobs({
          page,
          page_size: 20,
          source_type: sourceTypeParam,
          status: status || undefined,
          review_only: reviewOnly || undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          q: query || undefined,
        });
        setResult({
          items: data.items || [],
          page: data.page || 1,
          total_pages: data.total_pages || 0,
          total: data.total || 0,
          summary: { ...EMPTY_SUMMARY, ...(data.summary || {}) },
          fallback_mode: Boolean(data.fallback_mode),
        });
      } catch (err) {
        setError(err?.response?.data?.detail || err?.message || "팩스 발송 이력을 불러오지 못했습니다.");
      } finally {
        setLoading(false);
      }
    },
    [activeTab, sourceTypeParam, status, reviewOnly, dateFrom, dateTo, query]
  );

  useEffect(() => {
    if (activeTab !== "refund") {
      load(1);
    }
  }, [activeTab, load]);

  useEffect(() => {
    if (!autoRefresh || activeTab === "refund") return undefined;
    const timer = window.setInterval(() => {
      load(pageRef.current || 1);
    }, 30000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, activeTab, load]);

  const handleSearch = (event) => {
    event.preventDefault();
    const nextQuery = draftQuery.trim();
    if (nextQuery === query) load(1);
    else setQuery(nextQuery);
  };

  const resetFilters = () => {
    setStatus("");
    setReviewOnly(false);
    setDateFrom("");
    setDateTo("");
    setDraftQuery("");
    setQuery("");
  };

  const openDetail = async (item) => {
    setDetailLoading(true);
    setError("");
    try {
      const detailData = await getAdminFaxJobDetail(item);
      setDetail(detailData);
    } catch (err) {
      setError(err?.response?.data?.detail || err?.message || "팩스 발송 상세 정보를 불러오지 못했습니다.");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDownloadClaimPdf = async (requestId) => {
    const key = `claim:${requestId}`;
    setDownloadingKey(key);
    setError("");
    try {
      await downloadAdminClaimDocument(requestId);
    } catch (err) {
      setError(await claimError(err));
    } finally {
      setDownloadingKey("");
    }
  };

  const handleDownloadDeliveryPdf = async (requestId, delivery) => {
    const key = `del:${requestId}:${delivery.id}`;
    setDownloadingKey(key);
    setError("");
    try {
      await downloadAdminClaimDeliveryPdf(requestId, delivery.id, delivery.insurer_name);
    } catch (err) {
      setError(await claimError(err));
    } finally {
      setDownloadingKey("");
    }
  };

  const handleDownloadFaxReceipt = async (faxJobId) => {
    const key = `receipt:${faxJobId}`;
    setDownloadingKey(key);
    setError("");
    try {
      await downloadAdminFaxReceipt(faxJobId);
    } catch (err) {
      setError(await claimError(err));
    } finally {
      setDownloadingKey("");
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

  const impersonate = async (user) => {
    setCustomerWorking(true);
    setCustomerActionError("");
    try {
      await startImpersonation(user.id);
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
  const hasFilters = Boolean(status || reviewOnly || dateFrom || dateTo || query);

  return (
    <AdminPageContainer maxWidth={1440}>
      <AdminPageHeader
        icon={FaxOutlinedIcon}
        badge={
          activeTab === "refund"
            ? "팩스 환불 검토"
            : `조회 ${(result.total || 0).toLocaleString()}건`
        }
        title="팩스 발송 모니터링"
        description="청구 서류 팩스와 보험사 고객등록 가입설계동의서 팩스 발송 이력, 성공률, 오류 코드 및 꼬막 정산 상태를 통합 모니터링합니다."
        actions={(
          <>
            {activeTab !== "refund" && (
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={autoRefresh}
                    onChange={(event) => setAutoRefresh(event.target.checked)}
                  />
                }
                label={
                  <Typography variant="caption" sx={{ fontWeight: 700, color: "text.secondary" }}>
                    30초 자동갱신
                  </Typography>
                }
                sx={{ mr: 0.5 }}
              />
            )}
            <Button
              size="small"
              variant="outlined"
              startIcon={<AnalyticsOutlinedIcon />}
              component={RouterLink}
              to="/admin/usage?tab=fax"
            >
              팩스 통계
            </Button>
            {canViewBilling && (
              <Button
                size="small"
                variant={summary.review_required_count > 0 && activeTab !== "refund" ? "contained" : "outlined"}
                color={summary.review_required_count > 0 ? "warning" : "primary"}
                onClick={() => setActiveTab("refund")}
              >
                {summary.review_required_count > 0
                  ? `환불 검토 (${summary.review_required_count}건)`
                  : "팩스 환불 검토"}
              </Button>
            )}
            {activeTab !== "refund" && (
              <Button
                size="small"
                variant="contained"
                startIcon={<RefreshRoundedIcon />}
                onClick={() => load(result.page)}
                aria-busy={loading} disabled={loading}
                sx={{ bgcolor: "#03C75A", "&:hover": { bgcolor: "#00A84B" } }}
              >
                새로고침
              </Button>
            )}
          </>
        )}
      />

      <Paper variant="outlined" sx={{ mb: 2.5, borderRadius: 2.5, overflow: "hidden" }}>
        <Tabs
          value={activeTab}
          onChange={(_event, next) => setActiveTab(next)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ px: 1.5 }}
        >
          <Tab value="all" label="전체 팩스" sx={{ fontWeight: 750 }} />
          <Tab value="claim" label="청구 서류 팩스" sx={{ fontWeight: 750 }} />
          <Tab value="consent" label="가입설계동의서 팩스" sx={{ fontWeight: 750 }} />
          {canViewBilling && (
            <Tab value="refund" label="꼬막 반환 검토" sx={{ fontWeight: 750 }} />
          )}
        </Tabs>
      </Paper>

      {activeTab === "refund" && canViewBilling ? (
        <FaxRefundReviewQueue />
      ) : (
        <>
          <AdminStatGrid columns={{ xs: "repeat(2, 1fr)", md: "repeat(3, 1fr)", lg: "repeat(5, 1fr)" }}>
            <AdminStatCard
              label="전체 팩스 발송"
              value={`${summary.total_count.toLocaleString()}건`}
              subtext={`오늘 +${summary.today_count.toLocaleString()} · 청구 ${summary.claim_count.toLocaleString()} · 동의서 ${summary.consent_count.toLocaleString()}`}
              icon={FaxOutlinedIcon}
              color="#0F172A"
              bg="#F1F5F9"
              active={!status && !reviewOnly}
              onClick={() => {
                setStatus("");
                setReviewOnly(false);
              }}
            />
            <AdminStatCard
              label="발송 성공"
              value={`${summary.success_count.toLocaleString()}건`}
              subtext={`성공률 ${summary.success_rate_pct}% · 총 ${summary.total_pages.toLocaleString()}쪽`}
              icon={CheckCircleOutlineRoundedIcon}
              color="#087A43"
              bg="#ECFDF5"
              active={status === "SUCCESS"}
              onClick={() => setStatus(status === "SUCCESS" ? "" : "SUCCESS")}
            />
            <AdminStatCard
              label="진행 중 (대기·전송)"
              value={`${summary.pending_count.toLocaleString()}건`}
              subtext="대기열 · 워커 할당 · 전송 중"
              icon={AutorenewRoundedIcon}
              color="#2563EB"
              bg="#EFF6FF"
              active={status === "ACTIVE"}
              onClick={() => setStatus(status === "ACTIVE" ? "" : "ACTIVE")}
            />
            <AdminStatCard
              label="실패 · 확인 필요"
              value={`${summary.issue_count.toLocaleString()}건`}
              subtext={`실패 ${summary.failed_count.toLocaleString()} · 미상 ${summary.unknown_count.toLocaleString()}`}
              icon={ErrorOutlineRoundedIcon}
              color="#DC2626"
              bg="#FEF2F2"
              active={status === "ISSUE" || status === "FAILED"}
              onClick={() => setStatus(status === "ISSUE" ? "" : "ISSUE")}
            />
            <AdminStatCard
              label="팩스 꼬막 · 환불 검토"
              value={`${summary.total_fax_points.toLocaleString()}꼬막`}
              subtext={`환불 검토 필요 ${summary.review_required_count.toLocaleString()}건`}
              icon={TollOutlinedIcon}
              color="#D97706"
              bg="#FFFBEB"
              active={reviewOnly}
              onClick={() => setReviewOnly((prev) => !prev)}
            />
          </AdminStatGrid>

          {result.fallback_mode && (
            <Alert severity="info" sx={{ mb: 2, borderRadius: 2.5 }}>
              전용 통합 팩스 조회 API가 아직 연결되지 않아, 최근 청구 서류·고객등록 자동화 이력을 조합한 호환 모드로 표시 중입니다.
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
              direction={{ xs: "column", lg: "row" }}
              gap={1.25}
              alignItems={{ xs: "stretch", lg: "center" }}
            >
              <TextField
                select
                size="small"
                label="발송 상태"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                sx={{ minWidth: { xs: "100%", lg: 190 } }}
              >
                {FAX_STATUS_FILTER_OPTIONS.map((option) => (
                  <MenuItem key={option.value || "ALL"} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                size="small"
                type="date"
                label="시작일"
                InputLabelProps={{ shrink: true }}
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
                sx={{ minWidth: { xs: "100%", lg: 150 } }}
              />

              <TextField
                size="small"
                type="date"
                label="종료일"
                InputLabelProps={{ shrink: true }}
                value={dateTo}
                onChange={(event) => setDateTo(event.target.value)}
                sx={{ minWidth: { xs: "100%", lg: 150 } }}
              />

              <TextField
                size="small"
                label="검색"
                placeholder="보험사명, 설계사 이름·이메일·ID, 오류코드, 워커, 참조번호"
                value={draftQuery}
                inputProps={{ maxLength: 100 }}
                onChange={(event) => setDraftQuery(event.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRoundedIcon fontSize="small" />
                    </InputAdornment>
                  ),
                }}
                fullWidth
              />

              <Stack direction="row" spacing={1} alignItems="center" sx={{ flexShrink: 0 }}>
                {reviewOnly && (
                  <Chip
                    label="환불검토 대상"
                    color="warning"
                    size="small"
                    onDelete={() => setReviewOnly(false)}
                  />
                )}
                <Button type="submit" variant="contained" size="small" sx={{ minHeight: 40, px: 2.5 }}>
                  조회
                </Button>
                {hasFilters && (
                  <Button
                    size="small"
                    variant="outlined"
                    sx={{ minHeight: 40 }}
                    onClick={resetFilters}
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
              icon={FaxOutlinedIcon}
              title={hasFilters ? "조건에 맞는 팩스 발송 이력이 없습니다." : "집계된 팩스 발송 이력이 없습니다."}
              description="검색어, 기간, 상태 필터를 조정한 뒤 다시 조회해 주세요."
            />
          ) : (
            <>
              {/* Mobile card list */}
              <Stack spacing={1.25} sx={{ display: { xs: "flex", md: "none" } }}>
                {result.items.map((item) => (
                  <Paper key={item.id} variant="outlined" sx={{ p: 1.75, borderRadius: 3 }}>
                    <Stack spacing={1}>
                      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                        <Stack spacing={0.5} sx={{ minWidth: 0, flex: 1 }}>
                          <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                            <FaxSourceChip sourceType={item.source_type} />
                            <Typography variant="caption" color="text.secondary">
                              {shortRefId(item)}
                            </Typography>
                          </Stack>
                          <Typography variant="subtitle2" fontWeight={850} sx={{ overflowWrap: "anywhere" }}>
                            {item.insurer_name}
                            {item.fax_number_masked ? ` · ${item.fax_number_masked}` : ""}
                          </Typography>
                        </Stack>
                        <FaxStatusChip status={item.status} />
                      </Stack>

                      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                        {item.pages > 0 && <Chip size="small" variant="outlined" label={`${item.pages}쪽`} />}
                        {item.error_code && (
                          <Chip size="small" color="error" variant="outlined" label={item.error_code} />
                        )}
                        {(item.point_cost > 0 || item.has_review_required) && (
                          <Chip
                            size="small"
                            variant="outlined"
                            color={item.has_review_required ? "warning" : "default"}
                            label={`${item.point_cost.toLocaleString()}꼬막${item.has_review_required ? " · 검토필요" : ""}`}
                          />
                        )}
                      </Stack>

                      <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                        <OwnerLinks item={item} onSelectUser={openCustomerDetail} />
                        {item.customer_name ? ` · 고객 ${item.customer_name}` : ""}
                      </Typography>

                      <Typography variant="caption" color="text.secondary">
                        요청 {formatKst(item.requested_at)}
                        {item.completed_at ? ` · 완료 ${formatKst(item.completed_at)}` : ""}
                        {item.worker_id ? ` · 워커 ${item.worker_id}` : ""}
                      </Typography>

                      {item.failure_reason && (
                        <Typography variant="caption" color="error" sx={{ overflowWrap: "anywhere" }}>
                          {item.failure_reason}
                        </Typography>
                      )}

                      <Stack direction="row" justifyContent="flex-end" sx={{ pt: 0.75, borderTop: "1px solid #F1F5F9" }}>
                        <Button size="small" variant="outlined" onClick={() => openDetail(item)}>
                          상세 보기
                        </Button>
                      </Stack>
                    </Stack>
                  </Paper>
                ))}
              </Stack>

              {/* Desktop table */}
              <AdminTableCard sx={{ display: { xs: "none", md: "block" } }}>
                <Table size="small" aria-label="관리자 팩스 발송 모니터링 목록">
                  <TableHead>
                    <TableRow>
                      <TableCell>유형 · 수신처</TableCell>
                      <TableCell>설계사</TableCell>
                      <TableCell>발송 상태 · 꼬막</TableCell>
                      <TableCell>페이지 · 워커 · 사유</TableCell>
                      <TableCell align="right">요청 · 완료 일시</TableCell>
                      <TableCell align="right">관리</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {result.items.map((item) => (
                      <TableRow
                        key={item.id}
                        hover
                        onClick={() => openDetail(item)}
                        sx={{ cursor: "pointer" }}
                      >
                        <TableCell sx={{ py: 1.5, maxWidth: 290 }}>
                          <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                            <FaxSourceChip sourceType={item.source_type} />
                            <Typography variant="body2" fontWeight={850} sx={{ overflowWrap: "anywhere" }}>
                              {item.insurer_name}
                            </Typography>
                          </Stack>
                          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25 }}>
                            {shortRefId(item)}
                            {item.fax_job_id ? ` · 팩스 #${String(item.fax_job_id).slice(0, 8)}` : ""}
                            {item.fax_number_masked ? ` · ${item.fax_number_masked}` : ""}
                          </Typography>
                        </TableCell>

                        <TableCell sx={{ maxWidth: 250, overflowWrap: "anywhere" }}>
                          <Typography variant="body2" color="text.secondary">
                            <OwnerLinks item={item} onSelectUser={openCustomerDetail} />
                          </Typography>
                          {item.customer_name && (
                            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25 }}>
                              고객: {item.customer_name}
                              {item.customer_rrn_masked ? ` (${item.customer_rrn_masked})` : ""}
                            </Typography>
                          )}
                        </TableCell>

                        <TableCell>
                          <Stack spacing={0.5} alignItems="flex-start">
                            <FaxStatusChip status={item.status} />
                            {item.error_code && (
                              <Chip
                                size="small"
                                color="error"
                                variant="outlined"
                                label={item.error_code}
                                sx={{ height: 20, fontSize: "0.7rem" }}
                              />
                            )}
                            {(item.point_cost > 0 || item.has_review_required || item.refunded_points > 0) && (
                              <Chip
                                size="small"
                                variant="outlined"
                                color={item.has_review_required ? "warning" : "default"}
                                label={
                                  item.refunded_points > 0
                                    ? `${item.point_cost.toLocaleString()}꼬막 (반환 ${item.refunded_points.toLocaleString()})`
                                    : `${item.point_cost.toLocaleString()}꼬막${item.has_review_required ? " · 환불검토" : ""}`
                                }
                                sx={{ height: 20, fontSize: "0.7rem" }}
                              />
                            )}
                          </Stack>
                        </TableCell>

                        <TableCell sx={{ maxWidth: 280, overflowWrap: "anywhere" }}>
                          <Typography variant="body2" fontWeight={700} sx={{ fontVariantNumeric: "tabular-nums" }}>
                            {item.pages > 0 ? `${item.pages}쪽` : "-"}
                            {item.pages_sent != null ? ` (확인 ${item.pages_sent}쪽)` : ""}
                            {item.worker_id ? ` · ${item.worker_id}` : ""}
                          </Typography>
                          {item.failure_reason && (
                            <Typography
                              variant="caption"
                              color="error"
                              sx={{
                                display: "-webkit-box",
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: "vertical",
                                overflow: "hidden",
                              }}
                            >
                              {item.failure_reason}
                            </Typography>
                          )}
                        </TableCell>

                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          <Typography variant="caption" color="text.secondary" display="block">
                            요청 {formatKst(item.requested_at)}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" display="block">
                            {item.completed_at ? `완료 ${formatKst(item.completed_at)}` : "-"}
                            {item.duration_seconds > 0 ? ` (${item.duration_seconds}초)` : ""}
                          </Typography>
                        </TableCell>

                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={(event) => {
                              event.stopPropagation();
                              openDetail(item);
                            }}
                          >
                            상세
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </AdminTableCard>

              {result.total_pages > 1 && (
                <Stack alignItems="center" sx={{ mt: 2.5 }}>
                  <Pagination
                    count={result.total_pages}
                    page={result.page}
                    color="primary"
                    onChange={(_event, value) => load(value)}
                  />
                </Stack>
              )}
            </>
          )}
        </>
      )}

      {/* Detailed Modal */}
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
            ? `${(FAX_SOURCE_META[detail.source_type] || FAX_SOURCE_META.OTHER).label} · ${detail.insurer_name}`
            : "팩스 발송 상세 불러오는 중"}
        </DialogTitle>
        <DialogContent dividers>
          {detailLoading && !detail ? (
            <Box sx={{ py: 6, display: "grid", placeItems: "center" }}>
              <CircularProgress />
            </Box>
          ) : (
            detail && (
              <Stack spacing={2}>
                <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 2.5, bgcolor: "#F8FAFC" }}>
                  <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1 }}>
                    <Typography variant="body2">
                      <strong>발송 유형:</strong> {(FAX_SOURCE_META[detail.source_type] || FAX_SOURCE_META.OTHER).label}
                    </Typography>
                    <Typography variant="body2">
                      <strong>발송 상태:</strong>{" "}
                      {(UNIFIED_FAX_STATUS_META[detail.status] || { label: detail.status }).label}
                      {detail.error_code ? ` (${detail.error_code})` : ""}
                    </Typography>
                    <Typography variant="body2">
                      <strong>수신 보험사:</strong> {detail.insurer_name}
                      {detail.insurer_code ? ` (${detail.insurer_code})` : ""}
                    </Typography>
                    <Typography variant="body2">
                      <strong>수신 팩스번호:</strong> {detail.fax_number_masked || "비공개"}
                    </Typography>
                    <Typography variant="body2">
                      <strong>설계사:</strong> <OwnerLinks item={detail} onSelectUser={openCustomerDetail} />
                    </Typography>
                    <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                      <strong>참조 · 팩스 ID:</strong> {shortRefId(detail)}
                      {detail.fax_job_id ? ` · Fax #${detail.fax_job_id}` : ""}
                    </Typography>
                    <Typography variant="body2">
                      <strong>페이지:</strong>{" "}
                      {detail.pages > 0 ? `${detail.pages}쪽` : "-"}
                      {detail.pages_sent != null ? ` (수신 확인 ${detail.pages_sent}쪽)` : ""}
                    </Typography>
                    <Typography variant="body2">
                      <strong>꼬막 정산:</strong>{" "}
                      {detail.point_cost > 0
                        ? `차감 ${detail.point_cost.toLocaleString()}꼬막 · 반환 ${(detail.refunded_points || 0).toLocaleString()}꼬막`
                        : "차감 없음"}
                    </Typography>
                    <Typography variant="body2">
                      <strong>요청 일시:</strong> {formatKst(detail.requested_at)}
                    </Typography>
                    <Typography variant="body2">
                      <strong>완료 · 워커:</strong> {formatKst(detail.completed_at)}
                      {detail.worker_id ? ` · ${detail.worker_id}` : ""}
                    </Typography>
                  </Box>
                </Paper>

                {(detail.error_code || detail.failure_reason) && (
                  <Alert severity="error">
                    {detail.error_code && (
                      <Typography variant="caption" sx={{ fontWeight: 800, display: "block" }}>
                        오류 코드: {detail.error_code}
                      </Typography>
                    )}
                    <Typography variant="body2">{detail.failure_reason || "팩스 발송 실패"}</Typography>
                  </Alert>
                )}

                {detail.source_type === "CLAIM" && (detail.deliveries || []).length > 0 && (
                  <Box>
                    <Typography variant="subtitle2" fontWeight={850} sx={{ mb: 1 }}>
                      보험사별 청구서 발송 내역 ({detail.deliveries.length}곳)
                    </Typography>
                    <Stack spacing={1}>
                      {detail.deliveries.map((delivery) => (
                        <Paper key={delivery.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap">
                            <Typography variant="body2" fontWeight={750}>
                              {delivery.insurer_name} ({delivery.insurer_id}) · {delivery.pages}쪽
                            </Typography>
                            <Stack direction="row" spacing={1} alignItems="center">
                              <FaxStatusChip status={delivery.status} />
                              <Button
                                size="small"
                                variant="outlined"
                                startIcon={
                                  downloadingKey === `del:${detail.source_ref_id}:${delivery.id}` ? (
                                    <CircularProgress size={14} />
                                  ) : (
                                    <DownloadRoundedIcon />
                                  )
                                }
                                data-disabled-reason="파일을 준비하고 있습니다. 완료 후 다시 시도해 주세요." disabled={Boolean(downloadingKey)}
                                onClick={() => handleDownloadDeliveryPdf(detail.source_ref_id, delivery)}
                              >
                                전송용 PDF
                              </Button>
                            </Stack>
                          </Stack>
                        </Paper>
                      ))}
                    </Stack>
                  </Box>
                )}

                {detail.source_type === "CLAIM" && Array.isArray(detail.attempts) && (
                  <Box>
                    <Typography variant="subtitle2" fontWeight={850} sx={{ mb: 1 }}>
                      팩스 발송 시도 이력 ({detail.attempts.length}건)
                    </Typography>
                    {detail.attempts.length > 0 ? (
                      <Stack spacing={1}>
                        {detail.attempts.map((attempt) => (
                          <Paper key={attempt.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                            <Stack spacing={0.5}>
                              <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap">
                                <Typography variant="body2" fontWeight={800}>
                                  시도 #{attempt.id} · {attempt.insurer_name}
                                  {attempt.pages ? ` · ${attempt.pages}쪽` : ""}
                                </Typography>
                                <FaxStatusChip status={attempt.status} />
                              </Stack>
                              <Typography variant="caption" color="text.secondary">
                                요청 {formatKst(attempt.requested_at)} · 완료 {formatKst(attempt.completed_at)}
                                {attempt.worker_id ? ` · 워커 ${attempt.worker_id}` : ""}
                                {attempt.document_bytes ? ` · 흑백PDF ${formatBytes(attempt.document_bytes)}` : ""}
                                {attempt.receipt_available ? " · 회신 보유" : ""}
                              </Typography>
                              {(attempt.error_code || attempt.failure_reason) && (
                                <Typography variant="caption" color="error">
                                  {attempt.error_code ? `[${attempt.error_code}] ` : ""}
                                  {attempt.failure_reason || "발송 실패"}
                                </Typography>
                              )}
                            </Stack>
                          </Paper>
                        ))}
                      </Stack>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        세부 발송 시도 기록이 없습니다.
                      </Typography>
                    )}
                  </Box>
                )}

                {detail.source_type === "CONSENT" && (
                  <Box>
                    <Typography variant="subtitle2" fontWeight={850} sx={{ mb: 1 }}>
                      고객등록 자동화 연동 정보
                    </Typography>
                    <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: "#F8FAFC" }}>
                      <Stack spacing={0.75}>
                        <Typography variant="body2">
                          <strong>대상 고객:</strong> {detail.customer_name || "-"}
                          {detail.customer_rrn_masked ? ` (${detail.customer_rrn_masked})` : ""}
                        </Typography>
                        {detail.raw_message && (
                          <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                            <strong>워커 원문:</strong> {detail.raw_message}
                          </Typography>
                        )}
                        <Box>
                          <Button
                            size="small"
                            variant="outlined"
                            endIcon={<OpenInNewRoundedIcon />}
                            component={RouterLink}
                            to="/admin/insurer-registrations"
                          >
                            고객등록 자동화 이력에서 보기
                          </Button>
                        </Box>
                      </Stack>
                    </Paper>
                  </Box>
                )}
              </Stack>
            )
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          {detail?.receipt_available && !detail?.fallback_mode && detail?.fax_job_id && (
            <Button
              variant="outlined"
              startIcon={
                downloadingKey === `receipt:${detail.fax_job_id}` ? (
                  <CircularProgress size={14} />
                ) : (
                  <DownloadRoundedIcon />
                )
              }
              data-disabled-reason="파일을 준비하고 있습니다. 완료 후 다시 시도해 주세요." disabled={Boolean(downloadingKey)}
              onClick={() => handleDownloadFaxReceipt(detail.fax_job_id)}
            >
              회신 PDF 다운로드
            </Button>
          )}
          {detail?.source_type === "CLAIM" && detail?.source_ref_id && (detail.deliveries || []).length > 0 && (
            <Button
              variant="contained"
              startIcon={
                downloadingKey === `claim:${detail.source_ref_id}` ? (
                  <CircularProgress size={14} color="inherit" />
                ) : (
                  <DownloadRoundedIcon />
                )
              }
              data-disabled-reason="파일을 준비하고 있습니다. 완료 후 다시 시도해 주세요." disabled={Boolean(downloadingKey)}
              onClick={() => handleDownloadClaimPdf(detail.source_ref_id)}
            >
              전체 전송용 PDF
            </Button>
          )}
          <Button variant="outlined" onClick={() => setDetail(null)}>
            닫기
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
              `${member.name || member.display_name} 설계사에게 ${amount.toLocaleString()}꼬막을 ${action === "RECOVER" ? "회수" : "지급"}했습니다.`
            );
            setCustomerRefreshKey((value) => value + 1);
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
                : `${planName(outcome.plan_code)} 수동 구독을 적용했습니다.`
            );
            setCustomerRefreshKey((value) => value + 1);
          }}
        />
      )}
    </AdminPageContainer>
  );
}
