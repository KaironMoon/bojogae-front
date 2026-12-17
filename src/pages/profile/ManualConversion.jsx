/* eslint-disable react/prop-types */
import { createPortal } from 'react-dom';
import PaymentAction from './PaymentAction';
import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, FormControlLabel, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { planName } from '@/constants/plans';
import { REFUND_NOTICE } from '@/constants/refund-policy';
import { cancelManualConversion, completeMobilpayRegistration, createPaymentPopup, getManualConversion, openBillingKey, paymentError, paymentPost } from '@/services/payment-service';

import { PlanOptions, CardSelector, CardAlias } from './SubscriptionControls';
import PaymentContactFields from './PaymentContactFields';
import { paymentIssue, normalizedPaymentContact, paymentContactFromProfile } from './payment-contact';
import { getMyProfile, savePaymentContact } from '@/services/profile-service';

const formatDate = value => new Date(value).toLocaleString('ko-KR', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit',
});

export default function ManualConversion({ footer, cancelButton, busy, setBusy, policyVersion, onChanged, refreshPlan, onContactSaved }) {
  const [quote, setQuote] = useState(null);
  const [currentPlan, setCurrentPlan] = useState('');
  const [method, setMethod] = useState('');
  const [customer, setCustomer] = useState(() => paymentContactFromProfile({}));
  const [saveContact, setSaveContact] = useState(false);
  const [alias, setAlias] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const working = useRef(false);
  const request = useRef(null);

  useEffect(() => {
    let active = true;
    setQuote(null);
    setAccepted(false);
    setError('');
    Promise.all([getManualConversion(), getMyProfile()]).then(([data, profile]) => {
      if (!active) return;
      if (data.status === 'AVAILABLE' && !data.options?.[data.plan_code]) {
        setError('요금제를 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.');
        return;
      }
      setCustomer(paymentContactFromProfile(profile));
      setSaveContact(false);
      setCurrentPlan(data.plan_code);
      setQuote(data);
      setMethod(data.methods?.length === 1 ? data.methods[0].id : '');
    }).catch(err => {
      if (active) setError(paymentError(err));
    });
    return () => { active = false; };
  }, [revision]);

  async function checkStatus() {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    try {
      if (await refreshPlan()) setRevision(value => value + 1);
    } catch {
      setError('구독 상태를 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.');
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  const newCard = method === 'new' || quote?.methods?.length === 0;
  const contact = normalizedPaymentContact(customer);
  const issue = paymentIssue({
    selectCard: !newCard && !method, alias: newCard ? alias : undefined,
    customer: newCard && customer, consent: !accepted,
  });

  async function registerCard(consent) {
    const popup = createPaymentPopup('MOBILPAY');
    try {
      if (saveContact) {
        const updated = await savePaymentContact({ name: contact.fullName, phone: contact.phoneNumber, email: contact.email });
        onContactSaved?.(updated);
        setSaveContact(false);
      }
      const details = { ...consent, alias: alias.trim() };
      const registration = quote.charge_now
        ? await paymentPost('subscription/manual-conversion/prepare', details)
        : await paymentPost('methods/prepare', { accepted: true, consent_version: policyVersion, alias: details.alias });
      const auth = await openBillingKey(registration, contact, undefined, popup);
      if (auth?.code || !auth?.mobilpayIssue || auth.mobilpayIssue !== registration.issueId) {
        throw new Error(auth?.message || '카드 인증을 완료하지 못했습니다.');
      }
      if (quote.charge_now) {
        return { ...details, idempotency_key: registration.idempotency_key };
      }
      const card = await completeMobilpayRegistration(auth.mobilpayIssue);
      if (card.status !== 'REGISTERED' || !card.method_id || card.cancellation_pending) {
        throw new Error(card.status === 'VERIFICATION_FAILED'
          ? '카드 확인에 실패했습니다. 구독 상태를 확인한 뒤 다시 시도해 주세요.'
          : '카드 확인 결과를 기다리고 있습니다. 결제수단 관리에서 확인한 뒤 전환해 주세요.');
      }
      return { method_id: card.method_id };
    } finally {
      popup.close();
    }
  }

  async function submit(cancel = false) {
    if (working.current || !quote) return;
    if (cancel ? !quote.can_cancel || !quote.conversion_id : quote.status !== 'AVAILABLE' || issue) return;
    working.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (cancel) {
        await cancelManualConversion(quote.conversion_id);
        setMessage('자동결제 전환 예약을 취소했습니다. 수동 구독을 유지합니다.');
        request.current = null;
        setRevision(value => value + 1);
      } else {
        const consent = { plan_code: quote.plan_code, quote_id: quote.quote_id, accepted: true, consent_version: policyVersion };
        const card = newCard ? await registerCard(consent) : { method_id: method };
        let result;
        if (newCard && quote.charge_now) {
          result = await paymentPost('subscription/manual-conversion/confirm', card);
        } else {
          if (request.current?.quote !== quote.quote_id || request.current?.method !== card.method_id) {
            request.current = { quote: quote.quote_id, method: card.method_id, key: crypto.randomUUID() };
          }
          result = await paymentPost('subscription/manual-conversion', {
            ...consent, method_id: card.method_id, idempotency_key: request.current.key,
          });
        }
        setAccepted(false);
        setQuote({ ...quote, status: result.status });
        if (result.status === 'SCHEDULED' || result.status === 'CANCELED') {
          if (result.status === 'CANCELED') {
            request.current = null;
            setMessage('이미 취소된 전환 예약입니다. 현재 청구 조건을 다시 확인해 주세요.');
          }
          setRevision(value => value + 1);
        }
        if (result.status === 'PAID' || result.status === 'SCHEDULED') {
          // The parent dashboard refresh is independent of the monetary result.
          Promise.resolve(onChanged?.()).catch(() => {});
        } else if (result.status === 'FAILED') {
          request.current = null;
        }
      }
    } catch (err) {
      setQuote(null);
      setAccepted(false);
      setError(paymentError(err));
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  const price = quote && Number(quote.amount).toLocaleString('ko-KR') + '원';
  const firstDate = quote?.first_charge_at && formatDate(quote.first_charge_at);
  return <Stack spacing={1.5}>

    {message && <Alert severity="success">{message}</Alert>}
    {error && <Alert severity="warning">{error}</Alert>}
    {!quote && !error && <Typography role="status">첫 결제 일정을 확인하고 있습니다.</Typography>}
    {quote?.status === 'AVAILABLE' && <>
      <PlanOptions products={quote.options} current={currentPlan} plan={quote.plan_code} busy={busy}
        onChange={code => {
          const option = quote.options[code];
          setAccepted(false);
          setQuote({ ...quote, plan_code: code, amount: option.amount, quote_id: option.quote_id });
        }} />
      <Typography variant="body2">
        {quote.charge_now
          ? `현재 회차는 미납입니다. 전환을 확정하면 ${planName(quote.plan_code)} 이용료 ${price}을 즉시 결제합니다.`
          : `입금이 확인된 기간은 그대로 이용합니다. 첫 카드 결제는 ${firstDate}이며, 결제 금액은 ${price}입니다.`}
      </Typography>
      {quote.charge_now && quote.first_period_end && <Typography variant="body2">
        이번 결제는 현재 이용 회차에 적용됩니다. 다음 정기결제 예정일은 {formatDate(quote.first_period_end)}입니다.
      </Typography>}
      {quote.methods.length > 0 && <CardSelector cards={quote.methods} value={method} busy={busy} allowNew
        onChange={id => { setMethod(id); setAccepted(false); }} />}
      {newCard && <CardAlias className="profile-conversion-alias" label="새 카드 별칭" value={alias} busy={busy}
        onChange={value => { setAlias(value); setAccepted(false); }} />}
      {newCard && <PaymentContactFields {...{ customer, setCustomer, busy, saveContact, setSaveContact }} />}
        <FormControlLabel control={<Checkbox data-guide-field="consent" checked={accepted} disabled={busy || (!newCard && !method)}
          onChange={event => setAccepted(event.target.checked)} />}
          label={<Typography variant="body2">
            <Link to="/terms" target="_blank">이용약관</Link>과 환불 기준을 확인했습니다.{' '}
            {newCard && (quote.charge_now
              ? '정기결제를 위한 카드 저장에 동의합니다. '
              : '카드 저장과 확인용 1,000원 승인 및 전액 취소에 동의합니다. ')}
            {quote.charge_now
              ? `${planName(quote.plan_code)} 구독료 ${price}을 지금 결제하고 다음 결제일부터 매월 ${price} 자동결제에 동의합니다.`
              : `${firstDate}부터 ${planName(quote.plan_code)} 구독료 매월 ${price} 자동결제에 동의합니다.`}
          </Typography>} />
        <Typography variant="caption" color="text.secondary">{REFUND_NOTICE}</Typography>
        {footer && createPortal(<>
          {cancelButton}
          <PaymentAction className="profile-conversion-submit" sx={{ flex: 1 }} variant="contained"
            issue={issue} aria-busy={busy} disabled={busy} onClick={() => submit()}>
          {busy ? '처리 중…' : newCard ? (quote.charge_now ? `카드 등록하고 ${price} 결제` : '카드 등록하고 자동결제로 전환') : quote.charge_now ? `${price} 결제하고 전환` : '자동결제 전환 예약'}
          </PaymentAction>
        </>, footer)}
    </>}
    {quote?.status !== 'AVAILABLE' && quote?.status !== 'PAID' && footer && createPortal(cancelButton, footer)}
    {quote?.status === 'SCHEDULED' && <Alert severity="success">{planName(quote.plan_code)} 자동결제 전환이 예약됐습니다. 첫 결제는 {firstDate}, 금액은 {price}입니다.</Alert>}
    {quote?.status === 'PENDING' && <Alert severity="info">{quote.can_cancel
      ? '예약된 첫 결제가 처리 대기 중입니다. 청구 전에 전환 예약을 취소할 수 있습니다.'
      : '첫 카드 결제 결과를 확인하고 있습니다. 결과가 확인되면 구독 상태에 반영됩니다.'}</Alert>}
    {quote?.can_cancel && <Button variant="outlined" aria-busy={busy} disabled={busy} onClick={() => submit(true)}>전환 예약 취소</Button>}
    {quote?.status === 'PAID' && <Alert severity="success">첫 카드 결제가 승인되어 자동결제 구독으로 전환됐습니다.</Alert>}
    {quote?.status === 'FAILED' && <Alert severity="warning">첫 카드 결제가 실패했습니다. 결제수단과 구독 상태를 확인해 주세요.</Alert>}
    {(error || ['PENDING', 'PAID', 'FAILED'].includes(quote?.status)) &&
      <Button variant="outlined" aria-busy={busy} disabled={busy} onClick={checkStatus}>구독 상태 확인</Button>}
  </Stack>;
}
