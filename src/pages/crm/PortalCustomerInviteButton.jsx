/* eslint-disable react/prop-types */
import { useState } from "react";
import PhoneIphoneRoundedIcon from "@mui/icons-material/PhoneIphoneRounded";
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  crmPortalCreateLink,
  portalError,
} from "@/services/customer-portal-service";

export default function PortalCustomerInviteButton({ customer, disabled = false }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const handleOpen = async () => {
    setOpen(true);
    setError("");
    setCopied(false);
    if (!customer?.id) return;
    setBusy(true);
    try {
      const res = await crmPortalCreateLink(customer.id);
      setLink(res);
    } catch (err) {
      setError(portalError(err));
    } finally {
      setBusy(false);
    }
  };

  const portalUrl = link?.token ? `${window.location.origin}/c/${link.token}` : "";

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <>
      <Button
        size="small"
        variant="outlined"
        startIcon={<PhoneIphoneRoundedIcon fontSize="small" />}
        disabled={disabled}
        onClick={handleOpen}
      >
        고객 포털 링크
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle fontWeight={800}>
          {customer?.name || "고객"}님 전용 포털 링크
        </DialogTitle>
        <DialogContent dividers>
          {error && <Alert severity="warning" sx={{ mb: 1.5 }}>{error}</Alert>}
          {busy && <Typography variant="body2" color="text.secondary">링크를 준비하는 중...</Typography>}
          {link && (
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                <Chip size="small" variant="outlined" label={`방문 ${link.visit_count || 0}회`} />
                <Chip
                  size="small"
                  color={link.pwa_installed_at ? "success" : "default"}
                  label={link.pwa_installed_at ? "홈화면 앱 설치됨" : "앱 미설치"}
                />
                {link.last_verified_at && (
                  <Chip size="small" color="info" variant="outlined" label="본인확인 완료" />
                )}
              </Stack>
              <TextField
                size="small"
                fullWidth
                label="초대 링크 (카톡·문자로 전송)"
                value={portalUrl}
                InputProps={{ readOnly: true }}
              />
              <Typography variant="caption" color="text.secondary">
                고객이 링크를 누르면 자동으로 홈 화면 설치 안내가 뜨며, 휴대폰 뒷자리 4자리(또는 생년월일 6자리)로 간편 확인 후 제안서·청구·보장지갑을 이용합니다.
              </Typography>
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>닫기</Button>
          {portalUrl && (
            <>
              <Button
                variant="outlined"
                onClick={() =>
                  copy(
                    `[${customer?.name || "고객"}님 전용 내 보험비서]\n보장분석·보험금 청구·내 계약 관리를 한 곳에서 확인하세요!\n${portalUrl}`,
                  )
                }
              >
                카톡 문구 복사
              </Button>
              <Button variant="contained" onClick={() => copy(portalUrl)}>
                {copied ? "복사됨!" : "링크 복사"}
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>
    </>
  );
}
