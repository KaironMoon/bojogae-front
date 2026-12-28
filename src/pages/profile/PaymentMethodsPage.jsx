import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import CreditCardRoundedIcon from '@mui/icons-material/CreditCardRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import { normalizedPaymentContact, paymentIssue } from './payment-contact';
import PaymentAction from './PaymentAction';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import api from '@/services/api-caller';
import { getMyProfile } from '@/services/profile-service';
import { usableCards, getPaymentConfig, createPaymentPopup, openBillingKey, completeMobilpayRegistration, paymentError, paymentPost } from '@/services/payment-service';

const pendingStatuses = ['REVOKING','SCHEDULING','RESTORING','REVIEW'];
const deleteReasons = {
  payment_method_in_use: '이 카드에 연결된 구독이나 결제 예약이 있어 삭제할 수 없습니다.',
  payment_pending_review: '결제 상태 확인이 끝난 뒤 삭제할 수 있습니다.',
};

export default function PaymentMethodsPage() {
  const [returnToTopup] = useState(() => new URLSearchParams(window.location.search).get('topupReturn') === '1');
  const [returnPlan] = useState(() => { const value = new URLSearchParams(window.location.search).get('plan'); return ['BASIC','STANDARD','PRO'].includes(value) ? value : null; });
  const checkoutTo = returnPlan ? `/profile?choosePlan=${returnPlan}#plan` : '/profile?checkout=1#plan';
  const [registration, setRegistration] = useState(null);
  const [config, setConfig] = useState(null);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [dialog, setDialog] = useState(null);
  const [target, setTarget] = useState(null);
  const [accepted, setAccepted] = useState(false);
  const [alias, setAlias] = useState('');
  const [plan, setPlan] = useState('BASIC');
  const [customer, setCustomer] = useState({ fullName:'', phoneNumber:'', email:'' });
  const handled = useRef(false);
  const pendingKey = useRef(null);
  const retryKey = useRef(null);
  const load = useCallback(async () => {
    const result = (await api.get('/api/v1/payments/methods')).data;
    setData(result);
    return result;
  }, []);
  const registrationResult = (result) => {
    setRegistration(result.status === 'REGISTERED' ? result : null);
    if (result.status === 'VERIFICATION_FAILED') setError('카드 등록 확인 결제가 실패했습니다. 카드가 등록되지 않았습니다.');
    else if (result.status !== 'REGISTERED') setMessage('1,000원 승인·취소 결과를 확인 중입니다. 카드 등록 상태 확인을 눌러 주세요.');
    else setMessage(result.cancellation_pending ? '카드 등록 확인용 1,000원 승인 취소를 요청했습니다.' : '카드 등록 확인용 1,000원이 전액 취소되었습니다.');
  };
  const confirm = useCallback(async (key, policyVersion) => {
    const result = await paymentPost('methods/confirm', { billing_key:key, accepted:true, consent_version:policyVersion });
    registrationResult(result);
    pendingKey.current = null;
    window.history.replaceState(null, '', `${window.location.pathname}${returnPlan ? `?plan=${encodeURIComponent(returnPlan)}` : ''}`);
  }, [returnPlan]);
  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    (async () => {
      try {
        const cfg = await getPaymentConfig();
        setConfig(cfg);
        if (!cfg.enabled || !cfg.eligible) return;
        const params = new URLSearchParams(window.location.search);
        if (params.has('cardRegistrationReturn') || params.has('cardChangeReturn')) {
          if (params.get('code')) {
            window.history.replaceState(null, '', `${window.location.pathname}${returnPlan ? `?plan=${encodeURIComponent(returnPlan)}` : ''}`);
            throw new Error(params.get('message') || '카드 등록이 취소되었습니다.');
          }
          if (params.get('mobilpayIssue')) {
            registrationResult(await completeMobilpayRegistration(params.get('mobilpayIssue')));
            window.history.replaceState(null, '', `${window.location.pathname}${returnPlan ? `?plan=${encodeURIComponent(returnPlan)}` : ''}`);
          } else {
            pendingKey.current = params.get('billingKey');
            if (!pendingKey.current) throw new Error('카드 등록 결과가 없습니다. 다시 등록해 주세요.');
            await confirm(pendingKey.current, cfg.policyVersion);
          }
        }
        await load();
      } catch (e) { setError(paymentError(e)); }
      finally { setBusy(false); }
    })();
  }, [confirm, load, returnPlan]);
  const perform = async (action) => {
    setBusy(true); setError(''); setMessage(''); setRegistration(null);
    try { await action(); await load(); }
    catch (e) { setError(paymentError(e)); await load().catch(() => {}); }
    finally { setBusy(false); }
  };
  const open = async () => {
    setBusy(true); setError(''); setAccepted(false); setAlias('');
    try {
      const profile = await getMyProfile();
      setCustomer({ fullName:profile.name || '', phoneNumber:profile.phone || '', email:profile.pending_email || profile.email || '' });
      setDialog('card');
    } catch (e) { setError(paymentError(e)); }
    finally { setBusy(false); }
  };
  const register = async () => {
    const contact = normalizedPaymentContact(customer);
    if (!contact) throw new Error('결제자 이름·휴대폰 번호·이메일을 확인해 주세요.');
    if (!alias.trim()) throw new Error('카드 별칭을 입력해 주세요.');
    const popup = createPaymentPopup(config.provider);
    try {
      const request = await paymentPost('methods/prepare', { accepted:true, consent_version:config.policyVersion, alias:alias.trim() });
      const result = await openBillingKey(request, contact, `/payment-methods?cardRegistrationReturn=1${returnPlan ? `&plan=${encodeURIComponent(returnPlan)}` : ''}`, popup);
      if (!result) return;
      if (result.code) throw new Error(result.message || '카드 등록이 취소되었습니다.');
      if (result.mobilpayIssue) {
        setDialog(null);
        registrationResult(await completeMobilpayRegistration(result.mobilpayIssue));
        return;
      }
      if (!result.billingKey) throw new Error('카드 등록 결과가 없습니다.');
      pendingKey.current = result.billingKey;
      setDialog(null);
      await confirm(result.billingKey, config.policyVersion);
    } catch (error) { popup?.close(); throw error; }
  };
  const issue = paymentIssue({
    alias: ['card', 'alias'].includes(dialog) ? alias : undefined,
    customer: dialog === 'card' && customer,
    consent: !accepted && (dialog === 'card' ? '카드 등록 동의 항목에 체크해 주세요.' : dialog === 'retry'),
  });
  const pending = pendingStatuses.includes(data?.change_status) || Boolean(data?.verification);
  const available = usableCards(data?.cards || [], config?.provider);
  const registered = available.find(card => card.id === registration?.method_id);
  const card = registered || available.find(item => item.is_default ?? item.selected) || (available.length === 1 ? available[0] : null);
  const canSubscribe = data && !data.plan_code && !data.termination_pending && !pending && !pendingKey.current && !busy && !error;
  const registrationTiming = config?.registerCardWhileCancelPending ? '취소 요청 후 카드를 목록에 추가합니다.' : '취소 확인 후 카드를 목록에 추가합니다.';
  const cardActionReason = data?.termination_pending ? '구독 해지 처리가 진행 중입니다.'
    : data?.verification || pendingKey.current ? '카드 등록 결과를 먼저 확인해 주세요.'
    : pendingStatuses.includes(data?.change_status) ? '결제수단 변경 결과를 확인 중입니다.'
    : data?.change_block_reason ? paymentError({ response: { data: { detail: data.change_block_reason } } })
    : '현재 구독에서 사용할 수 없는 카드입니다. 카드를 다시 등록해 주세요.';

  return <Box sx={{ maxWidth:720, mx:'auto', p:{ xs:2, md:3 } }}><Stack spacing={2}>
    <Stack direction="row" alignItems="center" justifyContent="space-between"><Typography variant="h5" fontWeight={800}>결제수단 관리</Typography><Button component={Link} to="/profile#plan">내정보로</Button></Stack>
    {busy && <CircularProgress size={24} />}
    {error && <Alert severity="error">{error}</Alert>}
    {message && <Alert severity="info">{message}{registered && !returnToTopup && data.plan_code && ' 카드를 등록했습니다. 다음 구독 결제에 사용할 카드를 선택해 주세요.'}</Alert>}
    {config && (!config.enabled || !config.eligible) && <Alert severity="info">{!config.eligible ? '개인 회원 계정에서 결제수단을 관리할 수 있습니다.' : '현재 결제수단 등록을 사용할 수 없습니다.'}</Alert>}
    {config?.enabled && config?.eligible && <>
      {config.billingTestMode && <Alert severity="info">{config.provider === 'MOBILPAY' ? 'KG파이낸셜 테스트 정기결제입니다. 실제 카드 승인이 발생할 수 있습니다.' : 'KG이니시스 테스트 정기결제입니다. 국민카드 및 국민카드 계열(카카오뱅크 등)은 테스트 결제를 지원하지 않습니다.'}</Alert>}
      {returnToTopup && registered && !busy && !pending && !data.termination_pending &&
        <Button variant="contained" component={Link} to="/profile?topup=1" state={{ topupMethodId: registered.id }}>등록한 카드로 꼬막 결제 계속하기</Button>}
      {canSubscribe && available.length > 0 && <Paper variant="outlined" sx={{ p:{ xs:2, sm:4 }, borderRadius:'22px', textAlign:'center' }}>
        <Stack spacing={2} alignItems="center">
          <CheckRoundedIcon sx={{ p:1.25, fontSize:50, color:'#087949', bgcolor:'#dff9eb', borderRadius:'50%' }} />
          <Typography component="h2" fontSize={{ xs:22, sm:26 }} fontWeight={850}>{registered ? '카드가 등록되었습니다' : '등록된 카드로 구독할 수 있어요'}</Typography>
          <Typography color="text.secondary">아직 구독료는 결제되지 않았어요.<br />{returnPlan ? '선택한 요금제와 결제 금액을 확인해 주세요.' : '요금제를 선택한 뒤 결제를 완료해 주세요.'}</Typography>
          {card && <Stack direction="row" alignItems="center" spacing={1} sx={{ bgcolor:'#f5f7fa', borderRadius:'14px', width:'100%', p:2 }}>
            <CreditCardRoundedIcon /><Typography fontWeight={700} sx={{ overflowWrap:'anywhere' }}>{card.name || card.alias} {card.number}</Typography>
            <Box sx={{ flex:1 }} /><Typography color="#087949" fontSize={13} fontWeight={750} whiteSpace="nowrap">등록 완료</Typography>
          </Stack>}
          <Button fullWidth component={Link} to={checkoutTo} state={{ checkoutMethodId:card?.id }} endIcon={<ArrowForwardRoundedIcon />}
            sx={{ bgcolor:'#087949', color:'white', fontWeight:800, fontSize:17, py:1.6, borderRadius:'12px', '&:hover':{ bgcolor:'#05643d' } }}>
            {returnPlan ? '이어서 결제하기' : '요금제 선택하고 결제하기'}
          </Button>
        </Stack>
      </Paper>}
      {config.cardDeletionScope === 'LOCAL' && <Alert severity="info">카드 삭제 시 보조개에 저장된 결제정보가 제거됩니다. 이후 보조개에서는 해당 카드로 청구하지 않습니다.</Alert>}
      <Paper variant="outlined" sx={{ p:3, borderRadius:3 }}><Stack spacing={2}>
        <Typography fontWeight={700}>등록된 카드</Typography>
        <Typography variant="body2" color="text.secondary">카드 등록 시 확인을 위해 1,000원을 승인하고 즉시 전액 취소를 요청합니다. {registrationTiming} {data?.plan_code ? '등록된 카드에서 결제수단으로 사용을 선택하면 이후 구독 결제에 적용됩니다.' : '카드 등록만으로는 구독료가 결제되지 않습니다.'}</Typography>
        {data?.next_payment_at && <Typography variant="body2">다음 결제일: {new Date(data.next_payment_at).toLocaleString('ko-KR')}</Typography>}
        {data?.termination_pending && <Alert severity="info">구독 해지·환불 처리 중에는 결제수단을 변경할 수 없습니다.</Alert>}
        {pendingStatuses.includes(data?.change_status) && <Alert severity="warning">{data.change_status === 'REVIEW' ? '결제수단 변경 결과 확인이 필요합니다. 고객센터로 문의해 주세요.' : data.change_status === 'RESTORING' ? '기존 카드의 결제 예약을 복원하고 있습니다.' : '결제수단과 다음 결제 예약을 전환하고 있습니다.'} 완료 전에는 추가 변경·재결제를 진행할 수 없습니다.</Alert>}
        {data?.change_status === 'FAILED' && <Alert severity="warning">결제수단 변경에 실패했습니다. 기존 카드와 결제 예약을 유지했습니다.</Alert>}
        {data?.verification && <Alert severity="warning">{data.verification.status === 'REVIEW' ? '카드 등록 확인 결제에 고객센터 확인이 필요합니다.' : '카드 등록 결과를 확인 중입니다.'}</Alert>}
        {data?.verification && <Button aria-busy={busy} disabled={busy} onClick={() => perform(async () => registrationResult(await paymentPost(`methods/verifications/${encodeURIComponent(data.verification.id)}/check`)))}>카드 등록 상태 확인</Button>}
        {!data && <Typography>{busy ? '카드 목록을 불러오는 중입니다.' : '카드 목록을 불러오지 못했습니다.'}</Typography>}
        {data?.cards.length === 0 && <Typography>등록된 카드가 없습니다.</Typography>}
        {data?.cards.map((card) => <Paper key={card.id} variant="outlined" sx={{ p:2, borderColor:card.selected ? 'primary.main' : 'divider' }}><Stack spacing={1}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap"><Typography fontWeight={700}>{card.alias || card.name}</Typography>{card.selected && <Chip size="small" color="primary" label="현재 결제수단" />}</Stack>
          {card.alias && <Typography variant="body2" color="text.secondary">{card.name}</Typography>}
          {config.provider === 'MOBILPAY' && card.provider === 'PORTONE' && <Typography variant="body2" color="text.secondary">이전 결제사에 등록한 카드입니다. 새 결제에 사용하려면 카드를 다시 등록해 주세요.</Typography>}
          {card.number && <Typography>{card.number}</Typography>}
          {card.unavailable && <Typography variant="body2" color="error">카드 정보를 확인하지 못했습니다. 잠시 후 다시 확인해 주세요.</Typography>}
          {card.status === 'DELETING' && <Typography variant="body2">카드 삭제 결과를 확인 중입니다.</Typography>}
          <Stack direction="row" spacing={1} flexWrap="wrap">
            {card.status === 'ACTIVE' && <Button aria-busy={Boolean(busy)} data-disabled-reason="구독 해지가 진행 중입니다. 해지 처리가 끝난 뒤 다시 시도해 주세요." disabled={busy || data.termination_pending} onClick={() => { setTarget(card); setAlias(card.alias || ''); setDialog('alias'); }}>별칭 변경</Button>}
            {!card.selected && card.status === 'ACTIVE' && <Button variant="outlined" aria-busy={Boolean(busy)} data-disabled-reason={config?.provider === 'MOBILPAY' && card.provider && card.provider !== 'MOBILPAY' ? '이전 결제사에 등록된 카드입니다. 카드를 다시 등록해 주세요.' : cardActionReason} disabled={busy || !card.can_select || Boolean(pendingKey.current)} onClick={() => { setTarget(card); setDialog('select'); }}>결제수단으로 사용</Button>}
            <Button color="error" aria-busy={Boolean(busy)} data-disabled-reason={deleteReasons[card.delete_block_reason] || cardActionReason} disabled={busy || !card.can_delete || Boolean(pendingKey.current)} onClick={() => { setTarget(card); setDialog('delete'); }}>{card.status === 'DELETING' ? '삭제 상태 확인' : '카드 삭제'}</Button>
          </Stack>
          {deleteReasons[card.delete_block_reason] && <Typography variant="caption" color="text.secondary">{deleteReasons[card.delete_block_reason]}</Typography>}
        </Stack></Paper>)}
        {data?.can_register && <Button variant="contained" aria-busy={Boolean(busy)} data-disabled-reason="카드 등록 결과를 확인하고 있습니다. 확인 후 다시 시도해 주세요." disabled={busy || Boolean(pendingKey.current)} onClick={open}>카드 등록</Button>}
        {canSubscribe && !available.length && <Button component={Link} to={checkoutTo}>구독 시작</Button>}
        {data?.can_retry && !pending && <Button variant="outlined" aria-busy={Boolean(busy)} data-disabled-reason="카드 등록 결과를 확인하고 있습니다. 확인 후 다시 시도해 주세요." disabled={busy || Boolean(pendingKey.current)} onClick={() => { setAccepted(false); setPlan(data.plan_code); retryKey.current = crypto.randomUUID(); setDialog('retry'); }}>첫 결제 재시도</Button>}
        {pendingKey.current && <Button aria-busy={busy} disabled={busy} onClick={() => perform(() => confirm(pendingKey.current, config.policyVersion))}>카드 등록 결과 다시 확인</Button>}
      </Stack></Paper>
      <Stack direction="row" spacing={1}><Button aria-busy={busy} disabled={busy} onClick={() => { if (new URLSearchParams(window.location.search).has('mobilpayIssue')) window.location.reload(); else perform(load); }}>새로고침</Button><Button component={Link} to="/payment-history">결제내역 보기</Button></Stack>
    </>}
  </Stack>
  <Dialog open={Boolean(dialog)} onClose={() => { if (!busy) setDialog(null); }} fullWidth maxWidth="sm">
    <DialogTitle>{dialog === 'alias' ? '카드 별칭 변경' : dialog === 'retry' ? '첫 구독 결제 재시도' : dialog === 'select' ? '결제수단 변경' : dialog === 'delete' ? '카드 삭제' : '카드 등록'}</DialogTitle>
    <DialogContent dividers><Stack spacing={2}>
      {error && <Alert severity="error">{error}</Alert>}
      {dialog === 'alias' ? <TextField data-guide-field="alias" label="카드 별칭" required value={alias} disabled={busy} onChange={(e) => setAlias(e.target.value)} slotProps={{ htmlInput:{ maxLength:50 } }} helperText="예: 생활비 카드, 회사 카드 · 카드번호는 입력하지 마세요." /> : ['select','delete'].includes(dialog) ? <>
        <Typography fontWeight={700}>{target?.alias || target?.name}{target?.number ? ` · ${target.number}` : ''}</Typography>
        <Alert severity={dialog === 'delete' ? 'warning' : 'info'}>{dialog === 'delete' ? target?.deletion_scope === 'LOCAL' ? '보조개에 저장된 카드 결제정보를 삭제하고 이후 청구를 차단합니다. 다시 사용하려면 새로 등록해야 합니다.' : '이 카드를 목록과 PG에서 삭제합니다. 다시 사용하려면 새로 등록해야 합니다.' : '이 카드를 이후 구독 결제에 사용합니다. 지금 결제되지 않으며 요금제·이용기간과 자동 갱신 해지 상태는 유지됩니다.'}</Alert>
      </> : dialog === 'retry' ? <>
        <Alert severity="info">현재 등록된 카드로 첫 구독 결제를 요청합니다. 승인 후 유료 이용이 시작됩니다.</Alert>
        <TextField select label="요금제" value={plan} disabled={busy} onChange={(e) => { setPlan(e.target.value); setAccepted(false); retryKey.current = crypto.randomUUID(); }}>
          {['BASIC','STANDARD','PRO'].map((code) => <MenuItem key={code} value={code}>{config?.products[code].name} · {config?.products[code].amount.toLocaleString()}원</MenuItem>)}
        </TextField>
      </> : <>
        <Alert severity="info">카드 확인을 위해 1,000원을 승인하고 즉시 전액 취소를 요청합니다. {registrationTiming} 카드사에 따라 취소 내역 반영에는 시간이 걸릴 수 있습니다. {data?.plan_code ? '등록 후 사용할 카드를 선택해 주세요.' : '등록 후 구독 결제를 진행해 주세요.'}</Alert>
        <TextField data-guide-field="alias" label="카드 별칭" required value={alias} disabled={busy} onChange={(e) => setAlias(e.target.value)} slotProps={{ htmlInput:{ maxLength:50 } }} helperText="예: 생활비 카드, 회사 카드 · 카드번호는 입력하지 마세요." />
        {[['fullName','결제자 이름'],['phoneNumber','휴대폰 번호'],['email','이메일']].map(([key,label]) => <TextField data-guide-field={key} key={key} label={label} required value={customer[key]} disabled={busy} type={key === 'email' ? 'email' : key === 'phoneNumber' ? 'tel' : 'text'} onChange={(e) => setCustomer({ ...customer, [key]:e.target.value })} />)}
      </>}
      {!['select','delete','alias'].includes(dialog) && <FormControlLabel control={<Checkbox data-guide-field="consent" checked={accepted} disabled={busy} onChange={(e) => setAccepted(e.target.checked)} />} label={dialog === 'retry' ? <Typography variant="body2"><Link to="/terms" target="_blank">이용약관</Link>, 월 자동결제·제공분 소멸 및 환불 기준에 동의합니다. 결제 후 7일 이내 해당 결제 이용량 미사용 시 전액 환불되며, 그 외에는 관계 법령에 따라 결정됩니다.</Typography> : '카드 등록을 위한 1,000원 승인·전액 취소와 결제수단 저장에 동의합니다.'} />}
    </Stack></DialogContent>
    <DialogActions><Button aria-busy={busy} disabled={busy} onClick={() => setDialog(null)}>닫기</Button><PaymentAction variant="contained" aria-busy={busy} disabled={busy} issue={issue} onClick={() => perform(async () => {
      if (dialog === 'alias') {
        await api.put(`/api/v1/payments/methods/${encodeURIComponent(target.id)}/alias`, { alias:alias.trim() });
        setMessage('카드 별칭을 변경했습니다.');
        setDialog(null);
      } else if (dialog === 'select') {
        const result = await paymentPost('methods/select', { method_id:target.id });
        setMessage(result.status === 'COMPLETED' ? '결제수단이 변경되었습니다. 지금 결제는 발생하지 않습니다.' : result.status === 'FAILED' ? '변경에 실패해 기존 결제수단과 예약을 유지했습니다.' : '결제수단 변경 결과를 확인 중입니다. 새로고침으로 확인해 주세요.');
        setDialog(null);
      } else if (dialog === 'delete') {
        const result = (await api.delete(`/api/v1/payments/methods/${encodeURIComponent(target.id)}`, { timeout:60000 })).data;
        setMessage(result.status === 'DELETED' ? '카드가 삭제되었습니다.' : '카드 삭제 결과를 확인 중입니다. 새로고침으로 확인해 주세요.');
        setDialog(null);
      } else if (dialog === 'retry') {
        const result = await paymentPost('subscriptions/retry', { plan_code:plan, accepted:true, consent_version:config.policyVersion, idempotency_key:retryKey.current });
        setMessage(result.status === 'PAID' ? '첫 결제가 완료되었습니다.' : result.status === 'FAILED' ? '첫 결제가 실패했습니다. 결제내역을 확인해 주세요.' : '결제 결과 확인이 필요합니다. 재결제 전에 결제내역을 확인해 주세요.');
        setDialog(null);
      } else await register();
    })}>{busy ? '처리 중…' : dialog === 'retry' ? `${config?.products[plan].amount.toLocaleString()}원 결제` : dialog === 'select' ? '결제수단 변경' : dialog === 'delete' ? '카드 삭제' : dialog === 'alias' ? '별칭 저장' : '카드 등록'}</PaymentAction></DialogActions>
  </Dialog>
  </Box>;
}
