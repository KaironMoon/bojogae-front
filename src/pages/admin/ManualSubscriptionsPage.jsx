import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Chip, CircularProgress, Paper, Stack, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { planName } from '@/constants/plans';
import { getManualSubscriptions } from '@/services/auth-service';
import { AdminPageContainer, AdminPageHeader } from './components/AdminPageShell';
import { createPointRequestKey } from './GrantFreePointsDialog';
import ManualSubscriptionDialog from './ManualSubscriptionDialog';

const statuses = { OVERDUE: '미입금', PREPAID: '선입금 완료', UPCOMING: '입금 예정' };
const koreanDate = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: 'numeric', day: 'numeric',
});

export default function ManualSubscriptionsPage() {
  const [members, setMembers] = useState(null);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [target, setTarget] = useState(null);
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
  return <AdminPageContainer>
    <AdminPageHeader title="수동 구독 관리" actions={
      <Button component={Link} to="/admin/users" variant="outlined">회원 찾아 구독 등록</Button>
    } />
    <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mb: 2 }}>
      {['전체', '미입금', '3일 이내', '선입금 완료'].map(label =>
        <Chip key={label} label={label} onClick={() => setFilter(label)} aria-pressed={filter === label}
          color={filter === label ? 'primary' : 'default'} />)}
    </Stack>
    {failed ? <Alert severity="error" action={<Button onClick={() => setRevision(v => v + 1)}>다시 시도</Button>}>
      수동 구독 회원을 불러오지 못했습니다.</Alert>
      : !visible ? <CircularProgress aria-label="회원 목록 로딩" />
      : !visible.length ? <Typography>{members.length ? '조건에 해당하는 회원이 없습니다.' : '현재 수동 구독 중인 회원이 없습니다.'}</Typography>
      : <TableContainer component={Paper} variant="outlined">
        <Table size="small" aria-label="갱신일 임박순 수동 구독 회원">
          <TableHead><TableRow>
            <TableCell sortDirection="asc">구독 갱신일 ↑</TableCell><TableCell>회원</TableCell>
            <TableCell>요금제</TableCell><TableCell>입금 상태</TableCell><TableCell>관리</TableCell>
          </TableRow></TableHead>
          <TableBody>{visible.map(member => <TableRow key={member.id}>
            <TableCell>{koreanDate.format(new Date(member.renewal_at))}</TableCell>
            <TableCell>{member.display_name} · #{member.id}</TableCell>
            <TableCell>{planName(member.plan_code)}</TableCell>
            <TableCell>{statuses[member.payment_status]}</TableCell>
            <TableCell><Button onClick={() => setTarget({ member, key: createPointRequestKey() })}>구독 관리</Button></TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </TableContainer>}
    {target && <ManualSubscriptionDialog member={target.member} requestKey={target.key} onClose={close} onDone={close} />}
  </AdminPageContainer>;
}
