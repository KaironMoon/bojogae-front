import { useEffect, useState } from 'react';
import { Button, Dialog, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';
import { useAuth } from '@/auth/AuthContext';
import { getMyPlan } from '@/services/profile-service';
import { isAndroidWebView } from '@/utils/android-webview';

import { useNavigate } from 'react-router-dom';

const noticeKey = 'bojogae.manualConversion.impersonation';

export default function ManualConversionNotice() {
  const { user, loginUserId, finishLoginNotice } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const session = user?.is_impersonating && user.impersonation_session_id
    ? String(user.impersonation_session_id) : null;
  const eligible = (session || loginUserId === user?.id) && user?.role === 'USER'
    && !user.group_id && !isAndroidWebView;

  useEffect(() => {
    if (!loginUserId && !session) return;
    if (session) {
      try {
        if (sessionStorage.getItem(noticeKey) === session) return;
      } catch { /* 저장소가 차단돼도 안내는 표시한다. */ }
    }
    if (!eligible) {
      finishLoginNotice();
      return;
    }
    let active = true;
    async function check() {
      const plan = await getMyPlan();
      if (!active || !plan.is_manual_subscription) return false;
      const { getManualConversion } = await import('@/services/payment-service');
      return (await getManualConversion()).status === 'AVAILABLE';
    }
    check().catch(() => false).then(show => {
      if (!active) return;
      if (show) {
        if (session) {
          try { sessionStorage.setItem(noticeKey, session); } catch { /* 현재 화면에서만 유지 */ }
        }
        setOpen(true);
      } else finishLoginNotice();
    });
    return () => { active = false; };
  }, [loginUserId, session, eligible, finishLoginNotice]);

  function close() {
    setOpen(false);
    finishLoginNotice();
  }

  return <Dialog open={Boolean(open && eligible)} onClose={close} fullWidth maxWidth="xs" aria-labelledby="conversion-title">
    <DialogTitle id="conversion-title" fontWeight={800}>카드결제로 전환해 주세요</DialogTitle>
    <DialogContent>
      <Stack spacing={2}>
        <Typography>현재 매월 직접 입금하고 계세요. 카드 자동결제로 전환하면 따로 입금할 필요 없이 원하는 요금제로 구독할 수 있습니다.</Typography>
        <Button onClick={() => { close(); navigate('/profile', { state: { openManualConversion: true } }); }} variant="contained"
          sx={{ minHeight: 56, fontSize: 17, fontWeight: 800 }}>카드결제로 전환</Button>
        <Button onClick={close} color="inherit" size="small">나중에 하기</Button>
      </Stack>
    </DialogContent>
  </Dialog>;
}
