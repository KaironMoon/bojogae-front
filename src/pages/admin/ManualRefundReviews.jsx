import { useEffect, useState } from 'react';
import { Alert, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import api from '@/services/api-caller';
import { planName } from '@/constants/plans';

const endpoint = '/api/v1/admin/manual-refund-reviews';
const date = value => value ? new Date(value).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' }) : '—';
const won = value => Number(value).toLocaleString('ko-KR') + '원';

export default function ManualRefundReviews() {
  const [reviews, setReviews] = useState(null);
  const [revision, setRevision] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [target, setTarget] = useState(null);
  const [outcome, setOutcome] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadError('');
    setReviews(null);
    api.get(endpoint).then(({ data }) => {
      if (active) setReviews(data.reviews);
    }).catch(() => {
      if (active) setLoadError('환불 검토 목록을 불러오지 못했습니다.');
    });
    return () => { active = false; };
  }, [revision]);

  function open(row) {
    setTarget(row);
    setOutcome('');
    setNote('');
    setAmount('');
    setError('');
  }

  const valid = outcome && note.trim() && (outcome === 'NO_REFUND' ||
    (/^[1-9]\d*$/.test(amount) && Number(amount) <= 2147483647));

  async function resolve() {
    if (!valid || saving) return;
    setSaving(true);
    setError('');
    try {
      await api.post(endpoint + '/' + target.id + '/resolve', {
        outcome, amount: outcome === 'REFUNDED' ? Number(amount) : 0, note: note.trim(),
      });
      setTarget(null);
      setRevision(n => n + 1);
    } catch {
      setError('검토 결과를 저장하지 못했습니다. 창을 닫고 목록을 새로고침해 처리 상태를 확인해 주세요.');
    } finally {
      setSaving(false);
    }
  }

  return <Stack spacing={1.5}>
    <Stack direction="row" justifyContent="space-between" alignItems="center">
      <Typography variant="h6">계좌입금 환불 검토</Typography>
      <Button onClick={() => setRevision(n => n + 1)}>새로고침</Button>
    </Stack>
    {loadError && <Alert severity="error">{loadError}</Alert>}
    {!reviews && !loadError && <CircularProgress size={24} aria-label="환불 검토 목록 조회 중" />}
    {reviews?.length === 0 && <Typography>접수된 환불 검토가 없습니다.</Typography>}
    {reviews?.map(row => <Paper key={row.id} variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={0.75} alignItems="flex-start">
        <Chip size="small" label={row.review_status === 'PENDING' ? '검토 대기' : '검토 완료'} />
        <Typography fontWeight={700}>{row.display_name || '이름 미등록'} · 회원 #{row.user_id} · {planName(row.plan_code)}</Typography>
        <Typography variant="body2">접수일 {date(row.requested_at)} · 검토 #{row.id}</Typography>
        {row.review_status === 'RESOLVED' && <Typography variant="body2">
          {row.review_outcome === 'REFUNDED' ? '계좌 환불 ' + won(row.review_amount) : '환불 없음'} · {date(row.reviewed_at)} · 관리자 #{row.reviewer_id}
        </Typography>}
        <Button variant="outlined" onClick={() => open(row)}>{row.review_status === 'PENDING' ? '검토하기' : '기록 보기'}</Button>
      </Stack>
    </Paper>)}
    <Dialog open={Boolean(target)} onClose={() => { if (!saving) setTarget(null); }} fullWidth maxWidth="sm">
      <DialogTitle>계좌입금 환불 검토</DialogTitle>
      {target && <DialogContent dividers><Stack spacing={2}>
        <Typography>{target.display_name || '이름 미등록'} · 회원 #{target.user_id} · {planName(target.plan_code)}</Typography>
        <Typography variant="body2">종료일 {date(target.ended_at)} · 종료 시 남은 월 꼬막 {target.monthly_points.toLocaleString()}개</Typography>
        <Typography variant="subtitle2">입금 확인 기록</Typography>
        {target.receipts.length === 0 && <Typography variant="body2">저장된 입금 확인 기록이 없습니다.</Typography>}
        {target.receipts.map(receipt => <Typography key={receipt.period_start} variant="body2">
          {date(receipt.period_start)} ~ {date(receipt.period_end)} · {date(receipt.confirmed_at)} 입금 확인 · 관리자 #{receipt.actor_id}
        </Typography>)}
        {target.review_status === 'PENDING' ? <>
          <Alert severity="info">입금 내역을 대조한 뒤 처리 결과를 기록해 주세요. 환불한 경우 실제 송금한 금액을 입력해 주세요.</Alert>
          <TextField data-guide-field="outcome" select required label="처리 결과" value={outcome} disabled={saving} onChange={e => setOutcome(e.target.value)}>
            <MenuItem value="REFUNDED">계좌 환불 완료</MenuItem>
            <MenuItem value="NO_REFUND">환불 없음</MenuItem>
          </TextField>
          {outcome === 'REFUNDED' && <TextField data-guide-field="amount" required label="실제 환불액 (원)" value={amount} disabled={saving}
            slotProps={{ htmlInput: { inputMode: 'numeric' } }} onChange={e => setAmount(e.target.value)} />}
          <TextField data-guide-field="note" required multiline minRows={2} label="처리 사유" value={note} disabled={saving}
            slotProps={{ htmlInput: { maxLength: 500 } }} onChange={e => setNote(e.target.value)} />
        </> : <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>처리 사유 · {target.review_note}</Typography>}
        {error && <Alert severity="error">{error}</Alert>}
      </Stack></DialogContent>}
      <DialogActions>
        <Button onClick={() => setTarget(null)} aria-busy={saving} disabled={saving}>닫기</Button>
        {target?.review_status === 'PENDING' && <Button variant="contained" aria-busy={Boolean(saving)} data-disabled-reason={!outcome ? '처리 결과를 선택해 주세요.' : !note.trim() ? '처리 사유를 입력해 주세요.' : '환불액은 1원부터 2,147,483,647원까지 정수로 입력해 주세요.'} data-focus-field={!outcome?'outcome':outcome==='REFUNDED'&&(!/^[1-9]\d*$/.test(amount)||Number(amount)>2147483647)?'amount':'note'} disabled={!valid || saving} onClick={resolve}>검토 결과 저장</Button>}
      </DialogActions>
    </Dialog>
  </Stack>;
}
