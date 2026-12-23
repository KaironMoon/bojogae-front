/* eslint-disable react/prop-types */
import { useCallback, useEffect, useRef, useState } from "react";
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
  Divider,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import PersonAddAltRoundedIcon from "@mui/icons-material/PersonAddAltRounded";
import SyncRoundedIcon from "@mui/icons-material/SyncRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import {
  KONE_CALENDAR_CATEGORIES,
  KONE_CALENDAR_DURATIONS,
  KONE_CALENDAR_REPEAT_RULES,
  KONE_CALENDAR_VISIBILITIES,
  KONE_DB_SOURCE_OPTIONS,
  KONE_SEX_OPTIONS,
  KONE_STATUS_OPTIONS,
  addMinutesToHhmm,
  createKoneCalendarEvent,
  deleteKoneCredentials,
  diffHhmmMinutes,
  koneError,
  prepareKoneCustomer,
  registerKoneCustomer,
  saveKoneCredentials,
} from "@/services/kone-service";
import { formatPhone } from "./crm-utils";

function formatKstDate(value) {
  if (!value) return "";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return String(value);
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dt);
}

const MATCH_REASON_LABELS = {
  linked: "이미 보조개와 연동된 고객입니다.",
  phone_and_identity: "동일한 연락처와 이름/생년월일을 가진 고객이 K-one에 이미 있습니다.",
  name_and_birth: "동일한 이름과 생년월일을 가진 고객이 K-one에 이미 있습니다.",
};

function missingChip(show) {
  if (!show) return null;
  return (
    <Chip
      size="small"
      label="입력 확인"
      sx={{
        height: 18,
        fontSize: 10,
        fontWeight: 700,
        bgcolor: "#FEF3C7",
        color: "#92400E",
        ml: 0.5,
      }}
    />
  );
}

export function KoneSetupDialog({ open, status, onClose, onStatusChange, onConnected }) {
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setLoginId(status?.login_id || "");
    setPassword("");
    setNotice("");
    setError("");
  }, [open, status?.login_id]);

  const isConnected = Boolean(status?.configured && status?.session_active);

  async function handleSave(e) {
    e?.preventDefault();
    if (!loginId.trim()) {
      setError("K-one 사번을 입력해 주세요.");
      return;
    }
    if (!status?.configured && !password) {
      setError("K-one 비밀번호를 입력해 주세요.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const next = await saveKoneCredentials({
        login_id: loginId.trim(),
        password: password || undefined,
        verify: true,
      });
      onStatusChange?.(next);
      setPassword("");
      setNotice("K-one 계정 확인 및 연동이 완료되었습니다.");
      onConnected?.(next);
    } catch (err) {
      setError(koneError(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDisconnect() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const next = await deleteKoneCredentials();
      onStatusChange?.(next);
      setLoginId("");
      setPassword("");
      setNotice("K-one 계정 연동을 해제했습니다.");
    } catch (err) {
      setError(koneError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <Typography component="span" variant="h6" fontWeight={850}>
          K-one 계정 연동 설정
        </Typography>
        <IconButton size="small" aria-label="닫기" onClick={onClose} disabled={saving}>
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>
      <Box component="form" onSubmit={handleSave}>
        <DialogContent dividers>
          <Stack spacing={2}>
            {isConnected ? (
              <Alert severity="success">
                K-one 계정(<strong>{status.login_id}</strong>)이 연동되어 있습니다. 사번·비밀번호 변경 시에만 아래에
                다시 입력해 주세요.
              </Alert>
            ) : (
              <Alert severity="info">
                현대홈쇼핑 강대한사업단 전용 K-one(<code>k-one.hyundai-planh.co.kr</code>) 사번·비밀번호는 서버에
                암호화되어 저장되며, 고객 중복 확인 및 원클릭 등록에만 사용됩니다.
              </Alert>
            )}
            <TextField
              size="small"
              fullWidth
              label="K-one 사번"
              placeholder="예: 22503007"
              value={loginId}
              disabled={saving}
              onChange={(e) => setLoginId(e.target.value)}
              inputProps={{ autoComplete: "username" }}
            />
            <TextField
              size="small"
              fullWidth
              type="password"
              label={status?.configured ? "K-one 비밀번호 (변경 시에만 입력)" : "K-one 비밀번호"}
              placeholder={status?.configured ? "이미 저장됨 · 변경 시에만 입력" : "비밀번호 입력"}
              value={password}
              disabled={saving}
              onChange={(e) => setPassword(e.target.value)}
              inputProps={{ autoComplete: "current-password" }}
            />
            {notice && <Alert severity="success">{notice}</Alert>}
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2, justifyContent: "space-between" }}>
          <Box>
            {status?.configured && (
              <Button size="small" color="error" disabled={saving} onClick={handleDisconnect}>
                연동 해제
              </Button>
            )}
          </Box>
          <Stack direction="row" spacing={1}>
            <Button onClick={onClose} disabled={saving}>
              닫기
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={saving}
              startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SyncRoundedIcon />}
            >
              {saving ? "로그인 확인 중..." : status?.configured ? "다시 연결" : "연동하기"}
            </Button>
          </Stack>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

const EMPTY_FORM = {
  name: "",
  phone: "",
  sex: "",
  address: "",
  rrn_front: "",
  rrn_back: "",
  job: "",
  memo: "",
  status: "",
  db_source: "",
  broadcast_name: "",
  consent_personal: false,
  consent_rrn: false,
};

export function KoneCustomerRegisterDialog({
  open,
  customer,
  status = null,
  onClose,
  onRegistered,
  onStatusChange,
}) {
  const customerId = customer?.id;
  const [loading, setLoading] = useState(false);
  const [notConfigured, setNotConfigured] = useState(false);
  const [alreadyRegistered, setAlreadyRegistered] = useState(false);
  const [matchReason, setMatchReason] = useState(null);
  const [matchedCustomer, setMatchedCustomer] = useState(null);
  const [possibleMatches, setPossibleMatches] = useState([]);
  const [missingFields, setMissingFields] = useState([]);
  const [introducerOptions, setIntroducerOptions] = useState([]);
  const [statusOptions, setStatusOptions] = useState(KONE_STATUS_OPTIONS);
  const [dbSourceOptions, setDbSourceOptions] = useState(KONE_DB_SOURCE_OPTIONS);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [setupOpen, setSetupOpen] = useState(false);
  const onRegisteredRef = useRef(onRegistered);
  const customerLinkedRef = useRef(Boolean(customer?.kone_linked));
  const prepareSeqRef = useRef(0);

  useEffect(() => {
    onRegisteredRef.current = onRegistered;
  }, [onRegistered]);

  useEffect(() => {
    customerLinkedRef.current = Boolean(customer?.kone_linked);
  }, [customer?.kone_linked]);

  const runPrepare = useCallback(async () => {
    if (!customerId) return;
    const seq = ++prepareSeqRef.current;
    setLoading(true);
    setError("");
    setNotConfigured(false);
    try {
      const res = await prepareKoneCustomer(customerId);
      if (seq !== prepareSeqRef.current) return;
      setAlreadyRegistered(Boolean(res.already_registered));
      setMatchReason(res.match_reason || null);
      setMatchedCustomer(res.matched_customer || null);
      setPossibleMatches(Array.isArray(res.possible_matches) ? res.possible_matches : []);
      setMissingFields(Array.isArray(res.missing_fields) ? res.missing_fields : []);
      setIntroducerOptions(Array.isArray(res.introducer_options) ? res.introducer_options : []);
      if (Array.isArray(res.status_options) && res.status_options.length) {
        setStatusOptions(res.status_options);
      }
      if (Array.isArray(res.db_source_options) && res.db_source_options.length) {
        setDbSourceOptions(res.db_source_options);
      }
      setForm({ ...EMPTY_FORM, ...(res.draft || {}) });
      if (res.already_registered && !customerLinkedRef.current) {
        customerLinkedRef.current = true;
        onRegisteredRef.current?.({
          already_registered: true,
          kone_customer_id: res.matched_customer?.id || null,
          matched_customer: res.matched_customer || null,
          silent: true,
        });
      }
    } catch (err) {
      if (seq !== prepareSeqRef.current) return;
      const code = err?.response?.data?.detail;
      if (code === "kone_not_configured") {
        setNotConfigured(true);
      } else {
        setError(koneError(err));
      }
    } finally {
      if (seq === prepareSeqRef.current) {
        setLoading(false);
      }
    }
  }, [customerId]);

  useEffect(() => {
    if (!open || !customerId) return undefined;
    setAlreadyRegistered(false);
    setMatchReason(null);
    setMatchedCustomer(null);
    setPossibleMatches([]);
    setMissingFields([]);
    setForm(EMPTY_FORM);
    setError("");
    void runPrepare();
    return () => {
      prepareSeqRef.current += 1;
    };
  }, [open, customerId, runPrepare]);

  const missingSet = new Set(missingFields);
  const setField = (key, value) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "db_source" && value !== prev.db_source) {
        next.broadcast_name = "";
      }
      return next;
    });
  };

  async function handleSubmit() {
    setError("");
    if (!form.name.trim()) {
      setError("고객 이름을 입력해 주세요.");
      return;
    }
    if (!form.consent_personal) {
      setError("개인정보 수집·이용 동의에 체크해 주세요.");
      return;
    }
    const rrnFront = form.rrn_front.replace(/\D/g, "");
    const rrnBack = form.rrn_back.replace(/\D/g, "");
    if (rrnFront && rrnFront.length !== 6) {
      setError("주민번호 앞자리는 숫자 6자리로 입력해 주세요.");
      return;
    }
    if (rrnFront && !form.consent_rrn) {
      setError("주민번호 저장 시 고유식별정보 동의에 체크해 주세요.");
      return;
    }
    if (rrnBack && rrnBack.length !== 7) {
      setError("주민번호 뒷자리는 비워두거나 7자리를 모두 입력해 주세요.");
      return;
    }
    if (rrnBack && !rrnFront) {
      setError("주민번호 뒷자리를 입력하려면 앞자리 6자리를 먼저 입력해 주세요.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await registerKoneCustomer(customerId, {
        name: form.name.trim(),
        phone: form.phone.replace(/\D/g, ""),
        sex: form.sex,
        address: form.address.trim(),
        rrn_front: rrnFront,
        rrn_back: rrnBack,
        job: form.job.trim(),
        memo: form.memo.trim(),
        status: form.status,
        db_source: form.db_source,
        broadcast_name: form.db_source === "방송" || form.db_source === "소개" ? form.broadcast_name.trim() : "",
        consent_personal: Boolean(form.consent_personal),
        consent_rrn: Boolean(form.consent_rrn),
      });
      if (res?.already_registered) {
        setAlreadyRegistered(true);
        setMatchReason(res.match_reason || "phone_and_identity");
        setMatchedCustomer(res.matched_customer || null);
        onRegistered?.(res);
        return;
      }
      onRegistered?.(res);
      onClose?.();
    } catch (err) {
      if (err?.response?.data?.detail === "kone_not_configured") {
        setNotConfigured(true);
      } else {
        setError(koneError(err));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Dialog open={open} onClose={submitting ? undefined : onClose} fullWidth maxWidth="sm">
        <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <PersonAddAltRoundedIcon color="primary" fontSize="small" />
            <Typography component="span" variant="h6" fontWeight={850}>
              K-one 고객등록 ({customer?.name || "고객"})
            </Typography>
          </Stack>
          <IconButton size="small" aria-label="닫기" onClick={onClose} disabled={submitting}>
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            {loading ? (
              <Stack alignItems="center" py={4} spacing={1.25}>
                <CircularProgress size={28} />
                <Typography variant="body2" color="text.secondary">
                  K-one에 이미 등록된 고객인지 확인하고 있습니다...
                </Typography>
              </Stack>
            ) : notConfigured ? (
              <Alert
                severity="info"
                action={
                  <Button
                    size="small"
                    variant="contained"
                    onClick={() => setSetupOpen(true)}
                  >
                    K-one 계정 연동하기
                  </Button>
                }
              >
                K-one 계정이 아직 연동되어 있지 않습니다. 사번과 비밀번호를 한 번 연동하면 이후에는 버튼 한 번으로
                중복 확인 후 고객등록할 수 있습니다.
              </Alert>
            ) : alreadyRegistered ? (
              <Stack spacing={1.5}>
                <Alert severity="success" icon={<CheckCircleOutlineRoundedIcon />}>
                  <strong>이미 K-one에 등록된 고객입니다. 중복 등록하지 않습니다.</strong>
                  {matchReason && MATCH_REASON_LABELS[matchReason] ? (
                    <Typography variant="caption" sx={{ display: "block", mt: 0.5 }}>
                      {MATCH_REASON_LABELS[matchReason]}
                    </Typography>
                  ) : null}
                </Alert>
                {matchedCustomer && (
                  <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, bgcolor: "#F8FAFC" }}>
                    <Stack spacing={0.75}>
                      <Typography variant="subtitle2" fontWeight={800}>
                        {matchedCustomer.name}
                        {matchedCustomer.phone ? ` · ${formatPhone(matchedCustomer.phone)}` : ""}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        생년월일/주민번호: {matchedCustomer.rrn_masked || matchedCustomer.birth || "미등록"}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        상태: {matchedCustomer.status || "미지정"} · DB출처:{" "}
                        {matchedCustomer.db_source
                          ? matchedCustomer.db_source === "방송" && matchedCustomer.broadcast_name
                            ? `방송DB (${matchedCustomer.broadcast_name})`
                            : `${matchedCustomer.db_source}DB`
                          : "미지정"}
                      </Typography>
                      {matchedCustomer.created_at && (
                        <Typography variant="caption" color="text.secondary">
                          K-one 등록일: {formatKstDate(matchedCustomer.created_at)}
                        </Typography>
                      )}
                    </Stack>
                  </Paper>
                )}
              </Stack>
            ) : (
              <>
                {possibleMatches.length > 0 && (
                  <Alert severity="warning" icon={<WarningAmberRoundedIcon />}>
                    동일한 연락처로 등록된 K-one 고객({possibleMatches.map((m) => m.name).join(", ")})이 있습니다.
                    가족 등 다른 고객인 경우 그대로 등록할 수 있습니다.
                  </Alert>
                )}

                <Box>
                  <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25 }}>
                    K-one 추가 입력 · 확인 항목
                  </Typography>
                  <Stack spacing={1.5}>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                      <TextField
                        select
                        size="small"
                        fullWidth
                        label={
                          <span>
                            DB 출처
                            {missingChip(missingSet.has("db_source") && !form.db_source)}
                          </span>
                        }
                        value={form.db_source}
                        disabled={submitting}
                        onChange={(e) => setField("db_source", e.target.value)}
                      >
                        <MenuItem value="">선택 안 함</MenuItem>
                        {dbSourceOptions.map((opt) => (
                          <MenuItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </MenuItem>
                        ))}
                      </TextField>

                      <TextField
                        select
                        size="small"
                        fullWidth
                        label={
                          <span>
                            K-one 상태
                            {missingChip(missingSet.has("status") && !form.status)}
                          </span>
                        }
                        value={form.status}
                        disabled={submitting}
                        onChange={(e) => setField("status", e.target.value)}
                      >
                        <MenuItem value="">선택 안 함</MenuItem>
                        {statusOptions.map((opt) => (
                          <MenuItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </MenuItem>
                        ))}
                      </TextField>
                    </Stack>

                    {form.db_source === "방송" && (
                      <TextField
                        size="small"
                        fullWidth
                        label="방송명 (어떤 방송인지)"
                        placeholder="예: 현대홈쇼핑 6/20 방송"
                        value={form.broadcast_name}
                        disabled={submitting}
                        onChange={(e) => setField("broadcast_name", e.target.value)}
                      />
                    )}

                    {form.db_source === "소개" && (
                      <TextField
                        select
                        size="small"
                        fullWidth
                        label="소개자 (기존 K-one 고객 선택)"
                        value={form.broadcast_name}
                        disabled={submitting}
                        onChange={(e) => setField("broadcast_name", e.target.value)}
                      >
                        <MenuItem value="">소개한 고객을 선택하세요...</MenuItem>
                        {introducerOptions.map((opt) => (
                          <MenuItem key={opt.id} value={opt.id}>
                            {opt.name}
                            {opt.phone ? ` (${formatPhone(opt.phone)})` : ""}
                          </MenuItem>
                        ))}
                      </TextField>
                    )}

                    <Box>
                      <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ display: "block", mb: 0.75 }}>
                        주민번호 (앞 6자리만 입력해도 저장됩니다 · 뒤 7자리 선택)
                      </Typography>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <TextField
                          size="small"
                          fullWidth
                          placeholder="880101"
                          value={form.rrn_front}
                          disabled={submitting}
                          onChange={(e) => setField("rrn_front", e.target.value.replace(/\D/g, "").slice(0, 6))}
                          inputProps={{ inputMode: "numeric", maxLength: 6, "aria-label": "주민번호 앞 6자리" }}
                        />
                        <Typography color="text.secondary">-</Typography>
                        <TextField
                          size="small"
                          fullWidth
                          type="password"
                          placeholder="뒤 7자리 (모르면 비워두기)"
                          value={form.rrn_back}
                          disabled={submitting}
                          onChange={(e) => setField("rrn_back", e.target.value.replace(/\D/g, "").slice(0, 7))}
                          inputProps={{
                            inputMode: "numeric",
                            maxLength: 7,
                            autoComplete: "new-password",
                            "aria-label": "주민번호 뒤 7자리",
                          }}
                        />
                      </Stack>
                      {form.rrn_front && !form.rrn_back && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                          뒷자리 7자리를 비워두면 앞 6자리만 K-one에 전달됩니다. (보조개의 성별 1자리 코드는 위 성별 칸에 자동 반영했습니다.)
                        </Typography>
                      )}
                    </Box>
                  </Stack>
                </Box>

                <Divider />

                <Box>
                  <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25 }}>
                    보조개에서 자동 입력된 고객 정보
                  </Typography>
                  <Stack spacing={1.5}>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                      <TextField
                        size="small"
                        fullWidth
                        required
                        label="고객명"
                        value={form.name}
                        disabled={submitting}
                        onChange={(e) => setField("name", e.target.value)}
                      />
                      <TextField
                        size="small"
                        fullWidth
                        label="연락처"
                        placeholder="010-1234-5678"
                        value={formatPhone(form.phone)}
                        disabled={submitting}
                        onChange={(e) => setField("phone", e.target.value.replace(/\D/g, "").slice(0, 11))}
                        inputProps={{ inputMode: "numeric" }}
                      />
                      <TextField
                        select
                        size="small"
                        sx={{ minWidth: { sm: 110 } }}
                        label="성별"
                        value={form.sex}
                        disabled={submitting}
                        onChange={(e) => setField("sex", e.target.value)}
                      >
                        <MenuItem value="">미지정</MenuItem>
                        {KONE_SEX_OPTIONS.map((opt) => (
                          <MenuItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </MenuItem>
                        ))}
                      </TextField>
                    </Stack>
                    <TextField
                      size="small"
                      fullWidth
                      label="주소"
                      value={form.address}
                      disabled={submitting}
                      onChange={(e) => setField("address", e.target.value)}
                    />
                    <TextField
                      size="small"
                      fullWidth
                      label="직업"
                      placeholder="예: 회사원"
                      value={form.job}
                      disabled={submitting}
                      onChange={(e) => setField("job", e.target.value)}
                    />
                    <TextField
                      size="small"
                      fullWidth
                      multiline
                      minRows={2}
                      label="메모"
                      value={form.memo}
                      disabled={submitting}
                      onChange={(e) => setField("memo", e.target.value)}
                    />
                  </Stack>
                </Box>

                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: "#F8FAFC" }}>
                  <Stack spacing={0.5}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          size="small"
                          checked={Boolean(form.consent_personal)}
                          disabled={submitting}
                          onChange={(e) => setField("consent_personal", e.target.checked)}
                        />
                      }
                      label={
                        <Typography variant="body2">
                          <strong>[필수]</strong> 개인정보(이름·주소·연락처·직업) 수집·이용에 동의합니다.
                        </Typography>
                      }
                    />
                    <FormControlLabel
                      control={
                        <Checkbox
                          size="small"
                          checked={Boolean(form.consent_rrn)}
                          disabled={submitting}
                          onChange={(e) => setField("consent_rrn", e.target.checked)}
                        />
                      }
                      label={
                        <Typography variant="body2">
                          <strong>[주민번호 입력 시 필수]</strong> 고유식별정보(주민등록번호) 수집·이용에 동의합니다.
                        </Typography>
                      }
                    />
                  </Stack>
                </Paper>
              </>
            )}
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
          <Button onClick={onClose} disabled={submitting}>
            {alreadyRegistered ? "닫기" : "취소"}
          </Button>
          {!loading && !notConfigured && !alreadyRegistered && (
            <Button
              variant="contained"
              disabled={submitting}
              startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : <PersonAddAltRoundedIcon />}
              onClick={handleSubmit}
            >
              {submitting ? "등록 중..." : "K-one 고객등록"}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      <KoneSetupDialog
        open={setupOpen}
        status={status}
        onClose={() => setSetupOpen(false)}
        onStatusChange={onStatusChange}
        onConnected={() => {
          setSetupOpen(false);
          void runPrepare();
        }}
      />
    </>
  );
}

const EMPTY_SCHEDULE_FORM = {
  task_id: null,
  title: "",
  event_date: "",
  start_time: "10:00",
  end_time: "11:00",
  category: "AP",
  visibility: "shared",
  repeat_rule: "none",
};

export function KoneScheduleRegisterDialog({
  open,
  initialEvent,
  status = null,
  onClose,
  onRegistered,
  onStatusChange,
}) {
  const [form, setForm] = useState(EMPTY_SCHEDULE_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [notConfigured, setNotConfigured] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setForm({
      ...EMPTY_SCHEDULE_FORM,
      ...(initialEvent || {}),
    });
    setNotConfigured(false);
    setError("");
  }, [open, initialEvent]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const currentDuration = diffHhmmMinutes(form.start_time, form.end_time);
  const visibilityMeta =
    KONE_CALENDAR_VISIBILITIES.find((v) => v.value === form.visibility) || KONE_CALENDAR_VISIBILITIES[0];

  async function handleSubmit(e) {
    e?.preventDefault();
    setError("");
    if (!form.title.trim()) {
      setError("일정 제목을 입력해 주세요.");
      return;
    }
    if (!form.event_date) {
      setError("날짜를 선택해 주세요.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await createKoneCalendarEvent({
        task_id: form.task_id || null,
        title: form.title.trim(),
        event_date: form.event_date,
        start_time: form.start_time || "10:00",
        end_time: form.end_time || addMinutesToHhmm(form.start_time || "10:00", 60),
        category: form.category || "AP",
        visibility: form.visibility || "shared",
        repeat_rule: form.repeat_rule || "none",
      });
      setNotConfigured(false);
      onRegistered?.(res);
      onClose?.();
    } catch (err) {
      if (err?.response?.data?.detail === "kone_not_configured") {
        setNotConfigured(true);
      } else {
        setError(koneError(err));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Dialog open={open} onClose={submitting ? undefined : onClose} fullWidth maxWidth="xs">
        <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <CalendarMonthRoundedIcon color="primary" fontSize="small" />
            <Typography component="span" variant="h6" fontWeight={850}>
              K-one 홈 새 일정 등록
            </Typography>
          </Stack>
          <IconButton size="small" aria-label="닫기" onClick={onClose} disabled={submitting}>
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>
        <Box component="form" onSubmit={handleSubmit}>
          <DialogContent dividers>
            <Stack spacing={2}>
              {notConfigured && (
                <Alert
                  severity="info"
                  action={
                    <Button size="small" variant="contained" onClick={() => setSetupOpen(true)}>
                      K-one 연동하기
                    </Button>
                  }
                >
                  K-one 계정이 아직 연동되어 있지 않습니다. 연동 후 바로 일정을 등록할 수 있습니다.
                </Alert>
              )}
              <Typography variant="body2" color="text.secondary">
                방금 추가한 일정을 K-one 홈 캘린더에도 바로 등록할까요?
              </Typography>
              <TextField
                size="small"
                fullWidth
                required
                label="제목"
                placeholder="예: 홍길동 고객 미팅"
                value={form.title}
                disabled={submitting}
                onChange={(e) => setField("title", e.target.value)}
              />
              <TextField
                select
                size="small"
                fullWidth
                label="일정 종류"
                value={form.category}
                disabled={submitting}
                onChange={(e) => setField("category", e.target.value)}
              >
                {KONE_CALENDAR_CATEGORIES.map((cat) => (
                  <MenuItem key={cat.value} value={cat.value}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Box
                        component="span"
                        sx={{
                          width: 10,
                          height: 10,
                          borderRadius: "50%",
                          bgcolor: cat.color,
                          display: "inline-block",
                          flexShrink: 0,
                        }}
                      />
                      <span>{cat.label}</span>
                    </Stack>
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                size="small"
                fullWidth
                type="date"
                label="날짜"
                value={form.event_date}
                disabled={submitting}
                onChange={(e) => setField("event_date", e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
              <Stack direction="row" spacing={1.25}>
                <TextField
                  size="small"
                  fullWidth
                  type="time"
                  label="시작 시간"
                  value={form.start_time}
                  disabled={submitting}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      start_time: nextStart,
                      end_time: nextStart ? addMinutesToHhmm(nextStart, 60) : prev.end_time,
                    }));
                  }}
                  InputLabelProps={{ shrink: true }}
                />
                <TextField
                  size="small"
                  fullWidth
                  type="time"
                  label="종료 시간"
                  value={form.end_time}
                  disabled={submitting}
                  onChange={(e) => setField("end_time", e.target.value)}
                  InputLabelProps={{ shrink: true }}
                />
              </Stack>
              <Box>
                <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: "block", mb: 0.75 }}>
                  소요 시간
                </Typography>
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                  {KONE_CALENDAR_DURATIONS.map((opt) => (
                    <Chip
                      key={opt.minutes}
                      size="small"
                      label={opt.label}
                      color={currentDuration === opt.minutes ? "primary" : "default"}
                      variant={currentDuration === opt.minutes ? "filled" : "outlined"}
                      onClick={() =>
                        !submitting && setField("end_time", addMinutesToHhmm(form.start_time || "10:00", opt.minutes))
                      }
                    />
                  ))}
                </Stack>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: "block", mb: 0.75 }}>
                  공개 범위
                </Typography>
                <Stack direction="row" spacing={1}>
                  {KONE_CALENDAR_VISIBILITIES.map((opt) => (
                    <Button
                      key={opt.value}
                      type="button"
                      size="small"
                      fullWidth
                      variant={form.visibility === opt.value ? "contained" : "outlined"}
                      disabled={submitting}
                      onClick={() => setField("visibility", opt.value)}
                    >
                      {opt.label}
                    </Button>
                  ))}
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                  {visibilityMeta.hint}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: "block", mb: 0.75 }}>
                  반복
                </Typography>
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                  {KONE_CALENDAR_REPEAT_RULES.map((opt) => (
                    <Chip
                      key={opt.value}
                      size="small"
                      label={opt.label}
                      color={form.repeat_rule === opt.value ? "primary" : "default"}
                      variant={form.repeat_rule === opt.value ? "filled" : "outlined"}
                      onClick={() => !submitting && setField("repeat_rule", opt.value)}
                    />
                  ))}
                </Stack>
              </Box>
              {error && <Alert severity="error">{error}</Alert>}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
            <Button onClick={onClose} disabled={submitting}>
              건너뛰기
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={submitting}
              startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : <CalendarMonthRoundedIcon />}
            >
              {submitting ? "등록 중..." : "K-one 일정 등록"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <KoneSetupDialog
        open={setupOpen}
        status={status}
        onClose={() => setSetupOpen(false)}
        onStatusChange={onStatusChange}
        onConnected={() => {
          setSetupOpen(false);
          setNotConfigured(false);
        }}
      />
    </>
  );
}
