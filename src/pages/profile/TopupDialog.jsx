/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, CircularProgress, DialogActions, DialogContent, FormControlLabel, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { getPaymentConfig, getPayments, getPaymentMethods, usableCards, createPaymentPopup, openPayment, completeMobilpayRegistration, paymentPost, paymentError } from '@/services/payment-service';
import { savePaymentContact } from '@/services/profile-service';
import { CardSelector, SubscriptionDialog } from './SubscriptionControls';
import PaymentContactFields from './PaymentContactFields';
import PaymentAction from './PaymentAction';
import { normalizedPaymentContact, paymentContactFromProfile, paymentIssue } from './payment-contact';

export default function TopupDialog({ profile, onContactSaved, onClose, onChanged }) {
  const [config, setConfig] = useState(null);
  const [cards, setCards] = useState([]);
  const [method, setMethod] = useState('');
  const [methodsError, setMethodsError] = useState(false);
  const [customer, setCustomer] = useState(() => paymentContactFromProfile(profile));
  const [saveContact, setSaveContact] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const key = useRef(null);
  const processing = useRef(false);

  useEffect(() => {
    let active = true;
    async function load() {
      const cfg = await getPaymentConfig();
      if (!cfg.eligible) throw new Error('단체에 속하지 않은 개인 회원만 추가 구매할 수 있습니다.');
      if (!cfg.enabled || !cfg.products?.TOPUP) throw new Error('현재 꼬막 추가 구매 서비스를 이용할 수 없습니다.');
      const billing = await getPayments();
      if (billing.termination_jobs?.some(job => ['PENDING', 'REVIEW'].includes(job.status)))
        throw new Error('구독 해지·환불 처리 중에는 추가 구매할 수 없습니다.');
      if (!billing.subscription?.is_active) throw new Error('카드로 결제한 유료 구독의 이용기간 중에만 추가 구매할 수 있습니다.');
      const methods = await getPaymentMethods().catch(() => null);
      if (!active) return;
      const available = usableCards(methods?.cards || [], cfg.provider);
      const preferred = available.find(card => card.is_default) || available.find(card => card.selected) || available[0];
      setCards(available);
      setMethod(preferred?.id || 'new');
      setMethodsError(!methods);
      setConfig(cfg);
    }
    load().catch(e => { if (active) setError(paymentError(e)); });
    return () => { active = false; };
  }, []);

  const product = config?.products.TOPUP;
  const price = product && product.amount.toLocaleString('ko-KR') + '원';
  const savedCard = cards.find(card => card.id === method);
  const needsContact = method === 'new' && config?.provider !== 'MOBILPAY';
  const issue = paymentIssue({
    selectCard: method !== 'new' && !savedCard,
    customer: needsContact && customer,
    consent: !accepted && '꼬막 추가 구매 및 1회 결제 동의 항목에 체크해 주세요.',
  });

  async function finish(verified) {
    setResult(verified.status || 'UNKNOWN');
    if (verified.status === 'PAID') await onChanged().catch(() => {});
  }

  async function purchase() {
    if (!product || processing.current || result || issue) return;
    processing.current = true;
    setBusy(true);
    setError('');
    let popup;
    let order;
    try {
      key.current ||= crypto.randomUUID();
      const consent = { accepted: true, consent_version: config.policyVersion, idempotency_key: key.current };
      if (savedCard) {
        const verified = await paymentPost('orders/saved', {
          ...consent, method_id: savedCard.id, expected_amount: product.amount, expected_cockles: product.cockles,
        });
        await finish(verified);
        return;
      }
      popup = createPaymentPopup(config.provider);
      const contact = needsContact ? normalizedPaymentContact(customer) : undefined;
      if (contact && saveContact) {
        const updated = await savePaymentContact({ name: contact.fullName, phone: contact.phoneNumber, email: contact.email });
        onContactSaved(updated);
        setSaveContact(false);
      }
      order = await paymentPost('orders', consent);
      if (!order.paymentId || (order.totalAmount != null && order.totalAmount !== product.amount))
        throw new Error('주문 정보가 변경되었습니다. 결제 금액을 다시 확인해 주세요.');
      const response = await openPayment(order, contact, popup);
      if (!response) {
        setResult('UNKNOWN');
        return;
      }
      if (response.code) {
        if (response.code === 'CHECKOUT_CANCELED') key.current = null;
        else setResult('FAILED');
        setError(response.message || '결제가 취소되었습니다.');
        return;
      }
      const verified = response.mobilpayIssue
        ? await completeMobilpayRegistration(response.mobilpayIssue)
        : await paymentPost('orders/' + encodeURIComponent(order.paymentId) + '/complete');
      await finish(verified);
    } catch (e) {
      popup?.close();
      const code = e.response?.data?.detail;
      if (code === 'topup_checkout_expired') key.current = null;
      else if (order || ['payment_pending_review', 'idempotency_conflict'].includes(code)
          || (savedCard && (!e.response || e.response.status >= 500))) setResult('UNKNOWN');
      setError(paymentError(e));
    } finally {
      processing.current = false;
      setBusy(false);
    }
  }

  return <SubscriptionDialog open title="꼬막 추가 구매" busy={busy} onClose={onClose} className="profile-billing-modal">
    <DialogContent dividers>
      <Stack spacing={2}>
        {!product && !error && <CircularProgress size={24} />}
        {error && <Alert severity="error">{error}</Alert>}
        {result === 'PAID' ? <Alert severity="success">{product.cockles}꼬막이 충전되었습니다.</Alert>
          : result ? <Alert severity="warning">{['FAILED','CANCELED'].includes(result) ? '결제가 완료되지 않았습니다.' : '결제 결과를 확인 중입니다. 다시 결제하지 말고 결제 내역을 확인해 주세요.'}</Alert>
          : product && <>
            <Stack direction="row" alignItems="center" spacing={1.5} sx={{ bgcolor:'#fffbeb', p:2, borderRadius:3 }}>
              <img src="/images/kkomak.svg" width="32" height="32" alt="" />
              <Typography fontWeight={900} flex={1}>{product.cockles}꼬막</Typography>
              <Typography fontWeight={900}>{price}</Typography>
            </Stack>
            <Typography variant="body2">한 번만 결제됩니다. 구매한 꼬막은 결제일부터 1년간 유효합니다. 구독을 해지하면 종료 시점에 남은 추가 충전 꼬막은 개당 66원씩 미환불 결제액 한도에서 자동 환불됩니다.</Typography>
            {methodsError && <Alert severity="warning">등록된 카드를 불러오지 못했습니다. 새 카드로 결제하거나 창을 닫고 다시 시도해 주세요.</Alert>}
            {cards.length > 0 && <CardSelector cards={cards} value={method} busy={busy} allowNew newLabel="새 카드로 1회 결제"
              onChange={value => { setMethod(value); setAccepted(false); setError(''); }} />}
            {savedCard && <Typography variant="body2">선택한 카드로 바로 결제합니다. 정기결제 카드는 변경되지 않습니다.</Typography>}
            {(savedCard ? config.billingTestMode : config.paymentTestMode) && <Alert severity="warning">테스트 결제 환경입니다. 실제 카드 승인이 발생할 수 있습니다.</Alert>}
            {needsContact && <PaymentContactFields {...{ customer, setCustomer, busy, saveContact, setSaveContact }} />}
            <FormControlLabel control={<Checkbox data-guide-field="consent" checked={accepted} disabled={busy}
              onChange={event => setAccepted(event.target.checked)} />}
              label={<Typography variant="body2"><Link to="/terms" target="_blank">이용약관과 환불 기준</Link>을 확인했으며, {product.cockles}꼬막 구매를 위해 {price}을 1회 결제하는 데 동의합니다.</Typography>} />
          </>}
      </Stack>
    </DialogContent>
    <DialogActions>
      <Button disabled={busy} aria-busy={busy} onClick={onClose}>닫기</Button>
      {result ? <Button variant="contained" component={Link} to={result === 'PAID' ? '/my-coins' : '/payment-history'}>
        {result === 'PAID' ? '내꼬막 보기' : '결제 내역 확인'}
      </Button> : product && <PaymentAction variant="contained" className="profile-conversion-submit" sx={{flex:1}}
        disabled={busy} aria-busy={busy} issue={issue} onClick={purchase}>{busy ? '결제 확인 중…' : price + ' 결제하기'}</PaymentAction>}
    </DialogActions>
  </SubscriptionDialog>;
}
