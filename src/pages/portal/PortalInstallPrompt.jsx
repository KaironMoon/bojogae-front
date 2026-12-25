/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import AddToHomeScreenRoundedIcon from "@mui/icons-material/AddToHomeScreenRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import IosShareRoundedIcon from "@mui/icons-material/IosShareRounded";
import OpenInBrowserRoundedIcon from "@mui/icons-material/OpenInBrowserRounded";
import { Box, Button, IconButton, Stack, Typography } from "@mui/material";
import {
  buildKakaoExternalOpenUrl,
  isIosSafari,
  isKakaoInAppBrowser,
  isStandalonePwa,
} from "@/utils/portal-pwa";

export default function PortalInstallPrompt({
  agentName = "담당 설계사",
  themeColor = "#1565c0",
  storageKey = "bojogae-portal-install-dismissed",
  autoOpen = true,
  openSignal = 0,
  onInstalled,
}) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState(""); // "android" | "kakao" | "ios" | "guide"

  useEffect(() => {
    if (typeof window === "undefined" || isStandalonePwa()) return undefined;
    const params = new URLSearchParams(window.location.search);
    const forceOpen = params.get("autoInstall") === "1";
    const dismissed = !forceOpen && window.sessionStorage.getItem(storageKey) === "1";

    const handleBeforeInstall = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
      setMode("android");
      if (autoOpen && (!dismissed || forceOpen)) {
        setOpen(true);
      }
    };

    const handleInstalled = () => {
      setOpen(false);
      setDeferredPrompt(null);
      onInstalled?.();
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);

    let timer = null;
    if (autoOpen && !dismissed) {
      if (isKakaoInAppBrowser()) {
        setMode("kakao");
        timer = window.setTimeout(() => setOpen(true), 600);
      } else if (isIosSafari()) {
        setMode("ios");
        timer = window.setTimeout(() => setOpen(true), 900);
      }
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
      if (timer) window.clearTimeout(timer);
    };
  }, [autoOpen, storageKey, onInstalled]);

  useEffect(() => {
    if (!openSignal || typeof window === "undefined" || isStandalonePwa()) return;
    if (deferredPrompt) {
      setMode("android");
    } else if (isKakaoInAppBrowser()) {
      setMode("kakao");
    } else if (isIosSafari()) {
      setMode("ios");
    } else {
      setMode("guide");
    }
    setOpen(true);
  }, [openSignal, deferredPrompt]);

  if (!open || !mode || isStandalonePwa()) return null;

  const dismiss = () => {
    try {
      window.sessionStorage.setItem(storageKey, "1");
    } catch {
      // ignore storage errors
    }
    setOpen(false);
  };

  const handleInstallAndroid = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try {
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === "accepted") {
        onInstalled?.();
        setOpen(false);
      }
    } finally {
      setDeferredPrompt(null);
    }
  };

  const handleOpenExternalFromKakao = () => {
    window.location.href = buildKakaoExternalOpenUrl(window.location.href);
  };

  return (
    <>
      <div className="bj-portal-install-backdrop" onClick={dismiss} aria-hidden="true" />
      <div className="bj-portal-install-sheet" role="dialog" aria-label="홈 화면에 앱 추가">
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1.5}>
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Box
              sx={{
                width: 44,
                height: 44,
                borderRadius: 3,
                bgcolor: themeColor,
                color: "#fff",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              {mode === "ios" ? <IosShareRoundedIcon /> : mode === "kakao" ? <OpenInBrowserRoundedIcon /> : <AddToHomeScreenRoundedIcon />}
            </Box>
            <Box>
              <Typography variant="subtitle1" fontWeight={800} lineHeight={1.25}>
                {agentName} 보험비서 앱 추가
              </Typography>
              <Typography variant="caption" color="text.secondary">
                스토어 설치 없이 홈 화면 아이콘으로 1초 만에 바로 열 수 있어요
              </Typography>
            </Box>
          </Stack>
          <IconButton size="small" onClick={dismiss} aria-label="닫기">
            <CloseRoundedIcon fontSize="small" />
          </IconButton>
        </Stack>

        <Box sx={{ mt: 2 }}>
          {mode === "android" && (
            <Button
              fullWidth
              size="large"
              variant="contained"
              onClick={handleInstallAndroid}
              startIcon={<AddToHomeScreenRoundedIcon />}
              sx={{ bgcolor: themeColor, borderRadius: 3, fontWeight: 800, py: 1.3 }}
            >
              홈 화면에 바로 추가하기
            </Button>
          )}

          {mode === "kakao" && (
            <Stack spacing={1.25}>
              <Typography variant="body2" color="text.secondary">
                카카오톡 화면에서는 자동 설치 버튼이 제한됩니다. 아래 버튼을 눌러 기본 브라우저로 열면 바로 홈 화면에 추가할 수 있습니다.
              </Typography>
              <Button
                fullWidth
                size="large"
                variant="contained"
                onClick={handleOpenExternalFromKakao}
                startIcon={<OpenInBrowserRoundedIcon />}
                sx={{ bgcolor: themeColor, borderRadius: 3, fontWeight: 800, py: 1.3 }}
              >
                외부 브라우저로 열고 앱 추가하기
              </Button>
            </Stack>
          )}

          {mode === "ios" && (
            <Stack spacing={1} sx={{ bgcolor: "#f8fafc", p: 1.5, borderRadius: 2.5, border: "1px solid #e2e8f0" }}>
              <Typography variant="body2" fontWeight={700}>
                아이폰 Safari에서 5초 만에 추가하는 방법
              </Typography>
              <Typography variant="body2" color="text.secondary">
                1. 화면 하단 가운데 <strong>공유 버튼(□↑)</strong>을 누르세요.
              </Typography>
              <Typography variant="body2" color="text.secondary">
                2. 메뉴를 내려 <strong>&ldquo;홈 화면에 추가&rdquo;</strong>를 눌러 주세요.
              </Typography>
            </Stack>
          )}

          {mode === "guide" && (
            <Stack spacing={1} sx={{ bgcolor: "#f8fafc", p: 1.5, borderRadius: 2.5, border: "1px solid #e2e8f0" }}>
              <Typography variant="body2" fontWeight={700}>
                브라우저 메뉴에서 홈 화면에 추가하기
              </Typography>
              <Typography variant="body2" color="text.secondary">
                1. 브라우저 우측 상단(또는 하단) <strong>메뉴(⋮ / ☰)</strong>를 누르세요.
              </Typography>
              <Typography variant="body2" color="text.secondary">
                2. <strong>&ldquo;홈 화면에 추가&rdquo;</strong> 또는 <strong>&ldquo;앱 설치&rdquo;</strong>를 선택해 주세요.
              </Typography>
            </Stack>
          )}
        </Box>
      </div>
    </>
  );
}
