/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import AddToHomeScreenRoundedIcon from "@mui/icons-material/AddToHomeScreenRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import IosShareRoundedIcon from "@mui/icons-material/IosShareRounded";
import OpenInBrowserRoundedIcon from "@mui/icons-material/OpenInBrowserRounded";
import {
  Avatar,
  Box,
  Button,
  CircularProgress,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";
import {
  buildKakaoExternalOpenUrl,
  clearDeferredInstallPrompt,
  getDeferredInstallPrompt,
  getInstallPromptState,
  initInstallPromptCapture,
  isAndroidChrome,
  isIosSafari,
  isKakaoInAppBrowser,
  isSamsungInternet,
  isStandalonePwa,
  notifyPortalInstallUpdated,
  resolveInstallActionMode,
  subscribeInstallPromptState,
} from "@/utils/portal-pwa";

function readInstalledFlag(key) {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeInstalledFlag(key) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    // ignore storage errors
  }
  notifyPortalInstallUpdated();
}

function BrowserShortcutTip({ appLabel }) {
  const isSamsung = isSamsungInternet();
  const isChrome = isAndroidChrome();
  if (isSamsung) {
    return (
      <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55 }}>
        • 삼성 인터넷 하단 <strong>메뉴(≡) → 현재 페이지 추가 → 홈 화면</strong> (또는 앱 설치)을 누르시면 <strong>&ldquo;{appLabel}&rdquo;</strong> 아이콘이 홈 화면에 바로 생깁니다.
      </Typography>
    );
  }
  if (isChrome) {
    return (
      <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55 }}>
        • 크롬 우측 상단 <strong>메뉴(⋮) → 앱 설치</strong> 또는 <strong>홈 화면에 추가 → 바로가기 만들기</strong>를 누르시면 <strong>&ldquo;{appLabel}&rdquo;</strong> 아이콘을 홈 화면에 바로 고정할 수 있습니다.
      </Typography>
    );
  }
  return (
    <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55 }}>
      • 브라우저 <strong>메뉴(⋮ / ≡) → &ldquo;앱 설치&rdquo;</strong> 또는 <strong>&ldquo;홈 화면에 추가&rdquo;</strong>(삼성 인터넷: 현재 페이지 추가 → 홈 화면)를 선택해 주세요.
    </Typography>
  );
}

export default function PortalInstallPrompt({
  agentName = "담당 설계사",
  appShortName = "",
  agentAvatarUrl = "",
  themeColor = "#1565c0",
  storageKey = "bojogae-portal-install-dismissed",
  autoOpen = true,
  openSignal = 0,
  onInstalled,
}) {
  const [deferredPrompt, setDeferredPrompt] = useState(() => getDeferredInstallPrompt());
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState(""); // "android" | "kakao" | "ios" | "guide"
  const [installPhase, setInstallPhase] = useState("idle"); // "idle" | "installing" | "installed"

  const onInstalledRef = useRef(onInstalled);
  const installedReportedRef = useRef(false);
  const fallbackTimerRef = useRef(null);
  const installedStorageKey = `bj-pwa-installed:${storageKey}`;

  useEffect(() => {
    onInstalledRef.current = onInstalled;
  }, [onInstalled]);

  useEffect(() => {
    return () => {
      if (fallbackTimerRef.current) {
        window.clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
    };
  }, []);

  const appLabel = (appShortName || "").trim() || `${agentName} 보험비서`;

  useEffect(() => {
    if (typeof window === "undefined" || isStandalonePwa()) return undefined;
    initInstallPromptCapture();

    const params = new URLSearchParams(window.location.search);
    const forceOpen = params.get("autoInstall") === "1";
    const dismissed = !forceOpen && window.sessionStorage.getItem(storageKey) === "1";

    const initialState = getInstallPromptState();
    if (initialState.deferredPrompt) {
      setDeferredPrompt(initialState.deferredPrompt);
      setMode("android");
      if (autoOpen && (!dismissed || forceOpen)) {
        setOpen(true);
      }
    }

    const unsubscribe = subscribeInstallPromptState((state) => {
      setDeferredPrompt(state.deferredPrompt);
      if (state.appInstalled) {
        if (fallbackTimerRef.current) {
          window.clearTimeout(fallbackTimerRef.current);
          fallbackTimerRef.current = null;
        }
        writeInstalledFlag(installedStorageKey);
        setInstallPhase("installed");
        setMode("android");
        setOpen(true);
        if (!installedReportedRef.current) {
          installedReportedRef.current = true;
          onInstalledRef.current?.();
        }
        return;
      }
      if (state.deferredPrompt) {
        setMode("android");
        if (autoOpen && (!dismissed || forceOpen)) {
          setOpen(true);
        }
      }
    });

    let timer = null;
    if (autoOpen && !dismissed && !initialState.deferredPrompt) {
      if (isKakaoInAppBrowser()) {
        setMode("kakao");
        timer = window.setTimeout(() => setOpen(true), 600);
      } else if (isIosSafari()) {
        setMode("ios");
        timer = window.setTimeout(() => setOpen(true), 900);
      }
    }

    return () => {
      unsubscribe();
      if (timer) window.clearTimeout(timer);
    };
  }, [autoOpen, storageKey, installedStorageKey]);

  useEffect(() => {
    if (!openSignal || typeof window === "undefined" || isStandalonePwa()) return;
    const sharedPrompt = getDeferredInstallPrompt();
    const hasDeferredPrompt = Boolean(sharedPrompt || deferredPrompt);
    const alreadyInstalled = Boolean(
      getInstallPromptState().appInstalled || readInstalledFlag(installedStorageKey),
    );
    const nextMode = resolveInstallActionMode({
      hasDeferredPrompt,
      isKakao: isKakaoInAppBrowser(),
      isIos: isIosSafari(),
      isInstalled: alreadyInstalled,
    });
    if (nextMode === "installed") {
      setMode("guide");
      setInstallPhase("installed");
    } else {
      setMode(nextMode);
      setInstallPhase("idle");
    }
    setOpen(true);
  }, [openSignal, deferredPrompt, installedStorageKey]);

  if (!open || !mode || isStandalonePwa()) return null;

  const dismiss = () => {
    if (fallbackTimerRef.current) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    try {
      window.sessionStorage.setItem(storageKey, "1");
    } catch {
      // ignore storage errors
    }
    setOpen(false);
  };

  const handleInstallAndroid = async () => {
    const promptEvent = deferredPrompt || getDeferredInstallPrompt();
    if (!promptEvent || installPhase === "installing") return;
    promptEvent.prompt();
    try {
      const choice = await promptEvent.userChoice;
      if (choice?.outcome === "accepted") {
        writeInstalledFlag(installedStorageKey);
        setInstallPhase("installing");
        if (!installedReportedRef.current) {
          installedReportedRef.current = true;
          onInstalledRef.current?.();
        }
        if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = window.setTimeout(() => {
          fallbackTimerRef.current = null;
          setInstallPhase("installed");
        }, 9000);
      }
    } finally {
      clearDeferredInstallPrompt();
      setDeferredPrompt(null);
    }
  };

  const handleOpenExternalFromKakao = () => {
    window.location.href = buildKakaoExternalOpenUrl(window.location.href);
  };

  const isInstalling = installPhase === "installing";
  const isInstalled = installPhase === "installed" && mode !== "kakao" && mode !== "ios";

  return (
    <>
      <div className="bj-portal-install-backdrop" onClick={dismiss} aria-hidden="true" />
      <div className="bj-portal-install-sheet" role="dialog" aria-label="앱 설치 · 홈 화면 추가">
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1.5}>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
            <Avatar
              src={agentAvatarUrl || undefined}
              alt={appLabel}
              variant="rounded"
              sx={{
                width: 48,
                height: 48,
                borderRadius: 3,
                bgcolor: isInstalled ? "success.main" : themeColor,
                color: "#fff",
                flexShrink: 0,
                border: "1px solid rgba(15,23,42,0.08)",
              }}
            >
              {isInstalled ? (
                <CheckCircleRoundedIcon />
              ) : mode === "ios" ? (
                <IosShareRoundedIcon />
              ) : mode === "kakao" ? (
                <OpenInBrowserRoundedIcon />
              ) : (
                <AddToHomeScreenRoundedIcon />
              )}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle1" fontWeight={800} lineHeight={1.25} noWrap>
                {isInstalled
                  ? `${appLabel} 설치 완료!`
                  : isInstalling
                    ? `${appLabel} 설치 중...`
                    : `${appLabel} 앱 설치 · 홈 화면 추가`}
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block">
                {isInstalled
                  ? "이제 아래 안내대로 홈 화면에 아이콘을 고정해 두세요"
                  : isInstalling
                    ? "잠시만 기다려 주세요 (약 5~10초 소요)"
                    : `홈 화면 아이콘 이름: '${appLabel}'`}
              </Typography>
            </Box>
          </Stack>
          <IconButton size="small" onClick={dismiss} aria-label="닫기">
            <CloseRoundedIcon fontSize="small" />
          </IconButton>
        </Stack>

        <Box sx={{ mt: 2 }}>
          {isInstalling && (
            <Stack spacing={1.5} alignItems="center" sx={{ py: 1.5, textAlign: "center" }}>
              <CircularProgress size={30} sx={{ color: themeColor }} />
              <Typography variant="body2" fontWeight={800}>
                &lsquo;{appLabel}&rsquo; 앱을 설치하고 있어요
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.5 }}>
                설치가 끝나면 바로 홈 화면에서 아이콘을 찾는 방법을 안내해 드릴게요.
                (이 창을 닫지 말고 잠시만 기다려 주세요.)
              </Typography>
            </Stack>
          )}

          {!isInstalling && isInstalled && (
            <Stack spacing={1.25}>
              <Stack
                spacing={1}
                sx={{
                  bgcolor: "#f0fdf4",
                  p: 1.5,
                  borderRadius: 2.5,
                  border: "1px solid #86efac",
                }}
              >
                <Typography variant="body2" fontWeight={800} color="success.dark">
                  홈 화면에 아이콘이 바로 안 보이시나요?
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55 }}>
                  1. 갤럭시 등 휴대폰 설정에 따라 <strong>홈 화면 맨 오른쪽 페이지</strong> 또는 <strong>앱 목록(홈 화면을 위로 쓸어올리기)</strong>에 먼저 추가될 수 있습니다.
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55 }}>
                  2. 앱 목록에서 <strong>&ldquo;{appLabel}&rdquo;</strong> 아이콘을 <strong>길게 누른 뒤 &rarr; &lsquo;홈 화면에 추가&rsquo;</strong>를 누르시면 첫 화면에 바로 고정됩니다.
                </Typography>
                <BrowserShortcutTip appLabel={appLabel} />
              </Stack>
              <Button
                fullWidth
                size="large"
                variant="contained"
                onClick={dismiss}
                sx={{ bgcolor: themeColor, borderRadius: 3, fontWeight: 800, py: 1.25 }}
              >
                확인 (계속 이용하기)
              </Button>
            </Stack>
          )}

          {!isInstalling && !isInstalled && mode === "android" && (
            <Stack spacing={1.25}>
              <Button
                fullWidth
                size="large"
                variant="contained"
                onClick={handleInstallAndroid}
                startIcon={<AddToHomeScreenRoundedIcon />}
                sx={{ bgcolor: themeColor, borderRadius: 3, fontWeight: 800, py: 1.3 }}
              >
                앱 설치 · 홈 화면에 추가하기
              </Button>
              <Stack spacing={0.75} sx={{ bgcolor: "#f8fafc", p: 1.35, borderRadius: 2.5, border: "1px solid #e2e8f0" }}>
                <Typography variant="body2" fontWeight={800}>
                  홈 화면에 바로가기만 직접 추가하려면
                </Typography>
                <BrowserShortcutTip appLabel={appLabel} />
              </Stack>
            </Stack>
          )}

          {mode === "kakao" && (
            <Stack spacing={1.25}>
              <Typography variant="body2" color="text.secondary">
                카카오톡 화면에서는 자동 설치 버튼이 제한됩니다. 아래 버튼을 눌러 기본 브라우저로 열면 바로 앱 설치와 홈 화면 추가를 할 수 있습니다.
              </Typography>
              <Button
                fullWidth
                size="large"
                variant="contained"
                onClick={handleOpenExternalFromKakao}
                startIcon={<OpenInBrowserRoundedIcon />}
                sx={{ bgcolor: themeColor, borderRadius: 3, fontWeight: 800, py: 1.3 }}
              >
                외부 브라우저로 열고 앱 설치 · 홈 화면 추가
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

          {!isInstalling && !isInstalled && mode === "guide" && (
            <Stack spacing={1.25}>
              <Stack spacing={0.75} sx={{ bgcolor: "#eff6ff", p: 1.5, borderRadius: 2.5, border: "1px solid #bfdbfe" }}>
                <Typography variant="body2" fontWeight={800} sx={{ color: "#1e3a8a" }}>
                  앱 설치 · 홈 화면에 바로 추가하기
                </Typography>
                <BrowserShortcutTip appLabel={appLabel} />
              </Stack>
              <Stack spacing={0.75} sx={{ bgcolor: "#f0fdf4", p: 1.5, borderRadius: 2.5, border: "1px solid #86efac" }}>
                <Typography variant="body2" fontWeight={800} color="success.dark">
                  이미 앱을 설치했는데 홈 화면에 안 보이나요?
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55 }}>
                  홈 화면을 <strong>위로 쓸어올려 앱 목록</strong>을 열고 <strong>&ldquo;{appLabel}&rdquo;</strong> 아이콘을 길게 눌러 <strong>&lsquo;홈 화면에 추가&rsquo;</strong>를 선택해 주세요.
                </Typography>
              </Stack>
            </Stack>
          )}
        </Box>
      </div>
    </>
  );
}
