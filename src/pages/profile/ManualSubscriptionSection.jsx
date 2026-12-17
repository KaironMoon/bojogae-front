/* eslint-disable react/prop-types */
import PaymentAction from './PaymentAction';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, FormControlLabel, Paper, Radio, RadioGroup, Stack, Typography } from '@mui/material';
import { planName } from '@/constants/plans';
import { endManualSubscription, getManualCancellation, paymentError } from '@/services/payment-service';
import ManualConversion from './ManualConversion';

const inKorea = value => new Date(value).toLocaleString('ko-KR', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit',
});

export default function ManualSubscriptionSection({ conversion, onConvert, sectionId, config, plan, refreshPlan, onChanged, onContactSaved }) {
  const [quote, setQuote] = useState(null);
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState('PERIOD_END');
  const [accepted, setAccepted] = useState(false);
  const [localBusy, setLocalBusy] = useState(false);
  const { busy, setBusy } = conversion || { busy: localBusy, setBusy: setLocalBusy };
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const revision = useRef(0);
  const posting = useRef(false);
  const operation = useRef(null);

  const load = useCallback(async () => {
    const version = ++revision.current;
    setAccepted(false);
    setQuote(null);
    setError('');
    try {
      const preview = await getManualCancellation();
      if (version === revision.current) {
        setQuote(preview);
        setMode(preview.status === 'SCHEDULED' || !preview.can_end_period ? 'IMMEDIATE' : 'PERIOD_END');
      }
    } catch (err) {
      if (version === revision.current) setError(paymentError(err));
    }
  }, []);

  useEffect(() => {
    load();
    return () => { revision.current += 1; };
  }, [load]);

  async function openEditor() {
    setEditing(true);
    await load();
  }

  async function submit() {
    if (posting.current || !quote?.quote_id || !accepted || !allowed) return;
    posting.current = true;
    setBusy(true);
    setError('');
    try {
      if (operation.current?.quote !== quote.quote_id || operation.current?.mode !== mode) {
        operation.current = { quote: quote.quote_id, mode, key: crypto.randomUUID() };
      }
      const outcome = await endManualSubscription({
        quote_id: quote.quote_id, mode, accepted: true, idempotency_key: operation.current.key,
      });
      setResult(outcome);
      setEditing(false);
      setAccepted(false);
      setQuote(null);
      if (outcome.status === 'SCHEDULED') await load();
      Promise.resolve(onChanged?.()).catch(() => {});
    } catch (err) {
      setQuote(null);
      setAccepted(false);
      setError(paymentError(err));
    } finally {
      posting.current = false;
      setBusy(false);
    }
  }

  async function checkStatus() {
    if (posting.current) return;
    try {
      if (await refreshPlan()) await load();
    } catch {
      setError('구독 정보를 확인하지 못했습니다. 잠시 후 다시 확인해 주세요.');
    }
  }

  const ended = result?.status === 'ENDED';
  const scheduled = quote?.status === 'SCHEDULED' || result?.status === 'SCHEDULED';
  const allowed = mode === 'IMMEDIATE' ? quote?.can_end_now : quote?.can_end_period;
  const until = quote?.period_end || result?.period_end;
  const cutoff = until && inKorea(until);
  const eligible = config.enabled && config.eligible && config.provider === 'MOBILPAY' && !config.billingTestMode;
  const cancelButton = <Button aria-busy={busy} disabled={busy} size="small" color="inherit" sx={{ alignSelf: 'center', minHeight: 44, color: 'text.secondary', fontSize: 13,
              textDecoration: 'underline' }} onClick={openEditor}>
              {scheduled ? '즉시 종료하기' : '수동 구독 해지'}
            </Button>;
  return <Paper id={sectionId} variant="outlined" sx={conversion ? { border: 0 } : { p: { xs: 2, md: 3 }, mb: 3, borderRadius: 3 }}>
    <Stack spacing={2}>
      <Typography variant="h6" fontWeight={800}>{planName(plan.plan_code)} · 수동 구독</Typography>
      {ended ? <>
        <Alert severity="success">
          수동 구독이 종료됐습니다. {result.refund_review_status === 'PENDING' && '입금액 환불 검토를 접수했습니다. 관리자가 입금 및 이용 내역을 확인합니다.'}
        </Alert>
        <Button onClick={checkStatus}>구독 내역 보기</Button>
      </> : <>
        <Typography variant="body2">월 {plan.monthly_points.toLocaleString()}꼬막 · 현재 이용 주기 종료 {plan.current_period_end ? inKorea(plan.current_period_end) : '확인 중'}</Typography>
        {scheduled && <Alert severity="info">수동 구독 해지가 예약됐습니다. {cutoff}까지 이용할 수 있습니다.</Alert>}
        {error && <Alert severity="warning" action={<Button size="small" aria-busy={busy} disabled={busy} onClick={checkStatus}>다시 확인</Button>}>{error}</Alert>}
        {!editing && <>
          {!scheduled && <>
            {eligible && conversion ? (
              <ManualConversion {...conversion} cancelButton={cancelButton} policyVersion={config.policyVersion} onChanged={onChanged}
                refreshPlan={refreshPlan} onContactSaved={onContactSaved} />
            ) : eligible ? <>
              <Typography variant="body2" color="text.secondary">
                {quote?.conversion_scheduled ? '신청한 카드결제 전환 내역을 확인할 수 있습니다.'
                  : '이미 입금한 기간은 그대로 이용하세요. 첫 카드결제부터 선택한 요금제가 적용됩니다. 미납 회차가 있으면 전환 확정 시 바로 결제됩니다.'}
              </Typography>
              <Button onClick={onConvert}
                variant="contained" fullWidth sx={{ minHeight: 64, fontSize: 19, fontWeight: 800, borderRadius: 3,
                  bgcolor: '#006b47', color: 'white', '&:hover': { bgcolor: '#005638' } }}>
                {quote?.conversion_scheduled ? '카드결제 전환 내역 확인' : '카드결제로 전환'}
              </Button>
            </> : <Alert severity="info">현재 카드결제로 전환할 수 없습니다. 잠시 후 다시 확인해 주세요.</Alert>}
          </>}
          {(scheduled ? quote?.can_end_now : !conversion || !eligible) &&
            cancelButton}
        </>}
        {editing && <>
          <Typography component="h3" variant="subtitle1" fontWeight={800}>수동 구독 해지</Typography>
          {!quote && !error && <Typography role="status">입금 내역과 남은 월 꼬막을 확인하고 있습니다.</Typography>}
          {quote && <>
            <RadioGroup aria-label="수동 구독 종료 시점" value={mode}
              onChange={event => { setMode(event.target.value); setAccepted(false); }}>
              {!scheduled && <FormControlLabel value="PERIOD_END" disabled={busy || !quote.can_end_period} control={<Radio />} label={quote.period_end_due_now ? '납부 기간 만료로 구독 종료' : '납부한 이용기간 종료 후 해지'} />}
              <FormControlLabel value="IMMEDIATE" disabled={busy || !quote.can_end_now} control={<Radio />} label="즉시 종료 및 입금액 환불 검토 요청" />
            </RadioGroup>
            {mode === 'PERIOD_END' ? <Typography variant="body2">
              {!quote.period_end_due_now && cutoff ? `납부한 이용기간은 ${cutoff}까지입니다. 남은 이용기간과 월 꼬막은 그때까지 사용할 수 있습니다.` : '남은 납부 기간이 없어 지금 구독이 종료됩니다.'}
            </Typography> : <Alert severity="warning">
              즉시 종료하면 남은 월 꼬막 {quote.monthly_points.toLocaleString()}개가 소멸합니다. 관리자가 입금 및 이용 내역을 확인한 후 환불 여부와 금액을 결정합니다.
            </Alert>}
            {quote.conversion_scheduled && <Alert severity="info">해지를 확정하면 예약된 자동결제 전환도 함께 취소됩니다.</Alert>}
            {!quote.can_end_now && <Alert severity="info">
              {quote.block_reason === 'payment_pending_review' ? '첫 카드 결제 결과를 확인 중입니다. 결과가 확인된 후 해지할 수 있습니다.'
                : '처리 중인 꼬막 사용 내역이 있습니다. 완료 후 즉시 종료할 수 있습니다.'}
            </Alert>}
            <FormControlLabel control={<Checkbox data-guide-field="consent" checked={accepted} disabled={busy || !allowed}
              onChange={event => setAccepted(event.target.checked)} />}
              label={mode === 'IMMEDIATE' ? '남은 월 꼬막 소멸과 입금액 환불 검토 절차를 확인하고 즉시 종료에 동의합니다.' : '안내된 시점에 수동 구독을 종료하는 데 동의합니다.'} />
          </>}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <Button className="manual-cancel-secondary" aria-busy={busy} disabled={busy} onClick={() => { setEditing(false); setAccepted(false); }}>돌아가기</Button>
            {quote && <PaymentAction className="manual-cancel-confirm" color="warning" variant="contained"
              disabled={busy || !allowed} aria-busy={Boolean(busy)} data-disabled-reason={busy ? '해지를 처리하고 있습니다.' : quote.block_reason === 'payment_pending_review' ? '첫 카드 결제 결과 확인 후 해지할 수 있습니다.' : '꼬막 사용 처리가 끝난 후 즉시 종료할 수 있습니다.'}
              issue={!accepted && { field: 'consent', message: '수동 구독 해지 동의 항목에 체크해 주세요.' }} onClick={submit}>
              {busy ? '처리 중…' : mode === 'IMMEDIATE' ? '즉시 종료 및 검토 요청' : quote.period_end_due_now ? '수동 구독 해지 확정' : '이용기간 종료 후 해지 확정'}
            </PaymentAction>}
          </Stack>
        </>}
      </>}
    </Stack>
  </Paper>;
}
