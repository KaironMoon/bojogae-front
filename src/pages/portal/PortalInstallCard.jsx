/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import AddToHomeScreenRoundedIcon from "@mui/icons-material/AddToHomeScreenRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import { Avatar, Box, Button, Stack, Typography } from "@mui/material";
import {
  PORTAL_INSTALL_UPDATED_EVENT,
  getInstallPromptState,
  initInstallPromptCapture,
  isStandalonePwa,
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

export default function PortalInstallCard({
  agentName = "담당 설계사",
  appShortName = "",
  agentAvatarUrl = "",
  themeColor = "#1565c0",
  storageKey = "bojogae-portal-install-dismissed",
  compact = false,
  onOpenInstall,
}) {
  const installedStorageKey = `bj-pwa-installed:${storageKey}`;
  const [hasDeferredPrompt, setHasDeferredPrompt] = useState(() =>
    Boolean(getInstallPromptState().deferredPrompt),
  );
  const [isInstalled, setIsInstalled] = useState(() =>
    Boolean(getInstallPromptState().appInstalled || readInstalledFlag(installedStorageKey)),
  );

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    initInstallPromptCapture();

    const syncState = () => {
      const state = getInstallPromptState();
      setHasDeferredPrompt(Boolean(state.deferredPrompt));
      setIsInstalled(Boolean(state.appInstalled || readInstalledFlag(installedStorageKey)));
    };

    syncState();
    const unsubscribe = subscribeInstallPromptState((state) => {
      setHasDeferredPrompt(Boolean(state.deferredPrompt));
      if (state.appInstalled) {
        setIsInstalled(true);
      } else {
        setIsInstalled(readInstalledFlag(installedStorageKey));
      }
    });
    window.addEventListener(PORTAL_INSTALL_UPDATED_EVENT, syncState);
    window.addEventListener("storage", syncState);

    return () => {
      unsubscribe();
      window.removeEventListener(PORTAL_INSTALL_UPDATED_EVENT, syncState);
      window.removeEventListener("storage", syncState);
    };
  }, [installedStorageKey]);

  if (typeof window !== "undefined" && isStandalonePwa()) return null;

  const appLabel = (appShortName || "").trim() || `${agentName} 보험비서`;
  const title = isInstalled ? "앱 설치 완료 · 홈 화면 고정 안내" : "앱 설치 · 홈 화면 추가";
  const subtitle = isInstalled
    ? `홈 화면에 '${appLabel}' 아이콘이 안 보이면 고정 방법을 확인해 보세요.`
    : hasDeferredPrompt
      ? "팝업을 닫으셨어도 언제든 원탭으로 앱 설치와 홈 화면 추가를 함께 진행할 수 있어요."
      : `홈 화면에 '${appLabel}' 아이콘을 추가해 두면 앱처럼 1초 만에 바로 열 수 있어요.`;
  const buttonLabel = isInstalled
    ? "홈 화면 아이콘 추가 · 찾기 안내"
    : "앱 설치 · 홈 화면 추가하기";

  return (
    <Box className={`bj-portal-install-card${compact ? " compact" : ""}`}>
      <Stack spacing={compact ? 1 : 1.25}>
        <Stack direction="row" spacing={1.25} alignItems="center">
          <Box className="bj-portal-install-card-icon-wrap">
            <Avatar
              src={agentAvatarUrl || undefined}
              alt={appLabel}
              variant="rounded"
              sx={{
                width: 44,
                height: 44,
                borderRadius: 2.5,
                bgcolor: isInstalled ? "success.main" : themeColor,
                color: "#fff",
                fontWeight: 900,
                border: "1px solid rgba(15,23,42,0.08)",
              }}
            >
              {(appLabel || "보").slice(0, 1)}
            </Avatar>
            <Box
              className="bj-portal-install-card-badge"
              sx={{ bgcolor: isInstalled ? "#16a34a" : themeColor }}
            >
              {isInstalled ? (
                <CheckCircleRoundedIcon sx={{ fontSize: 13, color: "#fff" }} />
              ) : (
                <AddToHomeScreenRoundedIcon sx={{ fontSize: 12, color: "#fff" }} />
              )}
            </Box>
          </Box>

          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              variant="subtitle2"
              fontWeight={900}
              sx={{ color: "#0f172a", lineHeight: 1.3 }}
            >
              {title}
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              display="block"
              sx={{ mt: 0.25, lineHeight: 1.45 }}
            >
              {subtitle}
            </Typography>
          </Box>
        </Stack>

        <Button
          fullWidth
          variant={isInstalled ? "outlined" : "contained"}
          startIcon={isInstalled ? <CheckCircleRoundedIcon /> : <AddToHomeScreenRoundedIcon />}
          onClick={() => onOpenInstall?.()}
          sx={
            isInstalled
              ? {
                  borderRadius: 2.5,
                  fontWeight: 800,
                  py: compact ? 0.9 : 1.05,
                  color: themeColor,
                  borderColor: themeColor,
                  bgcolor: "#fff",
                  "&:hover": {
                    borderColor: themeColor,
                    bgcolor: "rgba(21, 101, 192, 0.04)",
                  },
                }
              : {
                  borderRadius: 2.5,
                  fontWeight: 800,
                  py: compact ? 0.95 : 1.1,
                  bgcolor: themeColor,
                  boxShadow: "none",
                  "&:hover": {
                    bgcolor: themeColor,
                    filter: "brightness(0.95)",
                    boxShadow: "none",
                  },
                }
          }
        >
          {buttonLabel}
        </Button>
      </Stack>
    </Box>
  );
}
