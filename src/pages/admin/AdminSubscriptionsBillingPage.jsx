import { useCallback, useEffect, useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import AssignmentTurnedInOutlinedIcon from "@mui/icons-material/AssignmentTurnedInOutlined";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CreditCardOutlinedIcon from "@mui/icons-material/CreditCardOutlined";
import ManageAccountsOutlinedIcon from "@mui/icons-material/ManageAccountsOutlined";
import MonetizationOnOutlinedIcon from "@mui/icons-material/MonetizationOnOutlined";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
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
  MenuItem,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";

import { useAuth } from "@/auth/AuthContext";
import { ADMIN_PERMISSIONS, hasAdminPermission } from "@/auth/admin-permissions";
import { planName } from "@/constants/plans";
import api from "@/services/api-caller";
import { decidePersonalPlanRequest } from "@/services/auth-service";
import { paymentError } from "@/services/payment-service";
import PaymentHistoryPage from "@/pages/profile/PaymentHistoryPage";
import AdminPaymentHistory from "./AdminPaymentHistory";
import FaxRefundReviewQueue from "./FaxRefundReviewQueue";
import ManualSubscriptionsPage from "./ManualSubscriptionsPage";
import PaymentReviewQueue from "./PaymentReviewQueue";
import PaymentSupportPanel from "./PaymentSupportPanel";
import {
  AdminEmptyState,
  AdminFilterBar,
  AdminPageContainer,
  AdminPageHeader,
  AdminStatCard,
  AdminStatGrid,
  AdminTableCard,
} from "./components/AdminPageShell";

const PAGE_SIZE = 20;

const TABS = [
  { key: "subscriptions", label: "정기 구독 현황" },
  { key: "plan-requests", label: "구독 신청 이력" },
  { key: "orders", label: "전체 결제 이력" },
  { key: "manual", label: "수동 구독 · 입금 환불" },
  { key: "reservations", label: "예약결제 현황" },
  { key: "reviews", label: "환불·종료 검토 · 직접 조회" },
];

const SUB_STATUS_META = {
  ACTIVE: { label: "구독 중", color: "success" },
  CANCELING: { label: "해지 예정", color: "warning" },
  FAILED: { label: "결제 실패", color: "error" },
  REVIEW: { label: "확인 필요", color: "warning" },
  CANCELED: { label: "해지 완료", color: "default" },
  PENDING: { label: "대기", color: "info" },
};

const REQUEST_STATUS_META = {
  PENDING: { label: "승인 대기", color: "warning" },
  APPROVED: { label: "승인 완료", color: "success" },
  REJECTED: { label: "거절됨", color: "error" },
  CANCELED: { label: "신청 취소", color: "default" },
};

function formatDateTime(value) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
}

function formatDateOnly(value) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });
}

function SubscriptionsTab({ onOpenSupport }) { // eslint-disable-line react/prop-types
  const [draftQuery, setDraftQuery] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [planFilter, setPlanFilter] = useState("");
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    api.get(
      "/api/v1/payments/admin/subscriptions",
      {
        page: page + 1,
        page_size: PAGE_SIZE,
        q: query,
        status: statusFilter || undefined,
        plan_code: planFilter || undefined,
      },
      { signal: controller.signal },
    )
      .then(({ data: res }) => {
        if (controller.signal.aborted) return;
        setData(res);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(paymentError(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, query, statusFilter, planFilter, revision]);

  return (
    <Stack spacing={2}>
      <AdminFilterBar>
        <Stack
          component="form"
          direction={{ xs: "column", md: "row" }}
          spacing={1}
          onSubmit={(event) => {
            event.preventDefault();
            setPage(0);
            setQuery(draftQuery.trim());
          }}
        >
          <TextField
            size="small"
            fullWidth
            label="회원명, 이메일, 전화번호, 회원 ID 또는 구독 ID"
            value={draftQuery}
            onChange={(e) => setDraftQuery(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 200 } }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
          <TextField
            select
            size="small"
            label="구독 상태"
            value={statusFilter}
            onChange={(e) => {
              setPage(0);
              setStatusFilter(e.target.value);
            }}
            sx={{ minWidth: { xs: "100%", md: 150 } }}
          >
            <MenuItem value="">전체 상태</MenuItem>
            {Object.entries(SUB_STATUS_META).map(([key, meta]) => (
              <MenuItem key={key} value={key}>{meta.label}</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="요금제"
            value={planFilter}
            onChange={(e) => {
              setPage(0);
              setPlanFilter(e.target.value);
            }}
            sx={{ minWidth: { xs: "100%", md: 140 } }}
          >
            <MenuItem value="">전체 요금제</MenuItem>
            {["BASIC", "STANDARD", "PRO"].map((code) => (
              <MenuItem key={code} value={code}>{planName(code)}</MenuItem>
            ))}
          </TextField>
          <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
            <Button type="submit" variant="contained" sx={{ px: 2.5 }}>
              검색
            </Button>
            <Button
              type="button"
              variant="outlined"
              startIcon={<RefreshRoundedIcon />}
              onClick={() => setRevision((v) => v + 1)}
            >
              새로고침
            </Button>
          </Stack>
        </Stack>
      </AdminFilterBar>

      {error && <Alert severity="error">{error}</Alert>}

      {loading ? (
        <Box sx={{ py: 8, display: "grid", placeItems: "center" }}>
          <CircularProgress size={28} />
        </Box>
      ) : !data.items?.length ? (
        <AdminEmptyState
          icon={CreditCardOutlinedIcon}
          title="조회된 카드 정기 구독 내역이 없습니다."
          description="검색어나 필터 조건을 변경해 다시 조회해 주세요."
        />
      ) : (
        <>
          <Stack spacing={1.25} sx={{ display: { xs: "flex", md: "none" } }}>
            {data.items.map((row) => {
              const meta = SUB_STATUS_META[row.status] || { label: row.status, color: "default" };
              return (
                <Paper key={row.id} variant="outlined" sx={{ p: 1.75, borderRadius: 3 }}>
                  <Stack spacing={1}>
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="subtitle2" fontWeight={850}>
                          {row.customer_name} · #{row.user_id}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block", overflowWrap: "anywhere" }}>
                          {row.customer_email || "이메일 없음"}{row.customer_phone ? ` · ${row.customer_phone}` : ""}
                        </Typography>
                      </Box>
                      <Chip size="small" label={meta.label} color={meta.color} />
                    </Stack>
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                      <Chip size="small" variant="outlined" color="primary" label={planName(row.plan_code)} />
                      {row.next_plan_code && (
                        <Chip
                          size="small"
                          variant="outlined"
                          label={`예정: ${row.next_plan_code === "FREE" ? "해지" : planName(row.next_plan_code)}`}
                        />
                      )}
                      {row.cancel_at_period_end && <Chip size="small" color="warning" label="기간 만료 시 해지" />}
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      이용 기간: {formatDateOnly(row.period_start)} ~ {formatDateOnly(row.period_end)} · 누적 {Number(row.total_paid_amount || 0).toLocaleString()}원 ({row.paid_order_count}회)
                    </Typography>
                    <Stack direction="row" spacing={1} justifyContent="flex-end">
                      <Button size="small" variant="outlined" component={RouterLink} to={`/admin/users?userId=${row.user_id}`}>
                        회원 정보
                      </Button>
                      <Button size="small" variant="contained" onClick={() => onOpenSupport(row)}>
                        결제·해지 관리
                      </Button>
                    </Stack>
                  </Stack>
                </Paper>
              );
            })}
          </Stack>

          <AdminTableCard sx={{ display: { xs: "none", md: "block" } }}>
            <Table size="small" aria-label="고객 정기 구독 현황" sx={{ minWidth: 880 }}>
              <TableHead>
                <TableRow>
                  <TableCell>회원</TableCell>
                  <TableCell>요금제 · 예정 변경</TableCell>
                  <TableCell>상태</TableCell>
                  <TableCell>현재 이용 기간</TableCell>
                  <TableCell align="right">누적 결제</TableCell>
                  <TableCell>최근 변경</TableCell>
                  <TableCell align="right">관리</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.items.map((row) => {
                  const meta = SUB_STATUS_META[row.status] || { label: row.status, color: "default" };
                  return (
                    <TableRow key={row.id} hover>
                      <TableCell>
                        <Typography variant="body2" fontWeight={800}>
                          {row.customer_name} <Typography component="span" variant="caption" color="text.secondary">#{row.user_id}</Typography>
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block", overflowWrap: "anywhere" }}>
                          {row.customer_email || "이메일 없음"}{row.customer_phone ? ` · ${row.customer_phone}` : ""}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap alignItems="center">
                          <Chip size="small" color="primary" variant="outlined" label={planName(row.plan_code)} />
                          {row.next_plan_code && (
                            <Chip
                              size="small"
                              variant="outlined"
                              label={`→ ${row.next_plan_code === "FREE" ? "해지" : planName(row.next_plan_code)}`}
                            />
                          )}
                          {row.cancel_at_period_end && <Chip size="small" color="warning" label="종료 예정" />}
                        </Stack>
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25 }}>
                          {row.id}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip size="small" label={meta.label} color={meta.color} />
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        <Typography variant="body2">
                          {formatDateOnly(row.period_start)} ~ {formatDateOnly(row.period_end)}
                        </Typography>
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        <Typography variant="body2" fontWeight={800}>
                          {Number(row.total_paid_amount || 0).toLocaleString()}원
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {row.paid_order_count}회 결제
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        <Typography variant="caption" color="text.secondary">
                          {formatDateTime(row.updated_at)}
                        </Typography>
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        <Stack direction="row" spacing={0.75} justifyContent="flex-end">
                          <Button size="small" variant="outlined" component={RouterLink} to={`/admin/users?userId=${row.user_id}`}>
                            회원
                          </Button>
                          <Button size="small" variant="contained" onClick={() => onOpenSupport(row)}>
                            결제 관리
                          </Button>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </AdminTableCard>

          <Paper variant="outlined" sx={{ borderRadius: 3 }}>
            <TablePagination
              component="div"
              count={data.total}
              page={Math.min(page, Math.max(0, Math.ceil(data.total / PAGE_SIZE) - 1))}
              onPageChange={(_, value) => setPage(value)}
              rowsPerPage={PAGE_SIZE}
              rowsPerPageOptions={[PAGE_SIZE]}
              labelDisplayedRows={({ from, to, count }) => `${count}건 중 ${from}–${to}`}
              getItemAriaLabel={(type) => (type === "next" ? "다음 페이지" : "이전 페이지")}
            />
          </Paper>
        </>
      )}
    </Stack>
  );
}

function PlanRequestsTab({ onDecided }) { // eslint-disable-line react/prop-types
  const [draftQuery, setDraftQuery] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [decisionTarget, setDecisionTarget] = useState(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [deciding, setDeciding] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    api.get(
      "/api/v1/payments/admin/plan-requests",
      {
        page: page + 1,
        page_size: PAGE_SIZE,
        q: query,
        status: statusFilter || undefined,
      },
      { signal: controller.signal },
    )
      .then(({ data: res }) => {
        if (!controller.signal.aborted) setData(res);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(paymentError(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, query, statusFilter, revision]);

  const handleConfirmDecision = async () => {
    if (!decisionTarget || deciding) return;
    setDeciding(true);
    setError("");
    setMessage("");
    try {
      await decidePersonalPlanRequest(
        decisionTarget.row.id,
        decisionTarget.action,
        decisionNote.trim() || null,
      );
      setMessage(
        `${decisionTarget.row.customer_name}님의 구독 신청을 ${decisionTarget.action === "APPROVE" ? "승인" : "거절"}했습니다.`,
      );
      setDecisionTarget(null);
      setDecisionNote("");
      setRevision((v) => v + 1);
      onDecided?.();
    } catch {
      setError("구독 신청을 처리하지 못했습니다. 이미 처리된 신청인지 확인해 주세요.");
    } finally {
      setDeciding(false);
    }
  };

  return (
    <Stack spacing={2}>
      <AdminFilterBar>
        <Stack
          component="form"
          direction={{ xs: "column", md: "row" }}
          spacing={1}
          onSubmit={(event) => {
            event.preventDefault();
            setPage(0);
            setQuery(draftQuery.trim());
          }}
        >
          <TextField
            size="small"
            fullWidth
            label="회원명, 이메일, 전화번호 또는 회원 ID"
            value={draftQuery}
            onChange={(e) => setDraftQuery(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 200 } }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
          <TextField
            select
            size="small"
            label="처리 상태"
            value={statusFilter}
            onChange={(e) => {
              setPage(0);
              setStatusFilter(e.target.value);
            }}
            sx={{ minWidth: { xs: "100%", md: 150 } }}
          >
            <MenuItem value="">전체 상태</MenuItem>
            {Object.entries(REQUEST_STATUS_META).map(([key, meta]) => (
              <MenuItem key={key} value={key}>{meta.label}</MenuItem>
            ))}
          </TextField>
          <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
            <Button type="submit" variant="contained" sx={{ px: 2.5 }}>
              검색
            </Button>
            <Button
              type="button"
              variant="outlined"
              startIcon={<RefreshRoundedIcon />}
              onClick={() => setRevision((v) => v + 1)}
            >
              새로고침
            </Button>
          </Stack>
        </Stack>
      </AdminFilterBar>

      {error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}
      {message && <Alert severity="success" onClose={() => setMessage("")}>{message}</Alert>}

      {loading ? (
        <Box sx={{ py: 8, display: "grid", placeItems: "center" }}>
          <CircularProgress size={28} />
        </Box>
      ) : !data.items?.length ? (
        <AdminEmptyState
          icon={AssignmentTurnedInOutlinedIcon}
          title="구독 신청 이력이 없습니다."
          description="검색어나 상태 필터를 변경해 다시 조회해 주세요."
        />
      ) : (
        <>
          <Stack spacing={1.25} sx={{ display: { xs: "flex", md: "none" } }}>
            {data.items.map((row) => {
              const meta = REQUEST_STATUS_META[row.status] || { label: row.status, color: "default" };
              const reqLabel = row.requested_plan_code === "FREE" ? "구독 해지" : planName(row.requested_plan_code);
              return (
                <Paper key={row.id} variant="outlined" sx={{ p: 1.75, borderRadius: 3 }}>
                  <Stack spacing={1}>
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="subtitle2" fontWeight={850}>
                          {row.customer_name} · #{row.user_id}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block", overflowWrap: "anywhere" }}>
                          {row.customer_email || "이메일 없음"}
                        </Typography>
                      </Box>
                      <Chip size="small" label={meta.label} color={meta.color} />
                    </Stack>
                    <Typography variant="body2" fontWeight={700}>
                      신청 요금제: {reqLabel} (현재 {planName(row.current_plan_code)})
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      신청일시: {formatDateTime(row.requested_at)}
                      {row.decided_at ? ` · 처리: ${formatDateTime(row.decided_at)}` : ""}
                    </Typography>
                    {row.decision_note && (
                      <Typography variant="caption" color="text.secondary">
                        메모: {row.decision_note}
                      </Typography>
                    )}
                    {row.status === "PENDING" && (
                      <Stack direction="row" spacing={1} justifyContent="flex-end">
                        <Button
                          size="small"
                          variant="contained"
                          startIcon={<CheckRoundedIcon />}
                          onClick={() => {
                            setDecisionNote("");
                            setDecisionTarget({ row, action: "APPROVE" });
                          }}
                        >
                          승인
                        </Button>
                        <Button
                          size="small"
                          variant="outlined"
                          color="warning"
                          startIcon={<CloseRoundedIcon />}
                          onClick={() => {
                            setDecisionNote("");
                            setDecisionTarget({ row, action: "REJECT" });
                          }}
                        >
                          거절
                        </Button>
                      </Stack>
                    )}
                  </Stack>
                </Paper>
              );
            })}
          </Stack>

          <AdminTableCard sx={{ display: { xs: "none", md: "block" } }}>
            <Table size="small" aria-label="고객 구독 신청 이력" sx={{ minWidth: 880 }}>
              <TableHead>
                <TableRow>
                  <TableCell>신청 일시</TableCell>
                  <TableCell>회원</TableCell>
                  <TableCell>현재 → 신청 요금제</TableCell>
                  <TableCell>상태</TableCell>
                  <TableCell>처리 정보 · 메모</TableCell>
                  <TableCell align="right">처리</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.items.map((row) => {
                  const meta = REQUEST_STATUS_META[row.status] || { label: row.status, color: "default" };
                  const reqLabel = row.requested_plan_code === "FREE" ? "구독 해지" : planName(row.requested_plan_code);
                  return (
                    <TableRow key={row.id} hover>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {formatDateTime(row.requested_at)}
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                          신청 #{row.id}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={800}>
                          {row.customer_name} <Typography component="span" variant="caption" color="text.secondary">#{row.user_id}</Typography>
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block", overflowWrap: "anywhere" }}>
                          {row.customer_email || "이메일 없음"}{row.customer_phone ? ` · ${row.customer_phone}` : ""}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={750}>
                          {planName(row.current_plan_code)} → {reqLabel}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip size="small" label={meta.label} color={meta.color} />
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                          {row.decided_at ? `${formatDateTime(row.decided_at)}${row.decided_by_name ? ` (${row.decided_by_name})` : ""}` : "미처리"}
                        </Typography>
                        {row.decision_note && (
                          <Typography variant="caption" sx={{ display: "block", overflowWrap: "anywhere" }}>
                            {row.decision_note}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        {row.status === "PENDING" ? (
                          <Stack direction="row" spacing={0.75} justifyContent="flex-end">
                            <Button
                              size="small"
                              variant="contained"
                              onClick={() => {
                                setDecisionNote("");
                                setDecisionTarget({ row, action: "APPROVE" });
                              }}
                            >
                              승인
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              color="warning"
                              onClick={() => {
                                setDecisionNote("");
                                setDecisionTarget({ row, action: "REJECT" });
                              }}
                            >
                              거절
                            </Button>
                          </Stack>
                        ) : (
                          <Button size="small" variant="outlined" component={RouterLink} to={`/admin/users?userId=${row.user_id}`}>
                            회원
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </AdminTableCard>

          <Paper variant="outlined" sx={{ borderRadius: 3 }}>
            <TablePagination
              component="div"
              count={data.total}
              page={Math.min(page, Math.max(0, Math.ceil(data.total / PAGE_SIZE) - 1))}
              onPageChange={(_, value) => setPage(value)}
              rowsPerPage={PAGE_SIZE}
              rowsPerPageOptions={[PAGE_SIZE]}
              labelDisplayedRows={({ from, to, count }) => `${count}건 중 ${from}–${to}`}
              getItemAriaLabel={(type) => (type === "next" ? "다음 페이지" : "이전 페이지")}
            />
          </Paper>
        </>
      )}

      <Dialog open={Boolean(decisionTarget)} onClose={() => !deciding && setDecisionTarget(null)} fullWidth maxWidth="xs">
        <DialogTitle fontWeight={850}>
          구독 신청을 {decisionTarget?.action === "APPROVE" ? "승인" : "거절"}할까요?
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.5}>
            <Typography variant="body2">
              <strong>{decisionTarget?.row.customer_name}</strong> (#{decisionTarget?.row.user_id}) ·{" "}
              {decisionTarget?.row.requested_plan_code === "FREE"
                ? "구독 해지"
                : `${planName(decisionTarget?.row.requested_plan_code)} 신청`}
            </Typography>
            <TextField
              size="small"
              multiline
              minRows={2}
              label="처리 메모 (선택)"
              value={decisionNote}
              disabled={deciding}
              slotProps={{ htmlInput: { maxLength: 500 } }}
              onChange={(e) => setDecisionNote(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setDecisionTarget(null)} aria-busy={Boolean(deciding)} disabled={deciding}>취소</Button>
          <Button
            variant="contained"
            color={decisionTarget?.action === "APPROVE" ? "primary" : "warning"}
            aria-busy={Boolean(deciding)} disabled={deciding}
            onClick={handleConfirmDecision}
          >
            {deciding ? "처리 중..." : decisionTarget?.action === "APPROVE" ? "승인 실행" : "거절 실행"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

function ReviewsAndLookupTab() {
  const [subTab, setSubTab] = useState("terminations");
  return (
    <Stack spacing={2}>
      <Paper variant="outlined" sx={{ px: 1.5, borderRadius: 3, bgcolor: "#FFFFFF" }}>
        <Tabs value={subTab} onChange={(_, next) => setSubTab(next)} variant="scrollable" scrollButtons="auto">
          <Tab value="terminations" label="구독 종료·탈퇴 검토" />
          <Tab value="fax" label="팩스 꼬막 반환 검토" />
          <Tab value="lookup" label="고객 결제 직접 조회" />
        </Tabs>
      </Paper>
      {subTab === "terminations" && <PaymentReviewQueue />}
      {subTab === "fax" && <FaxRefundReviewQueue />}
      {subTab === "lookup" && <PaymentSupportPanel />}
    </Stack>
  );
}

export default function AdminSubscriptionsBillingPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const initialTab = TABS.some((t) => t.key === requestedTab) ? requestedTab : "subscriptions";
  const [activeTab, setActiveTab] = useState(initialTab);
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState("");
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [supportTarget, setSupportTarget] = useState(null);

  useEffect(() => {
    const param = searchParams.get("tab");
    if (param && TABS.some((t) => t.key === param) && param !== activeTab) {
      setActiveTab(param);
    }
  }, [searchParams, activeTab]);

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError("");
    try {
      const { data } = await api.get("/api/v1/payments/admin/summary");
      setSummary(data);
    } catch (err) {
      setSummaryError(paymentError(err));
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handleTabChange = (_, nextTab) => {
    setActiveTab(nextTab);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("tab", nextTab);
    setSearchParams(nextParams, { replace: true });
  };

  const canManagePermissions = hasAdminPermission(user, ADMIN_PERMISSIONS.PERMISSIONS);
  const totalActiveSubs = (summary?.active_card_subscriptions || 0) + (summary?.active_manual_subscriptions || 0);
  const attentionCount = (summary?.pending_termination_reviews || 0) + (summary?.failed_or_review_orders || 0);

  return (
    <AdminPageContainer maxWidth={1380}>
      <AdminPageHeader
        icon={AccountBalanceWalletOutlinedIcon}
        badge="BILLING & SUBSCRIPTIONS"
        title="고객 구독·결제 관리"
        description="고객별 구독 신청·정기 구독 현황, 전체 결제 이력, 수동 구독, 예약결제 및 환불·해지 처리를 통합 관리합니다."
        actions={(
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {canManagePermissions && (
              <Button
                size="small"
                variant="outlined"
                startIcon={<ShieldOutlinedIcon />}
                component={RouterLink}
                to="/admin/proposal-settings?tab=permissions"
              >
                조회 권한 계정 관리
              </Button>
            )}
            <Button
              size="small"
              variant="contained"
              startIcon={<RefreshRoundedIcon />}
              data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={summaryLoading}
              onClick={loadSummary}
              sx={{ bgcolor: "#03C75A", "&:hover": { bgcolor: "#00A84B" } }}
            >
              요약 새로고침
            </Button>
          </Stack>
        )}
      />

      {summaryError && (
        <Alert severity="warning" onClose={() => setSummaryError("")} sx={{ mb: 2, borderRadius: 2.5 }}>
          {summaryError}
        </Alert>
      )}

      <AdminStatGrid>
        <AdminStatCard
          label="활성 유료 구독"
          value={summary ? `${totalActiveSubs.toLocaleString()}명` : "-"}
          subtext={summary ? `카드 ${summary.active_card_subscriptions}명 · 수동 ${summary.active_manual_subscriptions}명` : "집계 중"}
          icon={CreditCardOutlinedIcon}
          color="#03C75A"
          bg="#ECFDF5"
          onClick={() => handleTabChange(null, "subscriptions")}
        />
        <AdminStatCard
          label="구독 신청 대기"
          value={summary ? `${summary.pending_plan_requests.toLocaleString()}건` : "-"}
          subtext="승인·거절 대기 신청"
          icon={AssignmentTurnedInOutlinedIcon}
          color="#2563EB"
          bg="#EFF6FF"
          onClick={() => handleTabChange(null, "plan-requests")}
        />
        <AdminStatCard
          label="최근 30일 순매출"
          value={summary ? `${summary.paid_orders_30d_amount.toLocaleString()}원` : "-"}
          subtext={summary ? `결제 ${summary.paid_orders_30d_count}건 · 누적 ${summary.total_paid_amount.toLocaleString()}원` : "집계 중"}
          icon={MonetizationOnOutlinedIcon}
          color="#7C3AED"
          bg="#F5F3FF"
          onClick={() => handleTabChange(null, "orders")}
        />
        <AdminStatCard
          label="확인·검토 필요"
          value={summary ? `${attentionCount.toLocaleString()}건` : "-"}
          subtext={summary ? `종료검토 ${summary.pending_termination_reviews} · 실패/확인 ${summary.failed_or_review_orders}` : "집계 중"}
          icon={WarningAmberRoundedIcon}
          color="#D97706"
          bg="#FFFBEB"
          onClick={() => handleTabChange(null, "reviews")}
        />
      </AdminStatGrid>

      <Paper variant="outlined" sx={{ borderRadius: 3, mb: 2.5, px: 1.5, bgcolor: "#FFFFFF" }}>
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant="scrollable"
          scrollButtons="auto"
          aria-label="고객 구독 결제 관리 탭"
          sx={{
            "& .MuiTab-root": { minHeight: 48, fontWeight: 750, fontSize: 13.5 },
          }}
        >
          {TABS.map((tab) => (
            <Tab key={tab.key} value={tab.key} label={tab.label} />
          ))}
        </Tabs>
      </Paper>

      <Box>
        {activeTab === "subscriptions" && (
          <SubscriptionsTab onOpenSupport={(row) => setSupportTarget(row)} />
        )}
        {activeTab === "plan-requests" && (
          <PlanRequestsTab onDecided={loadSummary} />
        )}
        {activeTab === "orders" && <AdminPaymentHistory />}
        {activeTab === "manual" && <ManualSubscriptionsPage embedded />}
        {activeTab === "reservations" && <PaymentHistoryPage admin embedded />}
        {activeTab === "reviews" && <ReviewsAndLookupTab />}
      </Box>

      <Dialog
        open={Boolean(supportTarget)}
        onClose={() => setSupportTarget(null)}
        fullWidth
        maxWidth="lg"
      >
        <DialogTitle fontWeight={850}>
          <Stack direction="row" spacing={1} alignItems="center">
            <ManageAccountsOutlinedIcon fontSize="small" />
            <span>{supportTarget?.customer_name} (#{supportTarget?.user_id}) 결제·구독 관리</span>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          {supportTarget && (
            <PaymentSupportPanel
              key={supportTarget.user_id}
              customer={{ user_id: supportTarget.user_id }}
              onChanged={loadSummary}
            />
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button variant="outlined" onClick={() => setSupportTarget(null)}>닫기</Button>
        </DialogActions>
      </Dialog>
    </AdminPageContainer>
  );
}
