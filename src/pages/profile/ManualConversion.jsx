/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, FormControlLabel, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { planName } from '@/constants/plans';
import { REFUND_NOTICE } from '@/constants/refund-policy';
import { cancelManualConversion, completeMobilpayRegistration, createPaymentPopup, getManualConversion, openBillingKey, paymentError, paymentPost } from '@/services/payment-service';

import PaymentContactFields from './PaymentContactFields';
import { normalizedPaymentContact, paymentContactFromProfile } from './payment-contact';
import { getMyProfile, savePaymentContact } from '@/services/profile-service';

const formatDate = value => new Date(value).toLocaleString('ko-KR', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit',
});

export default function ManualConversion({ policyVersion, onChanged, refreshPlan, onContactSaved }) {
  const [quote, setQuote] = useState(null);
  const [method, setMethod] = useState('');
  const [customer, setCustomer] = useState(() => paymentContactFromProfile({}));
  const [saveContact, setSaveContact] = useState(false);
  const [alias, setAlias] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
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
      setCustomer(paymentContactFromProfile(profile));
      setSaveContact(false);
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
  const ready = accepted && (newCard ? Boolean(alias.trim() && contact) : Boolean(method));

  async function registerCard() {
    const popup = createPaymentPopup('MOBILPAY');
    try {
      if (saveContact) {
        const updated = await savePaymentContact({ name: contact.fullName, phone: contact.phoneNumber, email: contact.email });
        onContactSaved?.(updated);
        setSaveContact(false);
      }
      const registration = await paymentPost('methods/prepare', {
        accepted: true, consent_version: policyVersion, alias: alias.trim(),
      });
      const auth = await openBillingKey(registration, contact, undefined, popup);
      if (auth?.code || !auth?.mobilpayIssue) throw new Error(auth?.message || '카드 인증을 완료하지 못했습니다.');
      const card = await completeMobilpayRegistration(auth.mobilpayIssue);
      if (card.status !== 'REGISTERED' || !card.method_id || card.cancellation_pending) {
        throw new Error(card.status === 'VERIFICATION_FAILED'
          ? '카드 확인에 실패했습니다. 구독 상태를 확인한 뒤 다시 시도해 주세요.'
          : '카드 확인 결과를 기다리고 있습니다. 결제수단 관리에서 확인한 뒤 전환해 주세요.');
      }
      return card.method_id;
    } finally {
      popup.close();
    }
  }

  async function submit(cancel = false) {
    if (working.current || !quote) return;
    if (cancel ? !quote.can_cancel || !quote.conversion_id : quote.status !== 'AVAILABLE' || !ready) return;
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
        const cardId = newCard ? await registerCard() : method;
        if (request.current?.quote !== quote.quote_id || request.current?.method !== cardId) {
          request.current = { quote: quote.quote_id, method: cardId, key: crypto.randomUUID() };
        }
        const result = await paymentPost('subscription/manual-conversion', {
          quote_id: quote.quote_id, method_id: cardId, accepted: true, consent_version: policyVersion,
          idempotency_key: request.current.key,
        });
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
    <Typography component="h3" variant="subtitle1" fontWeight={800}>자동결제로 전환</Typography>
    {message && <Alert severity="success">{message}</Alert>}
    {error && <Alert severity="warning">{error}</Alert>}
    {!quote && !error && <Typography role="status">첫 결제 일정을 확인하고 있습니다.</Typography>}
    {quote?.status === 'AVAILABLE' && <>
      <Typography variant="body2">
        {quote.charge_now
          ? `현재 회차는 미납입니다. 전환을 확정하면 ${planName(quote.plan_code)} 이용료 ${price}을 즉시 결제합니다.`
          : `입금이 확인된 기간은 그대로 이용합니다. 첫 카드 결제는 ${firstDate}이며, 결제 금액은 ${price}입니다.`}
      </Typography>
      {quote.charge_now && quote.first_period_end && <Typography variant="body2">
        이번 결제는 현재 이용 회차에 적용됩니다. 다음 정기결제 예정일은 {formatDate(quote.first_period_end)}입니다.
      </Typography>}
      {quote.methods.length > 0 && <TextField select label="자동결제 카드" value={method} disabled={busy}
        onChange={event => { setMethod(event.target.value); setAccepted(false); }}>
        {quote.methods.map(card => <MenuItem key={card.id} value={card.id}>
          {[card.alias || card.name || '등록 카드', card.number].filter(Boolean).join(' · ')}
        </MenuItem>)}
        <MenuItem value="new">새 카드 등록</MenuItem>
      </TextField>}
      {newCard && <TextField className="profile-conversion-alias" label="새 카드 별칭" required value={alias} disabled={busy}
        slotProps={{ htmlInput: { maxLength: 50 } }} helperText="예: 생활비 카드 · 카드번호는 입력하지 마세요."
        onChange={event => { setAlias(event.target.value); setAccepted(false); }} />}
      {newCard && <PaymentContactFields {...{ customer, setCustomer, busy, saveContact, setSaveContact }} />}
        <FormControlLabel control={<Checkbox checked={accepted} disabled={busy || (!newCard && !method)}
          onChange={event => setAccepted(event.target.checked)} />}
          label={<Typography variant="body2">{newCard && '카드 저장 및 확인용 1,000원 승인·전액 취소에 동의합니다. '}<Link to="/terms" target="_blank">이용약관</Link>과 환불 기준을 확인했으며, 선택한 카드로 {quote.charge_now ? '지금부터' : '위 첫 결제일부터'} 매월 {price} 자동결제에 동의합니다.</Typography>} />
        <Typography variant="caption" color="text.secondary">{REFUND_NOTICE}</Typography>
        <Button className="profile-conversion-submit" variant="contained" disabled={busy || !ready} onClick={() => submit()}>
          {busy ? '처리 중…' : newCard ? (quote.charge_now ? `카드 등록하고 ${price} 결제` : '카드 등록하고 자동결제로 전환') : quote.charge_now ? `${price} 결제하고 전환` : '자동결제 전환 예약'}
        </Button>
    </>}
    {quote?.status === 'SCHEDULED' && <Alert severity="success">자동결제 전환이 예약됐습니다. 첫 결제는 {firstDate}, 금액은 {price}입니다.</Alert>}
    {quote?.status === 'PENDING' && <Alert severity="info">{quote.can_cancel
      ? '예약된 첫 결제가 처리 대기 중입니다. 청구 전에 전환 예약을 취소할 수 있습니다.'
      : '첫 카드 결제 결과를 확인하고 있습니다. 결과가 확인되면 구독 상태에 반영됩니다.'}</Alert>}
    {quote?.can_cancel && <Button variant="outlined" disabled={busy} onClick={() => submit(true)}>전환 예약 취소</Button>}
    {quote?.status === 'PAID' && <Alert severity="success">첫 카드 결제가 승인되어 자동결제 구독으로 전환됐습니다.</Alert>}
    {quote?.status === 'FAILED' && <Alert severity="warning">첫 카드 결제가 실패했습니다. 결제수단과 구독 상태를 확인해 주세요.</Alert>}
    {(error || ['PENDING', 'PAID', 'FAILED'].includes(quote?.status)) &&
      <Button variant="outlined" disabled={busy} onClick={checkStatus}>구독 상태 확인</Button>}
  </Stack>;
}
