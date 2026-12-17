/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Radio,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import SyncRoundedIcon from "@mui/icons-material/SyncRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import {
  PLANHGA_STATUS_OPTIONS,
  deletePlanHgaCredentials,
  dismissPlanHgaPrompt,
  lookupPlanHgaCustomer,
  planhgaError,
  pullPlanHgaMemos,
  pushPlanHgaMemo,
  savePlanHgaCredentials,
  startPlanHgaAuth,
  suggestPlanHgaStatus,
  verifyPlanHgaAuth,
} from "@/services/planhga-service";

function formatKstExpiry(iso) {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const nowDay = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const targetDay = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dt);
  const timePart = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(dt);
  if (nowDay === targetDay) return `오늘 ${timePart}`;
  const datePart = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "2-digit",
    day: "2-digit",
  }).format(dt);
  return `${datePart} ${timePart}`;
}

export function PlanHgaBetaBadge() {
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        px: "6px",
        py: "1px",
        borderRadius: "6px",
        fontSize: 11,
        fontWeight: 800,
        lineHeight: 1.4,
        letterSpacing: "0.04em",
        bgcolor: "#FEF3C7",
        color: "#92400E",
        border: "1px solid #FDE68A",
        verticalAlign: "middle",
        flexShrink: 0,
      }}
    >
      BETA
    </Box>
  );
}

export function PlanHgaTwoFactorPanel({
  pendingInfo,
  onStartAuth,
  onAuthenticated,
  starting,
  verifying,
  setVerifying,
  error,
  setError,
}) {
  const [code, setCode] = useState("");

  async function handleVerify(e) {
    e?.preventDefault();
    if (!code.trim() || verifying) return;
    setVerifying(true);
    setError("");
    try {
      const res = await verifyPlanHgaAuth(code.trim());
      setCode("");
      onAuthenticated?.(res);
    } catch (err) {
      setError(planhgaError(err));
    } finally {
      setVerifying(false);
    }
  }

  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5, bgcolor: "#F8FAFC" }}>
      <Stack spacing={1.5}>
        <Stack direction="row" alignItems="center" spacing={1}>
          <LockOutlinedIcon color="primary" fontSize="small" />
          <Typography variant="subtitle2" fontWeight={800}>
            PlanHGA 알림톡 2차 인증 필요
          </Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary">
          PlanHGA 로그인 세션이 만료되어 추가 인증이 필요합니다. 카카오톡 알림톡 인증번호를 받아 입력해 주세요. (1회
          인증 후에는 저장된 비밀번호로 세션을 자동 연장·유지합니다.)
        </Typography>
        {!pendingInfo ? (
          <Button
            variant="contained"
            aria-busy={Boolean(starting)} disabled={starting}
            startIcon={starting ? <CircularProgress size={16} color="inherit" /> : null}
            onClick={onStartAuth}
            sx={{ alignSelf: "flex-start" }}
          >
            {starting ? "인증번호 발송 중..." : "알림톡 인증번호 받기"}
          </Button>
        ) : (
          <Box component="form" onSubmit={handleVerify}>
            <Stack spacing={1.25}>
              <Alert severity="info">
                {pendingInfo.masked_phone
                  ? `${pendingInfo.masked_phone} 로 인증번호가 발송되었습니다.`
                  : "카카오톡 알림톡으로 인증번호가 발송되었습니다."}
              </Alert>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                <TextField data-guide-field="code"
                  size="small"
                  fullWidth
                  label="인증번호"
                  placeholder="6자리 숫자 입력"
                  value={code}
                  disabled={verifying}
                  onChange={(e) => setCode(e.target.value)}
                  inputProps={{ maxLength: 12, inputMode: "numeric" }}
                />
                <Button
                  type="submit"
                  variant="contained"
                  aria-busy={Boolean(verifying)} data-disabled-reason="인증번호를 4자리 이상 입력해 주세요." data-focus-field="code"
                  disabled={verifying || code.trim().length < 4}
                  sx={{ flexShrink: 0 }}
                >
                  {verifying ? "확인 중..." : "인증 확인"}
                </Button>
                <Button
                  type="button"
                  variant="outlined"
                  aria-busy={Boolean(starting || verifying)} disabled={starting || verifying}
                  onClick={onStartAuth}
                  sx={{ flexShrink: 0 }}
                >
                  재전송
                </Button>
              </Stack>
            </Stack>
          </Box>
        )}
        {error && <Alert severity="error">{error}</Alert>}
      </Stack>
    </Paper>
  );
}

function PlanHgaCandidateSelector({
  candidates,
  selectedSeq,
  searchInput,
  onSearchInputChange,
  onSearch,
  onSelectSeq,
  searching,
}) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
      <Stack spacing={1.25}>
        <Stack direction="row" spacing={1}>
          <TextField
            size="small"
            fullWidth
            label="PlanHGA 분배DB 검색 (최근 120일)"
            placeholder="고객명, 고객번호 또는 전화번호 뒤자리"
            value={searchInput}
            onChange={(e) => onSearchInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onSearch();
              }
            }}
          />
          <Button variant="outlined" data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={searching} onClick={onSearch} sx={{ flexShrink: 0 }}>
            {searching ? "조회 중..." : "조회"}
          </Button>
        </Stack>
        {!candidates.length ? (
          <Typography variant="caption" color="text.secondary">
            일치하는 분배DB 고객이 없습니다. 검색어를 바꿔 다시 조회해 보세요.
          </Typography>
        ) : (
          <Stack spacing={0.75} sx={{ maxHeight: 190, overflowY: "auto" }}>
            {candidates.map((cand) => {
              const checked = selectedSeq === cand.customer_seq;
              return (
                <Paper
                  key={cand.customer_seq}
                  variant="outlined"
                  onClick={() => onSelectSeq(cand.customer_seq)}
                  sx={{
                    p: 1,
                    borderRadius: 1.5,
                    cursor: "pointer",
                    borderColor: checked ? "primary.main" : "divider",
                    bgcolor: checked ? "#ECFDF5" : "background.paper",
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                  }}
                >
                  <Radio size="small" checked={checked} sx={{ p: 0.25 }} />
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography variant="body2" fontWeight={750} noWrap>
                      {cand.custnm} {cand.birth ? `(${cand.birth})` : ""} · {cand.mobphn}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
                      {[cand.new_db_ymd, cand.business_status_nm, cand.campaign_nm].filter(Boolean).join(" · ")}
                    </Typography>
                  </Box>
                </Paper>
              );
            })}
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}

export function PlanHgaSetupDialog({
  open,
  status,
  onClose,
  onStatusChange,
  showDismissOption = false,
}) {
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [startingAuth, setStartingAuth] = useState(false);
  const [verifyingAuth, setVerifyingAuth] = useState(false);
  const [pendingInfo, setPendingInfo] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setLoginId(status?.login_id || "");
    setPassword("");
    setPendingInfo(null);
    setNotice("");
    setError("");
  }, [open, status?.login_id]);

  const isConnected = Boolean(status?.configured && status?.session_active);
  const isPendingSession = Boolean(status?.configured && !status?.session_active);
  const hasIdChanged = Boolean(status?.configured) && loginId.trim() !== (status?.login_id || "").trim();
  const needsSave = !status?.configured || Boolean(password) || hasIdChanged;
  const sessionExpiresLabel = formatKstExpiry(status?.session_expires_at);

  async function saveAndAuth(runAuthAfter) {
    if (!loginId.trim()) {
      setError("PlanHGA 아이디를 입력해 주세요.");
      return;
    }
    if (!status?.configured && !password) {
      setError("PlanHGA 비밀번호를 입력해 주세요.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const nextStatus = await savePlanHgaCredentials({
        login_id: loginId.trim(),
        password: password || undefined,
      });
      onStatusChange?.(nextStatus);
      setPassword("");
      if (!runAuthAfter) {
        setNotice("계정 정보가 암호화되어 저장되었습니다.");
        return;
      }
      setStartingAuth(true);
      const authRes = await startPlanHgaAuth();
      if (authRes.connection) onStatusChange?.(authRes.connection);
      if (authRes.status === "PENDING_2FA") {
        setPendingInfo(authRes);
      } else {
        setPendingInfo(null);
        setNotice("저장된 계정 정보로 PlanHGA 세션이 자동 연결되었습니다.");
      }
    } catch (err) {
      setError(planhgaError(err));
    } finally {
      setSaving(false);
      setStartingAuth(false);
    }
  }

  async function handleStartAuthOnly() {
    setStartingAuth(true);
    setError("");
    setNotice("");
    try {
      const authRes = await startPlanHgaAuth();
      if (authRes.connection) onStatusChange?.(authRes.connection);
      if (authRes.status === "PENDING_2FA") {
        setPendingInfo(authRes);
      } else {
        setPendingInfo(null);
        setNotice("저장된 계정 정보로 PlanHGA 세션이 자동 연결되었습니다.");
      }
    } catch (err) {
      setError(planhgaError(err));
    } finally {
      setStartingAuth(false);
    }
  }

  async function handleDisconnect() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const nextStatus = await deletePlanHgaCredentials();
      onStatusChange?.(nextStatus);
      setLoginId("");
      setPassword("");
      setPendingInfo(null);
      setNotice("PlanHGA 계정 연동을 해제했습니다.");
    } catch (err) {
      setError(planhgaError(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDismissForever() {
    setSaving(true);
    try {
      const nextStatus = await dismissPlanHgaPrompt();
      onStatusChange?.(nextStatus);
      onClose?.();
    } catch (err) {
      setError(planhgaError(err));
    } finally {
      setSaving(false);
    }
  }

  const primaryButtonLabel = saving || startingAuth
    ? "요청 중..."
    : needsSave
      ? "저장 후 연결"
      : isConnected
        ? "세션 수동 갱신"
        : "자동 연결 · 알림톡 인증";

  return (
    <Dialog open={open} onClose={saving || verifyingAuth ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography component="span" variant="h6" fontWeight={850}>
            현대홈쇼핑 PlanHGA 연동 설정
          </Typography>
          <PlanHgaBetaBadge />
        </Stack>
        <IconButton size="small" aria-label="닫기" onClick={onClose} data-disabled-reason="저장 중입니다. 저장이 끝난 후 다시 시도해 주세요." disabled={saving || verifyingAuth}>
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {isConnected ? (
            <Alert severity="success">
              PlanHGA 계정(<strong>{status.login_id}</strong>)이 이미 연동되어 있습니다
              {sessionExpiresLabel ? ` (세션 자동 유지 중 · 다음 갱신 ${sessionExpiresLabel})` : " (세션 자동 유지 중)"}.{" "}
              비밀번호를 다시 입력하지 않아도 상담 이력 불러오기·동기화를 바로 이용할 수 있습니다. 계정을 변경하거나
              세션을 수동 갱신할 때만 아래에서 진행해 주세요.
            </Alert>
          ) : isPendingSession ? (
            <Alert severity="warning">
              PlanHGA 계정(<strong>{status.login_id}</strong>)이 저장되어 있습니다. 아래{" "}
              <strong>자동 연결 · 알림톡 인증</strong>을 누르면 먼저 저장된 비밀번호로 자동 로그인을 시도하며, PlanHGA가
              2차 인증을 요구할 때만 알림톡 인증번호를 입력하면 됩니다.
            </Alert>
          ) : (
            <Alert severity="info">
              PlanHGA 아이디·비밀번호는 서버에 암호화되어 저장되며, 분배DB 조회 및 상담 이력 동기화에 사용됩니다.
              최초 1회 알림톡 인증 후에는 저장된 비밀번호로 세션을 자동 연장·유지합니다.
            </Alert>
          )}
          <TextField
            size="small"
            fullWidth
            label="PlanHGA 아이디"
            placeholder="예: 22503007"
            value={loginId}
            disabled={saving || startingAuth || verifyingAuth}
            onChange={(e) => setLoginId(e.target.value)}
          />
          <TextField
            size="small"
            fullWidth
            type="password"
            label={status?.configured ? "PlanHGA 비밀번호 (변경 시에만 입력)" : "PlanHGA 비밀번호"}
            placeholder={status?.configured ? "이미 저장됨 · 변경 시에만 입력" : "비밀번호 입력"}
            value={password}
            disabled={saving || startingAuth || verifyingAuth}
            onChange={(e) => setPassword(e.target.value)}
          />
          {pendingInfo && (
            <PlanHgaTwoFactorPanel
              pendingInfo={pendingInfo}
              onStartAuth={handleStartAuthOnly}
              onAuthenticated={(res) => {
                if (res.connection) onStatusChange?.(res.connection);
                setPendingInfo(null);
                setNotice("알림톡 인증 및 PlanHGA 연동이 완료되었습니다.");
              }}
              starting={startingAuth}
              verifying={verifyingAuth}
              setVerifying={setVerifyingAuth}
              error={error}
              setError={setError}
            />
          )}
          {notice && <Alert severity="success">{notice}</Alert>}
          {!pendingInfo && error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}>
        <Box>
          {status?.configured ? (
            <Button
              size="small"
              color="error"
              data-disabled-reason="저장 중입니다. 저장이 끝난 후 다시 시도해 주세요." disabled={saving || startingAuth || verifyingAuth}
              onClick={handleDisconnect}
            >
              연동 해제
            </Button>
          ) : showDismissOption ? (
            <Button size="small" color="inherit" aria-busy={saving} disabled={saving} onClick={handleDismissForever}>
              다시 보지 않기
            </Button>
          ) : null}
        </Box>
        <Stack direction="row" spacing={1} flexWrap="wrap">
          <Button onClick={onClose} data-disabled-reason="저장 중입니다. 저장이 끝난 후 다시 시도해 주세요." disabled={saving || verifyingAuth}>
            {notice || isConnected ? "닫기" : "나중에"}
          </Button>
          {needsSave && (
            <Button variant="outlined" data-disabled-reason="저장 중입니다. 저장이 끝난 후 다시 시도해 주세요." disabled={saving || startingAuth || verifyingAuth} onClick={() => saveAndAuth(false)}>
              저장만 하기
            </Button>
          )}
          <Button
            variant="contained"
            data-disabled-reason="저장 중입니다. 저장이 끝난 후 다시 시도해 주세요." disabled={saving || startingAuth || verifyingAuth}
            startIcon={saving || startingAuth ? <CircularProgress size={16} color="inherit" /> : <SyncRoundedIcon />}
            onClick={() => (needsSave ? saveAndAuth(true) : handleStartAuthOnly())}
          >
            {primaryButtonLabel}
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}

export function PlanHgaPushDialog({
  open,
  customerId,
  customerName,
  consultation,
  onClose,
  onSynced,
  onStatusChange,
  onOpenSetup,
}) {
  const [loading, setLoading] = useState(false);
  const [needs2fa, setNeeds2fa] = useState(false);
  const [notConfigured, setNotConfigured] = useState(false);
  const [pendingInfo, setPendingInfo] = useState(null);
  const [startingAuth, setStartingAuth] = useState(false);
  const [verifyingAuth, setVerifyingAuth] = useState(false);
  const [candidates, setCandidates] = useState([]);
  const [selectedSeq, setSelectedSeq] = useState("");
  const [detail, setDetail] = useState(null);
  const [searchInput, setSearchInput] = useState("");
  const [businessStatus, setBusinessStatus] = useState("50");
  const [memo, setMemo] = useState("");
  const [pushing, setPushing] = useState(false);
  const [error, setError] = useState("");

  const runLookup = useCallback(async (opts = {}) => {
    if (!customerId) return;
    setLoading(true);
    setError("");
    try {
      const res = await lookupPlanHgaCustomer(customerId, opts);
      setNeeds2fa(false);
      setNotConfigured(false);
      setCandidates(res.candidates || []);
      if (res.search_query && !opts.query && !opts.customer_seq) {
        setSearchInput(res.search_query);
      }
      setDetail(res.detail || null);
      setSelectedSeq(res.detail?.customer_seq || res.linked_customer_seq || res.candidates?.[0]?.customer_seq || "");
    } catch (err) {
      const code = err?.response?.data?.detail;
      if (code === "planhga_session_expired") {
        setNeeds2fa(true);
      } else if (code === "planhga_not_configured") {
        setNotConfigured(true);
      } else {
        setError(planhgaError(err));
      }
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    if (!open || !customerId) return;
    setMemo((consultation?.content || "").trim());
    setBusinessStatus(consultation?.status_code || suggestPlanHgaStatus(consultation?.method, consultation?.result));
    setPendingInfo(null);
    setNeeds2fa(false);
    setNotConfigured(false);
    setCandidates([]);
    setDetail(null);
    setSelectedSeq("");
    setSearchInput("");
    setError("");
    void runLookup();
  }, [open, customerId, consultation?.id, consultation?.content, consultation?.method, consultation?.result, consultation?.status_code, runLookup]);

  async function handleStartAuth() {
    setStartingAuth(true);
    setError("");
    try {
      const res = await startPlanHgaAuth();
      if (res.connection) onStatusChange?.(res.connection);
      if (res.status === "PENDING_2FA") {
        setPendingInfo(res);
      } else {
        setPendingInfo(null);
        setNeeds2fa(false);
        await runLookup();
      }
    } catch (err) {
      setError(planhgaError(err));
    } finally {
      setStartingAuth(false);
    }
  }

  async function handlePush() {
    if (!selectedSeq || memo.trim().length < 5 || pushing) return;
    setPushing(true);
    setError("");
    try {
      const res = await pushPlanHgaMemo(customerId, {
        customer_seq: selectedSeq,
        business_status: businessStatus,
        memo: memo.trim(),
        consultation_id: consultation?.id || undefined,
      });
      onSynced?.(res);
      onClose?.();
    } catch (err) {
      if (err?.response?.data?.detail === "planhga_session_expired") {
        setNeeds2fa(true);
        setPendingInfo(null);
      } else {
        setError(planhgaError(err));
      }
    } finally {
      setPushing(false);
    }
  }

  return (
    <Dialog open={open} onClose={pushing || verifyingAuth ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography component="span" variant="h6" fontWeight={850}>
            PlanHGA 상담 이력 동기화 ({customerName || "고객"})
          </Typography>
          <PlanHgaBetaBadge />
        </Stack>
        <IconButton size="small" aria-label="닫기" onClick={onClose} aria-busy={Boolean(pushing || verifyingAuth)} disabled={pushing || verifyingAuth}>
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {notConfigured ? (
            <Alert severity="info" action={onOpenSetup ? <Button size="small" onClick={() => { onClose?.(); onOpenSetup(); }}>설정하기</Button> : null}>
              PlanHGA 계정이 설정되어 있지 않습니다. 아이디와 비밀번호를 먼저 등록해 주세요.
            </Alert>
          ) : needs2fa ? (
            <PlanHgaTwoFactorPanel
              pendingInfo={pendingInfo}
              onStartAuth={handleStartAuth}
              onAuthenticated={(res) => {
                if (res.connection) onStatusChange?.(res.connection);
                setPendingInfo(null);
                setNeeds2fa(false);
                void runLookup();
              }}
              starting={startingAuth}
              verifying={verifyingAuth}
              setVerifying={setVerifyingAuth}
              error={error}
              setError={setError}
            />
          ) : loading && !detail && !candidates.length ? (
            <Stack alignItems="center" py={3} spacing={1}>
              <CircularProgress size={28} />
              <Typography variant="body2" color="text.secondary">
                PlanHGA 분배DB에서 고객을 찾는 중입니다...
              </Typography>
            </Stack>
          ) : (
            <>
              <PlanHgaCandidateSelector
                candidates={candidates}
                selectedSeq={selectedSeq}
                searchInput={searchInput}
                onSearchInputChange={setSearchInput}
                onSearch={() => runLookup({ query: searchInput })}
                onSelectSeq={(seq) => {
                  setSelectedSeq(seq);
                  void runLookup({ customer_seq: seq });
                }}
                searching={loading}
              />
              {detail && (
                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: "#F0FDF4", borderColor: "rgba(3,199,90,0.35)" }}>
                  <Typography variant="subtitle2" fontWeight={800} color="#006E43">
                    연결 대상: {detail.custnm} ({detail.birth || "생년월일 미상"} · {detail.mobphn})
                  </Typography>
                  {detail.memos?.length > 0 && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                      PlanHGA 최근 메모: [{detail.memos[0].business_status_nm}] {detail.memos[0].memo} ({detail.memos[0].in_dtm})
                    </Typography>
                  )}
                </Paper>
              )}
              <TextField
                select
                size="small"
                fullWidth
                label="PlanHGA 상담 상태 카테고리"
                value={businessStatus}
                disabled={pushing}
                onChange={(e) => setBusinessStatus(e.target.value)}
              >
                {PLANHGA_STATUS_OPTIONS.map((opt) => (
                  <MenuItem key={opt.code} value={opt.code}>
                    {opt.label}
                  </MenuItem>
                ))}
              </TextField>
              <TextField data-guide-field="memo"
                multiline
                minRows={3}
                fullWidth
                label="전송할 상담 메모 (5자 이상)"
                value={memo}
                disabled={pushing}
                onChange={(e) => setMemo(e.target.value)}
                error={memo.trim().length > 0 && memo.trim().length < 5}
                helperText={memo.trim().length < 5 ? "PlanHGA 정책상 최소 5자 이상 입력해야 합니다." : `${memo.trim().length}자`}
              />
            </>
          )}
          {!needs2fa && error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
        <Button onClick={onClose} aria-busy={Boolean(pushing || verifyingAuth)} disabled={pushing || verifyingAuth}>
          건너뛰기
        </Button>
        {!needs2fa && !notConfigured && (
          <Button
            variant="contained"
            aria-busy={Boolean(pushing || loading)} data-disabled-reason={!selectedSeq ? '대상을 먼저 선택해 주세요.' : '메모를 5자 이상 입력해 주세요.'} data-focus-field={!selectedSeq?null:'memo'}
            disabled={pushing || loading || !selectedSeq || memo.trim().length < 5}
            startIcon={pushing ? <CircularProgress size={16} color="inherit" /> : <SyncRoundedIcon />}
            onClick={handlePush}
          >
            {pushing ? "동기화 중..." : "확인 · PlanHGA에 올리기"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

export function PlanHgaPullDialog({
  open,
  customerId,
  customerName,
  onClose,
  onImported,
  onStatusChange,
  onOpenSetup,
}) {
  const [loading, setLoading] = useState(false);
  const [needs2fa, setNeeds2fa] = useState(false);
  const [notConfigured, setNotConfigured] = useState(false);
  const [pendingInfo, setPendingInfo] = useState(null);
  const [startingAuth, setStartingAuth] = useState(false);
  const [verifyingAuth, setVerifyingAuth] = useState(false);
  const [candidates, setCandidates] = useState([]);
  const [selectedSeq, setSelectedSeq] = useState("");
  const [detail, setDetail] = useState(null);
  const [searchInput, setSearchInput] = useState("");
  const [selectedHashes, setSelectedHashes] = useState([]);
  const [includePermissionMemo, setIncludePermissionMemo] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");

  const runLookup = useCallback(async (opts = {}) => {
    if (!customerId) return;
    setLoading(true);
    setError("");
    try {
      const res = await lookupPlanHgaCustomer(customerId, opts);
      setNeeds2fa(false);
      setNotConfigured(false);
      setCandidates(res.candidates || []);
      if (res.search_query && !opts.query && !opts.customer_seq) {
        setSearchInput(res.search_query);
      }
      setDetail(res.detail || null);
      setSelectedSeq(res.detail?.customer_seq || res.linked_customer_seq || res.candidates?.[0]?.customer_seq || "");
      const unimportedHashes = (res.detail?.memos || [])
        .filter((m) => !m.already_imported)
        .map((m) => m.memo_hash);
      setSelectedHashes(unimportedHashes);
      setIncludePermissionMemo(false);
    } catch (err) {
      const code = err?.response?.data?.detail;
      if (code === "planhga_session_expired") {
        setNeeds2fa(true);
      } else if (code === "planhga_not_configured") {
        setNotConfigured(true);
      } else {
        setError(planhgaError(err));
      }
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    if (!open || !customerId) return;
    setPendingInfo(null);
    setNeeds2fa(false);
    setNotConfigured(false);
    setCandidates([]);
    setDetail(null);
    setSelectedSeq("");
    setSearchInput("");
    setSelectedHashes([]);
    setIncludePermissionMemo(false);
    setError("");
    void runLookup();
  }, [open, customerId, runLookup]);

  async function handleStartAuth() {
    setStartingAuth(true);
    setError("");
    try {
      const res = await startPlanHgaAuth();
      if (res.connection) onStatusChange?.(res.connection);
      if (res.status === "PENDING_2FA") {
        setPendingInfo(res);
      } else {
        setPendingInfo(null);
        setNeeds2fa(false);
        await runLookup();
      }
    } catch (err) {
      setError(planhgaError(err));
    } finally {
      setStartingAuth(false);
    }
  }

  function toggleHash(hash) {
    setSelectedHashes((current) =>
      current.includes(hash) ? current.filter((h) => h !== hash) : [...current, hash],
    );
  }

  async function handleImport() {
    if (!selectedSeq || importing) return;
    setImporting(true);
    setError("");
    try {
      const hashes = [...selectedHashes];
      if (includePermissionMemo && detail?.permission_memo_hash) {
        hashes.push(detail.permission_memo_hash);
      }
      const res = await pullPlanHgaMemos(customerId, {
        customer_seq: selectedSeq,
        include_permission_memo: includePermissionMemo,
        selected_hashes: hashes,
      });
      onImported?.(res);
      onClose?.();
    } catch (err) {
      if (err?.response?.data?.detail === "planhga_session_expired") {
        setNeeds2fa(true);
        setPendingInfo(null);
      } else {
        setError(planhgaError(err));
      }
    } finally {
      setImporting(false);
    }
  }

  const totalSelectedCount = selectedHashes.length + (includePermissionMemo && detail?.permission_memo && !detail?.permission_memo_already_imported ? 1 : 0);

  return (
    <Dialog open={open} onClose={importing || verifyingAuth ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography component="span" variant="h6" fontWeight={850}>
            PlanHGA 과거 상담 이력 불러오기 ({customerName || "고객"})
          </Typography>
          <PlanHgaBetaBadge />
        </Stack>
        <IconButton size="small" aria-label="닫기" onClick={onClose} data-disabled-reason="가져오기가 진행 중입니다. 완료 후 다시 시도해 주세요." disabled={importing || verifyingAuth}>
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {notConfigured ? (
            <Alert severity="info" action={onOpenSetup ? <Button size="small" onClick={() => { onClose?.(); onOpenSetup(); }}>설정하기</Button> : null}>
              PlanHGA 계정이 설정되어 있지 않습니다. 아이디와 비밀번호를 먼저 등록해 주세요.
            </Alert>
          ) : needs2fa ? (
            <PlanHgaTwoFactorPanel
              pendingInfo={pendingInfo}
              onStartAuth={handleStartAuth}
              onAuthenticated={(res) => {
                if (res.connection) onStatusChange?.(res.connection);
                setPendingInfo(null);
                setNeeds2fa(false);
                void runLookup();
              }}
              starting={startingAuth}
              verifying={verifyingAuth}
              setVerifying={setVerifyingAuth}
              error={error}
              setError={setError}
            />
          ) : loading && !detail && !candidates.length ? (
            <Stack alignItems="center" py={3} spacing={1}>
              <CircularProgress size={28} />
              <Typography variant="body2" color="text.secondary">
                PlanHGA 분배DB에서 상담 이력을 조회하는 중입니다...
              </Typography>
            </Stack>
          ) : (
            <>
              <PlanHgaCandidateSelector
                candidates={candidates}
                selectedSeq={selectedSeq}
                searchInput={searchInput}
                onSearchInputChange={setSearchInput}
                onSearch={() => runLookup({ query: searchInput })}
                onSelectSeq={(seq) => {
                  setSelectedSeq(seq);
                  void runLookup({ customer_seq: seq });
                }}
                searching={loading}
              />
              {detail && (
                <Stack spacing={1.25}>
                  <Typography variant="subtitle2" fontWeight={800}>
                    조회된 상담 메모 ({detail.memos?.length || 0}건)
                  </Typography>
                  {!detail.memos?.length ? (
                    <Alert severity="info">PlanHGA에 등록된 담당자 상담 이력이 없습니다.</Alert>
                  ) : (
                    <Stack spacing={0.75} sx={{ maxHeight: 240, overflowY: "auto" }}>
                      {detail.memos.map((m) => {
                        const checked = selectedHashes.includes(m.memo_hash);
                        return (
                          <Paper
                            key={m.memo_hash}
                            variant="outlined"
                            sx={{
                              p: 1.1,
                              borderRadius: 1.5,
                              bgcolor: m.already_imported ? "#F8FAFC" : "background.paper",
                              opacity: m.already_imported ? 0.72 : 1,
                            }}
                          >
                            <Stack direction="row" alignItems="flex-start" spacing={1}>
                              <Checkbox
                                size="small"
                                checked={m.already_imported ? true : checked}
                                disabled={m.already_imported || importing}
                                onChange={() => toggleHash(m.memo_hash)}
                                sx={{ p: 0.25, mt: 0.1 }}
                              />
                              <Box sx={{ minWidth: 0, flex: 1 }}>
                                <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
                                  <Chip size="small" label={m.business_status_nm} color="primary" variant="outlined" />
                                  <Typography variant="caption" color="text.secondary">
                                    {[m.emp_nm, m.in_dtm].filter(Boolean).join(" · ")}
                                  </Typography>
                                  {m.already_imported && (
                                    <Chip
                                      size="small"
                                      icon={<CheckCircleOutlineRoundedIcon />}
                                      label="이미 반영됨"
                                      color="success"
                                      variant="outlined"
                                    />
                                  )}
                                </Stack>
                                <Typography variant="body2" sx={{ mt: 0.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                                  {m.memo}
                                </Typography>
                              </Box>
                            </Stack>
                          </Paper>
                        );
                      })}
                    </Stack>
                  )}
                  {detail.permission_memo && (
                    <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 1.5, bgcolor: "#F8FAFC" }}>
                      <FormControlLabel
                        control={
                          <Checkbox
                            size="small"
                            checked={detail.permission_memo_already_imported || includePermissionMemo}
                            disabled={detail.permission_memo_already_imported || importing}
                            onChange={(e) => setIncludePermissionMemo(e.target.checked)}
                          />
                        }
                        label={
                          <Typography variant="body2" fontWeight={700}>
                            퍼미션 상담원 메모 함께 가져오기
                            {detail.permission_memo_already_imported ? " (이미 반영됨)" : ""}
                          </Typography>
                        }
                      />
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block", whiteSpace: "pre-wrap", pl: 3.5 }}>
                        {detail.permission_memo}
                      </Typography>
                    </Paper>
                  )}
                </Stack>
              )}
            </>
          )}
          {!needs2fa && error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
        <Button onClick={onClose} data-disabled-reason="가져오기가 진행 중입니다. 완료 후 다시 시도해 주세요." disabled={importing || verifyingAuth}>
          닫기
        </Button>
        {!needs2fa && !notConfigured && detail && (
          <Button
            variant="contained"
            aria-busy={Boolean(importing || loading)} data-disabled-reason="처리할 항목을 한 개 이상 선택해 주세요."
            disabled={importing || loading || totalSelectedCount === 0}
            startIcon={importing ? <CircularProgress size={16} color="inherit" /> : <DownloadRoundedIcon />}
            onClick={handleImport}
          >
            {importing ? "가져오는 중..." : `선택 이력 보조개로 가져오기 (${totalSelectedCount}건)`}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
