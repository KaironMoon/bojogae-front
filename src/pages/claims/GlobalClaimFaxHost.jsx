/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import FaxOutlinedIcon from "@mui/icons-material/FaxOutlined";
import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Snackbar,
  Stack,
  Typography,
} from "@mui/material";

import { useAuth } from "@/auth/AuthContext";
import { getClaimRequest, getClaimRequests } from "@/services/claim-service";
import {
  CLAIM_FAX_CHANGED_EVENT,
  CLAIM_FAX_OPEN_PROGRESS_EVENT,
  CLAIM_FAX_STATUS_META,
  acknowledgedStorageKey,
  browserNotifiedStorageKey,
  buildClaimFaxNotificationPayload,
  isActiveFaxStatus,
  loadKeySet,
  loadTrackedClaimFaxEntries,
  makeClaimFaxResultKey,
  normalizeClaimFaxRequest,
  notifyClaimFaxStatusUpdated,
  removeTrackedClaimFaxEntries,
  saveKeySet,
  saveTrackedClaimFaxEntries,
  trackedStorageKey,
} from "@/services/claim-fax-tracker";
import { hasAppPush } from "@/services/app-push-service";
import { enableBrowserPush, getBrowserPushState } from "@/services/web-push-service";

function readNotificationPermission() {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

function sortRequestsNewestFirst(list) {
  return [...list].sort((a, b) => {
    const aTime = a.createdAt ? Date.parse(a.createdAt) || 0 : Number(a.id) || 0;
    const bTime = b.createdAt ? Date.parse(b.createdAt) || 0 : Number(b.id) || 0;
    return bTime - aTime;
  });
}

function getResultPalette(outcome) {
  if (outcome === "FAILED") {
    return { bgcolor: "#FEF2F2", borderColor: "error.main", chipColor: "error", label: "발송 실패" };
  }
  if (outcome === "PARTIAL_FAILED") {
    return { bgcolor: "#FFFBEB", borderColor: "warning.main", chipColor: "warning", label: "일부 실패" };
  }
  if (outcome === "UNKNOWN") {
    return { bgcolor: "#FFFBEB", borderColor: "warning.main", chipColor: "warning", label: "결과 확인 필요" };
  }
  return { bgcolor: "#F0FDF4", borderColor: "success.main", chipColor: "success", label: "발송 완료" };
}

export default function GlobalClaimFaxHost({ embeddedInDock = false }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const userId = user?.id;
  const eligible =
    Boolean(userId) && user?.status === "ACTIVE" && !user?.must_change_password;

  const [activeRequests, setActiveRequests] = useState([]);
  const [pendingResults, setPendingResults] = useState([]);
  const [inspectedRequest, setInspectedRequest] = useState(null);
  const [progressDialogOpen, setProgressDialogOpen] = useState(false);
  const [resultDialogOpen, setResultDialogOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [enablingNotify, setEnablingNotify] = useState(false);
  const syncPermission = useCallback(() => {
    if (!hasAppPush()) return setNotificationPermission(readNotificationPermission());
    getBrowserPushState().then(state => {
      setNotificationPermission(!state.configured ? "unsupported" : state.subscribed ? "granted"
        : state.permission === "denied" ? "denied" : "default");
    }).catch(() => setNotificationPermission("unsupported"));
  }, []);
  const [notificationPermission, setNotificationPermission] = useState(
    readNotificationPermission
  );
  const [toast, setToast] = useState({
    open: false,
    severity: "info",
    message: "",
  });

  const trackedMapRef = useRef(new Map());
  const acknowledgedResultsRef = useRef(new Set());
  const browserNotifiedKeysRef = useRef(new Set());
  const pollingRef = useRef(false);
  const activeRequestsRef = useRef(activeRequests);
  const pendingResultsRef = useRef(pendingResults);

  useEffect(() => {
    activeRequestsRef.current = activeRequests;
  }, [activeRequests]);

  useEffect(() => {
    pendingResultsRef.current = pendingResults;
  }, [pendingResults]);

  const persistTrackedMap = useCallback(
    (uid = userId) => {
      if (!uid) return;
      saveTrackedClaimFaxEntries(uid, Array.from(trackedMapRef.current.values()));
    },
    [userId]
  );

  const sendClaimFaxBrowserNotification = useCallback(
    async (normalizedReq) => {
      if (!userId || !normalizedReq) return;
      if (hasAppPush() || typeof window === "undefined" || !("Notification" in window)) return;
      if (Notification.permission !== "granted") return;

      const key = makeClaimFaxResultKey(normalizedReq);
      if (!key || browserNotifiedKeysRef.current.has(key)) return;

      const payload = buildClaimFaxNotificationPayload(normalizedReq);
      if (!payload) return;

      browserNotifiedKeysRef.current.add(key);
      saveKeySet(browserNotifiedStorageKey(userId), browserNotifiedKeysRef.current);

      const targetPath = `/claims/history?requestId=${encodeURIComponent(normalizedReq.id)}`;

      try {
        const notice = new Notification(payload.title, {
          body: payload.body,
          icon: "/bojogae-icon.png",
          badge: "/favicon-32.png",
          tag: payload.tag,
          renotify: Boolean(payload.requireInteraction),
          requireInteraction: Boolean(payload.requireInteraction),
        });
        notice.onclick = () => {
          try {
            window.focus();
          } catch {
            // ignore
          }
          notice.close();
          navigate(targetPath);
        };
        return;
      } catch {
        // 모바일/일부 브라우저에서 new Notification 제한 시 Service Worker fallback 시도
      }

      try {
        if ("serviceWorker" in navigator) {
          const registration = await navigator.serviceWorker.getRegistration("/");
          if (registration && typeof registration.showNotification === "function") {
            await registration.showNotification(payload.title, {
              body: payload.body,
              icon: "/bojogae-icon.png",
              badge: "/favicon-32.png",
              tag: payload.tag,
              renotify: Boolean(payload.requireInteraction),
              requireInteraction: Boolean(payload.requireInteraction),
              data: { url: targetPath },
            });
          }
        }
      } catch {
        // 브라우저 알림 미지원 환경 무시
      }
    },
    [navigate, userId]
  );

  const mergeFinishedResults = useCallback((freshResults) => {
    if (!freshResults.length) return;
    setPendingResults((prev) => {
      const prevKeys = new Set(prev.map(makeClaimFaxResultKey));
      const merged = [...prev];
      for (const item of freshResults) {
        const key = makeClaimFaxResultKey(item);
        if (key && !prevKeys.has(key)) {
          merged.push(item);
          prevKeys.add(key);
        }
      }
      return merged;
    });
  }, []);

  const pollTrackedRequests = useCallback(
    async ({ manual = false } = {}) => {
      if (!eligible || !userId) return;
      if (pollingRef.current) return;

      const candidates = Array.from(trackedMapRef.current.values()).filter((entry) => {
        if (entry.isActive) return true;
        if (entry.isFinished) {
          const key = makeClaimFaxResultKey(entry);
          return key && !acknowledgedResultsRef.current.has(key);
        }
        return false;
      });

      if (candidates.length === 0) return;

      pollingRef.current = true;
      if (manual) setRefreshing(true);

      try {
        const responses = await Promise.allSettled(
          candidates.map((entry) => getClaimRequest(entry.id))
        );

        let trackedChanged = false;
        const freshResults = [];
        const updatedIds = [];

        responses.forEach((res, idx) => {
          const prevEntry = candidates[idx];
          if (res.status === "rejected") {
            if (res.reason?.response?.status === 404) {
              trackedMapRef.current.delete(String(prevEntry.id));
              trackedChanged = true;
            }
            return;
          }

          const normalized = normalizeClaimFaxRequest(res.value, prevEntry);
          if (!normalized) {
            return;
          }

          if (normalized.isActive) {
            trackedMapRef.current.set(normalized.id, normalized);
            trackedChanged = true;
            return;
          }

          if (normalized.isFinished) {
            const key = makeClaimFaxResultKey(normalized);
            if (!acknowledgedResultsRef.current.has(key)) {
              trackedMapRef.current.set(normalized.id, normalized);
              trackedChanged = true;
              freshResults.push(normalized);
              updatedIds.push(normalized.id);
              sendClaimFaxBrowserNotification(normalized);
            } else {
              trackedMapRef.current.delete(normalized.id);
              trackedChanged = true;
            }
          }
        });

        if (trackedChanged) {
          persistTrackedMap(userId);
        }

        const nextActive = sortRequestsNewestFirst(
          Array.from(trackedMapRef.current.values()).filter((entry) => entry.isActive)
        );
        setActiveRequests(nextActive);

        if (freshResults.length > 0) {
          mergeFinishedResults(freshResults);
          setResultDialogOpen(true);
          if (nextActive.length === 0) {
            setProgressDialogOpen(false);
          }
          notifyClaimFaxStatusUpdated(updatedIds);
        } else if (manual && nextActive.length === 0 && pendingResultsRef.current.length === 0) {
          setToast({
            open: true,
            severity: "info",
            message: "진행 중인 팩스 발송 건이 없습니다.",
          });
        }
      } finally {
        pollingRef.current = false;
        if (manual) setRefreshing(false);
      }
    },
    [
      eligible,
      mergeFinishedResults,
      persistTrackedMap,
      sendClaimFaxBrowserNotification,
      userId,
    ]
  );

  useEffect(() => {
    if (!eligible || !userId) {
      trackedMapRef.current = new Map();
      acknowledgedResultsRef.current = new Set();
      browserNotifiedKeysRef.current = new Set();
      setActiveRequests([]);
      setPendingResults([]);
      setInspectedRequest(null);
      setProgressDialogOpen(false);
      setResultDialogOpen(false);
      return undefined;
    }

    const entries = loadTrackedClaimFaxEntries(userId);
    const acked = loadKeySet(acknowledgedStorageKey(userId));
    const browserNotified = loadKeySet(browserNotifiedStorageKey(userId));

    const nextMap = new Map();
    const initialActive = [];
    const initialResults = [];

    for (const entry of entries) {
      if (entry.isActive) {
        nextMap.set(String(entry.id), entry);
        initialActive.push(entry);
      } else if (entry.isFinished) {
        const key = makeClaimFaxResultKey(entry);
        if (key && !acked.has(key)) {
          nextMap.set(String(entry.id), entry);
          initialResults.push(entry);
        }
      }
    }

    trackedMapRef.current = nextMap;
    acknowledgedResultsRef.current = acked;
    browserNotifiedKeysRef.current = browserNotified;
    setActiveRequests(sortRequestsNewestFirst(initialActive));
    setPendingResults(initialResults);
    if (initialResults.length > 0) {
      setResultDialogOpen(true);
    }

    const controller = new AbortController();
    getClaimRequests(1, controller.signal, { summary: true })
      .then((data) => {
        if (controller.signal.aborted) return;
        const list = Array.isArray(data?.items) ? data.items : [];
        let added = false;
        for (const item of list) {
          if (
            item?.save_mode === "FAX" &&
            Array.isArray(item.deliveries) &&
            item.deliveries.some((d) => isActiveFaxStatus(d?.status))
          ) {
            const normalized = normalizeClaimFaxRequest(item);
            if (normalized && !trackedMapRef.current.has(normalized.id)) {
              trackedMapRef.current.set(normalized.id, normalized);
              added = true;
            }
          }
        }
        if (added) {
          persistTrackedMap(userId);
          setActiveRequests(
            sortRequestsNewestFirst(
              Array.from(trackedMapRef.current.values()).filter((e) => e.isActive)
            )
          );
        }
        if (trackedMapRef.current.size > 0) {
          pollTrackedRequests();
        }
      })
      .catch(() => {
        if (!controller.signal.aborted && trackedMapRef.current.size > 0) {
          pollTrackedRequests();
        }
      });

    return () => controller.abort();
  }, [eligible, persistTrackedMap, pollTrackedRequests, userId]);

  useEffect(() => {
    if (!eligible || activeRequests.length === 0) return undefined;
    const isHidden = typeof document !== "undefined" && document.hidden;
    const delayMs = isHidden ? 5000 : 3000;
    const timer = setInterval(() => {
      pollTrackedRequests();
    }, delayMs);
    return () => clearInterval(timer);
  }, [eligible, activeRequests.length, pollTrackedRequests]);

  useEffect(() => {
    if (!eligible || !userId) return undefined;

    const handleChanged = (event) => {
      const req = event?.detail?.request;
      const removedId = event?.detail?.removedId;

      if (removedId) {
        const idStr = String(removedId);
        trackedMapRef.current.delete(idStr);
        persistTrackedMap(userId);
        setActiveRequests((prev) => prev.filter((item) => String(item.id) !== idStr));
        setPendingResults((prev) => prev.filter((item) => String(item.id) !== idStr));
        setInspectedRequest((prev) => (prev && String(prev.id) === idStr ? null : prev));
        return;
      }

      if (req && req.id) {
        trackedMapRef.current.set(String(req.id), req);
        persistTrackedMap(userId);
        const nextActive = sortRequestsNewestFirst(
          Array.from(trackedMapRef.current.values()).filter((item) => item.isActive)
        );
        setActiveRequests(nextActive);
        if (req.isFinished) {
          const key = makeClaimFaxResultKey(req);
          if (key && !acknowledgedResultsRef.current.has(key)) {
            mergeFinishedResults([req]);
            setResultDialogOpen(true);
            sendClaimFaxBrowserNotification(req);
            notifyClaimFaxStatusUpdated([req.id]);
          }
        } else if (req.isActive) {
          pollTrackedRequests();
        }
      }
    };

    const handleOpenProgress = async (event) => {
      const targetId = String(event?.detail?.requestId || "").trim();
      syncPermission();
      if (activeRequestsRef.current.length > 0) {
        setInspectedRequest(null);
        setProgressDialogOpen(true);
        pollTrackedRequests();
        return;
      }
      if (pendingResultsRef.current.length > 0) {
        setResultDialogOpen(true);
        return;
      }
      if (targetId) {
        try {
          const raw = await getClaimRequest(targetId);
          const normalized = normalizeClaimFaxRequest(raw);
          if (normalized) {
            if (normalized.isFinished) {
              const key = makeClaimFaxResultKey(normalized);
              if (key && !acknowledgedResultsRef.current.has(key)) {
                mergeFinishedResults([normalized]);
                setResultDialogOpen(true);
                return;
              }
            }
            setInspectedRequest(normalized);
            setProgressDialogOpen(true);
            return;
          }
        } catch {
          // 조회 실패 시 빈 현황창 대신 조용히 무시
        }
      }
      setProgressDialogOpen(true);
    };

    const handleVisibility = () => {
      if (typeof document !== "undefined" && !document.hidden && activeRequestsRef.current.length > 0) {
        pollTrackedRequests();
      }
    };

    const handleStorage = (event) => {
      if (!event?.key) return;
      if (event.key === trackedStorageKey(userId)) {
        const entries = loadTrackedClaimFaxEntries(userId);
        const nextMap = new Map(entries.map((entry) => [String(entry.id), entry]));
        trackedMapRef.current = nextMap;
        setActiveRequests(
          sortRequestsNewestFirst(entries.filter((entry) => entry.isActive))
        );
      } else if (event.key === acknowledgedStorageKey(userId)) {
        const acked = loadKeySet(acknowledgedStorageKey(userId));
        acknowledgedResultsRef.current = acked;
        setPendingResults((prev) =>
          prev.filter((item) => !acked.has(makeClaimFaxResultKey(item)))
        );
      }
    };

    const handlePermissionSync = () => {
      syncPermission();
    };

    window.addEventListener(CLAIM_FAX_CHANGED_EVENT, handleChanged);
    window.addEventListener(CLAIM_FAX_OPEN_PROGRESS_EVENT, handleOpenProgress);
    window.addEventListener("storage", handleStorage);
    window.addEventListener("focus", handlePermissionSync);
    window.addEventListener("bojogae:push-state-changed", handlePermissionSync);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener(CLAIM_FAX_CHANGED_EVENT, handleChanged);
      window.removeEventListener(CLAIM_FAX_OPEN_PROGRESS_EVENT, handleOpenProgress);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("focus", handlePermissionSync);
      window.removeEventListener("bojogae:push-state-changed", handlePermissionSync);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [
    eligible,
    mergeFinishedResults,
    persistTrackedMap,
    pollTrackedRequests,
    sendClaimFaxBrowserNotification,
    syncPermission,
    userId,
  ]);

  const handleEnableBrowserNotification = async () => {
    if (enablingNotify || typeof window === "undefined" || (!hasAppPush() && !("Notification" in window))) {
      return;
    }
    setEnablingNotify(true);
    try {
      const pushState = await getBrowserPushState().catch(() => null);
      if (pushState?.configured && (pushState.native || pushState.publicKey)) {
        await enableBrowserPush(pushState.publicKey);
        window.dispatchEvent(new Event("bojogae:push-state-changed"));
      } else {
        if (hasAppPush()) throw new Error("app_push_unavailable");
        const perm = await Notification.requestPermission();
        if (perm !== "granted") {
          throw new Error("browser_push_permission_denied");
        }
      }
      syncPermission();
      setToast({
        open: true,
        severity: "success",
        message: "브라우저·앱 알림이 허용되었습니다. 팩스 전송 결과를 실시간으로 알려드립니다.",
      });
    } catch (err) {
      syncPermission();
      const denied =
        err?.message === "browser_push_permission_denied" ||
        readNotificationPermission() === "denied";
      setToast({
        open: true,
        severity: "warning",
        message: denied
          ? hasAppPush() ? "내 정보에서 앱 알림 권한을 확인해 주세요." : "브라우저·앱 알림 권한이 차단되어 있습니다. 주소창 왼쪽 사이트 설정에서 알림을 허용해 주세요."
          : "브라우저·앱 알림을 설정하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      });
    } finally {
      setEnablingNotify(false);
    }
  };

  const acknowledgeResultsAndClose = (targetPath = "") => {
    if (userId) {
      const nextAcked = new Set(acknowledgedResultsRef.current);
      const finishedIds = [];
      for (const req of pendingResults) {
        const key = makeClaimFaxResultKey(req);
        if (key) nextAcked.add(key);
        finishedIds.push(req.id);
        trackedMapRef.current.delete(String(req.id));
      }
      acknowledgedResultsRef.current = nextAcked;
      saveKeySet(acknowledgedStorageKey(userId), nextAcked);
      removeTrackedClaimFaxEntries(userId, finishedIds);
      notifyClaimFaxStatusUpdated(finishedIds);
    }
    setPendingResults([]);
    setResultDialogOpen(false);
    if (targetPath) {
      navigate(targetPath);
    }
  };

  const progressList = useMemo(() => {
    if (activeRequests.length > 0) return activeRequests;
    if (inspectedRequest) return [inspectedRequest];
    return [];
  }, [activeRequests, inspectedRequest]);

  if (!eligible) {
    return null;
  }

  const totalPendingCount = activeRequests.reduce(
    (sum, req) => sum + (req.pendingCount || req.items?.length || 1),
    0
  );

  const hasAnyFailedResult = pendingResults.some(
    (req) => req.overallOutcome === "FAILED" || req.overallOutcome === "PARTIAL_FAILED"
  );
  const hasAnyUnknownResult = pendingResults.some(
    (req) => req.overallOutcome === "UNKNOWN"
  );

  const primaryHistoryPath =
    pendingResults.length === 1
      ? `/claims/history?requestId=${encodeURIComponent(pendingResults[0].id)}`
      : activeRequests.length === 1
        ? `/claims/history?requestId=${encodeURIComponent(activeRequests[0].id)}`
        : inspectedRequest
          ? `/claims/history?requestId=${encodeURIComponent(inspectedRequest.id)}`
          : "/claims/history";

  return (
    <>
      {activeRequests.length > 0 && (
        <Box
          sx={
            embeddedInDock
              ? { pointerEvents: "auto" }
              : {
                  position: "fixed",
                  right: { xs: 16, sm: 28 },
                  bottom: {
                    xs: "calc(76px + env(safe-area-inset-bottom, 0px))",
                    md: 28,
                  },
                  zIndex: (theme) => theme.zIndex.modal - 1,
                }
          }
        >
          <Button
            variant="contained"
            color="info"
            size="medium"
            startIcon={<CircularProgress size={16} color="inherit" />}
            onClick={() => {
              setInspectedRequest(null);
              syncPermission();
              setProgressDialogOpen(true);
              pollTrackedRequests();
            }}
            sx={{
              fontWeight: 800,
              borderRadius: 99,
              px: 2.25,
              py: 1.1,
              boxShadow: 5,
            }}
          >
            팩스 발송 진행중 ({totalPendingCount}건)
          </Button>
        </Box>
      )}

      <Dialog
        open={progressDialogOpen}
        onClose={() => setProgressDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 850 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <FaxOutlinedIcon color="info" />
            <span>
              보험금 청구 팩스 발송 진행 현황
              {activeRequests.length > 0 ? ` (${totalPendingCount}건)` : ""}
            </span>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.5}>
            <Typography variant="body2" color="text.secondary">
              창을 닫고 다른 메뉴에서 계속 업무를 보실 수 있습니다. 팩스 전송이 완료되거나 실패하면 즉시 팝업과 브라우저·앱 알림으로 알려드립니다.
            </Typography>

            {notificationPermission === "default" && (
              <Alert
                severity="info"
                icon={<NotificationsActiveOutlinedIcon fontSize="small" />}
                action={
                  <Button
                    size="small"
                    variant="contained"
                    color="info"
                    aria-busy={Boolean(enablingNotify)} disabled={enablingNotify}
                    onClick={handleEnableBrowserNotification}
                    sx={{ fontWeight: 700, whiteSpace: "nowrap" }}
                  >
                    {enablingNotify ? "설정 중..." : "알림 허용"}
                  </Button>
                }
              >
                다른 창이나 탭을 보고 있을 때도 팩스 전송 완료·실패를 바로 받으려면 브라우저·앱 알림을 허용해 주세요.
              </Alert>
            )}

            {notificationPermission === "denied" && (
              <Alert severity="warning">
                {hasAppPush() ? "내 정보에서 앱 알림 권한을 확인해 주세요." : "브라우저 주소창 설정에서 알림을 허용해 주세요."}
              </Alert>
            )}

            {progressList.length === 0 ? (
              <Alert severity="info">
                현재 진행 중인 팩스 발송 건이 없습니다.
              </Alert>
            ) : (
              progressList.map((req) => (
                <Paper key={req.id} variant="outlined" sx={{ p: 1.75, borderRadius: 2 }}>
                  <Stack spacing={1}>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      spacing={1}
                      flexWrap="wrap"
                      useFlexGap
                    >
                      <Typography variant="subtitle2" fontWeight={800}>
                        청구 #{req.id} · {req.insuredName}
                        {req.accidentDate ? ` (${req.accidentDate})` : ""}
                      </Typography>
                      <Chip
                        size="small"
                        color={req.isActive ? "warning" : getResultPalette(req.overallOutcome).chipColor}
                        label={
                          req.isActive
                            ? `전송 중 ${req.pendingCount}/${req.totalCount}곳`
                            : getResultPalette(req.overallOutcome).label
                        }
                        sx={{ fontWeight: 700 }}
                      />
                    </Stack>

                    <Stack spacing={0.75}>
                      {req.items.map((item) => {
                        const meta = CLAIM_FAX_STATUS_META[item.status] || {
                          label: item.status || "확인 중",
                          color: "default",
                        };
                        const itemActive = isActiveFaxStatus(item.status);
                        return (
                          <Paper
                            key={item.key}
                            variant="outlined"
                            sx={{
                              px: 1.25,
                              py: 0.9,
                              borderRadius: 1.75,
                              bgcolor: "#F8FAFC",
                            }}
                          >
                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="center"
                              spacing={1}
                              flexWrap="wrap"
                              useFlexGap
                            >
                              <Box sx={{ minWidth: 0 }}>
                                <Typography variant="body2" fontWeight={700}>
                                  {item.insurerName}
                                  {item.pages ? ` · ${item.pages}장` : ""}
                                </Typography>
                                {item.faxNumber && (
                                  <Typography variant="caption" color="text.secondary">
                                    수신번호 {item.faxNumber}
                                  </Typography>
                                )}
                              </Box>
                              <Chip
                                size="small"
                                variant="outlined"
                                color={meta.color}
                                icon={
                                  itemActive ? (
                                    <CircularProgress size={12} color="inherit" />
                                  ) : undefined
                                }
                                label={meta.label}
                                sx={{ fontWeight: 700 }}
                              />
                            </Stack>
                            {item.status === "FAILED" && item.failureReason && (
                              <Typography variant="caption" color="error.main" display="block" sx={{ mt: 0.5 }}>
                                사유: {item.failureReason}
                              </Typography>
                            )}
                          </Paper>
                        );
                      })}
                    </Stack>
                  </Stack>
                </Paper>
              ))
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
          <Button
            startIcon={<RefreshOutlinedIcon />}
            data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={refreshing}
            onClick={() => pollTrackedRequests({ manual: true })}
          >
            {refreshing ? "확인 중..." : "상태 새로고침"}
          </Button>
          <Button
            onClick={() => {
              setProgressDialogOpen(false);
              navigate(primaryHistoryPath);
            }}
          >
            청구내역으로 이동
          </Button>
          <Button variant="contained" onClick={() => setProgressDialogOpen(false)}>
            닫고 업무 계속하기
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={resultDialogOpen && pendingResults.length > 0}
        onClose={() => acknowledgeResultsAndClose("")}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 850 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            {hasAnyFailedResult ? (
              <ErrorOutlineIcon color="error" />
            ) : hasAnyUnknownResult ? (
              <WarningAmberOutlinedIcon color="warning" />
            ) : (
              <CheckCircleOutlineIcon color="success" />
            )}
            <span>보험금 청구 팩스 발송 결과 알림 ({pendingResults.length}건)</span>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.75}>
            {pendingResults.map((req) => {
              const palette = getResultPalette(req.overallOutcome);
              return (
                <Paper
                  key={makeClaimFaxResultKey(req)}
                  variant="outlined"
                  sx={{
                    p: 2,
                    borderRadius: 2.5,
                    bgcolor: palette.bgcolor,
                    borderColor: palette.borderColor,
                  }}
                >
                  <Stack spacing={1.25}>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      spacing={1}
                      flexWrap="wrap"
                      useFlexGap
                    >
                      <Typography variant="subtitle2" fontWeight={800}>
                        청구 #{req.id} · {req.insuredName}
                        {req.accidentDate ? ` (${req.accidentDate})` : ""}
                      </Typography>
                      <Chip
                        size="small"
                        color={palette.chipColor}
                        label={palette.label}
                        sx={{ fontWeight: 800 }}
                      />
                    </Stack>

                    <Stack spacing={0.75}>
                      {req.items.map((item) => {
                        const meta = CLAIM_FAX_STATUS_META[item.status] || {
                          label: item.status || "확인 필요",
                          color: "default",
                        };
                        return (
                          <Paper
                            key={item.key}
                            variant="outlined"
                            sx={{
                              px: 1.25,
                              py: 0.9,
                              borderRadius: 1.75,
                              bgcolor: "#FFFFFF",
                            }}
                          >
                            <Stack spacing={0.5}>
                              <Stack
                                direction="row"
                                justifyContent="space-between"
                                alignItems="center"
                                spacing={1}
                                flexWrap="wrap"
                                useFlexGap
                              >
                                <Typography variant="body2" fontWeight={700}>
                                  {item.insurerName}
                                  {item.faxNumber ? ` (${item.faxNumber})` : ""}
                                  {item.pages ? ` · ${item.pages}장` : ""}
                                </Typography>
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  color={meta.color}
                                  label={meta.label}
                                  sx={{ fontWeight: 700 }}
                                />
                              </Stack>

                              {item.status === "FAILED" && item.failureReason && (
                                <Typography variant="caption" color="error.main">
                                  실패 사유: {item.failureReason}
                                </Typography>
                              )}

                              {item.status === "FAILED" && item.refundedPoints > 0 && (
                                <Alert severity="info" variant="outlined" sx={{ py: 0.25 }}>
                                  차감된 {Number(item.refundedPoints).toLocaleString()}꼬막이 자동 반환되었습니다.
                                </Alert>
                              )}

                              {item.status === "UNKNOWN" && (
                                <Alert severity="warning" variant="outlined" sx={{ py: 0.25 }}>
                                  전송 결과 확인이 진행 중입니다. 확인 전까지 중복 발송하지 마세요.
                                </Alert>
                              )}
                            </Stack>
                          </Paper>
                        );
                      })}
                    </Stack>
                  </Stack>
                </Paper>
              );
            })}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
          <Button
            onClick={() =>
              acknowledgeResultsAndClose(
                pendingResults.length === 1
                  ? `/claims/history?requestId=${encodeURIComponent(pendingResults[0].id)}`
                  : "/claims/history"
              )
            }
          >
            청구내역 보기
          </Button>
          <Button variant="contained" onClick={() => acknowledgeResultsAndClose("")}>
            확인 (현재 업무 계속)
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={4500}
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
