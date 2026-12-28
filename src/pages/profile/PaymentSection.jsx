/* eslint-disable react/prop-types */
import TopupLink from "@/pages/profile/TopupLink";
import PaymentContactFields from './PaymentContactFields';
import { paymentIssue, normalizedPaymentContact, paymentContactFromProfile } from './payment-contact';
import PaymentAction from './PaymentAction';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Checkbox, CircularProgress, DialogActions, DialogContent, FormControlLabel, Radio, RadioGroup, Paper, Stack, Typography } from '@mui/material';
import { Link, useLocation } from 'react-router-dom';
import { SubscriptionDialog, PlanOptions, CardSelector, CardAlias } from './SubscriptionControls';
import { REFUND_NOTICE } from '@/constants/refund-policy';
import { getMyProfile, savePaymentContact } from '@/services/profile-service';
import { usableCards, getPayments, getPaymentMethods, getTerminationPreview, topupRefundNotice, createPaymentPopup, openBillingKey, completeMobilpayRegistration, paymentError, paymentPost } from '@/services/payment-service';

const date = (v) => v ? new Date(v).toLocaleString('ko-KR', { timeZone:'Asia/Seoul' }) : '-';
const monthlyValidity = '월간 구독권은 매월 자동 결제되며, 결제 승인 후 한 달간 이용할 수 있습니다. 요금제별 이용 한도가 적용되며 미사용 이용량은 이용기간 종료 시 소멸하고 이월되지 않습니다. 이용 한도와 사용 내역은 별도 이용 내역 화면에서 확인해 주세요.';
const upgradeValidity = '업그레이드는 남은 기간의 차액 결제 후 즉시 적용되며, 현재 이용기간 종료일은 유지됩니다.';
const pendingTermination = billing => billing?.termination_jobs?.find(job => ['PENDING', 'REVIEW'].includes(job.status));
const subscriptionStatuses = { ACTIVE:'구독 중', CANCELING:'자동 갱신 해지', CANCELED:'구독 종료', FAILED:'결제 실패', PENDING:'첫 결제 대기', REVIEW:'고객센터 확인 필요' };
function checkResult(verified) {
  if (verified.status === 'FAILED') throw new Error('결제가 실패했습니다. 결제 내역을 확인해 주세요.');
  if (['REVIEW','CANCELED'].includes(verified.status)) throw new Error('결제 내역 확인이 필요합니다. 고객센터로 문의해 주세요.');
}
export default function PaymentSection({ config, onChanged, onContactSaved, sectionId = "plan" }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [cancelMode, setCancelMode] = useState('period_end');
  const [terminationQuote, setTerminationQuote] = useState(null);
  const [plan, setPlan] = useState('STANDARD');
  const [upgradeQuote, setUpgradeQuote] = useState(null);
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [cardAlias, setCardAlias] = useState('');
  const [customer, setCustomer] = useState({ fullName:'', phoneNumber:'', email:'' });
  const [cards, setCards] = useState([]);
  const [methodId, setMethodId] = useState('');
  const [canRegister, setCanRegister] = useState(false);
  const provider = config.provider || 'PORTONE';
  const availableCards = usableCards(cards, provider);
  const hasRegisteredCards = availableCards.length > 0;
  const savedMethod = availableCards.find(card => card.id === methodId);
  const checkoutMethodId = useLocation().state?.checkoutMethodId;
  const loadCards = useCallback((methods, requestedId) => {
    const registered = methods.cards;
    const usable = usableCards(registered, provider);
    const preferred = requestedId != null ? usable.find(card => card.id === requestedId) : usable.find(card => card.is_default ?? card.selected);
    setCanRegister(Boolean(methods.can_register));
    setCards(registered);
    setMethodId(preferred?.id ?? (requestedId == null && usable.length === 1 ? usable[0].id : ''));
  }, [provider]);
  const startKey = useRef(null);
  const [saveContact, setSaveContact] = useState(false);
  const [contactMessage, setContactMessage] = useState('');
  const returnHandled = useRef(false);
  const signupHandled = useRef(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const retryKey = useRef(null);
  const reportSubscription = (verified) => {
    checkResult(verified);
    setMessage(verified.status === 'PAID' ? '결제가 완료되어 월간 구독이 시작되었습니다. 지금부터 유료 기능을 이용할 수 있어요.' : '첫 결제 상태를 확인 중입니다. 결제내역을 확인해 주세요.');
  };
  const load = useCallback(async () => { setData(await getPayments()); }, []);
  const perform = useCallback(async (action) => {
    setBusy(true); setError(''); setMessage('');
    try { await action(); await load(); }
    catch (e) { setError(paymentError(e)); await load().catch(() => {}); }
    finally { if (onChanged) await onChanged().catch(() => {}); setBusy(false); }
  }, [load, onChanged]);
  useEffect(() => { load().catch((e) => setError(paymentError(e))); }, [load]);
  useEffect(() => {
    if (returnHandled.current) return;
    const params = new URLSearchParams(window.location.search);
    const id = params.get('paymentId'); const billingKey = params.get('billingKey');
    if (!params.has('paymentReturn') && !params.has('billingReturn')) return;
    returnHandled.current = true;
    // Browser return only identifies the checkout; the server verifies its result.
    perform(async () => {
      if (params.get('code')) throw new Error(params.get('message') || '결제가 취소되었습니다.');
      if (params.has('paymentReturn') && (id || params.get('mobilpayIssue'))) {
        const verified = params.get('mobilpayIssue')
          ? await completeMobilpayRegistration(params.get('mobilpayIssue'))
          : await paymentPost(`orders/${encodeURIComponent(id)}/complete`);
        checkResult(verified);
        setMessage(verified.status === 'PAID' ? '꼬막 추가 구매가 완료되었습니다.' : '결제 상태 확인 중입니다. 결제 내역을 확인해 주세요.');
      }
      else if (params.get('mobilpayIssue')) reportSubscription(await completeMobilpayRegistration(params.get('mobilpayIssue')));
      else if (billingKey) reportSubscription(await paymentPost('subscriptions/activate', { billing_key:billingKey }));
      else throw new Error('결제 결과가 없습니다. 결제 내역을 확인해 주세요.');
      window.history.replaceState(null, '', `${window.location.pathname}#plan`);
    });
  }, [perform]);
  const sub = data?.subscription;
  const termination = pendingTermination(data);
  useEffect(() => {
    if (!termination?.status || busy) return;
    let stopped = false;
    let timer;
    const delay = termination.status === 'REVIEW' ? 30000 : 5000;
    async function check() {
      if (stopped) return;
      if (!document.hidden) {
        try {
          const latest = await getPayments();
          if (stopped) return;
          setData(latest);
          if (!pendingTermination(latest)) {
            await onChanged?.().catch(() => {});
            return;
          }
        } catch {
          // Keep checkout locked on a failed read and try again.
        }
      }
      if (!stopped) timer = setTimeout(check, delay);
    }
    timer = setTimeout(check, delay);
    return () => { stopped = true; clearTimeout(timer); };
  }, [termination?.id, termination?.status, busy, onChanged]);
  const active = Boolean(sub?.is_active);
  const canRetry = Boolean(sub?.can_retry_first_payment);
  const upgrading = dialog === 'change' && config.products[plan]?.amount > config.products[sub?.plan_code]?.amount;
  const newCard = canRegister && (!hasRegisteredCards || methodId === 'register');
  const needsContact = dialog === 'subscribe' && newCard;
  const immediateCancel = dialog === 'cancel' && cancelMode === 'immediate';
  const issue = paymentIssue({
    selectCard: dialog === 'subscribe' && !newCard && !savedMethod,
    alias: needsContact ? cardAlias : undefined, customer: needsContact && customer,
    consent: !accepted && (dialog === 'cancel' ? immediateCancel && '즉시 구독 종료 동의 항목에 체크해 주세요.' : true),
  });
  useEffect(() => {
    let cancelled = false;
    setUpgradeQuote(null);
    if (!upgrading) { setQuoteBusy(false); return; }
    setQuoteBusy(true); setError('');
    paymentPost('subscriptions/upgrade-quote', { plan_code:plan })
      .then((quote) => { if (!cancelled) setUpgradeQuote(quote); })
      .catch((e) => { if (!cancelled) setError(paymentError(e)); })
      .finally(() => { if (!cancelled) setQuoteBusy(false); });
    return () => { cancelled = true; };
  }, [upgrading, plan, sub?.plan_code]);
  const consent = { accepted:true, consent_version:config.policyVersion };
  const openDialog = async (mode) => {
    setAccepted(false); setError(''); setMessage(''); setCardAlias('');
    setCancelMode('period_end'); setTerminationQuote(null);
    setPlan(sub?.next_plan_code || sub?.plan_code || selectedPlan || 'STANDARD');
    if (mode === 'cancel') {
      setDialog(mode); setQuoteBusy(true);
      try { setTerminationQuote(await getTerminationPreview()); }
      catch (e) { setError(paymentError(e)); }
      finally { setQuoteBusy(false); }
      return;
    }
    if (mode === 'retry') retryKey.current = crypto.randomUUID();
    if (mode === 'subscribe') startKey.current = crypto.randomUUID();
    setSaveContact(false); setContactMessage('');
    if (mode === 'subscribe') {
      setBusy(true);
      try {
        const [profile, methods] = await Promise.all([getMyProfile(), getPaymentMethods()]);
        loadCards(methods);
        setCustomer(paymentContactFromProfile(profile));
      } catch (e) {
        setError(paymentError(e));
        return;
      } finally { setBusy(false); }
    }
    setDialog(mode);
  };
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromSignup = params.has('signupPlan');
    const direct = params.get('checkout') === '1';
    const currentPlan = active || canRetry ? sub?.next_plan_code || sub?.plan_code : null;
    const selected = params.get('signupPlan') || params.get('choosePlan') ||
      (direct ? currentPlan || 'STANDARD' : null);
    if (!data || termination || signupHandled.current || !['BASIC','STANDARD','PRO'].includes(selected)) return;
    signupHandled.current = true;
    setSelectedPlan(selected);
    setPlan(selected);
    params.delete('checkout');
    params.delete('signupPlan');
    params.delete('choosePlan');
    window.history.replaceState(null, '', `${window.location.pathname}${params.size ? `?${params}` : ''}#plan`);
    if (active) {
      if (fromSignup) setMessage('이미 구독 중입니다. 요금제를 바꾸려면 요금제 변경을 이용해 주세요.');
      else setDialog('change');
      return;
    }
    setBusy(true); setError(''); setAccepted(false); setSaveContact(false);
    Promise.all([getMyProfile(), getPaymentMethods()]).then(([profile, methods]) => {
      loadCards(methods, checkoutMethodId);
      startKey.current = crypto.randomUUID();
      setCustomer(paymentContactFromProfile(profile));
      if (canRetry) retryKey.current = crypto.randomUUID();
      setDialog(canRetry ? 'retry' : 'subscribe');
      if (fromSignup) setMessage('가입이 완료되었습니다. 선택한 요금제의 결제를 완료하면 유료 이용이 시작됩니다.');
    }).catch((e) => setError(paymentError(e)))
      .finally(() => setBusy(false));
  }, [data, active, canRetry, checkoutMethodId, loadCards, termination, sub?.next_plan_code, sub?.plan_code]);

  const purchase = async () => {
    if (!accepted) return;
    if (!newCard) {
      if (!savedMethod) throw new Error('결제수단 관리에서 카드를 등록하고 사용할 카드를 선택해 주세요.');
      startKey.current ||= crypto.randomUUID();
      const verified = await paymentPost('subscriptions/start', { ...consent, plan_code:plan, idempotency_key:startKey.current, method_id:savedMethod.id });
      reportSubscription(verified);
      return;
    }
    const contact = normalizedPaymentContact(customer);
    if (!contact) throw new Error('결제자 이름·휴대폰 번호·이메일을 확인해 주세요.');
    if (!cardAlias.trim()) throw new Error('카드 별칭을 입력해 주세요.');
    const popup = createPaymentPopup(config.provider);
    try {
      if (saveContact) {
        let updated;
        try {
          updated = await savePaymentContact({ name:contact.fullName, phone:contact.phoneNumber, email:contact.email });
        } catch {
          throw new Error('내정보 저장에 실패했습니다. 결제는 요청되지 않았습니다. 다시 시도하거나 저장 체크를 해제해 주세요.');
        }
        onContactSaved?.(updated);
        setContactMessage(updated.pending_email ? '결제자 정보를 저장했습니다. 변경한 이메일은 내정보에서 인증해 주세요.' : '결제자 정보를 내정보에 저장했습니다.');
        setSaveContact(false);
      }
      if (!cardAlias.trim()) throw new Error('카드 별칭을 입력해 주세요.');
      const request = await paymentPost('subscriptions/prepare', { ...consent, plan_code:plan, alias:cardAlias.trim() });
      const result = await openBillingKey(request, contact, undefined, popup);
      if (!result) return;
      if (result.code) throw new Error(result.message || '카드 등록이 취소되었습니다.');
      if (result.mobilpayIssue) {
        setDialog(null);
        const verified = await completeMobilpayRegistration(result.mobilpayIssue);
        reportSubscription(verified);
        return;
      }
      if (!result.billingKey) throw new Error('카드 등록 결과가 없습니다.');
      const verified = await paymentPost('subscriptions/activate', { billing_key:result.billingKey });
      reportSubscription(verified);
    } catch (error) { popup?.close(); throw error; }
  };
  return <><Paper id={sectionId} variant="outlined" sx={{ p:{ xs:2, md:3 }, mb:3, borderRadius:3 }}>
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} alignItems="center"><Typography variant="h6" fontWeight={800}>월간 구독권</Typography></Stack>
      <Typography variant="body2" color="text.secondary">보조개의 보험 제안서 분석·보고서 생성 기능을 이용하는 월간 구독 상품입니다.</Typography>
      <Alert severity="info"><Stack spacing={1}>
        {config.billingTestMode && <Typography variant="body2">{config.provider === 'MOBILPAY' ? 'KG파이낸셜 테스트 정기결제입니다. 실제 카드 승인이 발생할 수 있습니다.' : 'KG이니시스 정기결제는 테스트 채널입니다.'}</Typography>}
        <Typography variant="body2">{monthlyValidity}</Typography>
        <Typography variant="body2">{upgradeValidity}</Typography>
      </Stack></Alert>
      {error && !dialog && <Alert severity="error">{error}</Alert>}{message && <Alert severity="success">{message}</Alert>}
      {new URLSearchParams(window.location.search).has('mobilpayIssue') && <Button aria-busy={busy} disabled={busy} onClick={() => perform(async () => {
        checkResult(await completeMobilpayRegistration(new URLSearchParams(window.location.search).get('mobilpayIssue')));
        window.history.replaceState(null, '', `${window.location.pathname}#plan`);
      })}>결제 결과 확인</Button>}
      {!data && !error && <CircularProgress size={24} />}
      {termination && <Alert severity="info">{termination.status === 'REVIEW' ? '구독 해지·환불 내역을 검토 중입니다.' : '구독 해지·환불을 처리 중입니다.'} 처리가 완료되면 다시 구독할 수 있습니다.</Alert>}
      {data && <Box><Typography fontWeight={700}>{active ? `${config.products[sub.current_plan_code]?.name} · ${subscriptionStatuses[sub.status] || '상태 확인 필요'}` : '프리 요금제'}</Typography>
        {active && <Typography variant="body2" fontWeight={700}>현재 구독 이용기간 종료: {date(sub.period_end)} (한국 시간)</Typography>}
        {!active && sub && sub.status !== 'CANCELED' && !sub.period_end && <Typography variant="body2">{sub.status === 'PENDING' ? '첫 결제 대기 중입니다.' : '첫 결제가 완료되지 않았습니다.'} 첫 결제 승인 후 이용기간이 시작됩니다.</Typography>}
        {active && sub.next_plan_code && sub.next_plan_code !== sub.plan_code && <Typography>다음 결제부터 {config.products[sub.next_plan_code]?.name}</Typography>}
        {sub?.status === 'FAILED' && <Alert severity="warning">결제 실패로 구독이 갱신되지 않았습니다. 자동 재결제는 하지 않습니다.</Alert>}
      </Box>}
      <Stack direction={{ xs:'column', sm:'row' }} spacing={1}>
        {active ? <Button className="profile-plan-primary" variant="contained" aria-busy={Boolean(busy)} data-disabled-reason="구독 해지가 진행 중입니다. 해지 처리가 끝난 뒤 다시 시도해 주세요." disabled={busy || Boolean(termination)} onClick={() => openDialog('change')}>요금제 변경</Button> : <Button className="profile-plan-primary" variant="contained" aria-busy={Boolean(busy)} data-disabled-reason={termination ? '구독 해지 처리가 진행 중입니다.' : '구독 정보를 불러오지 못했습니다. 다시 조회해 주세요.'} disabled={busy || !data || Boolean(termination)} onClick={() => openDialog(canRetry ? 'retry' : 'subscribe')}>{canRetry ? '요금제 선택·재결제' : '구독 시작'}</Button>}
        <Button component={Link} to="/payment-methods" aria-busy={busy} disabled={busy}>결제수단 관리</Button>
        {active && <Button color="warning" aria-busy={Boolean(busy)} data-disabled-reason="구독 해지가 진행 중입니다. 해지 처리가 끝난 뒤 다시 시도해 주세요." disabled={busy || Boolean(termination)} onClick={() => openDialog('cancel')}>구독 해지</Button>}
      </Stack>
      {active && config.products.TOPUP && !busy && !dialog && <TopupLink compact product={config.products.TOPUP} />}
      <Alert severity="info">{REFUND_NOTICE} 환불은 결제한 카드로 처리됩니다. 자세한 기준은 <Link to="/terms">이용약관</Link>에서 확인해 주세요.</Alert>
      <Button component={Link} to="/payment-history" variant="text">결제내역 보기</Button>
      <Button aria-busy={busy} disabled={busy} onClick={() => perform(load)}>새로고침</Button>
    </Stack>
  </Paper>
    <SubscriptionDialog open={Boolean(dialog)} busy={busy} onClose={() => setDialog(null)}
      title={dialog === 'cancel' ? '구독 해지' : dialog === 'change' ? '요금제 변경' : dialog === 'retry' ? '요금제 선택·첫 결제 재시도' : hasRegisteredCards ? '결제 확인' : '구독 시작·카드 등록'}>
      <DialogContent dividers>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          {dialog === 'cancel' ? <>
            <RadioGroup value={cancelMode} onChange={(e) => setCancelMode(e.target.value)}>
              <FormControlLabel value="period_end" disabled={busy} control={<Radio />} label="이용기간 종료 후 해지" />
              <FormControlLabel value="immediate" disabled={busy} control={<Radio />} label="즉시 구독 종료·환불 확인" />
            </RadioGroup>
            {quoteBusy && <CircularProgress size={24} />}
            {terminationQuote?.topup_cockles > 0 && <Alert severity="info">
              {topupRefundNotice(terminationQuote)}
              {cancelMode === 'period_end' && ' 실제 환불액은 이용기간 종료 시점의 잔량에 따라 달라집니다.'}
            </Alert>}
            {cancelMode === 'period_end' ? <Alert severity="info">{date(sub?.period_end)}까지 이용하고 다음 자동 결제부터 중단합니다. 이미 결제한 구독료는 환불하지 않습니다.</Alert> : <>
              <Alert severity="warning">구독을 즉시 종료하며 남은 월 제공량은 소멸합니다. 안내된 환불 기준에 따라 처리합니다.</Alert>
              {terminationQuote && <>
                <Typography fontWeight={700}>예상 구독료 환불액: {(terminationQuote.subscription_amount ?? terminationQuote.amount).toLocaleString()}원</Typography>
                {terminationQuote.topup_cockles > 0 && <Typography fontWeight={800}>예상 총 환불액: {terminationQuote.amount.toLocaleString()}원</Typography>}
              </>}
              <Typography variant="body2" color="text.secondary">구독료 환불 기준은 다음과 같습니다. {REFUND_NOTICE} 표시 금액은 자동 처리 가능한 환불액이며 최종 사용 내역은 서버에서 다시 확인합니다.</Typography>
              {terminationQuote?.requires_review && <Alert severity="warning">자동 환불 대상이 아닌 결제 또는 확인 중인 결제가 있습니다. 즉시 종료하면 이용은 중단되고, 해당 환불은 관리자 검토 후 결정됩니다. 위 금액에는 검토 대상 금액이 포함되지 않습니다.</Alert>}
              <FormControlLabel control={<Checkbox data-guide-field="consent" checked={accepted} disabled={busy} onChange={(e) => setAccepted(e.target.checked)} />} label="즉시 이용 종료·남은 월 제공량 소멸 및 안내된 환불 처리 방식에 동의합니다." />
            </>}
          </> : <>
          {dialog === 'change' ? <Alert severity="info">{upgrading ? '남은 이용기간의 요금 차액을 등록된 카드로 결제하면 즉시 업그레이드됩니다. 다음 결제일은 유지됩니다.' : '상위 요금제는 남은 기간의 차액 결제 후 즉시 적용되고, 하위 요금제는 다음 결제부터 적용됩니다. 기존 결제일과 등록된 카드는 유지됩니다.'}</Alert> : dialog === 'retry' ? <Alert severity="info">등록된 카드로 선택한 요금제의 첫 결제를 다시 요청합니다. 승인되면 이용기간이 시작되고 이후 매월 자동 결제됩니다.</Alert> : <Typography variant="body2">{dialog === 'subscribe' ? !newCard ? '선택한 결제수단으로 첫 구독 결제를 진행합니다.' : `새 카드를 등록하고 첫 구독료 ${config.products[plan]?.amount.toLocaleString()}원을 결제합니다. 승인되면 구독이 시작되며 다음 달부터 같은 카드로 자동결제됩니다.` : `결제자 정보를 확인한 뒤 ${config.provider === 'MOBILPAY' ? 'KG파이낸셜' : 'KG이니시스'} 결제창으로 이동합니다.`}</Typography>}
          {dialog === 'change' && sub?.cancel_at_period_end && <Alert severity="warning">{upgrading ? '차액 결제가 승인되면 자동 갱신 해지를 철회하고 다음 결제일부터 새 요금제 전액으로 자동 결제를 재개합니다.' : '자동 갱신 해지를 철회하고 선택한 요금제로 다음 회차부터 자동 결제를 재개합니다.'}</Alert>}
          <PlanOptions products={config.products} plan={plan} busy={busy || quoteBusy}
            onChange={code => { setAccepted(false); setUpgradeQuote(null); setPlan(code); }} />
          <Alert severity="info"><Stack spacing={1}>
            <Typography variant="body2">{monthlyValidity}</Typography>
            {dialog === 'change' && <Typography variant="body2">{upgradeValidity}</Typography>}
            {active && <Typography variant="body2" fontWeight={700}>현재 구독 이용기간 종료: {date(sub.period_end)} (한국 시간)</Typography>}
          </Stack></Alert>
          {upgrading && quoteBusy && <CircularProgress size={24} />}
          {upgrading && upgradeQuote && <Paper variant="outlined" sx={{ p:2 }}><Stack spacing={0.5}>
            <Typography fontWeight={700}>지금 결제할 차액: {upgradeQuote.amount.toLocaleString()}원</Typography>
            <Typography>현재 이용기간 종료: {date(upgradeQuote.expiresAt)} (한국 시간)</Typography>
            <Typography>다음 회차 결제: {upgradeQuote.nextAmount.toLocaleString()}원</Typography>
            <Typography variant="caption" color="text.secondary">남은 기간 비례 계산 · 금액 원 미만 버림 · 견적은 10분간 유효합니다.</Typography>
          </Stack></Paper>}
          {dialog === 'subscribe' && (hasRegisteredCards || !canRegister) && <Stack spacing={1} alignItems="flex-start">
            {availableCards.length > 0 ? <CardSelector cards={availableCards} value={methodId} busy={busy} allowRegistration={canRegister}
              onChange={id => { setMethodId(id); setAccepted(false); setError(''); setSaveContact(false); startKey.current = crypto.randomUUID(); }} /> : <Alert severity="warning">구독에 사용할 수 있는 등록 카드가 없습니다.</Alert>}
            <Button disabled={busy} data-guide-field="method" component={Link} to={`/payment-methods?plan=${encodeURIComponent(plan)}`}>결제수단 관리</Button>
          </Stack>}
          {needsContact && <>
            <CardAlias value={cardAlias} onChange={setCardAlias} busy={busy} />
            <PaymentContactFields {...{ customer, setCustomer, busy, saveContact, setSaveContact }} />
            {contactMessage && <Alert severity="info">{contactMessage}</Alert>}
          </>}
          {dialog === 'subscribe' && <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography fontWeight={700}>오늘 결제 금액</Typography>
            <Typography fontWeight={850} fontSize={21}>{config.products[plan].amount.toLocaleString()}원</Typography>
          </Stack>}
          <FormControlLabel control={<Checkbox data-guide-field="consent" checked={accepted} disabled={busy} onChange={(e) => setAccepted(e.target.checked)} />} label={<Typography variant="body2">{needsContact && '새 카드 저장 및 정기결제 사용에 동의합니다. '}<Link to="/terms" target="_blank">이용약관</Link>, 월 자동결제·이용기간 종료 시 미사용 이용량 소멸·이월 불가 및 환불 기준을 확인하고 동의합니다. {REFUND_NOTICE}</Typography>} />
          </>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button aria-busy={busy} disabled={busy} onClick={() => setDialog(null)}>닫기</Button>
        {error && <Button component={Link} to="/payment-history" aria-busy={busy} disabled={busy}>결제 내역 확인</Button>}
        <PaymentAction variant="contained" issue={issue}
          className={dialog === 'subscribe' ? 'profile-subscribe-submit' : undefined}
          disabled={busy || quoteBusy || (immediateCancel && !terminationQuote) || (upgrading && !upgradeQuote)}
          aria-busy={Boolean(busy || quoteBusy)} data-disabled-reason={busy || quoteBusy ? '결제 정보를 확인하고 있습니다.' : '결제 또는 환불 금액을 확인한 후 진행해 주세요.'} onClick={() => perform(async () => {
          if (dialog === 'cancel') {
            if (cancelMode === 'period_end') { await paymentPost('subscriptions/cancel'); setMessage('자동 갱신을 해지했습니다. 현재 이용기간 종료까지 이용할 수 있습니다. 종료 시 남은 추가 충전 꼬막은 자동 환불됩니다.'); }
            else { const result = await paymentPost('subscriptions/terminate', { ...consent, expected_amount:terminationQuote.amount }); setMessage(`구독을 즉시 종료했습니다. 자동 처리 환불액은 ${result.amount.toLocaleString()}원입니다.${result.requires_review ? ' 별도 검토가 필요한 결제는 관리자 확인 후 안내합니다.' : ''} 처리 상태는 결제내역에서 확인해 주세요.`); }
          }
          else if (upgrading) { const verified = await paymentPost('subscriptions/upgrade', { ...consent, payment_id:upgradeQuote.paymentId }); checkResult(verified); setMessage(verified.status === 'PAID' ? '월간 구독권 업그레이드가 완료되었습니다.' : '차액 결제 상태를 확인 중입니다. 다시 결제하지 말고 결제내역을 확인해 주세요.'); }
          else if (dialog === 'change') { await paymentPost('subscriptions/change', { ...consent, plan_code:plan }); setMessage('다음 결제부터 요금제가 변경됩니다.'); }
          else if (dialog === 'retry') { const verified = await paymentPost('subscriptions/retry', { ...consent, plan_code:plan, idempotency_key:retryKey.current }); reportSubscription(verified); }
          else await purchase();
          setDialog(null);
        })}>{busy ? '처리 중…' : dialog === 'cancel' ? cancelMode === 'immediate' ? '즉시 종료·환불 확인' : '이용기간 종료 후 해지' : upgrading ? upgradeQuote ? `${upgradeQuote.amount.toLocaleString()}원 결제·즉시 변경` : '업그레이드 견적 확인' : dialog === 'change' ? '다음 결제부터 변경' : dialog === 'retry' ? `${config.products[plan].amount.toLocaleString()}원 재결제` : `${config.products[plan].amount.toLocaleString()}원 결제하고 구독 시작하기`}</PaymentAction>
      </DialogActions>
    </SubscriptionDialog>
  </>;
}
