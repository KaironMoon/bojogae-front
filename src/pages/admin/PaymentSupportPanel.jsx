import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import api from "@/services/api-caller";
import { paymentError, paymentPost, getAdminTerminationPreview, topupRefundNotice } from "@/services/payment-service";
import PaymentRefundDialog from "./PaymentRefundDialog";

const statuses = {
  READY: "결제 대기",
  EXPIRED: "결제 만료",
  SCHEDULED: "예약됨",
  PAID: "결제 완료",
  FAILED: "결제 실패",
  CANCELED: "취소",
  REVIEW: "검토 필요",
  PENDING: "처리 중",
  COMPLETED: "완료",
  PENDING_VERIFICATION: "환불 결과 확인 중",
};

const terminationMessages = {
  PENDING: "구독을 종료했습니다. 환불 처리가 진행 중입니다.",
  REVIEW: "구독을 종료했습니다. 환불 결과는 관리자 검토가 필요합니다.",
  COMPLETED: "구독 종료와 환불 처리가 완료됐습니다.",
};

const date = (value) => value ? new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : "-";
const canRefund = (order) => (
  !order.isVerification
  && order.status === "PAID"
  && order.cancellable_amount > 0
  && !["PENDING", "REVIEW"].includes(order.refund_status)
);

// eslint-disable-next-line react/prop-types
export default function PaymentSupportPanel({ customer, onChanged, onBusyChange } = {}) {
  // eslint-disable-next-line react/prop-types
  const [userId, setUserId] = useState(customer ? String(customer.user_id) : "");
  const [summary, setSummary] = useState(null);
  const [reason, setReason] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  // eslint-disable-next-line react/prop-types
  const [reviewJobId, setReviewJobId] = useState(customer?.id || "");
  const reviewReasonRef = useRef(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(Boolean(customer));

  useEffect(() => { onBusyChange?.(busy); }, [busy, onBusyChange]);

  useEffect(() => {
    if (!customer) return;
    let active = true;
    // eslint-disable-next-line react/prop-types
    api.get(`/api/v1/payments/admin/users/${customer.user_id}`)
      .then(({ data }) => { if (active) setSummary(data); })
      .catch((e) => { if (active) setError(paymentError(e)); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [customer]);

  const run = async (action) => {
    setBusy(true);
    setError("");
    setResult(null);
    try {
      setResult(await action());
    } catch (e) {
      setError(paymentError(e));
    } finally {
      setBusy(false);
    }
  };

  const load = async () => {
    const data = (await api.get(`/api/v1/payments/admin/users/${userId}`)).data;
    setSummary(data);
  };

  const refreshAfterAction = async (action) => {
    const response = await action();
    try {
      await load();
      onChanged?.();
    } catch (e) {
      setError(`처리 후 목록을 다시 불러오지 못했습니다. ${paymentError(e)}`);
    }
    return response;
  };

  const changeUser = (value) => {
    setUserId(value);
    setSummary(null);
    setSelectedOrder(null);
    setReviewJobId("");
    setReason("");
    setResult(null);
    setError("");
  };

  const selectOrder = (order) => {
    setSelectedOrder({ ...order, user_id: userId });
    setError("");
    setResult(null);
  };

  const terminateSubscription = () => run(async () => {
    const quote = await getAdminTerminationPreview(userId);
    const message = [
      `사용자 ${userId}의 구독을 즉시 종료하고 남은 월 제공분을 중단합니다.`,
      topupRefundNotice(quote),
      `예상 총 자동 환불액은 ${quote.amount.toLocaleString()}원입니다.`,
      quote.requires_review && "검토가 필요한 결제는 자동 환불액에서 제외됩니다.",
      "진행하시겠습니까?",
    ].filter(Boolean).join("\n");
    if (!window.confirm(message)) return null;
    return refreshAfterAction(async () => {
      const response = await paymentPost(`admin/users/${userId}/terminate`, { reason, expected_amount: quote.amount });
      setReviewJobId(response.job_id);
      return response;
    });
  });

  const orders = [...(summary?.orders || []), ...(summary?.card_verifications || []).map((order) => ({ ...order, isVerification: true }))];
  const selectedReview = summary?.termination_jobs?.find((job) => job.id === reviewJobId);

  return (
    <Paper id={customer ? "payment-customer-support" : "payment-support"} variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 }, borderRadius: 3, minWidth: 0, bgcolor: "#FFFFFF" }}>
      <Stack spacing={2}>
        <Box>
          <Typography variant="h6" fontWeight={850}>고객 결제 직접 조회 · 고객지원</Typography>
          <Typography variant="body2" color="text.secondary">
            결제 목록의 환불 처리 버튼으로 환불을 요청하거나, 처리 사유를 입력해 선택한 건의 검토를 완료할 수 있습니다.
          </Typography>
        </Box>
        {error && !selectedOrder && <Alert severity="error">{error}</Alert>}

        {!customer && (
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ xs: "stretch", sm: "center" }}>
            <TextField data-guide-field="userId"
              size="small"
              label="사용자 ID (탈퇴 회원 포함)"
              type="number"
              value={userId}
              disabled={busy}
              onChange={(e) => changeUser(e.target.value)}
              sx={{ minWidth: { sm: 240 } }}
            />
            <Button variant="contained" aria-busy={Boolean(busy)} data-disabled-reason="사용자 ID를 숫자로 입력해 주세요." data-focus-field="userId" disabled={busy || !/^\d+$/.test(userId)} onClick={() => run(async () => { setSummary(null); await load(); return null; })}>
              결제 내역 조회
            </Button>
            <Button variant="outlined" aria-busy={busy} disabled={busy} onClick={() => run(() => paymentPost("admin/reconcile"))}>
              통보 누락·예약 복구
            </Button>
          </Stack>
        )}

        {customer && (
          <Button variant="outlined" size="small" aria-busy={busy} disabled={busy} sx={{ alignSelf: "flex-start" }} onClick={() => run(async () => { await load(); return null; })}>
            상세 내역 새로고침
          </Button>
        )}

        {summary && (
          <>
            <Typography variant="subtitle2" fontWeight={800}>사용자 #{userId} 결제 목록 ({orders.length}건)</Typography>
            <TableContainer sx={{ maxHeight: 420, border: "1px solid", borderColor: "divider", borderRadius: 2.5 }}>
              <Table stickyHeader size="small" aria-label="고객지원 결제 목록" sx={{ minWidth: 650 }}>
                <TableHead sx={{ "& .MuiTableCell-root": { bgcolor: "#F8FAFC", fontWeight: 800 } }}>
                  <TableRow>
                    {["결제일 (한국 시간)", "상품·결제 ID", "결제금액", "기환불액", "상태", "처리"].map((label) => (
                      <TableCell key={label}>{label}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {orders.map((order) => (
                    <TableRow key={order.id} hover>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>{date(order.paid_at || order.created_at)}</TableCell>
                      <TableCell sx={{ minWidth: 180, maxWidth: 280 }}>
                        <Typography variant="body2" fontWeight={750}>{order.order_name}</Typography>
                        {order.isVerification && <Typography variant="caption" display="block">카드 등록 확인 결제</Typography>}
                        <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{order.id}</Typography>
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap", fontWeight: 700 }}>{order.amount.toLocaleString()}원</TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>{order.refunded_amount.toLocaleString()}원</TableCell>
                      <TableCell>
                        <Chip size="small" label={statuses[order.status] || order.status} />
                        {order.refund_status && <Typography variant="caption" display="block">환불 {statuses[order.refund_status] || order.refund_status}</Typography>}
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        <Button size="small" variant="outlined" color="warning" aria-busy={Boolean(busy)} data-disabled-reason="현재 상태에서는 환불할 수 없는 결제입니다." disabled={busy || !canRefund(order)} onClick={() => selectOrder(order)}>
                          환불 처리
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!orders.length && <TableRow><TableCell colSpan={6} align="center" sx={{ py: 4, color: "text.secondary" }}>결제 내역이 없습니다.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </TableContainer>

            {Boolean(summary.termination_jobs?.length) && (
              <>
                <Typography variant="subtitle2" fontWeight={800}>구독 종료·탈퇴 검토 목록</Typography>
                <Stack spacing={1}>
                  {summary.termination_jobs.map((job) => (
                    <Paper key={job.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={1}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" fontWeight={750}>{job.scope === "WITHDRAWAL" ? "탈퇴" : "구독 종료"} · {statuses[job.status] || job.status}</Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{job.id}</Typography>
                          <Typography variant="body2">{date(job.terminated_at)} · 자동 처리 환불액 {job.amount.toLocaleString()}원</Typography>
                        </Box>
                        <Button
                          size="small"
                          variant={job.status === "REVIEW" ? "contained" : "outlined"}
                          aria-busy={Boolean(busy)} data-disabled-reason="검토 대기 중인 요청만 처리할 수 있습니다."
                          disabled={busy || job.status !== "REVIEW"}
                          onClick={() => {
                            setReviewJobId(job.id);
                            setReason("");
                            setError("");
                            reviewReasonRef.current?.focus();
                          }}
                        >
                          검토 완료 처리
                        </Button>
                      </Stack>
                    </Paper>
                  ))}
                </Stack>
              </>
            )}
          </>
        )}

        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5, bgcolor: "#F8FAFC" }}>
          <Stack spacing={1.5}>
            <Typography variant="subtitle2" fontWeight={800}>처리 실행</Typography>
            <TextField data-guide-field="reason"
              size="small"
              label="고객 요청·처리 사유"
              value={reason}
              disabled={busy}
              inputRef={reviewReasonRef}
              onChange={(e) => setReason(e.target.value)}
              multiline
              minRows={2}
            />
            {selectedReview && (
              <Alert severity={selectedReview.status === "REVIEW" ? "warning" : "info"}>
                선택한 {selectedReview.scope === "WITHDRAWAL" ? "탈퇴" : "구독 종료"} 검토 · {date(selectedReview.terminated_at)} · {statuses[selectedReview.status] || selectedReview.status}
              </Alert>
            )}
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
              <Button variant="outlined" color="warning" aria-busy={Boolean(busy)} data-disabled-reason={!/^\d+$/.test(userId) ? '사용자 ID를 숫자로 입력해 주세요.' : '처리 사유를 입력해 주세요.'} data-focus-field={!/^\d+$/.test(userId)?'userId':'reason'} disabled={busy || !/^\d+$/.test(userId) || !reason.trim()} onClick={terminateSubscription}>
                고객 요청으로 즉시 구독 종료
              </Button>
              <Button
                variant="contained"
                aria-busy={Boolean(busy)} data-disabled-reason={selectedReview?.status !== 'REVIEW' ? '검토 대기 중인 요청만 처리할 수 있습니다.' : '처리 사유를 입력해 주세요.'} data-focus-field="reason"
                disabled={busy || selectedReview?.status !== "REVIEW" || !reason.trim()}
                onClick={() => {
                  if (window.confirm("환불 여부와 금액 검토를 완료하고, 필요한 환불의 완료를 확인했습니까? 검토 결과는 처리 사유에 기록해 주세요.")) {
                    run(() => refreshAfterAction(() => paymentPost(`admin/termination-jobs/${encodeURIComponent(reviewJobId)}/resolve`, { reason })));
                  }
                }}
              >
                환불 검토 완료 기록
              </Button>
            </Stack>
          </Stack>
        </Paper>

        {result?.refund_status && (
          <Alert severity={result.refund_status === "REVIEW" ? "warning" : "info"}>
            {terminationMessages[result.refund_status]} · {result.amount.toLocaleString()}원
          </Alert>
        )}
        {result && !result.refund_status && (
          <Alert severity="info">
            요청 처리 결과: {statuses[result.status] || "최신 결제·검토 내역을 확인해 주세요."}
            {result.refund_id && <Typography variant="caption" display="block" sx={{ overflowWrap: "anywhere" }}>환불 요청 ID: {result.refund_id}</Typography>}
          </Alert>
        )}
        {result && (
          <Box component="details">
            <Box component="summary" sx={{ cursor: "pointer", fontSize: 13, fontWeight: 700 }}>처리 결과 상세 JSON</Box>
            <Typography component="pre" variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", mt: 1, p: 1.5, borderRadius: 2, bgcolor: "#F8FAFC" }}>
              {JSON.stringify(result, null, 2)}
            </Typography>
          </Box>
        )}

        <PaymentRefundDialog
          key={selectedOrder?.id || "closed"}
          order={selectedOrder}
          busy={busy}
          error={error}
          onClose={() => setSelectedOrder(null)}
          onSubmit={(action) => run(() => refreshAfterAction(async () => {
            const response = await action();
            setSelectedOrder(null);
            return response;
          }))}
        />
      </Stack>
    </Paper>
  );
}
