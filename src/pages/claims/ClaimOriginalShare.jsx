/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Alert, Button, Stack, Typography, useMediaQuery } from '@mui/material';
import ShareOutlinedIcon from '@mui/icons-material/ShareOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import { claimError, downloadClaimBlob, getClaimOriginalShare, getClaimOriginalDownload, prepareClaimShare } from '@/services/claim-service';
import { hasAppShare, isBojogaeApp, shareFilesOnApp } from '@/services/app-share-service';

export const PC_SHARE_NOTICE = '공유되었습니다. 안드로이드 모바일에서 청구내역의 [모바일 팩스로 보내기] 버튼을 누른 뒤 앱 목록에서 \'모바일 팩스\' 앱을 선택하면 보낼 문서가 자동으로 첨부됩니다. (아이폰은 파일 다운로드 후 모바일 팩스 앱에서 직접 추가해 주세요.)';

export default function ClaimOriginalShare({ result, requestId, deliveryId, prepare, disabled, showDownload = true, additionalActions, feedbackId }) {
  const isSmallScreen = useMediaQuery('(max-width: 600px)');
  const isMobileUa = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  const mobile = isSmallScreen || isMobileUa || isBojogaeApp();
  const [feedbackTarget, setFeedbackTarget] = useState(null);
  useEffect(() => {
    setFeedbackTarget(feedbackId && typeof document !== 'undefined' ? document.getElementById(feedbackId) : null);
  }, [feedbackId]);
  const [expired, setExpired] = useState(false);
  const [files, setFiles] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [sharing, setSharing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [visible, setVisible] = useState(false);
  const anchor = useRef(null);
  useEffect(() => {
    if (result) return;
    const observer = new IntersectionObserver(entries => setVisible(entries[0].isIntersecting));
    if (anchor.current) observer.observe(anchor.current);
    return () => observer.disconnect();
  }, [mobile, result]);
  useEffect(() => {
    if (expired) { setFiles(null); return; }
    if ((result && !mobile) || (!result && !visible) || expired) { setFiles(null); return; }
    const controller = new AbortController();
    setError('');
    const pending = result
      ? prepareClaimShare(result.blob, `${result.name}_청구서.pdf`, controller.signal)
      : mobile ? getClaimOriginalShare(requestId, deliveryId, controller.signal)
        : getClaimOriginalDownload(requestId, deliveryId, controller.signal).then(file => [file]);
    pending.then(value => {
      if (!controller.signal.aborted) setFiles(value);
    }).catch(async e => {
      if (controller.signal.aborted) return;
      if (e.response?.status === 410) setExpired(true);
      else setError(await claimError(e));
    });
    return () => { controller.abort(); setFiles(null); };
  }, [mobile, visible, expired, requestId, deliveryId, result, attempt]);
  async function share() {
    setError(''); setNotice(''); setSharing(true);
    try {
      if (!mobile) {
        if (prepare) await prepare();
        setNotice(PC_SHARE_NOTICE);
      } else if (files?.length && hasAppShare()) {
        const sharePromise = shareFilesOnApp({
          files,
          title: result?.name || '청구서',
          target: 'mobilefax',
        });
        const [shared, stored] = await Promise.allSettled([sharePromise, prepare?.()]);
        if (stored.status === 'rejected') throw stored.reason;
        if (shared.status === 'rejected') throw shared.reason;
      } else if (files?.length && navigator.canShare?.({ files }) && navigator.share) {
        // Open the share sheet before saving so Safari retains the click's user activation.
        // Save even if the user cancels sharing, and report save failures independently.
        const sharePromise = navigator.share({ files, title: result?.name || '청구서' });
        const [shared, stored] = await Promise.allSettled([sharePromise, prepare?.()]);
        if (stored.status === 'rejected') throw stored.reason;
        if (shared.status === 'rejected') throw shared.reason;
      } else if (files?.length) {
        files.forEach(file => downloadClaimBlob(file, file.name));
        if (prepare) await prepare();
        setNotice('이 브라우저는 파일 공유를 지원하지 않습니다. 다운로드한 PDF를 모바일 팩스 앱에 첨부해 주세요.');
      }
    } catch (e) {
      if (e.name !== 'AbortError') setError(await claimError(e));
    } finally { setSharing(false); }
  }
  const feedback = <>
    {notice && !expired && <Alert severity="success" role="status" sx={{ overflowWrap: 'anywhere' }}>{notice}</Alert>}
    {error && !expired && <Alert severity="error" sx={{ overflowWrap: 'anywhere' }}>{error}</Alert>}
  </>;
  return <><Stack ref={anchor} spacing={1}>
    {!expired && <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
    <Button variant="outlined" startIcon={<ShareOutlinedIcon />} onClick={() => {
      if (mobile && !files?.length && error) { setError(''); setAttempt(value => value + 1); }
      else share();
    }}
      data-disabled-reason={disabled ? '청구 처리가 끝난 후 원본을 사용할 수 있습니다.' : '원본 파일을 준비하고 있습니다.'} disabled={disabled || sharing || (mobile && !files?.length && !error)} sx={{ alignSelf: 'flex-start' }}
      aria-label={`${result?.name || ''} 모바일 팩스로 보내기`.trim()}>
      {mobile && !files?.length ? (error ? '공유 파일 다시 준비' : '공유 파일 준비 중…') : sharing ? '저장 중…' : result ? '모바일 공유·팩스 (무료)' : '모바일 팩스로 보내기'}
    </Button>
    {!result && showDownload && <Button variant="outlined" startIcon={<DownloadOutlinedIcon />}
      data-disabled-reason={disabled ? '청구 처리가 끝난 후 원본을 사용할 수 있습니다.' : '원본 파일을 준비하고 있습니다.'} disabled={disabled || downloading || (!mobile && !files?.length && !error)}
      onClick={async () => {
        if (!mobile && !files?.length && error) { setError(''); setAttempt(value => value + 1); return; }
        setDownloading(true); setError('');
        try {
          const file = mobile ? await getClaimOriginalDownload(requestId, deliveryId) : files?.[0];
          if (file) downloadClaimBlob(file, file.name);
        } catch (e) {
          if (e.response?.status === 410) setExpired(true);
          else setError(await claimError(e));
        } finally { setDownloading(false); }
      }}>
      {downloading ? '흑백 PDF 준비 중…' : !mobile && !files?.length ? (error ? '파일 다시 준비' : '파일 준비 중…') : '다운로드'}
    </Button>}
    {additionalActions}
    </Stack>}
    {!expired && <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.5 }}>
      안드로이드 모바일에서만 지원되며, 앱 목록에서 &apos;모바일 팩스&apos; 앱을 선택하면 보낼 문서가 자동으로 첨부됩니다. 아이폰은 파일을 다운로드한 뒤 모바일 팩스 앱에서 다운로드한 파일을 직접 추가해 주세요.
    </Typography>}
    {mobile && files?.length > 1 && !expired && <Typography variant="caption" color="text.secondary">
      8MB 미만의 PDF {files.length}개로 나눴습니다. 모바일 팩스로 보내기를 누르면 모든 파일을 함께 전달합니다.
    </Typography>}
    {(notice || error) && !expired && !feedbackTarget && feedback}
  </Stack>{(notice || error) && !expired && feedbackTarget && createPortal(feedback, feedbackTarget)}</>;
}
