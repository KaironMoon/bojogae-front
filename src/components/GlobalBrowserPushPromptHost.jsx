import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Snackbar,
  Stack,
  Typography,
} from "@mui/material";

import { useAuth } from "@/auth/AuthContext";
import { enableBrowserPush, getBrowserPushState } from "@/services/web-push-service";

const EXPLICIT_DISABLED_PREFIX = "bojogae.pushExplicitlyDisabled.v1:";
const SNOOZE_UNTIL_PREFIX = "bojogae.pushPromptSnoozeUntil.v1:";
const SESSION_DISMISSED_PREFIX = "bojogae.pushPromptSessionDismissed.v1:";
const SNOOZE_DURATION_MS = 24 * 60 * 60 * 1000;

function readStorageFlag(storage, key) {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorageFlag(storage, key, value) {
  try {
    storage.setItem(key, value);
  } catch {
    // 스토리지 접근 불가 환경 무시
  }
}

function removeStorageFlag(storage, key) {
  try {
    storage.removeItem(key);
  } catch {
    // 스토리지 접근 불가 환경 무시
  }
}

export default function GlobalBrowserPushPromptHost() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const userId = user?.id;
  const eligible =
    !loading &&
    Boolean(userId) &&
    user?.status === "ACTIVE" &&
    !user?.must_change_password &&
    !user?.is_impersonating;

  const [open, setOpen] = useState(false);
  const [pushState, setPushState] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState({ open: false, severity: "success", message: "" });

  const evaluatePrompt = useCallback(async () => {
    if (!eligible || !userId) {
      setOpen(false);
      return;
    }
    if (
      location.pathname.startsWith("/profile") ||
      location.pathname.startsWith("/notifications")
    ) {
      return;
    }

    let state;
    try {
      state = await getBrowserPushState();
    } catch {
      return;
    }
    setPushState(state);

    if (!state?.supported || !state?.configured || (!state.native && !state.publicKey)) {
      return;
    }
    if (state.subscribed || state.permission === "denied") {
      setOpen(false);
      return;
    }
    if (typeof window !== "undefined") {
      const explicitlyDisabled =
        readStorageFlag(window.localStorage, `${EXPLICIT_DISABLED_PREFIX}${userId}`) === "1";
      if (explicitlyDisabled) {
        return;
      }
    }

    if (!state.native && state.permission === "granted") {
      try {
        const next = await enableBrowserPush(state.publicKey);
        setPushState(next);
        window.dispatchEvent(new Event("bojogae:push-state-changed"));
      } catch {
        // 자동 재구독 실패 시 조용히 무시
      }
      return;
    }

    if ((state.permission === "default" || state.native) && typeof window !== "undefined") {
      const snoozeRaw = readStorageFlag(window.localStorage, `${SNOOZE_UNTIL_PREFIX}${userId}`);
      if (snoozeRaw && Number(snoozeRaw) > Date.now()) {
        return;
      }
      const sessionDismissed =
        readStorageFlag(window.sessionStorage, `${SESSION_DISMISSED_PREFIX}${userId}`) === "1";
      if (sessionDismissed) {
        return;
      }
      setError("");
      setOpen(true);
    }
  }, [eligible, userId, location.pathname]);

  useEffect(() => {
    if (!eligible) {
      setOpen(false);
      return undefined;
    }
    const timer = setTimeout(() => {
      evaluatePrompt();
    }, 400);
    return () => clearTimeout(timer);
  }, [eligible, evaluatePrompt]);

  useEffect(() => {
    if (!eligible) return undefined;
    const handlePushChanged = () => {
      getBrowserPushState()
        .then((next) => {
          setPushState(next);
          if (next?.subscribed || next?.permission === "denied") {
            setOpen(false);
          }
        })
        .catch(() => {});
    };
    window.addEventListener("bojogae:push-state-changed", handlePushChanged);
    return () => window.removeEventListener("bojogae:push-state-changed", handlePushChanged);
  }, [eligible]);

  const handleAllow = async () => {
    if ((!pushState?.native && !pushState?.publicKey) || busy || !userId) return;
    setBusy(true);
    setError("");
    try {
      const next = await enableBrowserPush(pushState.publicKey);
      setPushState(next);
      if (typeof window !== "undefined") {
        removeStorageFlag(window.localStorage, `${EXPLICIT_DISABLED_PREFIX}${userId}`);
        removeStorageFlag(window.localStorage, `${SNOOZE_UNTIL_PREFIX}${userId}`);
        removeStorageFlag(window.sessionStorage, `${SESSION_DISMISSED_PREFIX}${userId}`);
      }
      window.dispatchEvent(new Event("bojogae:push-state-changed"));
      setOpen(false);
      setToast({
        open: true,
        severity: "success",
        message: "브라우저·앱 알림이 허용되었습니다. 고객등록 OTP·완료·오류 및 보험금 청구 팩스 전송 결과를 실시간으로 받습니다.",
      });
    } catch (err) {
      const code = err?.response?.data?.detail || err?.message;
      if (code === "browser_push_permission_denied") {
        setError(pushState?.native ? "내 정보에서 앱 알림 권한을 확인해 주세요." : "브라우저에서 알림 권한이 차단되었습니다. 주소창 왼쪽 사이트 설정에서 권한을 허용해 주세요.");
      } else {
        setError("브라우저·앱 알림을 등록하지 못했습니다. 잠시 후 다시 시도해 주세요.");
      }
      getBrowserPushState().then(setPushState).catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  const handleDismissSession = () => {
    if (busy) return;
    if (typeof window !== "undefined" && userId) {
      writeStorageFlag(window.sessionStorage, `${SESSION_DISMISSED_PREFIX}${userId}`, "1");
    }
    setOpen(false);
  };

  const handleSnoozeDay = () => {
    if (busy) return;
    if (typeof window !== "undefined" && userId) {
      writeStorageFlag(
        window.localStorage,
        `${SNOOZE_UNTIL_PREFIX}${userId}`,
        String(Date.now() + SNOOZE_DURATION_MS)
      );
    }
    setOpen(false);
  };

  return (
    <>
      <Dialog open={open} onClose={handleDismissSession} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 850, pb: 1 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <NotificationsActiveOutlinedIcon color="success" />
            <span>브라우저·앱 알림 허용 안내</span>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.5}>
            <Typography variant="body2" fontWeight={700}>
              고객등록 OTP 요청·완료·오류 및 보험금 청구 팩스 발송 완료·실패 알림을 놓치지 않도록 브라우저·앱 알림을 허용해 주세요.
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.6 }}>
              허용하시면 고객등록 OTP·완료·오류 및 보험금 청구 팩스 전송 결과 알림을 받으실 수 있으며, 언제든지 [내 정보]에서 알림 항목을 켜고 끌 수 있습니다.
            </Typography>
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.75, flexWrap: "wrap", gap: 1, justifyContent: "space-between" }}>
          <Button size="small" color="inherit" onClick={handleSnoozeDay} aria-busy={busy} disabled={busy}>
            오늘 하루 보지 않기
          </Button>
          <Stack direction="row" spacing={1}>
            <Button size="small" color="inherit" onClick={handleDismissSession} aria-busy={busy} disabled={busy}>
              나중에 하기
            </Button>
            <Button
              variant="contained"
              color="success"
              size="small"
              onClick={handleAllow}
              aria-busy={busy} disabled={busy}
              sx={{ fontWeight: 800 }}
            >
              {busy ? "등록 중..." : "브라우저·앱 알림 허용하기"}
            </Button>
          </Stack>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={5000}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
      >
        <Alert
          severity={toast.severity}
          variant="filled"
          onClose={() => setToast((prev) => ({ ...prev, open: false }))}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </>
  );
}
