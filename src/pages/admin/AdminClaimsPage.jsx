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
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import TollOutlinedIcon from "@mui/icons-material/TollOutlined";
import { useCallback, useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";

import { useAuth } from "@/auth/AuthContext";
import { ADMIN_PERMISSIONS, hasAdminPermission } from "@/auth/admin-permissions";
import { planName } from "@/constants/plans";
import {
  claimError,
  downloadAdminClaimDeliveryPdf,
  downloadAdminClaimDocument,
  getAdminClaimDetail,
  getAdminClaims,
} from "@/services/claim-service";
import { customerError, signalIdentityChange, startImpersonation } from "@/services/customer-service";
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
  { value: "STORED", label: "파일 저장 (미전송)" },
  { value: "PENDING", label: "팩스 발송 중" },
  { value: "SUCCESS", label: "팩스 발송 성공" },
  { value: "FAILED", label: "팩스 발송 실패" },
  { value: "UNKNOWN", label: "결과 확인 필요" },
];

const STATUS_META = {
  STORED: { label: "파일 저장", color: "default" },
  PENDING: { label: "발송 대기", color: "warning" },
  SUCCESS: { label: "발송 성공", color: "success" },
  FAILED: { label: "발송 실패", color: "error" },
  UNKNOWN: { label: "확인 필요", color: "warning" },
};

const EMPTY_SUMMARY = {
  total_claims: 0,
  today_claims: 0,
  fax_success_count: 0,
  fax_issue_count: 0,
  fax_pending_count: 0,
  stored_only_count: 0,
  total_fax_points: 0,
  review_required_count: 0,
};

function formatBytes(value) {
  if (!value) return "0 B";
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 / 1024).toFixed(2)} MB`;
}

function formatKst(value) {
  return value ? new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false }) : "-";
}

function categoryLabel(item) {
  if (item?.claim_category === "PET") return "펫보험";
  if (item?.is_group_silson) return "단체실손";
  return item?.accident_type ? `일반 · ${item.accident_type}` : "일반 청구";
}

function saveModeLabel(mode) {
  if (mode === "FAX") return "팩스 발송";
  if (mode === "FILE") return "파일 저장";
  return "확인 불가";
}

function netPoints(item) {
  return Math.max(0, (item?.point_cost || 0) - (item?.refunded_points || 0));
}

function summarizeInsurers(deliveries = []) {
  if (!deliveries.length) return "보험사 정보 없음";
  if (deliveries.length <= 2) return deliveries.map((d) => d.insurer_name).join(", ");
  return `${deliveries[0].insurer_name}, ${deliveries[1].insurer_name} 외 ${deliveries.length - 2}곳`;
}

/* eslint-disable react/prop-types */
function ClaimStatusChip({ status }) {
  const meta = STATUS_META[status] || { label: status || "미확인", color: "default" };
  return <Chip label={meta.label} size="small" color={meta.color} sx={{ fontWeight: 750 }} />;
}

function ClaimOwnerLinks({ item, onSelectUser }) {
  const primaryName = item.user_name && item.user_nickname && item.user_name !== item.user_nickname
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

export default function AdminClaimsPage() {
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
  const [status, setStatus] = useState("");
  const [draftQuery, setDraftQuery] = useState("");
  const [query, setQuery] = useState("");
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

  const load = useCallback(async (page = 1) => {
    setLoading(true);
    setError("");
    try {
      const data = await getAdminClaims({
        page,
        page_size: 20,
        status: status || undefined,
        q: query || undefined,
      });
      setResult({
        items: data.items || [],
        page: data.page || 1,
        total_pages: data.total_pages || 0,
        total: data.total || 0,
        summary: { ...EMPTY_SUMMARY, ...(data.summary || {}) },
      });
    } catch {
      setError("청구 서류 목록을 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }, [query, status]);

  useEffect(() => {
    load(1);
  }, [load]);

  const search = (event) => {
    event.preventDefault();
    const nextQuery = draftQuery.trim();
    if (nextQuery === query) load(1);
    else setQuery(nextQuery);
  };

  const openDetail = async (id) => {
    setDetailLoading(true);
    setError("");
    try {
      setDetail(await getAdminClaimDetail(id));
    } catch {
      setError("청구 서류 상세 정보를 불러오지 못했습니다.");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDownloadDocument = async (requestId) => {
    const key = `req:${requestId}`;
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

  const handleDownloadDelivery = async (requestId, delivery) => {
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

  return (
    <AdminPageContainer maxWidth={1440}>
      <AdminPageHeader
        icon={ReceiptLongOutlinedIcon}
        badge={`총 ${(result.total || 0).toLocaleString()}건`}
        title="청구 서류 관리"
        description="개인정보와 서류 원문을 노출하지 않고 청구 생성, 보험사별 팩스 발송 상태, 첨부 용량, 꼬막 사용량을 모니터링합니다."
        actions={(
          <>
            {canViewBilling && (
              <Button
                component={RouterLink}
                to="/admin/payment-support"
                variant={summary.review_required_count > 0 ? "contained" : "outlined"}
                color={summary.review_required_count > 0 ? "warning" : "primary"}
                size="small"
              >
                {summary.review_required_count > 0
                  ? `팩스 환불 검토 (${summary.review_required_count}건)`
                  : "결제·팩스 환불 처리"}
              </Button>
            )}
            <Button
              variant="outlined"
              size="small"
              startIcon={<RefreshRoundedIcon />}
              onClick={() => load(result.page)}
            >
              새로고침
            </Button>
          </>
        )}
      />

      <AdminStatGrid>
        <AdminStatCard
          label="전체 청구"
          value={`${summary.total_claims.toLocaleString()}건`}
          subtext={`오늘 +${summary.today_claims.toLocaleString()}건`}
          icon={ReceiptLongOutlinedIcon}
          color="#0F172A"
          bg="#F1F5F9"
          active={status === ""}
          onClick={() => setStatus("")}
        />
        <AdminStatCard
          label="팩스 발송 완료"
          value={`${summary.fax_success_count.toLocaleString()}건`}
          subtext={`파일저장 전용 ${summary.stored_only_count.toLocaleString()}건`}
          icon={CheckCircleOutlineRoundedIcon}
          color="#087A43"
          bg="#ECFDF5"
          active={status === "SUCCESS"}
          onClick={() => setStatus(status === "SUCCESS" ? "" : "SUCCESS")}
        />
        <AdminStatCard
          label="발송 실패 · 확인 필요"
          value={`${summary.fax_issue_count.toLocaleString()}건`}
          subtext={`발송 대기 ${summary.fax_pending_count.toLocaleString()}건`}
          icon={ErrorOutlineRoundedIcon}
          color="#DC2626"
          bg="#FEF2F2"
          active={status === "FAILED"}
          onClick={() => setStatus(status === "FAILED" ? "" : "FAILED")}
        />
        <AdminStatCard
          label="팩스 꼬막 합계"
          value={`${summary.total_fax_points.toLocaleString()}꼬막`}
          subtext={`환불 검토 필요 ${summary.review_required_count.toLocaleString()}건`}
          icon={TollOutlinedIcon}
          color="#D97706"
          bg="#FFFBEB"
        />
      </AdminStatGrid>

      {error && (
        <Alert severity="error" onClose={() => setError("")} sx={{ mb: 2, borderRadius: 2.5 }}>
          {error}
        </Alert>
      )}

      <AdminFilterBar>
        <Stack
          component="form"
          onSubmit={search}
          direction={{ xs: "column", md: "row" }}
          gap={1.25}
          alignItems={{ xs: "stretch", md: "center" }}
        >
          <TextField
            select
            size="small"
            label="발송 상태"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            sx={{ minWidth: { xs: "100%", md: 190 } }}
          >
            {STATUS_OPTIONS.map((option) => (
              <MenuItem key={option.value || "ALL"} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            size="small"
            label="검색"
            placeholder="청구 ID(#123), 설계사 ID·이름·닉네임·이메일, 보험사명 검색"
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
          <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
            <Button type="submit" variant="contained" size="small" sx={{ minHeight: 40, px: 2.5 }}>
              조회
            </Button>
            {(query || status) && (
              <Button
                size="small"
                variant="outlined"
                sx={{ minHeight: 40 }}
                onClick={() => {
                  setDraftQuery("");
                  setQuery("");
                  setStatus("");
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
          icon={ReceiptLongOutlinedIcon}
          title={query || status ? "검색 조건에 맞는 청구 서류가 없습니다." : "등록된 청구 서류가 없습니다."}
          description="검색어나 발송 상태 조건을 확인해 주세요."
        />
      ) : (
        <>
          {/* Mobile card list */}
          <Stack spacing={1.25} sx={{ display: { xs: "flex", md: "none" } }}>
            {result.items.map((item) => (
              <Paper key={item.id} variant="outlined" sx={{ p: 1.75, borderRadius: 3 }}>
                <Stack spacing={1}>
                  <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                    <Typography variant="subtitle2" fontWeight={850} sx={{ overflowWrap: "anywhere", flex: 1 }}>
                      #{item.id} · {summarizeInsurers(item.deliveries)}
                    </Typography>
                    <ClaimStatusChip status={item.status} />
                  </Stack>
                  <Stack direction="row" gap={0.75} flexWrap="wrap" useFlexGap>
                    <Chip label={categoryLabel(item)} size="small" variant="outlined" />
                    <Chip label={saveModeLabel(item.save_mode)} size="small" variant="outlined" />
                    {(item.point_cost > 0 || item.has_review_required) && (
                      <Chip
                        label={`${netPoints(item).toLocaleString()}꼬막${item.has_review_required ? " · 검토필요" : ""}`}
                        size="small"
                        color={item.has_review_required ? "warning" : "default"}
                        variant="outlined"
                      />
                    )}
                  </Stack>
                  <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                    <ClaimOwnerLinks item={item} onSelectUser={openCustomerDetail} />
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    생성 {formatKst(item.created_at)} · {item.delivery_count}개 보험사 · {item.total_pages}쪽 · 첨부 {item.file_count}개 ({formatBytes(item.total_file_bytes)})
                  </Typography>
                  {item.latest_failure_reason && (
                    <Typography variant="caption" color="error" sx={{ overflowWrap: "anywhere" }}>
                      {item.latest_failure_reason}
                    </Typography>
                  )}
                  <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ pt: 0.75, borderTop: "1px solid #F1F5F9" }}>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={downloadingKey === `req:${item.id}` ? <CircularProgress size={14} /> : <DownloadRoundedIcon />}
                      data-disabled-reason="파일을 준비하고 있습니다. 완료 후 다시 시도해 주세요." disabled={Boolean(downloadingKey)}
                      onClick={() => handleDownloadDocument(item.id)}
                    >
                      전송용 PDF
                    </Button>
                    <Button size="small" variant="outlined" onClick={() => openDetail(item.id)}>
                      상세
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            ))}
          </Stack>

          {/* Desktop table */}
          <AdminTableCard sx={{ display: { xs: "none", md: "block" } }}>
            <Table size="small" aria-label="관리자 청구 서류 목록">
              <TableHead>
                <TableRow>
                  <TableCell>청구 · 보험사</TableCell>
                  <TableCell>설계사</TableCell>
                  <TableCell>발송 상태 · 꼬막</TableCell>
                  <TableCell align="right">문서 · 첨부</TableCell>
                  <TableCell align="right">관리</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {result.items.map((item) => (
                  <TableRow
                    key={item.id}
                    hover
                    onClick={() => openDetail(item.id)}
                    sx={{ cursor: "pointer" }}
                  >
                    <TableCell sx={{ py: 1.5, maxWidth: 340 }}>
                      <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Typography variant="body2" fontWeight={850} sx={{ overflowWrap: "anywhere" }}>
                          #{item.id} · {summarizeInsurers(item.deliveries)}
                        </Typography>
                        <Chip label={categoryLabel(item)} size="small" variant="outlined" sx={{ height: 20 }} />
                      </Stack>
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25 }}>
                        {saveModeLabel(item.save_mode)} · 생성 {formatKst(item.created_at)}
                      </Typography>
                      {item.latest_failure_reason && (
                        <Typography variant="caption" color="error" sx={{ display: "block", overflowWrap: "anywhere" }}>
                          {item.latest_failure_reason}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell sx={{ maxWidth: 260, overflowWrap: "anywhere" }}>
                      <Typography variant="body2" color="text.secondary">
                        <ClaimOwnerLinks item={item} onSelectUser={openCustomerDetail} />
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Stack spacing={0.5} alignItems="flex-start">
                        <ClaimStatusChip status={item.status} />
                        {(item.point_cost > 0 || item.has_review_required || item.refunded_points > 0) && (
                          <Chip
                            label={
                              item.refunded_points > 0
                                ? `${item.point_cost.toLocaleString()}꼬막 (반환 ${item.refunded_points.toLocaleString()})`
                                : `${item.point_cost.toLocaleString()}꼬막${item.has_review_required ? " · 환불검토" : ""}`
                            }
                            size="small"
                            color={item.has_review_required ? "warning" : "default"}
                            variant="outlined"
                          />
                        )}
                      </Stack>
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                      <Typography variant="body2" fontWeight={750} sx={{ fontVariantNumeric: "tabular-nums" }}>
                        {item.delivery_count}곳 · {item.total_pages}쪽
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                        첨부 {item.file_count}개 ({formatBytes(item.total_file_bytes)})
                      </Typography>
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                      <Stack direction="row" spacing={0.75} justifyContent="flex-end" onClick={(e) => e.stopPropagation()}>
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={downloadingKey === `req:${item.id}` ? <CircularProgress size={14} /> : <DownloadRoundedIcon />}
                          data-disabled-reason="파일을 준비하고 있습니다. 완료 후 다시 시도해 주세요." disabled={Boolean(downloadingKey)}
                          onClick={() => handleDownloadDocument(item.id)}
                        >
                          전송용 PDF
                        </Button>
                        <Button size="small" variant="outlined" onClick={() => openDetail(item.id)}>
                          상세
                        </Button>
                      </Stack>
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
                onChange={(_, value) => load(value)}
              />
            </Stack>
          )}
        </>
      )}

      <Dialog
        open={Boolean(detail) || detailLoading}
        onClose={() => { if (!detailLoading) setDetail(null); }}
        fullWidth
        maxWidth="md"
        fullScreen={isMobile}
      >
        <DialogTitle sx={{ fontWeight: 850, overflowWrap: "anywhere" }}>
          {detail ? `청구 #${detail.id} · ${summarizeInsurers(detail.deliveries)}` : "청구 상세 불러오는 중"}
        </DialogTitle>
        <DialogContent dividers>
          {detailLoading && !detail ? (
            <Box sx={{ py: 6, display: "grid", placeItems: "center" }}>
              <CircularProgress />
            </Box>
          ) : detail && (
            <Stack spacing={2}>
              <Alert severity="info">
                목록·상세 화면에서는 개인정보 보호를 위해 인적사항·계좌번호·팩스번호·첨부 파일명을 비공개로 유지하며, 모니터링을 위해 생성된 전송용 흑백 PDF는 다운로드할 수 있습니다.
              </Alert>

              <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 2.5, bgcolor: "#F8FAFC" }}>
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1 }}>
                  <Typography variant="body2">
                    <strong>설계사:</strong> <ClaimOwnerLinks item={detail} onSelectUser={openCustomerDetail} />
                  </Typography>
                  <Typography variant="body2">
                    <strong>생성 시각:</strong> {formatKst(detail.created_at)} (KST)
                  </Typography>
                  <Typography variant="body2">
                    <strong>청구 구분:</strong> {categoryLabel(detail)} · {saveModeLabel(detail.save_mode)}
                  </Typography>
                  <Typography variant="body2">
                    <strong>문서 · 첨부:</strong> {detail.delivery_count}개 보험사 · 총 {detail.total_pages}쪽 · 첨부 {detail.file_count}개 ({formatBytes(detail.total_file_bytes)})
                  </Typography>
                  <Typography variant="body2">
                    <strong>원본 임시보관:</strong>{" "}
                    {detail.original_available
                      ? `보관 중 (만료 ${formatKst(detail.original_expires_at)})`
                      : "만료 또는 없음"}
                  </Typography>
                  <Typography variant="body2">
                    <strong>꼬막 정산:</strong>{" "}
                    {detail.point_cost > 0
                      ? `차감 ${detail.point_cost.toLocaleString()}꼬막 · 반환 ${detail.refunded_points.toLocaleString()}꼬막`
                      : "차감 없음"}
                  </Typography>
                </Box>
              </Paper>

              <Box>
                <Typography variant="subtitle2" fontWeight={850} sx={{ mb: 1 }}>
                  보험사별 문서 · 발송 상태 ({detail.deliveries.length}곳)
                </Typography>
                <Stack spacing={1}>
                  {detail.deliveries.map((delivery) => (
                    <Paper key={delivery.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap">
                        <Typography variant="body2" fontWeight={750}>
                          {delivery.insurer_name} ({delivery.insurer_id}) · {delivery.pages}쪽
                        </Typography>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <ClaimStatusChip status={delivery.status} />
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={
                              downloadingKey === `del:${detail.id}:${delivery.id}`
                                ? <CircularProgress size={14} />
                                : <DownloadRoundedIcon />
                            }
                            data-disabled-reason="파일을 준비하고 있습니다. 완료 후 다시 시도해 주세요." disabled={Boolean(downloadingKey)}
                            onClick={() => handleDownloadDelivery(detail.id, delivery)}
                          >
                            전송용 PDF 다운로드
                          </Button>
                        </Stack>
                      </Stack>
                    </Paper>
                  ))}
                </Stack>
              </Box>

              <Box>
                <Typography variant="subtitle2" fontWeight={850} sx={{ mb: 1 }}>
                  첨부 서류 메타데이터 ({detail.files.length}개)
                </Typography>
                {detail.files.length ? (
                  <Stack spacing={1}>
                    {detail.files.map((file, idx) => (
                      <Paper key={file.id} variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                        <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                          <Typography variant="body2">
                            첨부 #{idx + 1} · {file.content_type}
                          </Typography>
                          <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums" }}>
                            {formatBytes(file.size_bytes)}
                          </Typography>
                        </Stack>
                      </Paper>
                    ))}
                  </Stack>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    첨부된 서류가 없습니다.
                  </Typography>
                )}
              </Box>

              <Box>
                <Typography variant="subtitle2" fontWeight={850} sx={{ mb: 1 }}>
                  팩스 발송 시도 이력 ({detail.fax_history.length}건)
                </Typography>
                {detail.fax_history.length ? (
                  <Stack spacing={1.25}>
                    {detail.fax_history.map((attempt) => (
                      <Paper key={attempt.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
                        <Stack spacing={0.75}>
                          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap">
                            <Typography variant="body2" fontWeight={800}>
                              시도 #{attempt.id} · {attempt.insurer_name}
                              {attempt.pages ? ` · ${attempt.pages}쪽` : ""}
                            </Typography>
                            <Stack direction="row" spacing={0.75} alignItems="center">
                              {attempt.point_cost > 0 && (
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  color={attempt.point_status === "REVIEW_REQUIRED" ? "warning" : "default"}
                                  label={`${attempt.point_cost.toLocaleString()}꼬막 · ${attempt.point_status || "-"}`}
                                />
                              )}
                              <ClaimStatusChip status={attempt.status} />
                            </Stack>
                          </Stack>
                          <Typography variant="caption" color="text.secondary">
                            요청 {formatKst(attempt.requested_at)} · 완료 {formatKst(attempt.completed_at)}
                            {attempt.job_status ? ` · 작업 ${attempt.job_status}` : ""}
                            {attempt.worker_id ? ` · 워커 ${attempt.worker_id}` : ""}
                            {attempt.document_bytes ? ` · 흑백PDF ${formatBytes(attempt.document_bytes)}` : ""}
                            {attempt.receipt_available ? " · 회신 보유" : ""}
                          </Typography>
                          {(attempt.error_code || attempt.failure_reason) && (
                            <Alert severity="error" sx={{ mt: 0.5 }}>
                              {attempt.error_code && (
                                <Typography variant="caption" sx={{ fontWeight: 750, display: "block" }}>
                                  오류 코드: {attempt.error_code}
                                </Typography>
                              )}
                              <Typography variant="body2">
                                {attempt.failure_reason || "발송 실패"}
                              </Typography>
                            </Alert>
                          )}
                        </Stack>
                      </Paper>
                    ))}
                  </Stack>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    팩스 발송 시도 기록이 없습니다.
                  </Typography>
                )}
              </Box>
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          {detail && detail.deliveries?.length > 0 && (
            <Button
              variant="contained"
              startIcon={
                downloadingKey === `req:${detail.id}`
                  ? <CircularProgress size={14} color="inherit" />
                  : <DownloadRoundedIcon />
              }
              data-disabled-reason="파일을 준비하고 있습니다. 완료 후 다시 시도해 주세요." disabled={Boolean(downloadingKey)}
              onClick={() => handleDownloadDocument(detail.id)}
            >
              {detail.deliveries.length > 1 ? "전체 전송용 PDF (ZIP)" : "전송용 PDF 다운로드"}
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
        onManualSubscription={canViewBilling ? (targetUser) => {
          setCustomerActionMessage("");
          setCustomerActionError("");
          setManualTarget({ user: targetUser, requestKey: createPointRequestKey() });
        } : undefined}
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
                : `${planName(outcome.plan_code)} 수동 구독을 적용했습니다.`,
            );
            setCustomerRefreshKey((value) => value + 1);
          }}
        />
      )}
    </AdminPageContainer>
  );
}
