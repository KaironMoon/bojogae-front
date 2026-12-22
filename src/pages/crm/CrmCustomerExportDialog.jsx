/* eslint-disable react/prop-types */
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Checkbox,
  Dialog,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { crmError, crmExportCustomersXlsx } from "@/services/crm-service";
import { CustomerPopupHeader } from "./CustomerReference";

const EXPORT_PASSWORD_MIN = 8;
const EXPORT_PASSWORD_MAX = 64;

function evaluatePasswordRules(password) {
  const lengthOk = password.length >= EXPORT_PASSWORD_MIN && password.length <= EXPORT_PASSWORD_MAX;
  const noWhitespace = !Array.from(password).some((ch) => {
    const code = ch.charCodeAt(0);
    return code < 32 || code === 127 || /\s/.test(ch);
  });
  const classes =
    (/[A-Za-z]/.test(password) ? 1 : 0) +
    (/[0-9]/.test(password) ? 1 : 0) +
    (/[^A-Za-z0-9\s]/.test(password) ? 1 : 0);
  const comboOk = classes >= 2;
  return {
    lengthOk,
    noWhitespace,
    comboOk,
    valid: lengthOk && noWhitespace && comboOk,
  };
}

export default function CrmCustomerExportDialog({
  open,
  onClose,
  onDone,
  filters,
  totalCount = 0,
  selectedCustomers = [],
}) {
  const hasActiveFilter = useMemo(() => {
    if (!filters) return false;
    return Boolean(
      (filters.q || "").trim() ||
        filters.groupId ||
        filters.stage ||
        (Array.isArray(filters.categories) && filters.categories.length > 0) ||
        (filters.tag || "").trim() ||
        filters.hasContract !== ""
    );
  }, [filters]);

  const [scope, setScope] = useState("all");
  const [includeMedical, setIncludeMedical] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    if (selectedCustomers.length > 0) {
      setScope("selected");
    } else if (hasActiveFilter) {
      setScope("filtered");
    } else {
      setScope("all");
    }
    setIncludeMedical(false);
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setError("");
  }, [open, selectedCustomers.length, hasActiveFilter]);

  if (!open) return null;

  const rules = evaluatePasswordRules(password);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const canSubmit = !busy && rules.valid && passwordsMatch;

  function handleClose() {
    if (busy) return;
    setPassword("");
    setConfirmPassword("");
    setError("");
    onClose?.();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!canSubmit) {
      if (!rules.valid) {
        setError("비밀번호는 공백 없이 8~64자이며, 영문·숫자·특수문자 중 2종 이상을 조합해 주세요.");
      } else if (!passwordsMatch) {
        setError("비밀번호와 비밀번호 확인이 일치하지 않습니다.");
      }
      return;
    }

    setBusy(true);
    setError("");
    try {
      const payload = {
        password,
        scope,
        customer_ids: scope === "selected" ? selectedCustomers.map((c) => c.id) : [],
        q: scope === "filtered" ? (filters?.q || "").trim() : "",
        group_id: scope === "filtered" && filters?.groupId ? Number(filters.groupId) : null,
        sort: filters?.sort || "created_desc",
        stage: scope === "filtered" ? filters?.stage || "" : "",
        categories:
          scope === "filtered" && Array.isArray(filters?.categories)
            ? filters.categories
            : [],
        tag: scope === "filtered" ? (filters?.tag || "").trim() : "",
        has_contract:
          scope === "filtered" && filters?.hasContract !== "" && filters?.hasContract !== undefined
            ? filters.hasContract === true || filters.hasContract === "true"
            : null,
        include_medical: includeMedical,
      };
      const result = await crmExportCustomersXlsx(payload);
      setPassword("");
      setConfirmPassword("");
      onDone?.(result?.filename || "보조개_내고객.xlsx");
    } catch (err) {
      setError(crmError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={handleClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="crm-customer-export-title"
      slotProps={{ paper: { className: "crm-customer-dialog" } }}
    >
      <CustomerPopupHeader
        id="crm-customer-export-title"
        title="내고객 엑셀 다운로드 (암호화)"
        icon="shield"
        description="설정하신 비밀번호로 AES-256 암호화된 엑셀(.xlsx) 파일을 내려받습니다."
        onClose={handleClose}
        busy={busy}
      />
      <form onSubmit={handleSubmit}>
        <div className="customer-ref-modal-body">
          <section className="crm-customer-form-section">
            <Alert severity="info" icon={<LockOutlinedIcon fontSize="inherit" />} sx={{ mb: 2 }}>
              <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>
                보안 안내
              </Typography>
              <Typography variant="caption" component="div" sx={{ lineHeight: 1.55 }}>
                • 파일은 Microsoft Office 표준 <strong>AES-256 암호화</strong>로 잠겨 비밀번호 없이는 열 수 없습니다.
                <br />• 설정한 비밀번호는 <strong>서버에 저장·기록되지 않으며</strong>, 분실 시 복구할 수 없습니다.
                <br />• 주민등록번호 뒤 6자리는 항상 마스킹 처리되며, 다운로드 이력은 보안 감사 로그에 기록됩니다.
              </Typography>
            </Alert>

            <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.5 }}>
              다운로드 범위
            </Typography>
            <RadioGroup
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              aria-label="다운로드 범위 선택"
            >
              <FormControlLabel
                value="all"
                control={<Radio size="small" disabled={busy} />}
                label="전체 등록 고객 (보관 제외 · 최대 10,000명)"
              />
              <FormControlLabel
                value="filtered"
                control={<Radio size="small" disabled={busy || !hasActiveFilter} />}
                label={
                  hasActiveFilter
                    ? `현재 필터 결과 (${totalCount.toLocaleString()}명)`
                    : "현재 필터 결과 (적용된 필터 없음)"
                }
              />
              {selectedCustomers.length > 0 && (
                <FormControlLabel
                  value="selected"
                  control={<Radio size="small" disabled={busy} />}
                  label={`선택한 고객만 (${selectedCustomers.length.toLocaleString()}명)`}
                />
              )}
            </RadioGroup>

            <FormControlLabel
              sx={{ mt: 1 }}
              control={
                <Checkbox
                  size="small"
                  checked={includeMedical}
                  disabled={busy}
                  onChange={(e) => setIncludeMedical(e.target.checked)}
                />
              }
              label={
                <Typography variant="body2">
                  민감정보(복약 여부 · 병력 메모) 포함
                </Typography>
              }
            />
          </section>

          <section className="crm-customer-form-section">
            <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5 }}>
              엑셀 열기 비밀번호 설정
            </Typography>
            <Stack spacing={1.5}>
              <TextField
                fullWidth
                size="small"
                label="비밀번호"
                type={showPassword ? "text" : "password"}
                value={password}
                disabled={busy}
                autoFocus
                autoComplete="new-password"
                placeholder="영문·숫자·특수문자 중 2종 이상, 8~64자"
                inputProps={{ maxLength: EXPORT_PASSWORD_MAX }}
                onChange={(e) => setPassword(e.target.value)}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        type="button"
                        size="small"
                        aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"}
                        onClick={() => setShowPassword((prev) => !prev)}
                        edge="end"
                      >
                        {showPassword ? (
                          <VisibilityOffOutlinedIcon fontSize="small" />
                        ) : (
                          <VisibilityOutlinedIcon fontSize="small" />
                        )}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />
              <TextField
                fullWidth
                size="small"
                label="비밀번호 확인"
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                disabled={busy}
                autoComplete="new-password"
                placeholder="비밀번호를 한 번 더 입력해 주세요"
                inputProps={{ maxLength: EXPORT_PASSWORD_MAX }}
                error={confirmPassword.length > 0 && !passwordsMatch}
                helperText={
                  confirmPassword.length > 0 && !passwordsMatch
                    ? "비밀번호가 일치하지 않습니다."
                    : ""
                }
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              <Stack spacing={0.25} sx={{ px: 0.5 }}>
                <Typography
                  variant="caption"
                  color={rules.lengthOk ? "success.main" : "text.secondary"}
                  sx={{ fontWeight: rules.lengthOk ? 700 : 400 }}
                >
                  {rules.lengthOk ? "✓" : "•"} 8~64자 길이
                </Typography>
                <Typography
                  variant="caption"
                  color={rules.comboOk ? "success.main" : "text.secondary"}
                  sx={{ fontWeight: rules.comboOk ? 700 : 400 }}
                >
                  {rules.comboOk ? "✓" : "•"} 영문·숫자·특수문자 중 2종 이상 조합
                </Typography>
                <Typography
                  variant="caption"
                  color={password.length > 0 && rules.noWhitespace ? "success.main" : "text.secondary"}
                  sx={{ fontWeight: password.length > 0 && rules.noWhitespace ? 700 : 400 }}
                >
                  {password.length > 0 && rules.noWhitespace ? "✓" : "•"} 공백·제어문자 미포함
                </Typography>
              </Stack>
              {error && <Alert severity="error">{error}</Alert>}
            </Stack>
          </section>
        </div>
        <footer className="customer-ref-modal-footer">
          <span>다운로드 후 파일이 열리지 않으면 영문 대소문자·한영키를 확인해 주세요.</span>
          <button type="button" disabled={busy} onClick={handleClose}>
            취소
          </button>
          <button
            type="submit"
            className="customer-ref-primary"
            disabled={!canSubmit}
            aria-busy={Boolean(busy)}
          >
            {busy ? "암호화 생성 중…" : "암호화 엑셀 다운로드"}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
