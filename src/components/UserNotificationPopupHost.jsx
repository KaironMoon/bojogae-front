import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";

import { useAuth } from "@/auth/AuthContext";
import {
  dismissUserNotificationPopups,
  emitUserNotificationsChanged,
  getActiveUserNotificationPopups,
  markUserNotificationRead,
} from "@/services/user-notification-service";

function formatKstDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Seoul",
  }).format(date);
}

function categoryBadgeLabel(category) {
  if (category === "REPORT_REMEDIATION") return "보고서 보정 · 환불 완료";
  if (category === "REPORT_EDIT_GUIDE") return "EDIT 모드 조정 안내";
  if (category === "INSURER_REG_REMEDIATION") return "고객등록 오류 개선 안내";
  return "개인 안내 알림";
}

function insurerRegStatusChip(detail) {
  if (detail?.retry_status === "already_completed") {
    return { label: "재신청 완료됨", bgcolor: "#ECFDF5", color: "#006E43", border: "#A7F3D0" };
  }
  if (detail?.retry_status === "retry_recommended") {
    return { label: "재신청 가능", bgcolor: "#EFF6FF", color: "#1D4ED8", border: "#BFDBFE" };
  }
  return null;
}

function statusHighlightMessage(detail) {
  const reportMsg = reportUpdateMessage(detail);
  if (reportMsg) return reportMsg;
  return typeof detail?.status_note === "string" ? detail.status_note.trim() : "";
}

function refundBadgeText(detail) {
  const status = detail?.refund_status;
  const pts = Number(detail?.refunded_points || 0);
  if ((status === "refunded" || status === "already_refunded") && pts > 0) {
    return `${pts}꼬막 전액 환불 완료`;
  }
  return "";
}

function reportUpdateMessage(detail) {
  const status = detail?.report_update_status;
  if (status === "updated") {
    return detail?.share_status === "READY"
      ? "기존 보고서를 수정된 내용으로 업데이트했고, 고객 공유 링크 화면도 함께 갱신했습니다."
      : "기존 보고서를 수정된 내용으로 업데이트했습니다.";
  }
  if (status === "skipped_user_edited") {
    return "직접 수정·저장하신 내용을 보호하기 위해 기존 보고서는 덮어쓰지 않고 그대로 두었습니다. 환불된 꼬막으로 새로 생성하실 수 있습니다.";
  }
  if (status === "skipped_not_completed") {
    return "오류 원인을 개선했습니다. 환불된 꼬막으로 다시 생성하실 수 있습니다.";
  }
  return "";
}

export default function UserNotificationPopupHost() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const checkedUserIdRef = useRef(null);

  useEffect(() => {
    if (!user?.id || user.status !== "ACTIVE") {
      checkedUserIdRef.current = null;
      setItems([]);
      setOpen(false);
      return undefined;
    }
    if (checkedUserIdRef.current === user.id) {
      return undefined;
    }
    let active = true;
    checkedUserIdRef.current = user.id;
    getActiveUserNotificationPopups(10)
      .then((res) => {
        if (!active) return;
        const nextItems = Array.isArray(res?.items) ? res.items : [];
        if (typeof res?.unread_count === "number") {
          emitUserNotificationsChanged(res.unread_count);
        }
        if (nextItems.length > 0) {
          setItems(nextItems);
          setIndex(0);
          setOpen(true);
        }
      })
      .catch(() => {
        // Optional popup; ignore network or pre-migration errors silently.
      });
    return () => {
      active = false;
    };
  }, [user?.id, user?.status]);

  const current = items[index] || null;
  if (!open || !current) return null;

  const detail = current.detail || {};
  const isEditGuide = current.category === "REPORT_EDIT_GUIDE";
  const issueBullets = Array.isArray(detail.issue_bullets) ? detail.issue_bullets : [];
  const fixBullets = Array.isArray(detail.fix_bullets) ? detail.fix_bullets : [];
  const refundText = refundBadgeText(detail);
  const insurerName = typeof detail?.insurer_name === "string" ? detail.insurer_name.trim() : "";
  const retryChip = insurerRegStatusChip(detail);
  const updateMsg = statusHighlightMessage(detail);

  const handleClose = () => {
    if (busy) return;
    setOpen(false);
  };

  const handleDismissCurrent = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await dismissUserNotificationPopups([current.id], { markRead: true });
      const remaining = items.filter((item) => item.id !== current.id);
      if (remaining.length === 0) {
        setItems([]);
        setOpen(false);
      } else {
        setItems(remaining);
        setIndex((prev) => Math.min(prev, remaining.length - 1));
      }
    } catch {
      setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleDismissAll = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await dismissUserNotificationPopups(
        items.map((item) => item.id),
        { markRead: true },
      );
    } catch {
      // ignore error and close cleanly
    } finally {
      setItems([]);
      setOpen(false);
      setBusy(false);
    }
  };

  const handleAction = async () => {
    if (busy || !current.action_url) return;
    setBusy(true);
    try {
      if (!current.is_read) {
        await markUserNotificationRead(current.id);
      }
    } catch {
      // continue navigation even if mark-read fails
    } finally {
      setBusy(false);
      setOpen(false);
      if (current.action_url.startsWith("/")) {
        navigate(current.action_url);
      }
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="user-notification-popup-title"
      slotProps={{
        paper: {
          sx: {
            borderRadius: "20px",
            overflow: "hidden",
            boxShadow: "0 24px 64px rgba(15, 23, 42, 0.22)",
          },
        },
      }}
    >
      <DialogTitle
        sx={{
          px: 3,
          py: 2.25,
          bgcolor: "#F8FAFC",
          borderBottom: "1px solid #E2E8F0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
        }}
      >
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ minWidth: 0 }}>
          <Box
            sx={{
              width: 30,
              height: 30,
              borderRadius: "10px",
              bgcolor: isEditGuide ? "#EFF6FF" : "#ECFDF5",
              color: isEditGuide ? "#1D4ED8" : "#008A52",
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            <NotificationsActiveRoundedIcon sx={{ fontSize: 18 }} />
          </Box>
          <Chip
            size="small"
            label={categoryBadgeLabel(current.category)}
            sx={{
              bgcolor: isEditGuide ? "#EFF6FF" : "#ECFDF5",
              color: isEditGuide ? "#1D4ED8" : "#006E43",
              border: isEditGuide ? "1px solid #BFDBFE" : "1px solid rgba(3, 199, 90, 0.3)",
              fontWeight: 800,
              fontSize: 11.5,
            }}
          />
          {items.length > 1 && (
            <Stack direction="row" spacing={0.25} alignItems="center">
              <IconButton
                size="small"
                aria-label="이전 알림"
                disabled={index <= 0 || busy}
                onClick={() => setIndex((prev) => Math.max(0, prev - 1))}
              >
                <ArrowBackRoundedIcon sx={{ fontSize: 16 }} />
              </IconButton>
              <Typography variant="caption" sx={{ fontWeight: 800, color: "#475569", minWidth: 36, textAlign: "center" }}>
                {index + 1} / {items.length}
              </Typography>
              <IconButton
                size="small"
                aria-label="다음 알림"
                disabled={index >= items.length - 1 || busy}
                onClick={() => setIndex((prev) => Math.min(items.length - 1, prev + 1))}
              >
                <ArrowForwardRoundedIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Stack>
          )}
        </Stack>
        <IconButton size="small" aria-label="팝업 닫기" onClick={handleClose} disabled={busy}>
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ px: 3, py: 2.5 }}>
        <Stack spacing={2}>
          <Box>
            <Typography
              id="user-notification-popup-title"
              variant="h6"
              sx={{ fontWeight: 900, color: "#0F172A", lineHeight: 1.38 }}
            >
              {current.title}
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>
              {current.created_at && (
                <Typography variant="caption" sx={{ color: "#64748B", fontWeight: 700 }}>
                  {formatKstDateTime(current.created_at)}
                </Typography>
              )}
              {refundText && (
                <Chip
                  size="small"
                  label={`🐚 ${refundText}`}
                  sx={{
                    bgcolor: "#FFFBEB",
                    color: "#92400E",
                    border: "1px solid #FDE68A",
                    fontWeight: 800,
                    fontSize: 11.5,
                  }}
                />
              )}
              {insurerName && (
                <Chip
                  size="small"
                  label={insurerName}
                  sx={{
                    bgcolor: "#EFF6FF",
                    color: "#1D4ED8",
                    border: "1px solid #BFDBFE",
                    fontWeight: 800,
                    fontSize: 11.5,
                  }}
                />
              )}
              {retryChip && (
                <Chip
                  size="small"
                  label={retryChip.label}
                  sx={{
                    bgcolor: retryChip.bgcolor,
                    color: retryChip.color,
                    border: `1px solid ${retryChip.border}`,
                    fontWeight: 800,
                    fontSize: 11.5,
                  }}
                />
              )}
            </Stack>
          </Box>

          {(current.summary || updateMsg) && (
            <Box
              sx={{
                p: 1.75,
                borderRadius: "12px",
                bgcolor: isEditGuide ? "#EFF6FF" : "#F0FDF4",
                border: isEditGuide ? "1px solid #BFDBFE" : "1px solid #BBF7D0",
              }}
            >
              {current.summary && (
                <Typography
                  variant="body2"
                  sx={{ color: isEditGuide ? "#1E3A8A" : "#14532D", fontWeight: 700, lineHeight: 1.55 }}
                >
                  {current.summary}
                </Typography>
              )}
              {updateMsg && (
                <Typography
                  variant="body2"
                  sx={{
                    color: isEditGuide ? "#1E40AF" : "#166534",
                    fontWeight: 600,
                    lineHeight: 1.55,
                    mt: current.summary ? 0.5 : 0,
                  }}
                >
                  {updateMsg}
                </Typography>
              )}
            </Box>
          )}

          {issueBullets.length > 0 && (
            <Box>
              <Typography
                variant="subtitle2"
                sx={{ fontWeight: 850, color: isEditGuide ? "#B45309" : "#B91C1C", mb: 0.75 }}
              >
                {isEditGuide ? "여백 조정이 필요한 부분" : "발견된 오류"}
              </Typography>
              <Stack component="ul" spacing={0.6} sx={{ m: 0, pl: 2.25, color: "#334155" }}>
                {issueBullets.map((line, i) => (
                  <Typography component="li" variant="body2" key={i} sx={{ lineHeight: 1.55 }}>
                    {line}
                  </Typography>
                ))}
              </Stack>
            </Box>
          )}

          {fixBullets.length > 0 && (
            <Box>
              <Typography
                variant="subtitle2"
                sx={{ fontWeight: 850, color: isEditGuide ? "#1D4ED8" : "#006E43", mb: 0.75 }}
              >
                {isEditGuide ? "EDIT 모드 조정 방법" : "수정된 내용"}
              </Typography>
              <Stack component="ul" spacing={0.6} sx={{ m: 0, pl: 2.25, color: "#334155" }}>
                {fixBullets.map((line, i) => (
                  <Typography component="li" variant="body2" key={i} sx={{ lineHeight: 1.55 }}>
                    {line}
                  </Typography>
                ))}
              </Stack>
            </Box>
          )}

          <Divider />
          <Typography variant="caption" sx={{ color: "#64748B", fontWeight: 600 }}>
            이 알림은 <strong>[내 정보 &gt; 알림 내역]</strong>에서 언제든 다시 확인하실 수 있습니다.
          </Typography>
        </Stack>
      </DialogContent>

      <DialogActions
        sx={{
          px: 3,
          py: 2,
          bgcolor: "#F8FAFC",
          borderTop: "1px solid #E2E8F0",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1,
        }}
      >
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <Button
            type="button"
            variant="text"
            size="small"
            disabled={busy}
            startIcon={<VisibilityOffOutlinedIcon fontSize="small" />}
            onClick={handleDismissCurrent}
            sx={{ color: "#475569", fontWeight: 700 }}
          >
            다음부터 안 보기
          </Button>
          {items.length > 1 && (
            <Button
              type="button"
              variant="text"
              size="small"
              disabled={busy}
              onClick={handleDismissAll}
              sx={{ color: "#64748B", fontWeight: 600 }}
            >
              모두 다음부터 안 보기
            </Button>
          )}
        </Stack>

        <Stack direction="row" spacing={1} alignItems="center">
          <Button type="button" variant="outlined" color="inherit" size="small" disabled={busy} onClick={handleClose} sx={{ fontWeight: 700 }}>
            닫기
          </Button>
          {current.action_url && (
            <Button
              type="button"
              variant="contained"
              size="small"
              disabled={busy}
              onClick={handleAction}
              sx={{
                bgcolor: "#03C75A",
                color: "#FFFFFF",
                fontWeight: 850,
                boxShadow: "none",
                "&:hover": { bgcolor: "#00A84B", boxShadow: "none" },
              }}
            >
              {current.action_label ||
                (isEditGuide
                  ? "보고서 열어 조정하기"
                  : current.category === "INSURER_REG_REMEDIATION"
                    ? "고객등록 현황 바로 보기"
                    : "수정된 보고서 바로 보기")}
            </Button>
          )}
        </Stack>
      </DialogActions>
    </Dialog>
  );
}
