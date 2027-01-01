/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import SmsOutlinedIcon from "@mui/icons-material/SmsOutlined";
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import InsurerLogoBadge from "./InsurerLogoBadge";

const AIG_CARRIER_OPTIONS = [
  { value: "1", label: "SKT" },
  { value: "2", label: "KT" },
  { value: "3", label: "LG U+" },
  { value: "5", label: "SK알뜰폰" },
  { value: "6", label: "KT알뜰폰" },
  { value: "7", label: "LG알뜰폰" },
];

function remainingSeconds(expiresAtIso, nowMs) {
  if (!expiresAtIso) return 0;
  const target = new Date(expiresAtIso).getTime();
  if (Number.isNaN(target)) return 0;
  return Math.max(0, Math.floor((target - nowMs) / 1000));
}

export default function ActiveOtpBanner({
  jobs,
  directoryByCode = {},
  onSubmitOtp,
  onResendOtp,
  busy = false,
  submittingJobIds = {},
  resendingJobIds = {},
  onOpenModal,
}) {
  const [codes, setCodes] = useState({});
  const [carriers, setCarriers] = useState({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  const waitingJobs = (jobs || [])
    .filter(
      (job) =>
        job.status === "WAITING_OTP" &&
        job.otp_challenge &&
        job.otp_challenge.status === "PENDING"
    )
    .sort((a, b) => {
      const aExp = a?.otp_challenge?.expires_at ? new Date(a.otp_challenge.expires_at).getTime() : Number.MAX_SAFE_INTEGER;
      const bExp = b?.otp_challenge?.expires_at ? new Date(b.otp_challenge.expires_at).getTime() : Number.MAX_SAFE_INTEGER;
      return aExp - bExp;
    });

  useEffect(() => {
    if (waitingJobs.length === 0) return undefined;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waitingJobs.length]);

  if (waitingJobs.length === 0) {
    return null;
  }

  return (
    <Stack spacing={1.5} sx={{ mb: 2.5 }}>
      {waitingJobs.map((job, idx) => {
        const challenge = job.otp_challenge;
        const leftSec = remainingSeconds(challenge.expires_at, nowMs);
        const codeValue = codes[job.job_id] || "";
        const isJobSubmitting = Boolean(busy || submittingJobIds?.[job.job_id]);
        const isJobResending = Boolean(busy || resendingJobIds?.[job.job_id]);
        const resendCount = Number(challenge.resend_count || 0);
        const serverResendPending = Boolean(challenge.resend_requested);
        const lastResentMs = challenge.last_resent_at
          ? new Date(challenge.last_resent_at).getTime()
          : 0;
        const resendWaitSec =
          Number.isFinite(lastResentMs) && lastResentMs > 0
            ? Math.max(0, Math.ceil((lastResentMs + 15000 - nowMs) / 1000))
            : 0;
        const mm = String(Math.floor(leftSec / 60)).padStart(2, "0");
        const ss = String(leftSec % 60).padStart(2, "0");
        const promptText = String(challenge?.prompt || "");
        const isTempPasswordChallenge = promptText.includes("임시 비밀번호");
        const isPasswordChangeChallenge =
          !isTempPasswordChallenge &&
          (promptText.includes("비밀번호 변경") ||
            promptText.includes("통합비밀번호변경") ||
            promptText.includes("신규 비밀번호"));
        const isFourDigitOtp =
          !isPasswordChangeChallenge &&
          !isTempPasswordChallenge &&
          promptText.includes("4자리");
        const isAigPhoneAuthChallenge =
          !isPasswordChangeChallenge &&
          !isTempPasswordChallenge &&
          promptText.includes("주민번호 뒤 7자리") &&
          promptText.includes("통신사");
        const carrierValue = carriers[job.job_id] || "";
        const minInputLen = isAigPhoneAuthChallenge
          ? 7
          : isPasswordChangeChallenge
            ? 8
            : 4;
        const canSubmit = isAigPhoneAuthChallenge
          ? Boolean(carrierValue) && codeValue.replace(/\D/g, "").length === 7
          : codeValue.trim().length >= minInputLen;
        const submitPayload = isAigPhoneAuthChallenge
          ? `${carrierValue}:${codeValue.replace(/\D/g, "")}`
          : codeValue.trim();

        return (
          <Paper
            key={job.job_id}
            elevation={0}
            sx={{
              p: { xs: 1.5, sm: 2 },
              borderRadius: "16px",
              border: "2px solid",
              borderColor: "warning.main",
              bgcolor: "#FFFBEB",
            }}
          >
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={2}
              alignItems={{ xs: "stretch", md: "center" }}
              justifyContent="space-between"
            >
              <Stack direction="row" spacing={1.5} alignItems="flex-start">
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: 2,
                    bgcolor: "warning.main",
                    color: "#fff",
                    display: "grid",
                    placeItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <SmsOutlinedIcon fontSize="small" />
                </Box>
                <Box>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                    {waitingJobs.length > 1 && (
                      <Chip
                        size="small"
                        label={`${idx + 1} / ${waitingJobs.length}`}
                        sx={{ fontWeight: 800, height: 22 }}
                      />
                    )}
                    <InsurerLogoBadge
                      logo={directoryByCode[job.insurer_code]?.logo}
                      code={job.insurer_code}
                      name={job.insurer_name}
                      size="sm"
                    />
                    <Typography variant="subtitle1" fontWeight={800}>
                      실시간 SMS 인증번호 입력 필요
                    </Typography>
                    <Chip size="small" color="warning" label={job.insurer_name} />
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`고객: ${job.customer_name}`}
                    />
                    <Chip
                      size="small"
                      color={leftSec <= 30 ? "error" : "default"}
                      label={`남은 시간 ${mm}:${ss}`}
                    />
                    {onOpenModal && (
                      <Button
                        size="small"
                        variant="text"
                        color="warning"
                        onClick={() => onOpenModal(job.job_id)}
                        sx={{ fontWeight: 700, minHeight: 24, px: 0.75 }}
                      >
                        팝업으로 크게 보기
                      </Button>
                    )}
                  </Stack>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    {challenge.prompt || "설계사 휴대폰으로 수신된 인증번호 6자리를 입력해 주세요."}
                  </Typography>
                </Box>
              </Stack>

              <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ xs: "stretch", sm: "center" }} sx={{ flexShrink: 0, width: { xs: "100%", md: "auto" } }}>
                {isAigPhoneAuthChallenge && (
                  <FormControl size="small" sx={{ minWidth: 120, bgcolor: "#fff" }}>
                    <InputLabel id={`aig-banner-carrier-${job.job_id}`}>통신사</InputLabel>
                    <Select
                      labelId={`aig-banner-carrier-${job.job_id}`}
                      label="통신사"
                      value={carrierValue}
                      disabled={isJobSubmitting || leftSec === 0}
                      onChange={(e) =>
                        setCarriers((prev) => ({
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
                          : isFourDigitOtp
                            ? "인증번호 4자리"
                            : "인증번호 6자리"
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
                          : isFourDigitOtp
                            ? "예: 1234"
                            : "예: 123456"
                  }
                  value={codeValue}
                  disabled={isJobSubmitting || leftSec === 0}
                  inputProps={{
                    inputMode:
                      isPasswordChangeChallenge || isTempPasswordChallenge
                        ? "text"
                        : "numeric",
                    autoComplete: isPasswordChangeChallenge
                      ? "new-password"
                      : isAigPhoneAuthChallenge
                        ? "off"
                        : "one-time-code",
                    maxLength: isAigPhoneAuthChallenge
                      ? 7
                      : isPasswordChangeChallenge
                        ? 64
                        : isTempPasswordChallenge
                          ? 32
                          : undefined,
                  }}
                  onChange={(e) =>
                    setCodes((prev) => ({
                      ...prev,
                      [job.job_id]: isAigPhoneAuthChallenge
                        ? e.target.value.replace(/\D/g, "").slice(0, 7)
                        : e.target.value.replace(/\s+/g, ""),
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && canSubmit && !isJobSubmitting && leftSec > 0) {
                      onSubmitOtp(job.job_id, challenge.challenge_id, submitPayload);
                    }
                  }}
                  sx={{
                    flex: { xs: 1, md: "0 0 auto" },
                    width: {
                      xs: "100%",
                      md: isPasswordChangeChallenge || isTempPasswordChallenge ? 210 : 170,
                    },
                    bgcolor: "#fff",
                  }}
                />
                <Button
                  variant="contained"
                  color="warning"
                  data-disabled-reason={
                    isJobSubmitting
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
                  disabled={isJobSubmitting || !canSubmit || leftSec === 0}
                  onClick={() =>
                    onSubmitOtp(job.job_id, challenge.challenge_id, submitPayload)
                  }
                  sx={{ fontWeight: 700, whiteSpace: "nowrap" }}
                >
                  {isJobSubmitting
                    ? "전송 중..."
                    : isAigPhoneAuthChallenge
                      ? "본인인증 요청"
                      : isPasswordChangeChallenge
                        ? "비밀번호 변경 적용"
                        : isTempPasswordChallenge
                          ? "임시 비밀번호 전송"
                          : "인증번호 전송"}
                </Button>
                {onResendOtp && !isPasswordChangeChallenge && !isAigPhoneAuthChallenge && (
                  <Button
                    variant="outlined"
                    color="warning"
                    data-disabled-reason={leftSec === 0 ? '인증 시간이 만료되었습니다. 인증을 다시 시작해 주세요.' : resendCount >= 5 ? '인증번호 재전송 한도인 5회에 도달했습니다.' : resendWaitSec > 0 ? resendWaitSec + '초 후 다시 요청할 수 있습니다.' : '인증 요청을 처리하고 있습니다.'}
                    disabled={
                      isJobSubmitting ||
                      isJobResending ||
                      serverResendPending ||
                      resendWaitSec > 0 ||
                      resendCount >= 5 ||
                      leftSec === 0
                    }
                    onClick={() => onResendOtp(job.job_id, challenge.challenge_id)}
                    sx={{ fontWeight: 700, whiteSpace: "nowrap", bgcolor: "#fff" }}
                  >
                    {serverResendPending || isJobResending
                      ? "재발송 중..."
                      : resendWaitSec > 0
                        ? `재발송 (${resendWaitSec}s)`
                        : "재발송"}
                  </Button>
                )}
              </Stack>
            </Stack>
            {leftSec === 0 && (
              <Alert severity="error" sx={{ mt: 1.5 }}>
                인증 입력 제한 시간이 만료되었습니다. 작업 상태를 새로고침한 뒤 필요 시 재신청해 주세요.
              </Alert>
            )}
          </Paper>
        );
      })}
    </Stack>
  );
}
