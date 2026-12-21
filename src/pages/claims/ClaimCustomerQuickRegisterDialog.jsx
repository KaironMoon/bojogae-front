/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Typography,
} from "@mui/material";
import {
  crmError,
  crmGet,
  crmPost,
  residentNumberHelp,
} from "@/services/crm-service";
import { formatPhone } from "@/pages/crm/crm-utils";
import { buildClaimCustomerDraft } from "./claim-customer-register-utils";

const FIELD_GRID = {
  display: "grid",
  gap: 1.75,
  gridTemplateColumns: {
    xs: "minmax(0, 1fr)",
    sm: "repeat(2, minmax(0, 1fr))",
  },
};

function maskedSummaryIdentity(residentNumber) {
  const value = String(residentNumber || "").trim();
  if (!value) return "미입력";
  if (/^\d{6}-\d$/.test(value)) return `${value}******`;
  if (/^\d{6}$/.test(value)) return `${value}-*******`;
  return value;
}

export default function ClaimCustomerQuickRegisterDialog({
  open,
  mode,
  payload,
  onSelectRegister,
  onSkipAndProceed,
  onRegisteredAndProceed,
  onClose,
}) {
  const [data, setData] = useState(() => buildClaimCustomerDraft(payload));
  const [initialExtras, setInitialExtras] = useState({
    occupation: false,
    address: false,
  });
  const [duplicates, setDuplicates] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [aliasDuplicate, setAliasDuplicate] = useState(false);
  const [aliasCheckError, setAliasCheckError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const aliasInputRef = useRef(null);

  useEffect(() => {
    if (!open || mode !== "form") return;
    const draft = buildClaimCustomerDraft(payload);
    setData(draft);
    setInitialExtras({
      occupation: Boolean(draft.occupation),
      address: Boolean(draft.location?.address),
    });
    setDuplicates(null);
    setConfirmed(false);
    setAliasDuplicate(false);
    setAliasCheckError("");
    setSaving(false);
    setError("");
  }, [open, mode, payload]);

  useEffect(() => {
    if (!open || mode !== "form") return;
    const frameId = window.requestAnimationFrame(() => {
      aliasInputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [open, mode]);

  const aliasValue = data.alias || "";
  useEffect(() => {
    if (!open || mode !== "form") return;
    let active = true;
    setAliasDuplicate(false);
    setAliasCheckError("");
    const trimmed = aliasValue.trim();
    if (!trimmed || aliasValue.length > 20) return;
    const timer = window.setTimeout(async () => {
      try {
        const result = await crmGet("/customers/kakao-name-check", {
          alias: trimmed,
        });
        if (active) setAliasDuplicate(Boolean(result?.duplicate));
      } catch (err) {
        if (active) setAliasCheckError(crmError(err));
      }
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, mode, aliasValue]);

  const previewDraft = buildClaimCustomerDraft(payload);
  const invalidResidentNumber =
    Boolean(data.resident_number) &&
    !/^(?:[0-9]{6}-?[0-9]?)?$/.test(data.resident_number.trim());

  function updateField(key, value) {
    setError("");
    setData((prev) => ({ ...prev, [key]: value }));
    if (key === "phone") {
      setDuplicates(null);
      setConfirmed(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving || aliasDuplicate || invalidResidentNumber || !data.name.trim()) {
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (!confirmed) {
        try {
          const dupResult = await crmPost("/customers/duplicates", data);
          if (dupResult?.items?.length) {
            setDuplicates(dupResult.items);
            setSaving(false);
            return;
          }
        } catch {
          // Full validation errors are handled by the customer create request below.
        }
      }
      const created = await crmPost("/customers", data);
      onRegisteredAndProceed(created, data);
    } catch (err) {
      setError(crmError(err));
    } finally {
      setSaving(false);
    }
  }

  const inputClass = (hasError = false) =>
    `claim-input w-full px-3.5 py-2.5 rounded-xl border bg-white text-xs font-bold text-[#121314] placeholder:text-[#8b95a1] outline-none ${
      hasError ? "border-[#f04452]" : "border-[#d1d6db] focus:border-primary"
    }`;

  if (mode === "confirm") {
    return (
      <Dialog
        open={open}
        onClose={onClose}
        fullWidth
        maxWidth="xs"
        slotProps={{ paper: { className: "claim-design claim-dialog" } }}
        aria-labelledby="claim-quick-register-confirm-title"
      >
        <DialogTitle id="claim-quick-register-confirm-title">
          입력한 고객을 내 고객으로 등록할까요?
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <Typography variant="body2" color="text.secondary">
              아직 보조개에 등록되지 않은 고객입니다. 내 고객으로 등록해 두면
              다음 보험금 청구·보험사 고객등록·계약 관리에서 다시 입력하지 않고
              바로 불러올 수 있습니다.
            </Typography>
            <div className="p-3.5 rounded-2xl bg-[#f8fafc] border border-[#e6eaee] space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#4e5968]">고객명</span>
                <span className="font-black text-[#121314]">
                  {previewDraft.name || "미입력"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#4e5968]">연락처</span>
                <span className="font-bold text-[#121314]">
                  {previewDraft.phone || "미입력"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#4e5968]">
                  주민번호 앞 7자리
                </span>
                <span className="font-bold text-[#121314]">
                  {maskedSummaryIdentity(previewDraft.resident_number)}
                </span>
              </div>
            </div>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onSkipAndProceed}>등록하지 않고 계속</Button>
          <Button variant="contained" autoFocus onClick={onSelectRegister}>
            네, 고객 등록하기
          </Button>
        </DialogActions>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={saving ? undefined : onClose}
      fullWidth
      maxWidth="sm"
      TransitionProps={{
        onEntered: () => {
          aliasInputRef.current?.focus();
        },
      }}
      slotProps={{ paper: { className: "claim-design claim-dialog" } }}
      aria-labelledby="claim-quick-register-form-title"
    >
      <form onSubmit={handleSubmit}>
        <DialogTitle id="claim-quick-register-form-title">
          간편 고객 등록
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2.25} sx={{ pt: 0.5 }}>
            <Typography variant="body2" color="text.secondary">
              청구에 입력한 고객 정보를 채웠습니다. 카카오톡 대화명만 추가하거나
              확인 후 등록하면 바로 다음 청구 단계로 넘어갑니다.
            </Typography>

            <div className="p-3.5 rounded-2xl bg-primary-soft/60 border border-emerald-200 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="claim-quick-customer-alias"
                  className="block text-xs font-black text-[#121314]"
                >
                  카카오톡 대화명 (핸드폰에 입력한 고객이름)
                </label>
                <span className="text-[11px] font-bold text-[#4e5968]">
                  {aliasValue.length} / 20자
                </span>
              </div>
              <input data-guide-field="alias"
                ref={aliasInputRef}
                id="claim-quick-customer-alias"
                name="alias"
                type="text"
                autoFocus
                disabled={saving}
                maxLength={20}
                autoComplete="off"
                placeholder="예: 홍길동 고객님 / 핸드폰 저장 이름"
                className={inputClass(aliasDuplicate || Boolean(aliasCheckError))}
                value={aliasValue}
                onChange={(e) => updateField("alias", e.target.value)}
              />
              <p
                className={`text-[11px] font-medium ${
                  aliasDuplicate || aliasCheckError
                    ? "text-[#f04452]"
                    : "text-[#4e5968]"
                }`}
              >
                {aliasDuplicate
                  ? "이미 사용 중인 카톡대화명입니다. 다른 대화명으로 수정해 주세요."
                  : aliasCheckError ||
                    "보조개톡 자동매칭에 사용됩니다. 비워 두고 등록할 수도 있습니다."}
              </p>
            </div>

            <Box sx={FIELD_GRID}>
              <div>
                <label
                  htmlFor="claim-quick-customer-name"
                  className="block text-xs font-black text-[#121314] mb-1.5"
                >
                  고객명 *
                </label>
                <input data-guide-field="name"
                  id="claim-quick-customer-name"
                  name="name"
                  type="text"
                  required
                  disabled={saving}
                  maxLength={40}
                  autoComplete="off"
                  className={inputClass(!data.name.trim())}
                  value={data.name}
                  onChange={(e) => updateField("name", e.target.value)}
                />
              </div>

              <div>
                <label
                  htmlFor="claim-quick-customer-phone"
                  className="block text-xs font-black text-[#121314] mb-1.5"
                >
                  연락처
                </label>
                <input
                  id="claim-quick-customer-phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  disabled={saving}
                  autoComplete="off"
                  placeholder="010-0000-0000"
                  className={inputClass(false)}
                  value={formatPhone(data.phone)}
                  onChange={(e) =>
                    updateField("phone", formatPhone(e.target.value))
                  }
                />
              </div>

              <div>
                <label
                  htmlFor="claim-quick-customer-rrn"
                  className="block text-xs font-black text-[#121314] mb-1.5"
                >
                  주민번호 앞 7자리
                </label>
                <input data-guide-field="resident"
                  id="claim-quick-customer-rrn"
                  name="resident_number"
                  type="text"
                  disabled={saving}
                  maxLength={8}
                  autoComplete="off"
                  placeholder="850307-1"
                  className={inputClass(invalidResidentNumber)}
                  value={data.resident_number}
                  onChange={(e) =>
                    setData((prev) => ({
                      ...prev,
                      resident_number: e.target.value,
                      resident_number_manual: true,
                    }))
                  }
                />
                <p
                  className={`text-[11px] mt-1 ${
                    invalidResidentNumber ? "text-[#f04452]" : "text-[#4e5968]"
                  }`}
                >
                  {invalidResidentNumber
                    ? residentNumberHelp
                    : "뒷자리 6자리는 저장하지 않습니다."}
                </p>
              </div>

              <div>
                <label
                  htmlFor="claim-quick-customer-gender"
                  className="block text-xs font-black text-[#121314] mb-1.5"
                >
                  성별
                </label>
                <select
                  id="claim-quick-customer-gender"
                  name="gender"
                  disabled={saving}
                  className={inputClass(false)}
                  value={data.gender}
                  onChange={(e) => updateField("gender", e.target.value)}
                >
                  <option value="UNKNOWN">미확인</option>
                  <option value="FEMALE">여성</option>
                  <option value="MALE">남성</option>
                </select>
              </div>

              {initialExtras.occupation && (
                <div style={{ gridColumn: "1 / -1" }}>
                  <label
                    htmlFor="claim-quick-customer-occupation"
                    className="block text-xs font-black text-[#121314] mb-1.5"
                  >
                    직업
                  </label>
                  <input
                    id="claim-quick-customer-occupation"
                    name="occupation"
                    type="text"
                    disabled={saving}
                    maxLength={200}
                    autoComplete="off"
                    className={inputClass(false)}
                    value={data.occupation}
                    onChange={(e) => updateField("occupation", e.target.value)}
                  />
                </div>
              )}

              {initialExtras.address && (
                <div style={{ gridColumn: "1 / -1" }}>
                  <label
                    htmlFor="claim-quick-customer-address"
                    className="block text-xs font-black text-[#121314] mb-1.5"
                  >
                    주소
                  </label>
                  <input
                    id="claim-quick-customer-address"
                    name="address"
                    type="text"
                    disabled={saving}
                    maxLength={500}
                    autoComplete="off"
                    className={inputClass(false)}
                    value={data.location?.address || ""}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        location: {
                          ...prev.location,
                          address: e.target.value,
                        },
                      }))
                    }
                  />
                </div>
              )}
            </Box>

            {duplicates?.length > 0 && (
              <Alert severity="warning">
                <Stack spacing={1}>
                  <span>
                    같은 연락처로 등록된 고객이 있습니다:{" "}
                    <strong>{duplicates.map((v) => v.name).join(", ")}</strong>
                  </span>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={confirmed}
                        disabled={saving}
                        onChange={(e) => setConfirmed(e.target.checked)}
                      />
                    }
                    label="별도 고객으로 등록합니다"
                  />
                  <Button
                    size="small"
                    variant="outlined"
                    aria-busy={saving} disabled={saving}
                    onClick={onSkipAndProceed}
                    sx={{ alignSelf: "flex-start" }}
                  >
                    이미 등록된 고객이니 등록 없이 다음 단계로
                  </Button>
                </Stack>
              </Alert>
            )}

            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button aria-busy={saving} disabled={saving} onClick={onClose}>
            취소
          </Button>
          <Button aria-busy={saving} disabled={saving} onClick={onSkipAndProceed}>
            등록 없이 진행
          </Button>
          <Button
            type="submit"
            variant="contained"
            aria-busy={Boolean(saving)} data-disabled-reason={!data.name.trim() ? '고객명을 입력해 주세요.' : aliasDuplicate ? '이미 사용 중인 별칭입니다. 다른 별칭을 입력해 주세요.' : '주민등록번호 형식이 올바르지 않습니다.'} data-focus-field={!data.name.trim()?'name':aliasDuplicate?'alias':'resident'}
            disabled={
              saving ||
              aliasDuplicate ||
              invalidResidentNumber ||
              !data.name.trim()
            }
            startIcon={
              saving ? <CircularProgress size={16} color="inherit" /> : null
            }
          >
            {saving ? "등록 중..." : "고객 등록 후 다음 단계"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
