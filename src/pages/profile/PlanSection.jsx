import PaymentSection from "./PaymentSection";
import ManualSubscriptionSection from "./ManualSubscriptionSection";
import { getPaymentConfig } from "@/services/payment-service";
import { useCallback, useEffect, useState } from "react";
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
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import WorkspacePremiumRoundedIcon from "@mui/icons-material/WorkspacePremiumRounded";

import { PLAN_INFO, PLAN_RANK, planName } from "@/constants/plans";
import { cancelPlanRequest, getMyPlan, requestPlanChange } from "@/services/profile-service";

const CHANGE_OPTIONS = ["BASIC", "STANDARD", "PRO"];

const errorMessages = {
  already_on_plan: "이미 사용 중인 요금제입니다.",
  plan_not_available: "선택할 수 없는 요금제입니다.",
  group_account_use_group_management: "그룹 계정은 그룹 관리에서 이용해 주세요.",
};

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString("ko-KR") : "-";
}

function changeKind(current, target) {
  if (target === "FREE") return "cancel";
  if (current === "FREE") return "start";
  return PLAN_RANK[target] > PLAN_RANK[current] ? "upgrade" : "downgrade";
}

function changeDescription(plan, target) {
  if (target === plan.plan_code) {
    return `예약된 변경을 철회하고 ${planName(target)} 요금제를 계속 유지합니다.`;
  }
  const kind = changeKind(plan.plan_code, target);
  const targetInfo = PLAN_INFO[target];
  if (kind === "cancel") {
    return `승인되면 현재 이용기간 종료일(${formatDate(plan.current_period_end)})부터 무료로 전환됩니다. 현재 구독은 이용기간 종료일까지 사용할 수 있습니다.`;
  }
  if (kind === "start") {
    return `승인되는 날부터 ${targetInfo.name} 월간 구독권(${targetInfo.price}/월)이 적용됩니다.`;
  }
  if (kind === "upgrade") {
    return `승인 즉시 ${targetInfo.name} 월간 구독권이 적용됩니다. 현재 이용기간 종료일은 유지됩니다.`;
  }
  return `승인되면 다음 이용기간 시작일(${formatDate(plan.current_period_end)})부터 ${targetInfo.name} 월간 구독권(${targetInfo.price}/월)이 적용됩니다.`;
}

// eslint-disable-next-line react/prop-types
function LegacyPlanSection({ initialPlan, sectionId }) {
  const [plan, setPlan] = useState(initialPlan);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [target, setTarget] = useState(null);

  const load = useCallback(async () => {
    try {
      setPlan(await getMyPlan());
      setError("");
    } catch {
      setError("요금제 정보를 불러오지 못했습니다.");
    }
  }, []);

  const submit = async () => {
    setWorking(true);
    setError("");
    try {
      await requestPlanChange(target);
      setTarget(null);
      await load();
    } catch (requestError) {
      setError(errorMessages[requestError.response?.data?.detail] || "요금제 변경을 신청하지 못했습니다.");
    } finally {
      setWorking(false);
    }
  };

  const cancel = async () => {
    setWorking(true);
    setError("");
    try {
      await cancelPlanRequest(plan.pending_request.id);
      await load();
    } catch {
      setError("신청을 취소하지 못했습니다.");
    } finally {
      setWorking(false);
    }
  };

  if (!plan || plan.is_group_account) return null;

  const current = plan.plan_code;
  const currentInfo = PLAN_INFO[current] || PLAN_INFO.FREE;
  const pending = plan.pending_request;

  return (
    <Paper id={sectionId} elevation={0} sx={{ p: { xs: 2.5, md: 3 }, mb: 3, border: "1px solid", borderColor: "divider", borderRadius: 3 }}>
      <Stack spacing={2}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box sx={{ width: 44, height: 44, display: "grid", placeItems: "center", borderRadius: 2.5, color: "primary.main", bgcolor: "var(--bojogae-tint)" }}>
            <WorkspacePremiumRoundedIcon />
          </Box>
          <Box sx={{ flex: 1 }}>
            <Typography variant="body2" color="text.secondary">내 요금제</Typography>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography variant="h5" fontWeight={850}>{currentInfo.name}</Typography>
              {current !== "FREE" && <Chip size="small" label={`${currentInfo.price} / 월`} />}
            </Stack>
          </Box>
        </Stack>

        {current !== "FREE" && (
          <Typography variant="body2" color="text.secondary">
            현재 이용기간: {formatDate(plan.current_period_start)} ~ {formatDate(plan.current_period_end)}
          </Typography>
        )}

        {plan.next_plan_code && (
          <Alert severity="info">
            {formatDate(plan.next_plan_effective_at)}부터 {plan.next_plan_code === "FREE" ? "무료로 전환(해지)" : `${planName(plan.next_plan_code)} 요금제`}가 적용될 예정입니다.
          </Alert>
        )}

        {pending && (
          <Alert
            severity="warning"
            action={<Button color="inherit" size="small" aria-busy={working} disabled={working} onClick={cancel}>신청 취소</Button>}
          >
            {pending.requested_plan_code === "FREE" ? "해지" : `${planName(pending.requested_plan_code)} 변경`} 신청이 관리자 승인 대기 중입니다. ({formatDate(pending.requested_at)})
          </Alert>
        )}

        {error && <Alert severity="error">{error}</Alert>}

        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          {CHANGE_OPTIONS.map((code) => {
            const info = PLAN_INFO[code];
            const isCurrent = code === current && !plan.next_plan_code;
            return (
              <Button
                key={code}
                variant={isCurrent ? "contained" : "outlined"}
                data-disabled-reason={working ? '요금제 변경을 처리하고 있습니다.' : isCurrent ? '이미 사용 중인 요금제입니다.' : info.comingSoon ? '아직 출시되지 않은 요금제입니다.' : '이미 변경을 신청한 요금제입니다.'} disabled={working || isCurrent || info.comingSoon || pending?.requested_plan_code === code}
                onClick={() => setTarget(code)}
                sx={{ flex: 1, flexDirection: "column", py: 1.25 }}
              >
                <Typography fontWeight={800} fontSize={14}>{info.name}</Typography>
                <Typography fontSize={11}>{info.comingSoon ? "준비 중" : isCurrent ? "사용 중" : `${info.price}/월`}</Typography>
              </Button>
            );
          })}
        </Stack>
        {current !== "FREE" && plan.next_plan_code !== "FREE" && (
          <Button color="inherit" size="small" data-disabled-reason={working ? '요금제 변경을 처리하고 있습니다.' : '이미 무료 요금제 전환을 신청했습니다.'} disabled={working || pending?.requested_plan_code === "FREE"} onClick={() => setTarget("FREE")} sx={{ alignSelf: "flex-end", color: "text.secondary" }}>
            요금제 해지 신청
          </Button>
        )}
      </Stack>

      <Dialog slotProps={{ paper: { className: "profile-payment-modal" } }} open={Boolean(target)} onClose={() => !working && setTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={800}>{target === "FREE" ? "요금제 해지 신청" : `${planName(target)} 요금제 신청`}</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5}>
            {target && <Typography variant="body2">{changeDescription(plan, target)}</Typography>}
            {pending && <Alert severity="info">대기 중인 기존 신청은 자동으로 취소됩니다.</Alert>}
            <Typography variant="caption" color="text.secondary">관리자 승인 후 적용됩니다.</Typography>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" aria-busy={working} disabled={working} onClick={() => setTarget(null)}>닫기</Button>
          <Button variant="contained" aria-busy={working} disabled={working} onClick={submit}>{working ? <CircularProgress size={20} color="inherit" /> : "신청하기"}</Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}

// eslint-disable-next-line react/prop-types
function PlanSection({ conversion, onConvert, onChanged, onContactSaved, sectionId = "plan" }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([getPaymentConfig().catch(() => null), getMyPlan()]).then(([config, plan]) => {
      if (!active) return;
      if (config || plan.is_manual_subscription) setData({ config: config || { enabled: false }, plan });
      else setError(true);
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (data && window.location.hash === '#plan') document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [data, sectionId]);
  if (error) return <Alert severity="error">구독 정보를 불러오지 못했습니다. 새로고침해 주세요.</Alert>;
  if (!data) return <CircularProgress size={24} />;
  const { config, plan } = data;
  async function refreshPlan() {
    const updated = await getMyPlan();
    setData({ config, plan: updated });
    if (!updated.is_manual_subscription) await onChanged?.();
    return updated.is_manual_subscription;
  }
  if (conversion && !plan.is_manual_subscription) return <Alert severity="info">현재 수동 구독이 아닙니다. 내 정보에서 구독 상태를 확인해 주세요.</Alert>;
  if (plan.is_manual_subscription) return <ManualSubscriptionSection conversion={conversion} onConvert={onConvert} sectionId={sectionId} config={config} plan={plan}
    refreshPlan={refreshPlan} onChanged={onChanged} onContactSaved={onContactSaved} />;
  if (config.requestedEnabled && !config.enabled) return <Alert severity="error">결제 연동 설정이 완료되지 않았습니다. 관리자에게 문의해 주세요.</Alert>;
  if (config.enabled && !config.eligible) return (
    <Paper id={sectionId} variant="outlined" sx={{ p: { xs: 2, md: 3 }, mb: 3, borderRadius: 3 }}>
      <Stack spacing={2}>
        <Typography variant="h6" fontWeight={800}>월간 구독권</Typography>
        <Alert severity="info">
          {config.ineligibleReason === 'GROUP_ACCOUNT'
            ? '그룹 계정은 그룹 관리에서 이용 내역을 확인합니다. 개인 정기결제는 그룹에 속하지 않은 일반 회원 계정에서 이용할 수 있습니다.'
            : '관리자 계정은 개인 정기결제 대상이 아닙니다. 개인 정기결제는 그룹에 속하지 않은 일반 회원 계정에서 이용해 주세요.'}
        </Alert>
      </Stack>
    </Paper>
  );
  return config.enabled ? <PaymentSection sectionId={sectionId} config={config} onChanged={onChanged} onContactSaved={onContactSaved} /> : <LegacyPlanSection sectionId={sectionId} initialPlan={plan} />;
}
export default PlanSection;
