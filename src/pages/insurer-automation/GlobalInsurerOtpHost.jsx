import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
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
  Paper,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import { useAuth } from "@/auth/AuthContext";
import {
  INSURER_DIRECTORY_ID_MAP,
  INSURER_JOBS_CHANGED_EVENT,
  JOB_STATUS_META,
  extractAutomationError,
  insurerAutomationApi,
  notifyInsurerJobsChanged,
} from "@/services/insurer-automation-service";
import { getInsurers } from "@/services/insurer-service";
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

export default function GlobalInsurerOtpHost() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin =
    user?.status === "ACTIVE" && user?.role === "ADMIN" && !user?.must_change_password;

  const [pendingJobs, setPendingJobs] = useState([]);
  const [activeJobs, setActiveJobs] = useState([]);
  const [activeJobCount, setActiveJobCount] = useState(0);
  const [pendingResults, setPendingResults] = useState([]);
  const [directoryItems, setDirectoryItems] = useState([]);

  const [otpDialogOpen, setOtpDialogOpen] = useState(false);
  const [progressDialogOpen, setProgressDialogOpen] = useState(false);
  const [resultDialogOpen, setResultDialogOpen] = useState(false);
  const [reflectionToast, setReflectionToast] = useState({ open: false, message: "" });

  const [codes, setCodes] = useState({});
  const [submittingId, setSubmittingId] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());

  const seenChallengesRef = useRef(new Set());
  const seenReflectionToastRef = useRef(new Set());
  const acknowledgedResultsRef = useRef(loadAcknowledgedResultKeys());
  const loadedDirRef = useRef(false);

  const fetchPending = useCallback(async () => {
    if (!isAdmin) return;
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
      for (const job of items) {
        const cid = job?.otp_challenge?.challenge_id;
        if (cid && !seenChallengesRef.current.has(cid)) {
          seenChallengesRef.current.add(cid);
          hasNewChallenge = true;
        }
      }
      if (items.length === 0) {
        setOtpDialogOpen(false);
        setErrorMsg("");
      } else if (hasNewChallenge) {
        setOtpDialogOpen(true);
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
      }

      const freshResults = recentList.filter((job) => {
        const key = makeResultKey(job);
        return key !== ":" && !acknowledgedResultsRef.current.has(key);
      });
      if (freshResults.length > 0) {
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
        if (!hasNewChallenge && items.length === 0) {
          setResultDialogOpen(true);
        }
      }
    } catch {
      // 전역 폴링 실패 시 다른 화면 흐름을 방해하지 않는다.
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) {
      setPendingJobs([]);
      setActiveJobs([]);
      setActiveJobCount(0);
      setPendingResults([]);
      setOtpDialogOpen(false);
      setProgressDialogOpen(false);
      setResultDialogOpen(false);
      return undefined;
    }
    fetchPending();
    const delayMs =
      activeJobCount > 0 || activeJobs.length > 0 || pendingJobs.length > 0 ? 3000 : 15000;
    const timer = setInterval(fetchPending, delayMs);
    return () => clearInterval(timer);
  }, [isAdmin, activeJobCount, activeJobs.length, pendingJobs.length, fetchPending]);

  useEffect(() => {
    if (!isAdmin) return undefined;
    const handleRefresh = () => {
      fetchPending();
    };
    window.addEventListener(INSURER_JOBS_CHANGED_EVENT, handleRefresh);
    document.addEventListener("visibilitychange", handleRefresh);
    return () => {
      window.removeEventListener(INSURER_JOBS_CHANGED_EVENT, handleRefresh);
      document.removeEventListener("visibilitychange", handleRefresh);
    };
  }, [isAdmin, fetchPending]);

  useEffect(() => {
    if (!otpDialogOpen && pendingResults.length > 0 && pendingJobs.length === 0) {
      setResultDialogOpen(true);
    }
  }, [otpDialogOpen, pendingResults.length, pendingJobs.length]);

  useEffect(() => {
    if (
      !isAdmin ||
      (pendingJobs.length === 0 && activeJobs.length === 0 && pendingResults.length === 0) ||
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
  }, [isAdmin, pendingJobs.length, activeJobs.length, pendingResults.length]);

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

  const handleSubmit = async (job) => {
    const cid = job?.otp_challenge?.challenge_id;
    const code = (codes[job.job_id] || "").trim();
    if (!cid || code.length < 4) return;
    setSubmittingId(job.job_id);
    setErrorMsg("");
    try {
      await insurerAutomationApi.submitOtp(job.job_id, { challenge_id: cid, code });
      setCodes((prev) => {
        const next = { ...prev };
        delete next[job.job_id];
        return next;
      });
      notifyInsurerJobsChanged();
      await fetchPending();
    } catch (err) {
      setErrorMsg(extractAutomationError(err));
    } finally {
      setSubmittingId("");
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
    if (targetPath) {
      navigate(targetPath);
    }
  };

  if (!isAdmin) {
    return null;
  }

  const showOtpPill = pendingJobs.length > 0 && !otpDialogOpen;
  const showActivePill = !showOtpPill && activeJobs.length > 0;

  return (
    <>
      {(showOtpPill || showActivePill) && (
        <Box
          sx={{
            position: "fixed",
            right: { xs: 16, sm: 28 },
            bottom: { xs: 84, md: 28 },
            zIndex: (theme) => theme.zIndex.modal - 1,
          }}
        >
          {showOtpPill ? (
            <Button
              variant="contained"
              color="warning"
              size="large"
              startIcon={<SmsOutlinedIcon />}
              onClick={() => setOtpDialogOpen(true)}
              sx={{
                fontWeight: 800,
                borderRadius: 99,
                px: 2.5,
                py: 1.25,
                boxShadow: 6,
              }}
            >
              SMS 인증번호 입력 대기 ({pendingJobs.length}건)
            </Button>
          ) : (
            <Button
              variant="contained"
              color="primary"
              size="medium"
              startIcon={<CircularProgress size={16} color="inherit" />}
              onClick={() => setProgressDialogOpen(true)}
              sx={{
                fontWeight: 800,
                borderRadius: 99,
                px: 2.25,
                py: 1.1,
                boxShadow: 5,
              }}
            >
              보험사 자동화 진행중 ({activeJobs.length}건)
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
                    <Typography variant="body2" color="text.secondary">
                      {job.message || "진행 중..."}
                    </Typography>
                  </Stack>
                </Paper>
              );
            })}
          </Stack>
        </DialogContent>
        <DialogActions>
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
        onClose={() => setOtpDialogOpen(false)}
        maxWidth="sm"
        fullWidth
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
              label={`${pendingJobs.length}건 대기중`}
              sx={{ fontWeight: 800 }}
            />
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              보험사 SMS 발송이 확인되어 인증번호 입력창이 자동으로 열렸습니다. 입력 후에는 다른 업무를 계속 보셔도 되며, 팩스 반영·등록이 완료되면 다시 팝업으로 알려드립니다.
            </Typography>
            {errorMsg && <Alert severity="error">{errorMsg}</Alert>}
            {pendingJobs.map((job) => {
              const challenge = job.otp_challenge;
              const leftSec = remainingSeconds(challenge?.expires_at, nowMs);
              const mm = String(Math.floor(leftSec / 60)).padStart(2, "0");
              const ss = String(leftSec % 60).padStart(2, "0");
              const codeVal = codes[job.job_id] || "";
              const isSending = submittingId === job.job_id;

              return (
                <Paper
                  key={job.job_id}
                  variant="outlined"
                  sx={{ p: 2, borderRadius: 2.5, bgcolor: "#FFFBEB", borderColor: "warning.main" }}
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
                        color={leftSec <= 30 ? "error" : "warning"}
                        label={`남은 시간 ${mm}:${ss}`}
                      />
                    </Stack>

                    <Typography variant="body2" color="text.secondary">
                      {challenge?.prompt || "보험사 휴대폰 SMS 인증번호 6자리를 입력해 주세요."}
                    </Typography>

                    <Stack direction="row" spacing={1} alignItems="center">
                      <TextField
                        autoFocus={pendingJobs.length === 1}
                        fullWidth
                        size="small"
                        label="인증번호"
                        placeholder="예: 123456"
                        value={codeVal}
                        disabled={isSending || leftSec === 0}
                        onChange={(e) =>
                          setCodes((prev) => ({
                            ...prev,
                            [job.job_id]: e.target.value.replace(/\s+/g, ""),
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && codeVal.trim().length >= 4 && !isSending) {
                            e.preventDefault();
                            handleSubmit(job);
                          }
                        }}
                        sx={{ bgcolor: "#fff" }}
                      />
                      <Button
                        variant="contained"
                        color="warning"
                        disabled={isSending || codeVal.trim().length < 4 || leftSec === 0}
                        onClick={() => handleSubmit(job)}
                        sx={{ fontWeight: 700, whiteSpace: "nowrap", height: 40 }}
                      >
                        {isSending ? "전송 중..." : "인증번호 전송"}
                      </Button>
                    </Stack>
                  </Stack>
                </Paper>
              );
            })}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOtpDialogOpen(false)}>잠시 접기 (우측 하단 버튼으로 다시 열기)</Button>
        </DialogActions>
      </Dialog>

      {/* Completion / Failure notification popup (opens after fax reflection & registration finishes) */}
      <Dialog
        open={resultDialogOpen && pendingResults.length > 0}
        onClose={() => acknowledgeResultsAndClose("")}
        maxWidth="sm"
        fullWidth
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
              return (
                <Paper
                  key={makeResultKey(job)}
                  variant="outlined"
                  sx={{
                    p: 2,
                    borderRadius: 2.5,
                    bgcolor: isCompleted ? "#F0FDF4" : "#FEF2F2",
                    borderColor: isCompleted ? "success.main" : "error.main",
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
                        color={isAlreadyRegistered ? "info" : isCompleted ? "success" : "error"}
                        label={
                          isAlreadyRegistered
                            ? "기등록 고객 확인"
                            : isCompleted
                              ? "반영 및 고객등록 완료"
                              : "등록 실패"
                        }
                        sx={{ fontWeight: 800 }}
                      />
                    </Stack>
                    <Typography variant="body2">
                      {job.error_code ? `[${job.error_code}] ` : ""}
                      {job.message || (isCompleted ? "처리가 완료되었습니다." : "오류가 발생했습니다.")}
                    </Typography>
                  </Stack>
                </Paper>
              );
            })}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => acknowledgeResultsAndClose("/insurer-registration/history")}>
            고객등록 이력 보기
          </Button>
          <Button variant="contained" onClick={() => acknowledgeResultsAndClose("")}>
            확인 (현재 업무 계속)
          </Button>
        </DialogActions>
      </Dialog>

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
    </>
  );
}
