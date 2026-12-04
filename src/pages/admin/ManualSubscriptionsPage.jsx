import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Chip, CircularProgress, Paper, Stack, Table, TableBody,
  TableCell, TableHead, TableRow, Tabs, Tab, Typography, useMediaQuery } from '@mui/material';
import EventRepeatRoundedIcon from '@mui/icons-material/EventRepeatRounded';
import PersonAddAltRoundedIcon from '@mui/icons-material/PersonAddAltRounded';
import { planName } from '@/constants/plans';
import { getManualSubscriptions } from '@/services/auth-service';
import { AdminEmptyState, AdminFilterBar, AdminPageContainer, AdminPageHeader, AdminTableCard } from './components/AdminPageShell';
import { createPointRequestKey } from './GrantFreePointsDialog';
import ManualSubscriptionDialog from './ManualSubscriptionDialog';

import ManualRefundReviews from './ManualRefundReviews';

const statuses = { OVERDUE: '미입금', PREPAID: '선입금 완료', UPCOMING: '입금 예정', CONVERTING: '자동결제 전환 중', ENDING: '해지 예정' };
const koreanDate = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: 'numeric', day: 'numeric',
});

// eslint-disable-next-line react/prop-types
export default function ManualSubscriptionsPage({ embedded = false } = {}) {
  const compact = useMediaQuery(theme => theme.breakpoints.down('md'));
  const [members, setMembers] = useState(null);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [target, setTarget] = useState(null);
  const [tab, setTab] = useState('members');
  const [filter, setFilter] = useState('전체');
  useEffect(() => {
    let active = true;
    setFailed(false);
    setMembers(null);
    getManualSubscriptions().then(rows => {
      if (active) setMembers(rows);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [revision]);

  const close = () => { setTarget(null); setRevision(value => value + 1); };
  const visible = members?.filter(member => {
    if (filter === '3일 이내') return member.payment_status === 'UPCOMING' && member.days_to_renewal <= 3;
    return filter === '전체' || statuses[member.payment_status] === filter;
  });
  const identity = member => (
    <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
      <Typography variant="body2" fontWeight={800} sx={{ overflowWrap: 'anywhere' }}>
        {member.display_name || '이름 미등록'}
      </Typography>
      <Chip label={`#${member.id}`} variant="outlined" size="small" sx={{ height: 20 }} />
    </Stack>
  );
  const statusChip = member => (
    <Chip size="small" label={statuses[member.payment_status]}
      color={({ OVERDUE: 'error', PREPAID: 'success', UPCOMING: 'info', CONVERTING: 'info' })[member.payment_status]} />
  );
  const manage = member => (
    <Button size="small" variant="outlined" onClick={() => setTarget({ member, key: createPointRequestKey() })}>
      구독 관리
    </Button>
  );

  const body = <>
    {!embedded && (
      <AdminPageHeader icon={EventRepeatRoundedIcon} title="수동 구독 관리"
        badge={members ? `총 ${members.length.toLocaleString()}명` : undefined}
        actions={<Button component={Link} to="/admin/users" variant="outlined" size="small"
          startIcon={<PersonAddAltRoundedIcon />}>회원 찾아 구독 등록</Button>}
      />
    )}
    <Tabs value={tab} onChange={(_, value) => setTab(value)} aria-label="수동 구독 관리 메뉴">
      <Tab value="members" label="수동 구독 회원" /><Tab value="reviews" label="입금 환불 검토" />
    </Tabs>
    {tab === 'reviews' ? <ManualRefundReviews /> : <>
    <AdminFilterBar>
      <Stack direction="row" gap={1} flexWrap="wrap" role="group" aria-label="입금 상태 필터">
        {['전체', '미입금', '3일 이내', '선입금 완료', '자동결제 전환 중', '해지 예정'].map(label =>
          <Button key={label} size="small" variant={filter === label ? 'contained' : 'outlined'}
            aria-pressed={filter === label} onClick={() => setFilter(label)}>{label}</Button>)}
      </Stack>
    </AdminFilterBar>
    {failed ? <Alert severity="error" action={<Button onClick={() => setRevision(v => v + 1)}>다시 시도</Button>}>
      수동 구독 회원을 불러오지 못했습니다.</Alert>
      : !visible ? <Stack alignItems="center" sx={{ py: 10 }}><CircularProgress aria-label="회원 목록 로딩" /></Stack>
      : !visible.length ? <AdminEmptyState icon={EventRepeatRoundedIcon}
        title={members.length ? '조건에 해당하는 회원이 없습니다.' : '현재 수동 구독 중인 회원이 없습니다.'} />
      : compact ? <Stack spacing={1.25}>
        {visible.map(member => <Paper key={member.id} variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
          <Stack spacing={1.5}>
            <Stack direction="row" gap={1} justifyContent="space-between" alignItems="flex-start">
              {identity(member)}{statusChip(member)}
            </Stack>
            <Typography variant="body2">
              {planName(member.plan_code)} · {member.payment_status === 'ENDING' ? '해지일' : '갱신일'} {koreanDate.format(new Date(member.renewal_at))}
            </Typography>
            <Stack alignItems="flex-end">{manage(member)}</Stack>
          </Stack>
        </Paper>)}
      </Stack> : <AdminTableCard>
        <Table size="small" aria-label="갱신일 임박순 수동 구독 회원">
          <TableHead><TableRow>
            <TableCell sortDirection="asc">갱신·해지 예정일 ↑</TableCell><TableCell>회원</TableCell>
            <TableCell>요금제</TableCell><TableCell>입금 상태</TableCell><TableCell align="right">관리</TableCell>
          </TableRow></TableHead>
          <TableBody>{visible.map(member => <TableRow key={member.id} hover>
            <TableCell sx={{ py: 1.5, fontVariantNumeric: 'tabular-nums' }}>
              {koreanDate.format(new Date(member.renewal_at))}
            </TableCell>
            <TableCell>{identity(member)}</TableCell>
            <TableCell>{planName(member.plan_code)}</TableCell>
            <TableCell>{statusChip(member)}</TableCell>
            <TableCell align="right">{manage(member)}</TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </AdminTableCard>}
    </>}
    {target && <ManualSubscriptionDialog member={target.member} requestKey={target.key} onClose={close} onDone={close} />}
  </>;

  return embedded ? body : <AdminPageContainer>{body}</AdminPageContainer>;
}
