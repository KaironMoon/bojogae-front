import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import PhoneInTalkOutlinedIcon from "@mui/icons-material/PhoneInTalkOutlined";
import SmsOutlinedIcon from "@mui/icons-material/SmsOutlined";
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
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";

const AIG_CARRIER_OPTIONS = [
  { value: "1", label: "SKT" },
  { value: "2", label: "KT" },
  { value: "3", label: "LG U+" },
  { value: "5", label: "SK알뜰폰" },
  { value: "6", label: "KT알뜰폰" },
  { value: "7", label: "LG알뜰폰" },
];

import { useAuth } from "@/auth/AuthContext";
import { canUseInsurerRegistration } from "@/services/user-menu-config";
import api from "@/services/api-caller";
import {
  INSURER_DIRECTORY_ID_MAP,
  INSURER_JOBS_CHANGED_EVENT,
  INSURER_OPEN_ARS_DIALOG_EVENT,
  INSURER_OPEN_OTP_DIALOG_EVENT,
  JOB_STATUS_META,
  buildLifeInsurerCustomerArsGuideText,
  extractAutomationError,
  getCustomerFriendlyJobMessage,
  getLifeInsurerArsGuide,
  getLifeInsurerArsSteps,
  hasLifeInsurerArsGuide,
  insurerAutomationApi,
  isLifeInsurerArsWaitingJob,
  needsExternalVerificationBeforeRetry,
  notifyInsurerJobsChanged,
} from "@/services/insurer-automation-service";
import { getInsurers } from "@/services/insurer-service";
import { getBrowserPushState } from "@/services/web-push-service";
import InsurerLogoBadge from "./InsurerLogoBadge";

const NOTIFIED_RESULTS_STORAGE_KEY = "bojogae.insurerNotifiedResults.v1";

function loadAcknowledgedResultKeys() {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(NOTIFIED_RESULTS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.map((item) => String(item)));
    }
  } catch {
    // localStorage 접근 불가 환경에서는 메모리 세트만 사용
  }
  return new Set();
}

function saveAcknowledgedResultKeys(keysSet) {
  if (typeof window === "undefined") return;
  try {
    const capped = Array.from(keysSet).slice(-100);
    window.localStorage.setItem(NOTIFIED_RESULTS_STORAGE_KEY, JSON.stringify(capped));
  } catch {
    // 저장 실패 무시
  }
}

function makeResultKey(job) {
  return `${job?.job_id || ""}:${job?.status || ""}`;
}

function remainingSeconds(expiresAtIso, nowMs) {
  if (!expiresAtIso) return 0;
  const target = new Date(expiresAtIso).getTime();
  if (Number.isNaN(target)) return 0;
  return Math.max(0, Math.floor((target - nowMs) / 1000));
}

export default function GlobalInsurerOtpHost({ embeddedInDock = false }) { // eslint-disable-line react/prop-types
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canUseAutomation = canUseInsurerRegistration(user);

  const [pendingJobs, setPendingJobs] = useState([]);
  const [activeJobs, setActiveJobs] = useState([]);
  const [activeJobCount, setActiveJobCount] = useState(0);
  const [pendingResults, setPendingResults] = useState([]);
  const [directoryItems, setDirectoryItems] = useState([]);

  const [otpDialogOpen, setOtpDialogOpen] = useState(false);
  const [foldedToastOpen, setFoldedToastOpen] = useState(false);
  const [progressDialogOpen, setProgressDialogOpen] = useState(false);
  const [resultDialogOpen, setResultDialogOpen] = useState(false);
  const [arsDialogJob, setArsDialogJob] = useState(null);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [reflectionToast, setReflectionToast] = useState({ open: false, message: "" });

  const [codes, setCodes] = useState({});
  const [carriersByJobId, setCarriersByJobId] = useState({});
  const [submittingByJobId, setSubmittingByJobId] = useState({});
  const [resendingByJobId, setResendingByJobId] = useState({});
  const [resendCooldownUntilByJobId, setResendCooldownUntilByJobId] = useState({});
  const [resendNoticeByJobId, setResendNoticeByJobId] = useState({});
  const [errorByJobId, setErrorByJobId] = useState({});
  const [focusedJobId, setFocusedJobId] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());

  const seenChallengesRef = useRef(new Set());
  const seenSamsungArsJobsRef = useRef(new Set());
  const seenReflectionToastRef = useRef(new Set());
  const dispatchedResultKeysRef = useRef(new Set());
  const acknowledgedResultsRef = useRef(loadAcknowledgedResultKeys());
  const serverPushSubscribedRef = useRef(false);
  const insurerRegEnabledRef = useRef(true);
  const loadedDirRef = useRef(false);
  const cardRefs = useRef({});
  const inputRefs = useRef({});

  const handleCopyText = useCallback(async (text, successMessage, fallbackPrompt) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error("clipboard_unavailable");
      }
      setReflectionToast({
        open: true,
        message: successMessage,
      });
    } catch {
      setReflectionToast({
        open: true,
        message: fallbackPrompt || "자동 복사에 실패했습니다. 안내 문구를 길게 눌러 직접 복사해 주세요.",
      });
    }
  }, []);

  const handleCopyLifeArsGuide = useCallback(
    (job) => {
      const guide = getLifeInsurerArsGuide(job?.insurer_code);
      const agentId = String(job?.agent_id || "").trim();
      const serialNumber = String(job?.consent_serial_number || "").trim();
      const text = buildLifeInsurerCustomerArsGuideText(job?.insurer_code || "SAMSUNG_LIFE", {
        customerName: job?.customer_name,
        agentId,
        serialNumber,
      });
      handleCopyText(
        text,
        `${job?.customer_name || "고객"}님 ${guide?.insurerName || "보험사"} ARS 안내 문구(${guide?.arsPhone || ""})를 복사했습니다.`,
        "아래 고객 ARS 안내 문구를 복사해 전달해 주세요."
      );
    },
    [handleCopyText]
  );

  const refreshPushNotificationState = useCallback(async () => {
    if (!canUseAutomation) {
      serverPushSubscribedRef.current = false;
      insurerRegEnabledRef.current = true;
      return;
    }
    try {
      const pushState = await getBrowserPushState();
      serverPushSubscribedRef.current = Boolean(pushState?.subscribed);
    } catch {
      serverPushSubscribedRef.current = false;
    }
    if (typeof Notification === "undefined" || Notification.permission !== "granted") {
      return;
    }
    try {
      const { data } = await api.get("/api/v1/notification-preferences");
      const pref = Array.isArray(data?.preferences)
        ? data.preferences.find(
            (item) => item?.category === "INSURER_REG" && item?.channel === "WEB_PUSH"
          )
        : null;
      if (pref) {
        insurerRegEnabledRef.current = Boolean(pref.enabled);
      }
    } catch {
      // 알림 설정 미적용 환경에서는 기본 수신(true)을 유지한다.
    }
  }, [canUseAutomation]);

  const showLocalInsurerNotification = useCallback(
    ({ title, body, tag, requireInteraction = false, onClick }) => {
      if (typeof window === "undefined" || !("Notification" in window)) return;
      if (Notification.permission !== "granted") return;
      if (insurerRegEnabledRef.current === false) return;
      if (serverPushSubscribedRef.current) return;
      try {
        const notice = new Notification(title, {
          body,
          icon: "/bojogae-icon.png",
          badge: "/favicon-32.png",
          tag,
          renotify: Boolean(requireInteraction),
          requireInteraction: Boolean(requireInteraction),
        });
        notice.onclick = () => {
          try {
            window.focus();
          } catch {
            // ignore
          }
          notice.close();
          if (typeof onClick === "function") {
            onClick();
          }
        };
      } catch {
        // 일부 브라우저/환경에서는 직접 new Notification 생성이 제한될 수 있다.
      }
    },
    []
  );

  const fetchPending = useCallback(async () => {
    if (!canUseAutomation) return;
    if (typeof document !== "undefined" && document.hidden) return;
    try {
      const data = await insurerAutomationApi.listPendingOtps();
      const items = Array.isArray(data?.items) ? data.items : [];
      const activeList = Array.isArray(data?.active_jobs) ? data.active_jobs : [];
      const recentList = Array.isArray(data?.recent_completed) ? data.recent_completed : [];

      setPendingJobs(items);
      setActiveJobs(activeList);
      setActiveJobCount(Number(data?.active_job_count || activeList.length || 0));

      let hasNewChallenge = false;
      const newlySeenChallenges = [];
      for (const job of items) {
        const cid = job?.otp_challenge?.challenge_id;
        if (cid && !seenChallengesRef.current.has(cid)) {
          seenChallengesRef.current.add(cid);
          hasNewChallenge = true;
          newlySeenChallenges.push(job);
        }
      }
      if (items.length === 0) {
        setOtpDialogOpen(false);
        setErrorByJobId({});
        setFocusedJobId("");
      } else {
        const activePendingIds = new Set(items.map((job) => job.job_id));
        setErrorByJobId((prev) => {
          const keys = Object.keys(prev);
          if (keys.every((k) => activePendingIds.has(k))) return prev;
          const next = {};
          for (const k of keys) {
            if (activePendingIds.has(k)) next[k] = prev[k];
          }
          return next;
        });
        if (hasNewChallenge) {
          setOtpDialogOpen(true);
          for (const otpJob of newlySeenChallenges) {
            const cid = otpJob?.otp_challenge?.challenge_id || otpJob.job_id;
            showLocalInsurerNotification({
              title: "보험사 인증번호(OTP) 입력 필요",
              body: `${otpJob.insurer_name || otpJob.insurer_code} · ${otpJob.customer_name} 휴대폰 인증번호를 입력해 주세요.`,
              tag: `insurer-otp:${cid}`,
              requireInteraction: true,
              onClick: () => {
                setFoldedToastOpen(false);
                setFocusedJobId(otpJob.job_id);
                setOtpDialogOpen(true);
              },
            });
          }
        }
      }

      for (const job of activeList) {
        if (
          job?.status === "RUNNING" &&
          String(job?.message || "").includes("동의서 반영") &&
          !seenReflectionToastRef.current.has(job.job_id)
        ) {
          seenReflectionToastRef.current.add(job.job_id);
          setReflectionToast({
            open: true,
            message: `${job.insurer_name || job.insurer_code} (${job.customer_name}) 동의서 반영이 확인되어 고객 등록을 마무리 중입니다.`,
          });
        }
        if (isLifeInsurerArsWaitingJob(job) && !seenSamsungArsJobsRef.current.has(job.job_id)) {
          seenSamsungArsJobsRef.current.add(job.job_id);
          const arsGuide = getLifeInsurerArsGuide(job.insurer_code);
          const agentCodePart =
            arsGuide?.requiresConsultantCode && job.agent_id
              ? ` · ${arsGuide.consultantCodeLabel || "컨설턴트 코드"} ${job.agent_id}${arsGuide.consultantCodeSuffix ?? "#"}`
              : "";
          const serialPart =
            arsGuide?.requiresSerialNumber && job.consent_serial_number
              ? ` · ${arsGuide.serialNumberLabel || "일련번호"} ${job.consent_serial_number}${arsGuide.serialNumberSuffix ?? ""}`
              : "";
          const deadlineText = arsGuide?.deadlineShort || "기한 내";
          showLocalInsurerNotification({
            title: `${arsGuide?.insurerName || "생명보험"} 고객 ARS 입력 안내 필요 (${arsGuide?.arsPhone || ""})`,
            body: `${job.customer_name}님 동의서 팩스 발송 완료 · ${arsGuide?.arsPhone || ""} 전화${agentCodePart}${serialPart} (${deadlineText})`,
            tag: `insurer-ars:${job.job_id}`,
            requireInteraction: true,
            onClick: () => setArsDialogJob(job),
          });
          setReflectionToast({
            open: true,
            message: `${arsGuide?.insurerName || "생명보험"}(${job.customer_name}) 팩스 발송 완료 — ${arsGuide?.arsPhone || ""} ARS 안내${agentCodePart}${serialPart} (${deadlineText})`,
          });
          if (!hasNewChallenge && items.length === 0) {
            setArsDialogJob(job);
          }
        }
      }

      const freshResults = recentList.filter((job) => {
        const key = makeResultKey(job);
        return key !== ":" && !acknowledgedResultsRef.current.has(key);
      });
      if (freshResults.length > 0) {
        let hasNewResultForBroadcast = false;
        for (const item of freshResults) {
          const key = makeResultKey(item);
          if (key !== ":" && !dispatchedResultKeysRef.current.has(key)) {
            dispatchedResultKeysRef.current.add(key);
            hasNewResultForBroadcast = true;
            const isDone = item.status === "COMPLETED";
            showLocalInsurerNotification({
              title: isDone ? "보험사 고객등록 완료" : "보험사 고객등록 오류",
              body: `${item.insurer_name || item.insurer_code} · ${item.customer_name} - ${getCustomerFriendlyJobMessage(item)}`,
              tag: `insurer-result:${key}`,
              onClick: () => {
                navigate(`/insurer-registration/history?jobId=${encodeURIComponent(item.job_id)}`);
              },
            });
          }
        }
        setPendingResults((prev) => {
          const prevKeys = new Set(prev.map(makeResultKey));
          const merged = [...prev];
          for (const item of freshResults) {
            const key = makeResultKey(item);
            if (!prevKeys.has(key)) {
              merged.push(item);
              prevKeys.add(key);
            }
          }
          return merged;
        });
        if (hasNewResultForBroadcast) {
          notifyInsurerJobsChanged();
        }
        if (!hasNewChallenge && items.length === 0) {
          setResultDialogOpen(true);
        }
      }
    } catch {
      // 전역 폴링 실패 시 다른 화면 흐름을 방해하지 않는다.
    }
  }, [canUseAutomation, navigate, showLocalInsurerNotification]);

  useEffect(() => {
    refreshPushNotificationState();
    if (!canUseAutomation) return undefined;
    const handlePushStateChanged = () => {
      refreshPushNotificationState();
    };
    window.addEventListener("bojogae:push-state-changed", handlePushStateChanged);
    window.addEventListener("focus", handlePushStateChanged);
    return () => {
      window.removeEventListener("bojogae:push-state-changed", handlePushStateChanged);
      window.removeEventListener("focus", handlePushStateChanged);
    };
  }, [canUseAutomation, refreshPushNotificationState]);

  useEffect(() => {
    if (!canUseAutomation) return;
    const params = new URLSearchParams(location.search);
    const openOtpJobId = (params.get("openOtp") || "").trim();
    if (!openOtpJobId) return;
    setFoldedToastOpen(false);
    setFocusedJobId(openOtpJobId);
    setOtpDialogOpen(true);
    fetchPending();
    params.delete("openOtp");
    const nextSearch = params.toString();
    navigate(`${location.pathname}${nextSearch ? `?${nextSearch}` : ""}`, { replace: true });
  }, [canUseAutomation, location.pathname, location.search, navigate, fetchPending]);

  useEffect(() => {
    if (!canUseAutomation) {
      setPendingJobs([]);
      setActiveJobs([]);
      setActiveJobCount(0);
      setPendingResults([]);
      setOtpDialogOpen(false);
      setProgressDialogOpen(false);
      setResultDialogOpen(false);
      setArsDialogJob(null);
      return undefined;
    }
    fetchPending();
    const delayMs =
      activeJobCount > 0 || activeJobs.length > 0 || pendingJobs.length > 0 ? 3000 : 15000;
    const timer = setInterval(fetchPending, delayMs);
    return () => clearInterval(timer);
  }, [canUseAutomation, activeJobCount, activeJobs.length, pendingJobs.length, fetchPending]);

  useEffect(() => {
    if (!canUseAutomation) return undefined;
    const handleRefresh = () => {
      fetchPending();
    };
    const handleOpenOtp = (event) => {
      const targetJobId = String(event?.detail?.jobId || "");
      setFoldedToastOpen(false);
      if (targetJobId) {
        setFocusedJobId(targetJobId);
      }
      fetchPending();
      setOtpDialogOpen(true);
    };
    const handleOpenArs = (event) => {
      const targetJob = event?.detail?.job;
      if (targetJob && hasLifeInsurerArsGuide(targetJob.insurer_code)) {
        setArsDialogJob(targetJob);
      }
    };
    window.addEventListener(INSURER_JOBS_CHANGED_EVENT, handleRefresh);
    window.addEventListener(INSURER_OPEN_OTP_DIALOG_EVENT, handleOpenOtp);
    window.addEventListener(INSURER_OPEN_ARS_DIALOG_EVENT, handleOpenArs);
    document.addEventListener("visibilitychange", handleRefresh);
    return () => {
      window.removeEventListener(INSURER_JOBS_CHANGED_EVENT, handleRefresh);
      window.removeEventListener(INSURER_OPEN_OTP_DIALOG_EVENT, handleOpenOtp);
      window.removeEventListener(INSURER_OPEN_ARS_DIALOG_EVENT, handleOpenArs);
      document.removeEventListener("visibilitychange", handleRefresh);
    };
  }, [canUseAutomation, fetchPending]);

  useEffect(() => {
    if (!otpDialogOpen && pendingResults.length > 0 && pendingJobs.length === 0) {
      setResultDialogOpen(true);
    }
  }, [otpDialogOpen, pendingResults.length, pendingJobs.length]);

  useEffect(() => {
    if (
      !canUseAutomation ||
      (pendingJobs.length === 0 &&
        activeJobs.length === 0 &&
        pendingResults.length === 0 &&
        !arsDialogJob) ||
      loadedDirRef.current
    ) {
      return;
    }
    loadedDirRef.current = true;
    getInsurers("")
      .then((res) => setDirectoryItems(res?.items || []))
      .catch(() => {
        loadedDirRef.current = false;
      });
  }, [canUseAutomation, pendingJobs.length, activeJobs.length, pendingResults.length, arsDialogJob]);

  useEffect(() => {
    if (pendingJobs.length === 0) return undefined;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [pendingJobs.length]);

  const directoryByCode = useMemo(() => {
    const byId = {};
    for (const item of directoryItems) {
      if (item?.id) byId[item.id] = item;
    }
    const map = {};
    for (const [code, dirId] of Object.entries(INSURER_DIRECTORY_ID_MAP)) {
      if (byId[dirId]) map[code] = byId[dirId];
    }
    return map;
  }, [directoryItems]);

  const sortedPendingJobs = useMemo(() => {
    return [...pendingJobs].sort((a, b) => {
      const aExp = a?.otp_challenge?.expires_at ? new Date(a.otp_challenge.expires_at).getTime() : Number.MAX_SAFE_INTEGER;
      const bExp = b?.otp_challenge?.expires_at ? new Date(b.otp_challenge.expires_at).getTime() : Number.MAX_SAFE_INTEGER;
      return aExp - bExp;
    });
  }, [pendingJobs]);

  useEffect(() => {
    if (!otpDialogOpen || !focusedJobId) return;
    const cardEl = cardRefs.current[focusedJobId];
    const inputEl = inputRefs.current[focusedJobId];
    if (cardEl && typeof cardEl.scrollIntoView === "function") {
      cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    if (inputEl && typeof inputEl.focus === "function") {
      inputEl.focus();
    }
  }, [otpDialogOpen, focusedJobId, sortedPendingJobs.length]);

  const handleSubmit = async (job, overrideCode = null) => {
    const cid = job?.otp_challenge?.challenge_id;
    const promptText = String(job?.otp_challenge?.prompt || "");
    const isAigD =
      !job?.otp_challenge?.image_data_url &&
      promptText.includes("주민번호 뒤 7자리") &&
      promptText.includes("통신사");
    const rawCode = overrideCode !== null ? String(overrideCode) : (codes[job.job_id] || "").trim();
    const carrierVal = carriersByJobId[job.job_id] || "";
    const code =
      overrideCode !== null
        ? rawCode
        : isAigD
          ? `${carrierVal}:${rawCode.replace(/\D/g, "")}`
          : rawCode;
    if (!cid || (isAigD ? (!carrierVal || rawCode.replace(/\D/g, "").length !== 7) : code.length < 4)) return;
    setSubmittingByJobId((prev) => ({ ...prev, [job.job_id]: true }));
    setErrorByJobId((prev) => {
      if (!prev[job.job_id]) return prev;
      const next = { ...prev };
      delete next[job.job_id];
      return next;
    });
    try {
      await insurerAutomationApi.submitOtp(job.job_id, { challenge_id: cid, code });
      const remaining = sortedPendingJobs.filter((item) => item.job_id !== job.job_id).length;
      setCodes((prev) => {
        const next = { ...prev };
        delete next[job.job_id];
        return next;
      });
      setCarriersByJobId((prev) => {
        if (!prev[job.job_id]) return prev;
        const next = { ...prev };
        delete next[job.job_id];
        return next;
      });
      setResendNoticeByJobId((prev) => {
        if (!prev[job.job_id]) return prev;
        const next = { ...prev };
        delete next[job.job_id];
        return next;
      });
      if (remaining > 0) {
        setOtpDialogOpen(true);
        setReflectionToast({
          open: true,
          message: `${job.insurer_name || job.insurer_code} (${job.customer_name}) 인증번호를 전달했습니다. 남은 ${remaining}건을 이어서 입력해 주세요.`,
        });
      }
      notifyInsurerJobsChanged();
      await fetchPending();
    } catch (err) {
      setErrorByJobId((prev) => ({
        ...prev,
        [job.job_id]: extractAutomationError(err),
      }));
    } finally {
      setSubmittingByJobId((prev) => {
        const next = { ...prev };
        delete next[job.job_id];
        return next;
      });
    }
  };

  const handleResend = async (job) => {
    const cid = job?.otp_challenge?.challenge_id;
    if (!cid) return;
    setResendingByJobId((prev) => ({ ...prev, [job.job_id]: true }));
    setErrorByJobId((prev) => {
      if (!prev[job.job_id]) return prev;
      const next = { ...prev };
      delete next[job.job_id];
      return next;
    });
    try {
      await insurerAutomationApi.resendOtp(job.job_id, { challenge_id: cid });
      setResendCooldownUntilByJobId((prev) => ({
        ...prev,
        [job.job_id]: Date.now() + 15000,
      }));
      setResendNoticeByJobId((prev) => ({
        ...prev,
        [job.job_id]: "인증번호 재발송을 요청했습니다. 잠시 후 새로 도착한 번호를 입력해 주세요.",
      }));
      notifyInsurerJobsChanged();
      await fetchPending();
    } catch (err) {
      setErrorByJobId((prev) => ({
        ...prev,
        [job.job_id]: extractAutomationError(err),
      }));
    } finally {
      setResendingByJobId((prev) => {
        const next = { ...prev };
        delete next[job.job_id];
        return next;
      });
    }
  };

  const acknowledgeResultsAndClose = (targetPath = "") => {
    const nextSet = new Set(acknowledgedResultsRef.current);
    for (const job of pendingResults) {
      nextSet.add(makeResultKey(job));
    }
    acknowledgedResultsRef.current = nextSet;
    saveAcknowledgedResultKeys(nextSet);
    setPendingResults([]);
    setResultDialogOpen(false);
    notifyInsurerJobsChanged();
    if (targetPath) {
      navigate(targetPath);
    }
  };

  if (!canUseAutomation) {
    return null;
  }

  const showOtpPill = sortedPendingJobs.length > 0 && !otpDialogOpen;
  const arsWaitingJobs = activeJobs.filter((job) => isLifeInsurerArsWaitingJob(job));
  const isOnHistoryPage = location.pathname.startsWith("/insurer-registration/history");
  const suppressRedundantHistoryArsPill =
    isOnHistoryPage && arsWaitingJobs.length > 0 && arsWaitingJobs.length === activeJobs.length;
  const showActivePill = !showOtpPill && activeJobs.length > 0 && !suppressRedundantHistoryArsPill;
  const otherActiveCount = Math.max(0, activeJobs.length - sortedPendingJobs.length);
  const firstArsGuide =
    arsWaitingJobs.length > 0 ? getLifeInsurerArsGuide(arsWaitingJobs[0].insurer_code) : null;
  const visibleFloatingJobs = sortedPendingJobs.slice(0, 3);
  const extraFloatingCount = Math.max(0, sortedPendingJobs.length - visibleFloatingJobs.length);

  return (
    <>
      {(showOtpPill || showActivePill) && (
        <Box
          sx={
            embeddedInDock
              ? { pointerEvents: "auto" }
              : {
                  position: "fixed",
                  right: { xs: 16, sm: 28 },
                  bottom: { xs: "calc(76px + env(safe-area-inset-bottom, 0px))", md: 28 },
                  zIndex: (theme) => theme.zIndex.modal - 1,
                }
          }
        >
          {showOtpPill ? (
            <Paper
              elevation={8}
              sx={{
                p: 1.5,
                borderRadius: 3,
                border: "2px solid",
                borderColor: "warning.main",
                bgcolor: "#FFFBEB",
                width: { xs: "calc(100vw - 32px)", sm: 360 },
                maxWidth: 380,
              }}
            >
              <Stack spacing={1}>
                <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
                  <Stack direction="row" spacing={0.75} alignItems="center">
                    <SmsOutlinedIcon color="warning" fontSize="small" />
                    <Typography variant="subtitle2" fontWeight={850}>
                      인증번호 입력 대기 ({sortedPendingJobs.length}건)
                    </Typography>
                  </Stack>
                  {extraFloatingCount > 0 && (
                    <Typography variant="caption" color="text.secondary" fontWeight={700}>
                      외 {extraFloatingCount}건
                    </Typography>
                  )}
                </Stack>

                <Stack spacing={0.75}>
                  {visibleFloatingJobs.map((job) => {
                    const sec = remainingSeconds(job?.otp_challenge?.expires_at, nowMs);
                    const mm = String(Math.floor(sec / 60)).padStart(2, "0");
                    const ss = String(sec % 60).padStart(2, "0");
                    return (
                      <Paper
                        key={job.job_id}
                        variant="outlined"
                        onClick={() => {
                          setFocusedJobId(job.job_id);
                          setOtpDialogOpen(true);
                          setFoldedToastOpen(false);
                        }}
                        sx={{
                          px: 1.25,
                          py: 0.75,
                          borderRadius: 2,
                          bgcolor: "#fff",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 1,
                          "&:hover": { borderColor: "warning.main", bgcolor: "#FEF3C7" },
                        }}
                      >
                        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                          <InsurerLogoBadge
                            logo={directoryByCode[job.insurer_code]?.logo}
                            code={job.insurer_code}
                            name={job.insurer_name}
                            size="xs"
                          />
                          <Typography variant="caption" fontWeight={750} noWrap>
                            {job.insurer_name || job.insurer_code} · {job.customer_name}
                          </Typography>
                        </Stack>
                        <Chip
                          size="small"
                          color={sec <= 30 ? "error" : "warning"}
                          label={`${mm}:${ss}`}
                          sx={{ fontWeight: 800, height: 20, fontSize: "0.7rem" }}
                        />
                      </Paper>
                    );
                  })}
                </Stack>

                <Button
                  fullWidth
                  variant="contained"
                  color="warning"
                  size="medium"
                  startIcon={<SmsOutlinedIcon />}
                  onClick={() => {
                    setFocusedJobId("");
                    setOtpDialogOpen(true);
                    setFoldedToastOpen(false);
                  }}
                  sx={{ fontWeight: 800, borderRadius: 2 }}
                >
                  {sortedPendingJobs.length > 1
                    ? `인증번호 입력창 다시 열기 (${sortedPendingJobs.length}건)`
                    : "인증번호 입력창 다시 열기"}
                </Button>

                {otherActiveCount > 0 && (
                  <Button
                    fullWidth
                    size="small"
                    variant="text"
                    color="inherit"
                    onClick={() => setProgressDialogOpen(true)}
                    sx={{ fontWeight: 700, color: "text.secondary" }}
                  >
                    진행중 {otherActiveCount}건 함께 보기
                  </Button>
                )}
              </Stack>
            </Paper>
          ) : (
            <Button
              variant="contained"
              color={arsWaitingJobs.length > 0 ? "warning" : "primary"}
              size="medium"
              startIcon={
                arsWaitingJobs.length > 0 ? (
                  <PhoneInTalkOutlinedIcon />
                ) : (
                  <CircularProgress size={16} color="inherit" />
                )
              }
              onClick={() => {
                if (arsWaitingJobs.length > 0) {
                  setArsDialogJob(arsWaitingJobs[0]);
                } else {
                  setProgressDialogOpen(true);
                }
              }}
              sx={{
                fontWeight: 800,
                borderRadius: 99,
                fontSize: { xs: "0.8rem", sm: "0.875rem" },
                px: { xs: 1.75, sm: 2.25 },
                py: { xs: 0.85, sm: 1.1 },
                boxShadow: 5,
              }}
            >
              {arsWaitingJobs.length > 0
                ? `${firstArsGuide?.insurerName || "생명보험"} ARS 안내 다시 보기 (${arsWaitingJobs.length}건)`
                : `보험사 자동화 진행중 (${activeJobs.length}건)`}
            </Button>
          )}
        </Box>
      )}

      {/* Non-blocking active progress overview modal */}
      <Dialog
        open={progressDialogOpen}
        onClose={() => setProgressDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        fullScreen={isMobile}
      >
        <DialogTitle sx={{ fontWeight: 850 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <FactCheckOutlinedIcon color="primary" />
            <span>보험사 고객등록 진행 현황 ({activeJobs.length}건)</span>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.5}>
            <Typography variant="body2" color="text.secondary">
              창을 닫고 다른 메뉴에서 계속 업무를 보실 수 있습니다. 보험사에서 인증번호가 발송되거나 팩스 반영·등록이 완료되면 즉시 팝업으로 알려드립니다.
            </Typography>
            {activeJobs.map((job) => {
              const meta = JOB_STATUS_META[job.status] || {
                label: job.status,
                color: "default",
              };
              return (
                <Paper key={job.job_id} variant="outlined" sx={{ p: 1.75, borderRadius: 2 }}>
                  <Stack spacing={0.75}>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      spacing={1}
                      flexWrap="wrap"
                      useFlexGap
                    >
                      <Stack direction="row" spacing={1} alignItems="center">
                        <InsurerLogoBadge
                          logo={directoryByCode[job.insurer_code]?.logo}
                          code={job.insurer_code}
                          name={job.insurer_name}
                          size="sm"
                        />
                        <Typography variant="subtitle2" fontWeight={800}>
                          {job.customer_name} ({job.customer_rrn_masked})
                        </Typography>
                      </Stack>
                      <Chip size="small" label={meta.label} color={meta.color} />
                    </Stack>
                    <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
                      <Typography variant="body2" color="text.secondary">
                        {getCustomerFriendlyJobMessage(job)}
                      </Typography>
                      {job.status === "WAITING_OTP" && job.otp_challenge?.status === "PENDING" && (
                        <Button
                          size="small"
                          variant="contained"
                          color="warning"
                          startIcon={<SmsOutlinedIcon />}
                          onClick={() => {
                            setProgressDialogOpen(false);
                            setFocusedJobId(job.job_id);
                            setOtpDialogOpen(true);
                            setFoldedToastOpen(false);
                          }}
                        >
                          인증번호 입력
                        </Button>
                      )}
                    </Stack>
                    {isLifeInsurerArsWaitingJob(job) && (() => {
                      const guide = getLifeInsurerArsGuide(job.insurer_code);
                      const agentIdText = String(job.agent_id || "").trim();
                      const serialText = String(job.consent_serial_number || "").trim();
                      const telHref = `tel:${String(guide?.arsPhone || "").replace(/[^0-9+*#]/g, "")}`;
                      return (
                        <Alert
                          severity="warning"
                          variant="outlined"
                          sx={{ py: 0.75 }}
                        >
                          <Stack spacing={0.75}>
                            <Typography variant="body2" sx={{ wordBreak: "keep-all" }}>
                              고객에게{" "}
                              <Box
                                component="a"
                                href={telHref}
                                sx={{ color: "inherit", fontWeight: 800, textDecoration: "underline", whiteSpace: "nowrap" }}
                              >
                                {guide?.arsPhone}
                              </Box>{" "}
                              ARS 전화 후{" "}
                              {guide?.requiresConsultantCode ? (
                                agentIdText ? (
                                  <>
                                    {guide.consultantCodeLabel || "컨설턴트 코드"}{" "}
                                    <strong>
                                      {agentIdText}
                                      {guide.consultantCodeSuffix ?? "#"}
                                    </strong>{" "}
                                    ·{" "}
                                  </>
                                ) : (
                                  `${guide.consultantCodeLabel || "컨설턴트 코드"}${guide.consultantCodeSuffix ?? "#"} · `
                                )
                              ) : null}
                              {serialText ? (
                                <>
                                  {guide?.serialNumberLabel || "일련번호"}{" "}
                                  <strong>
                                    {serialText}
                                    {guide?.serialNumberSuffix ?? ""}
                                  </strong>{" "}
                                  →{" "}
                                </>
                              ) : guide?.requiresSerialNumber ? (
                                `${guide?.serialNumberLabel || "일련번호"}${guide?.serialNumberSuffix ?? ""} → `
                              ) : null}
                              <strong>주민등록번호 입력</strong>을 안내해 주세요. (
                              {guide?.deadlineShort || "기한 내"} · 최대 {guide?.waitMinutes || 15}분 자동 확인)
                            </Typography>
                            {guide?.operatingHoursNote && (
                              <Typography variant="caption" color="text.secondary" sx={{ wordBreak: "keep-all" }}>
                                ※ {guide.operatingHoursNote}
                              </Typography>
                            )}
                            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                              <Button
                                size="small"
                                color="warning"
                                variant="outlined"
                                startIcon={<PhoneInTalkOutlinedIcon />}
                                onClick={() => setArsDialogJob(job)}
                                sx={{ fontWeight: 700, bgcolor: "#fff" }}
                              >
                                ARS 안내 팝업 보기
                              </Button>
                              <Button
                                size="small"
                                color="warning"
                                variant="contained"
                                startIcon={<ContentCopyOutlinedIcon />}
                                onClick={() => handleCopyLifeArsGuide(job)}
                                sx={{ fontWeight: 700 }}
                              >
                                고객 안내 문구 복사
                              </Button>
                            </Stack>
                          </Stack>
                        </Alert>
                      );
                    })()}
                  </Stack>
                </Paper>
              );
            })}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
          <Button
            onClick={() => {
              setProgressDialogOpen(false);
              navigate("/insurer-registration/history");
            }}
          >
            고객등록 이력 페이지로 이동
          </Button>
          <Button variant="contained" onClick={() => setProgressDialogOpen(false)}>
            닫고 업무 계속하기
          </Button>
        </DialogActions>
      </Dialog>

      {/* SMS OTP input dialog (auto-opens only after SMS dispatch is confirmed) */}
      <Dialog
        open={otpDialogOpen}
        onClose={(_event, reason) => {
          if (reason === "backdropClick") return;
          setOtpDialogOpen(false);
          if (pendingJobs.length > 0) {
            setFoldedToastOpen(true);
          }
        }}
        maxWidth="sm"
        fullWidth
        fullScreen={isMobile}
      >
        <DialogTitle sx={{ fontWeight: 850, pb: 1 }}>
          <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
            <Stack direction="row" spacing={1} alignItems="center">
              <SmsOutlinedIcon color="warning" />
              <span>실시간 보험사 SMS 인증번호 입력</span>
            </Stack>
            <Chip
              size="small"
              color="warning"
              label={`${sortedPendingJobs.length}건 대기중`}
              sx={{ fontWeight: 800 }}
            />
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              보험사 SMS 발송이 확인되어 인증번호 입력창이 자동으로 열렸습니다. 입력 후에는 다른 업무를 계속 보셔도 되며, 팩스 반영·등록이 완료되면 다시 팝업으로 알려드립니다.
            </Typography>
            {sortedPendingJobs.map((job, idx) => {
              const challenge = job.otp_challenge;
              const leftSec = remainingSeconds(challenge?.expires_at, nowMs);
              const mm = String(Math.floor(leftSec / 60)).padStart(2, "0");
              const ss = String(leftSec % 60).padStart(2, "0");
              const codeVal = codes[job.job_id] || "";
              const isSending = Boolean(submittingByJobId[job.job_id]);
              const isResending = Boolean(resendingByJobId[job.job_id]);
              const resendCount = Number(challenge?.resend_count || 0);
              const serverResendPending = Boolean(challenge?.resend_requested);
              const lastResentMs = challenge?.last_resent_at
                ? new Date(challenge.last_resent_at).getTime()
                : 0;
              const serverCooldownUntil =
                Number.isFinite(lastResentMs) && lastResentMs > 0 ? lastResentMs + 15000 : 0;
              const cooldownUntil = Math.max(
                resendCooldownUntilByJobId[job.job_id] || 0,
                serverCooldownUntil
              );
              const resendWaitSec = Math.max(0, Math.ceil((cooldownUntil - nowMs) / 1000));
              const resendNotice = resendNoticeByJobId[job.job_id] || "";
              const jobError = errorByJobId[job.job_id] || "";
              const promptText = String(challenge?.prompt || "");
              const isCaptchaChallenge = Boolean(challenge?.image_data_url);
              const isTempPasswordChallenge =
                !isCaptchaChallenge && promptText.includes("임시 비밀번호");
              const isPasswordChangeChallenge =
                !isCaptchaChallenge &&
                !isTempPasswordChallenge &&
                (promptText.includes("비밀번호 변경") ||
                  promptText.includes("통합비밀번호변경") ||
                  promptText.includes("신규 비밀번호"));
              const isFourDigitOtp =
                !isCaptchaChallenge &&
                !isTempPasswordChallenge &&
                !isPasswordChangeChallenge &&
                promptText.includes("4자리");
              const isAigPhoneAuthChallenge =
                !isCaptchaChallenge &&
                !isTempPasswordChallenge &&
                !isPasswordChangeChallenge &&
                promptText.includes("주민번호 뒤 7자리") &&
                promptText.includes("통신사");
              const carrierVal = carriersByJobId[job.job_id] || "";
              const minInputLen = isAigPhoneAuthChallenge
                ? 7
                : isPasswordChangeChallenge
                  ? 8
                  : 4;
              const canSubmit = isAigPhoneAuthChallenge
                ? Boolean(carrierVal) && codeVal.replace(/\D/g, "").length === 7
                : codeVal.trim().length >= minInputLen;
              const isFocused = sortedPendingJobs.length > 1 && focusedJobId === job.job_id;

              return (
                <Paper
                  key={job.job_id}
                  ref={(el) => {
                    if (el) cardRefs.current[job.job_id] = el;
                    else delete cardRefs.current[job.job_id];
                  }}
                  variant="outlined"
                  sx={{
                    p: 2,
                    borderRadius: 2.5,
                    bgcolor: "#FFFBEB",
                    borderColor: isFocused ? "warning.dark" : "warning.main",
                    borderWidth: isFocused ? 2 : 1,
                    boxShadow: isFocused ? 4 : 0,
                  }}
                >
                  <Stack spacing={1.5}>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      spacing={1}
                      flexWrap="wrap"
                      useFlexGap
                    >
                      <Stack direction="row" spacing={1} alignItems="center">
                        {sortedPendingJobs.length > 1 && (
                          <Chip
                            size="small"
                            color={isFocused ? "warning" : "default"}
                            label={`${idx + 1} / ${sortedPendingJobs.length}`}
                            sx={{ fontWeight: 800, height: 22 }}
                          />
                        )}
                        <InsurerLogoBadge
                          logo={directoryByCode[job.insurer_code]?.logo}
                          code={job.insurer_code}
                          name={job.insurer_name}
                          size="sm"
                        />
                        <Typography variant="subtitle2" fontWeight={800}>
                          {job.insurer_name || job.insurer_code} · {job.customer_name} ({job.customer_rrn_masked})
                        </Typography>
                      </Stack>
                      <Chip
                        size="small"
                        color={leftSec <= 30 ? "error" : "warning"}
                        label={`남은 시간 ${mm}:${ss}`}
                      />
                    </Stack>

                    <Typography variant="body2" color="text.secondary">
                      {challenge?.prompt || "보험사 휴대폰 SMS 인증번호 6자리를 입력해 주세요."}
                    </Typography>

                    {isCaptchaChallenge && (
                      <Box
                        sx={{
                          p: 1.5,
                          borderRadius: 2,
                          bgcolor: "#fff",
                          border: "1px solid",
                          borderColor: "divider",
                          textAlign: "center",
                        }}
                      >
                        <Box
                          component="img"
                          src={challenge.image_data_url}
                          alt="단말기 등록 보안문자 이미지"
                          sx={{
                            maxWidth: "100%",
                            maxHeight: 96,
                            display: "block",
                            mx: "auto",
                            objectFit: "contain",
                          }}
                        />
                      </Box>
                    )}

                    {jobError && <Alert severity="error">{jobError}</Alert>}
                    {resendNotice && !jobError && (
                      <Alert severity="info">
                        {serverResendPending
                          ? "보험사 포털에서 인증번호 재발송 버튼을 누르고 있습니다..."
                          : resendNotice}
                      </Alert>
                    )}
                    {leftSec === 0 && (
                      <Alert severity="error">
                        입력 시간이 만료되었습니다.
                        {sortedPendingJobs.length > 1 ? " 다른 대기 건은 계속 입력할 수 있습니다." : " 필요 시 현황에서 다시 신청해 주세요."}
                      </Alert>
                    )}

                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ xs: "stretch", sm: "center" }}>
                      {isAigPhoneAuthChallenge && (
                        <FormControl size="small" sx={{ minWidth: 120, bgcolor: "#fff" }}>
                          <InputLabel id={`aig-modal-carrier-${job.job_id}`}>통신사</InputLabel>
                          <Select
                            labelId={`aig-modal-carrier-${job.job_id}`}
                            label="통신사"
                            value={carrierVal}
                            disabled={isSending || leftSec === 0}
                            onChange={(e) =>
                              setCarriersByJobId((prev) => ({
                                ...prev,
                                [job.job_id]: String(e.target.value || ""),
                              }))
                            }
                          >
                            {AIG_CARRIER_OPTIONS.map((opt) => (
                              <MenuItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </MenuItem>
                            ))}
                          </Select>
                        </FormControl>
                      )}
                      <TextField data-guide-field="code"
                        inputRef={(el) => {
                          if (el) inputRefs.current[job.job_id] = el;
                          else delete inputRefs.current[job.job_id];
                        }}
                        autoFocus={
                          focusedJobId ? focusedJobId === job.job_id : idx === 0 && sortedPendingJobs.length === 1
                        }
                        fullWidth
                        size="small"
                        type={
                          isPasswordChangeChallenge || isAigPhoneAuthChallenge
                            ? "password"
                            : "text"
                        }
                        label={
                          isAigPhoneAuthChallenge
                            ? "주민번호 뒤 7자리"
                            : isPasswordChangeChallenge
                              ? "새 비밀번호"
                              : isTempPasswordChallenge
                                ? "임시 비밀번호"
                                : isCaptchaChallenge
                                  ? "보안문자"
                                  : isFourDigitOtp
                                    ? "인증번호 4자리"
                                    : "인증번호"
                        }
                        placeholder={
                          isAigPhoneAuthChallenge
                            ? "숫자 7자리"
                            : isPasswordChangeChallenge
                              ? promptText.includes("DB생명")
                                ? "영문+숫자 조합 8~10자"
                                : "영문+숫자+특수문자 8자 이상"
                              : isTempPasswordChallenge
                                ? "문자로 받은 임시 비밀번호 입력"
                                : isCaptchaChallenge
                                  ? "이미지에 보이는 문자 입력"
                                  : isFourDigitOtp
                                    ? "예: 1234"
                                    : "예: 123456"
                        }
                        value={codeVal}
                        disabled={isSending || leftSec === 0}
                        inputProps={{
                          inputMode:
                            isPasswordChangeChallenge ||
                            isTempPasswordChallenge ||
                            isCaptchaChallenge
                              ? "text"
                              : "numeric",
                          autoComplete: isPasswordChangeChallenge
                            ? "new-password"
                            : isCaptchaChallenge || isAigPhoneAuthChallenge
                              ? "off"
                              : "one-time-code",
                          maxLength: isAigPhoneAuthChallenge
                            ? 7
                            : isPasswordChangeChallenge
                              ? 64
                              : isTempPasswordChallenge
                                ? 32
                                : isCaptchaChallenge
                                  ? 12
                                  : undefined,
                        }}
                        onChange={(e) => {
                          const raw = isAigPhoneAuthChallenge
                            ? e.target.value.replace(/\D/g, "").slice(0, 7)
                            : e.target.value.replace(/\s+/g, "");
                          setCodes((prev) => ({
                            ...prev,
                            [job.job_id]: isCaptchaChallenge ? raw.toUpperCase() : raw,
                          }));
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && canSubmit && !isSending) {
                            e.preventDefault();
                            handleSubmit(job);
                          }
                        }}
                        sx={{ bgcolor: "#fff" }}
                      />
                      <Button
                        variant="contained"
                        color="warning"
                        data-disabled-reason={
                          isSending
                            ? "요청을 확인하고 있습니다."
                            : leftSec === 0
                              ? "입력 시간이 만료되었습니다. 다시 요청해 주세요."
                              : isAigPhoneAuthChallenge
                                ? "통신사와 주민번호 뒤 7자리를 입력해 주세요."
                                : isPasswordChangeChallenge
                                  ? "새 비밀번호를 8자 이상 입력해 주세요."
                                  : isTempPasswordChallenge
                                    ? "임시 비밀번호를 4자 이상 입력해 주세요."
                                    : "인증번호를 4자리 이상 입력해 주세요."
                        }
                        data-focus-field="code"
                        disabled={isSending || !canSubmit || leftSec === 0}
                        onClick={() => handleSubmit(job)}
                        sx={{ fontWeight: 700, whiteSpace: "nowrap", height: 40 }}
                      >
                        {isSending
                          ? "전송 중..."
                          : isAigPhoneAuthChallenge
                            ? "본인인증 요청"
                            : isPasswordChangeChallenge
                              ? "비밀번호 변경 적용"
                              : isTempPasswordChallenge
                                ? "임시 비밀번호 전송"
                                : isCaptchaChallenge
                                  ? "보안문자 전송"
                                  : "인증번호 전송"}
                      </Button>
                    </Stack>

                    {isAigPhoneAuthChallenge ? (
                      <Typography variant="caption" color="text.secondary">
                        최초/신규 단말 휴대폰 본인인증 단계입니다. 입력 후 6자리 LMS 인증번호가 발송됩니다.
                      </Typography>
                    ) : isPasswordChangeChallenge ? (
                      <Typography variant="caption" color="text.secondary">
                        {promptText.includes("DB생명")
                          ? "영문·숫자 조합 8~10자 (대소문자 구분, 기존 비밀번호와 다르게 입력)"
                          : "영문·숫자·특수문자 조합 8자 이상(기호 +=[]{}\\-_<>() 및 최근 4회 비밀번호 제외)"}
                      </Typography>
                    ) : isCaptchaChallenge ? (
                      <Typography variant="caption" color="text.secondary">
                        보안문자가 잘 보이지 않으면 임의 문자를 전송하면 새 보안문자 이미지로 다시 요청합니다.
                      </Typography>
                    ) : (
                      <Stack
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        spacing={1}
                        flexWrap="wrap"
                        useFlexGap
                      >
                        <Typography variant="caption" color="text.secondary">
                          인증번호가 오지 않나요?{resendCount > 0 ? ` (재발송 ${resendCount}/5회)` : ""}
                        </Typography>
                        <Button
                          size="small"
                          variant="outlined"
                          color="warning"
                          data-disabled-reason={leftSec === 0 ? '인증 시간이 만료되었습니다. 인증을 다시 시작해 주세요.' : resendCount >= 5 ? '인증번호 재전송 한도인 5회에 도달했습니다.' : resendWaitSec > 0 ? resendWaitSec + '초 후 다시 요청할 수 있습니다.' : '인증 요청을 처리하고 있습니다.'}
                          disabled={
                            isResending ||
                            isSending ||
                            serverResendPending ||
                            resendWaitSec > 0 ||
                            resendCount >= 5 ||
                            leftSec === 0
                          }
                          onClick={() => handleResend(job)}
                          sx={{ fontWeight: 700, bgcolor: "#fff" }}
                        >
                          {serverResendPending || isResending
                            ? "재발송 처리 중..."
                            : resendCount >= 5
                              ? "재발송 한도 초과"
                              : resendWaitSec > 0
                                ? `인증번호 재발송 (${resendWaitSec}초)`
                                : "인증번호 재발송"}
                        </Button>
                      </Stack>
                    )}
                  </Stack>
                </Paper>
              );
            })}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
          <Button
            onClick={() => {
              setOtpDialogOpen(false);
              if (pendingJobs.length > 0) {
                setFoldedToastOpen(true);
              }
            }}
          >
            잠시 접기 (우측 하단 버튼으로 다시 열기)
          </Button>
        </DialogActions>
      </Dialog>

      {/* Completion / Failure notification popup (opens after fax reflection & registration finishes) */}
      <Dialog
        open={resultDialogOpen && pendingResults.length > 0}
        onClose={() => acknowledgeResultsAndClose("")}
        maxWidth="sm"
        fullWidth
        fullScreen={isMobile}
      >
        <DialogTitle sx={{ fontWeight: 850 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            {pendingResults.some((item) => item.status === "COMPLETED") ? (
              <CheckCircleOutlineIcon color="success" />
            ) : (
              <ErrorOutlineIcon color="error" />
            )}
            <span>보험사 반영 및 고객등록 결과 알림 ({pendingResults.length}건)</span>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.75}>
            {pendingResults.map((job) => {
              const isCompleted = job.status === "COMPLETED";
              const isAlreadyRegistered = isCompleted && job.outcome === "ALREADY_REGISTERED";
              const isUncertainOutcome = !isCompleted && needsExternalVerificationBeforeRetry(job);
              return (
                <Paper
                  key={makeResultKey(job)}
                  variant="outlined"
                  sx={{
                    p: 2,
                    borderRadius: 2.5,
                    bgcolor: isCompleted ? "#F0FDF4" : isUncertainOutcome ? "#FFFBEB" : "#FEF2F2",
                    borderColor: isCompleted
                      ? "success.main"
                      : isUncertainOutcome
                        ? "warning.main"
                        : "error.main",
                  }}
                >
                  <Stack spacing={1}>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      spacing={1}
                      flexWrap="wrap"
                      useFlexGap
                    >
                      <Stack direction="row" spacing={1} alignItems="center">
                        <InsurerLogoBadge
                          logo={directoryByCode[job.insurer_code]?.logo}
                          code={job.insurer_code}
                          name={job.insurer_name}
                          size="sm"
                        />
                        <Typography variant="subtitle2" fontWeight={800}>
                          {job.customer_name} ({job.customer_rrn_masked})
                        </Typography>
                      </Stack>
                      <Chip
                        size="small"
                        color={
                          isAlreadyRegistered
                            ? "info"
                            : isCompleted
                              ? "success"
                              : isUncertainOutcome
                                ? "warning"
                                : "error"
                        }
                        label={
                          isAlreadyRegistered
                            ? "기등록 고객 확인"
                            : isCompleted
                              ? "반영 및 고객등록 완료"
                              : isUncertainOutcome
                                ? "반영 확인 필요"
                                : "등록 실패"
                        }
                        sx={{ fontWeight: 800 }}
                      />
                    </Stack>
                    <Typography variant="body2">
                      {getCustomerFriendlyJobMessage(job)}
                    </Typography>
                    {hasLifeInsurerArsGuide(job.insurer_code) && (
                      <Box>
                        <Button
                          size="small"
                          color="info"
                          variant="outlined"
                          startIcon={<PhoneInTalkOutlinedIcon />}
                          onClick={() => setArsDialogJob(job)}
                          sx={{ fontWeight: 700, bgcolor: "#fff" }}
                        >
                          {getLifeInsurerArsGuide(job.insurer_code)?.requiresConsultantCode
                            ? "ARS 안내 보기 (컨설턴트 코드 확인)"
                            : "ARS 안내 보기 (발행번호 확인)"}
                        </Button>
                      </Box>
                    )}
                    {job.status === "FAILED" &&
                      job.point_cost > 0 &&
                      job.point_status === "REFUNDED" && (
                        <Alert severity="info" variant="outlined" sx={{ py: 0.25 }}>
                          차감된 {Number(job.point_cost).toLocaleString()}꼬막이 즉시 환불되었습니다.
                        </Alert>
                      )}
                  </Stack>
                </Paper>
              );
            })}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
          <Button onClick={() => acknowledgeResultsAndClose("/insurer-registration/history")}>
            고객등록 이력 보기
          </Button>
          <Button variant="contained" onClick={() => acknowledgeResultsAndClose("")}>
            확인 (현재 업무 계속)
          </Button>
        </DialogActions>
      </Dialog>

      {/* Reusable life-insurer ARS guide dialog (can always be reopened from dock/history/results) */}
      {(() => {
        const arsGuide = arsDialogJob ? getLifeInsurerArsGuide(arsDialogJob.insurer_code) : null;
        if (!arsDialogJob || !arsGuide) return null;
        const arsAgentId = String(arsDialogJob.agent_id || "").trim();
        const arsSerialNumber = String(arsDialogJob.consent_serial_number || "").trim();
        const arsStatus = String(arsDialogJob.status || "").trim().toUpperCase();
        const telHref = `tel:${String(arsGuide.arsPhone || "").replace(/[^0-9+*#]/g, "")}`;
        const arsSteps = getLifeInsurerArsSteps(arsGuide.insurerCode, arsAgentId, arsSerialNumber);
        const statusChipProps =
          arsStatus === "FAX_SENT"
            ? { color: "warning", label: "ARS 입력 대기중" }
            : arsStatus === "COMPLETED"
              ? { color: "success", label: "등록 완료 · 확인용" }
              : arsStatus === "FAILED"
                ? { color: "error", label: "미완료 · 확인용" }
                : { color: "info", label: "안내 확인" };
        return (
          <Dialog
            open={Boolean(arsDialogJob)}
            onClose={() => setArsDialogJob(null)}
            maxWidth="sm"
            fullWidth
            fullScreen={isMobile}
            PaperProps={{
              sx: {
                mx: { xs: 0, sm: 3 },
                my: { xs: 0, sm: 4 },
                width: "100%",
                maxHeight: { xs: "100dvh", sm: "calc(100% - 64px)" },
                borderRadius: { xs: 0, sm: "16px" },
              },
            }}
          >
            <DialogTitle
              sx={{
                fontWeight: 850,
                px: { xs: 1.75, sm: 3 },
                py: { xs: 1.25, sm: 2 },
                fontSize: { xs: "1rem", sm: "1.15rem" },
              }}
            >
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                justifyContent="space-between"
                flexWrap="wrap"
                useFlexGap
              >
                <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                  <PhoneInTalkOutlinedIcon color="warning" sx={{ flexShrink: 0 }} />
                  <InsurerLogoBadge
                    logo={directoryByCode[arsDialogJob.insurer_code]?.logo}
                    code={arsDialogJob.insurer_code}
                    name={arsDialogJob.insurer_name || arsGuide.insurerName}
                    size="sm"
                  />
                  <span>{arsGuide.insurerName} 고객 ARS 동의 안내</span>
                </Stack>
                <Chip
                  size="small"
                  color={statusChipProps.color}
                  label={statusChipProps.label}
                  sx={{ fontWeight: 800 }}
                />
              </Stack>
            </DialogTitle>
            <DialogContent
              dividers
              sx={{
                px: { xs: 1.75, sm: 3 },
                py: { xs: 1.5, sm: 2 },
              }}
            >
              <Stack spacing={{ xs: 1.25, sm: 1.75 }}>
                <Typography variant="body2" color="text.secondary">
                  대상 고객:{" "}
                  <strong style={{ color: "#0F172A" }}>
                    {arsDialogJob.customer_name || "고객"}
                  </strong>
                  {arsDialogJob.customer_rrn_masked
                    ? ` (${arsDialogJob.customer_rrn_masked})`
                    : ""}
                </Typography>

                {arsStatus === "COMPLETED" && (
                  <Alert severity="success" variant="outlined" sx={{ py: 0.5 }}>
                    {arsGuide.insurerName} 포털에서 이미 <strong>최종 동의 승인</strong>이 확인되어 고객등록이
                    완료되었습니다. 추가 ARS 전화 없이 바로 가입설계가 가능하며, 아래 번호·코드는
                    참고용입니다.
                  </Alert>
                )}

                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" },
                    gap: { xs: 1.25, sm: 1.5 },
                  }}
                >
                  <Paper
                    variant="outlined"
                    sx={{
                      p: { xs: 1.25, sm: 1.75 },
                      borderRadius: 2,
                      bgcolor: "#FFFBEB",
                      borderColor: "warning.main",
                      gridColumn: { sm: "span 2" },
                    }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      spacing={1.25}
                      flexWrap="wrap"
                      useFlexGap
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="caption" color="text.secondary" fontWeight={700}>
                          고객 ARS 전화번호 (누르면 바로 전화 연결)
                        </Typography>
                        <Box
                          component="a"
                          href={telHref}
                          sx={{
                            display: "block",
                            mt: 0.25,
                            color: "warning.dark",
                            textDecoration: "none",
                            "&:hover": { textDecoration: "underline" },
                          }}
                        >
                          <Typography
                            variant="h6"
                            component="span"
                            fontWeight={900}
                            sx={{ fontVariantNumeric: "tabular-nums" }}
                          >
                            {arsGuide.arsPhone}
                          </Typography>
                        </Box>
                        <Typography variant="caption" color="text.secondary" display="block">
                          발신 팩스 {arsGuide.faxPhone} · 최대 {arsGuide.waitMinutes}분 자동 확인
                        </Typography>
                      </Box>
                      <Button
                        component="a"
                        href={telHref}
                        size="small"
                        variant="contained"
                        color="warning"
                        startIcon={<PhoneInTalkOutlinedIcon />}
                        sx={{ fontWeight: 800, whiteSpace: "nowrap", flexShrink: 0 }}
                      >
                        전화 걸기
                      </Button>
                    </Stack>
                  </Paper>

                  {arsGuide.requiresConsultantCode && (
                    <Paper
                      variant="outlined"
                      sx={{
                        p: { xs: 1.25, sm: 1.75 },
                        borderRadius: 2,
                        bgcolor: "#F0FDF4",
                        borderColor: "success.main",
                      }}
                    >
                      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="caption" color="text.secondary" fontWeight={700}>
                            {arsGuide.consultantCodeLabel} (동의서 하단)
                          </Typography>
                          <Typography
                            variant="h6"
                            fontWeight={900}
                            color="text.primary"
                            sx={{ mt: 0.25, fontVariantNumeric: "tabular-nums" }}
                          >
                            {arsAgentId
                              ? `${arsAgentId}${arsGuide.consultantCodeSuffix}`
                              : "등록된 계정 ID 확인 필요"}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            display="block"
                            sx={{ wordBreak: "keep-all" }}
                          >
                            {arsAgentId
                              ? `숫자 '${arsAgentId}' 후 ${arsGuide.consultantCodeSuffix}(우물정자) 입력`
                              : "보험사 계정 탭에서 등록 ID 확인"}
                          </Typography>
                        </Box>
                        {arsAgentId && (
                          <Button
                            size="small"
                            variant="outlined"
                            color="success"
                            startIcon={<ContentCopyOutlinedIcon />}
                            onClick={() =>
                              handleCopyText(
                                arsAgentId,
                                `컨설턴트 코드(${arsAgentId})를 복사했습니다. ARS에서 ${arsAgentId} 입력 후 ${arsGuide.consultantCodeSuffix}을 눌러주세요.`,
                                "아래 컨설턴트 코드를 복사해 전달해 주세요."
                              )
                            }
                            sx={{ fontWeight: 700, whiteSpace: "nowrap", flexShrink: 0, bgcolor: "#fff" }}
                          >
                            코드 복사
                          </Button>
                        )}
                      </Stack>
                    </Paper>
                  )}

                  {arsGuide.requiresSerialNumber && (() => {
                    const serialSuffix = arsGuide.serialNumberSuffix ?? "";
                    const serialLocation = arsGuide.serialNumberLocation || "동의서 하단";
                    return (
                      <Paper
                        variant="outlined"
                        sx={{
                          p: { xs: 1.25, sm: 1.75 },
                          borderRadius: 2,
                          bgcolor: "#EFF6FF",
                          borderColor: "info.main",
                          gridColumn: arsGuide.requiresConsultantCode ? undefined : { sm: "span 2" },
                        }}
                      >
                        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="caption" color="text.secondary" fontWeight={700}>
                              {arsGuide.serialNumberLabel} ({serialLocation})
                            </Typography>
                            <Typography
                              variant="h6"
                              fontWeight={900}
                              color="text.primary"
                              sx={{
                                mt: 0.25,
                                fontVariantNumeric: "tabular-nums",
                                fontSize: arsSerialNumber ? undefined : "0.95rem",
                              }}
                            >
                              {arsSerialNumber
                                ? `${arsSerialNumber}${serialSuffix}`
                                : "신규 발송 건 자동 추출"}
                            </Typography>
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              display="block"
                              sx={{ wordBreak: "keep-all" }}
                            >
                              {arsSerialNumber
                                ? serialSuffix
                                  ? `숫자 '${arsSerialNumber}' 후 ${serialSuffix}(우물정자) 입력`
                                  : `ARS 안내에 따라 숫자 '${arsSerialNumber}' 입력`
                                : "이후 팩스 발송 건부터 자동 표시됩니다"}
                            </Typography>
                          </Box>
                          {arsSerialNumber && (
                            <Button
                              size="small"
                              variant="outlined"
                              color="info"
                              startIcon={<ContentCopyOutlinedIcon />}
                              onClick={() =>
                                handleCopyText(
                                  arsSerialNumber,
                                  serialSuffix
                                    ? `${arsGuide.serialNumberLabel}(${arsSerialNumber})를 복사했습니다. ARS에서 ${arsSerialNumber} 입력 후 ${serialSuffix}을 눌러주세요.`
                                    : `${arsGuide.serialNumberLabel}(${arsSerialNumber})를 복사했습니다. ARS 안내에 따라 ${arsSerialNumber}을 입력해 주세요.`,
                                  `아래 ${arsGuide.serialNumberLabel}를 복사해 전달해 주세요.`
                                )
                              }
                              sx={{ fontWeight: 700, whiteSpace: "nowrap", flexShrink: 0, bgcolor: "#fff" }}
                            >
                              번호 복사
                            </Button>
                          )}
                        </Stack>
                      </Paper>
                    );
                  })()}
                </Box>

                <Paper
                  variant="outlined"
                  sx={{ p: { xs: 1.25, sm: 1.75 }, borderRadius: 2, bgcolor: "#F8FAFC" }}
                >
                  <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.75 }}>
                    고객 전화 ARS 입력 순서
                  </Typography>
                  <Stack spacing={0.65}>
                    {arsSteps.map((stepText, stepIdx) => (
                      <Typography key={stepText} variant="body2" sx={{ wordBreak: "keep-all" }}>
                        <strong>{stepIdx + 1}.</strong> {stepText}
                      </Typography>
                    ))}
                  </Stack>
                </Paper>

                <Alert severity="warning" variant="outlined" sx={{ py: { xs: 0.75, sm: 1 } }}>
                  <Typography variant="body2" fontWeight={700} sx={{ mb: 0.25, wordBreak: "keep-all" }}>
                    {arsGuide.sameDayRule}
                  </Typography>
                  {arsGuide.operatingHoursNote && (
                    <Typography
                      variant="body2"
                      sx={{ mb: 0.25, wordBreak: "keep-all" }}
                    >
                      ※ {arsGuide.operatingHoursNote}
                    </Typography>
                  )}
                  {arsGuide.postTimeoutHint && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      display="block"
                      sx={{ wordBreak: "keep-all" }}
                    >
                      {arsGuide.postTimeoutHint}
                    </Typography>
                  )}
                </Alert>

                <Typography variant="caption" color="text.secondary" sx={{ wordBreak: "keep-all" }}>
                  이 안내 창을 닫아도 고객등록 이력 카드의 <strong>&apos;ARS 안내 보기&apos;</strong>{" "}
                  버튼으로 언제든 다시 확인할 수 있습니다.
                </Typography>
              </Stack>
            </DialogContent>
            <DialogActions
              sx={{
                px: { xs: 1.75, sm: 3 },
                py: { xs: 1.25, sm: 1.75 },
                flexWrap: "wrap",
                gap: 1,
                "& .MuiButton-root": { flex: { xs: "1 1 auto", sm: "0 0 auto" } },
              }}
            >
              <Button
                variant="contained"
                color="warning"
                startIcon={<ContentCopyOutlinedIcon />}
                onClick={() => handleCopyLifeArsGuide(arsDialogJob)}
                sx={{ fontWeight: 800 }}
              >
                고객 안내 문구 복사
              </Button>
              <Button variant="outlined" onClick={() => setArsDialogJob(null)}>
                닫기
              </Button>
            </DialogActions>
          </Dialog>
        );
      })()}

      <Snackbar
        open={reflectionToast.open}
        autoHideDuration={5000}
        onClose={() => setReflectionToast((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
      >
        <Alert
          severity="info"
          variant="filled"
          onClose={() => setReflectionToast((prev) => ({ ...prev, open: false }))}
        >
          {reflectionToast.message}
        </Alert>
      </Snackbar>

      <Snackbar
        open={foldedToastOpen}
        autoHideDuration={4500}
        onClose={() => setFoldedToastOpen(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        sx={{ bottom: { xs: "calc(76px + env(safe-area-inset-bottom, 0px))", md: 24 } }}
      >
        <Alert
          severity="warning"
          variant="filled"
          onClose={() => setFoldedToastOpen(false)}
        >
          인증번호 입력창이 접혔습니다. 화면 하단의 [인증번호 입력창 다시 열기] 버튼으로 언제든 다시 열 수 있습니다.
        </Alert>
      </Snackbar>
    </>
  );
}
