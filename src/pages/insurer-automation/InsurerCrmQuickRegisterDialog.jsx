/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import PersonAddAlt1OutlinedIcon from "@mui/icons-material/PersonAddAlt1Outlined";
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
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";
import {
  crmError,
  crmGet,
  crmPost,
  residentNumberHelp,
} from "@/services/crm-service";
import { formatPhone } from "@/pages/crm/crm-utils";
import { buildInsurerCustomerDraft } from "@/services/crm-customer-lookup-utils";

const FIELD_GRID = {
  display: "grid",
  gap: 2,
  gridTemplateColumns: {
    xs: "minmax(0, 1fr)",
    sm: "repeat(2, minmax(0, 1fr))",
  },
};

const BENEFITS = [
  {
    title: "재입력 없이 바로 불러오기",
    description:
      "다음 보험사 고객등록, 보험금 청구, 제안서 작성 시 성명·연락처·주소·주민번호 앞자리를 한 번에 불러옵니다.",
  },
  {
    title: "보장분석·보상력 문서 자동 연결",
    description:
      "KB손해보험 보장분석 PDF·업계보상력 등 수집 문서가 해당 고객 문서함에 자동으로 정리됩니다.",
  },
  {
    title: "고객·계약·일정 통합 관리",
    description:
      "계약 관리, 생일·상담 일정 알림, 보조개톡 자동매칭까지 한 곳에서 이어서 관리할 수 있습니다.",
  },
];

function maskedSummaryIdentity(residentNumber) {
  const value = String(residentNumber || "").trim();
  if (!value) return "미입력";
  if (/^\d{6}-\d$/.test(value)) return `${value}******`;
  if (/^\d{6}$/.test(value)) return `${value}-*******`;
  return value;
}

export default function InsurerCrmQuickRegisterDialog({
  open,
  mode,
  customerForm,
  occupation = "",
  onSelectRegister,
  onSkipAndProceed,
  onRegisteredAndProceed,
  onClose,
}) {
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  const [data, setData] = useState(() =>
    buildInsurerCustomerDraft({ customerForm, occupation }),
  );
  const [duplicates, setDuplicates] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [aliasDuplicate, setAliasDuplicate] = useState(false);
  const [aliasCheckError, setAliasCheckError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const aliasInputRef = useRef(null);

  useEffect(() => {
    if (!open || mode !== "form") return;
    setData(buildInsurerCustomerDraft({ customerForm, occupation }));
    setDuplicates(null);
    setConfirmed(false);
    setAliasDuplicate(false);
    setAliasCheckError("");
    setSaving(false);
    setError("");
  }, [open, mode, customerForm, occupation]);

  useEffect(() => {
    if (!open || mode !== "form") return undefined;
    const frameId = window.requestAnimationFrame(() => {
      aliasInputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [open, mode]);

  const aliasValue = data.alias || "";
  useEffect(() => {
    if (!open || mode !== "form") return undefined;
    let active = true;
    setAliasDuplicate(false);
    setAliasCheckError("");
    const trimmed = aliasValue.trim();
    if (!trimmed || aliasValue.length > 20) return undefined;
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

  const previewDraft = buildInsurerCustomerDraft({ customerForm, occupation });
  const previewFullAddress = [
    previewDraft.location?.address,
    previewDraft.address_detail,
  ]
    .filter(Boolean)
    .join(" ");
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

  if (mode === "confirm") {
    return (
      <Dialog
        open={open}
        onClose={onClose}
        fullWidth
        maxWidth="xs"
        aria-labelledby="insurer-crm-quick-confirm-title"
      >
        <DialogTitle
          id="insurer-crm-quick-confirm-title"
          sx={{ fontWeight: 800, display: "flex", alignItems: "center", gap: 1 }}
        >
          <PersonAddAlt1OutlinedIcon color="primary" fontSize="small" />
          보조개 &apos;내 고객&apos;으로 함께 등록할까요?
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <Typography variant="body2" color="text.secondary">
              직접 입력하신 고객은 아직 보조개에 등록되어 있지 않습니다. 지금 한
              번만 등록해 두면 이후 업무가 훨씬 편해집니다.
            </Typography>

            <Paper
              variant="outlined"
              sx={{
                p: 1.75,
                borderRadius: 2,
                bgcolor: "#F0FDF4",
                borderColor: "success.light",
              }}
            >
              <Typography
                variant="caption"
                fontWeight={800}
                color="success.dark"
                display="block"
                sx={{ mb: 1 }}
              >
                보조개 고객등록을 해두면 편한 이유
              </Typography>
              <Stack spacing={0.85}>
                {BENEFITS.map((item) => (
                  <Stack
                    key={item.title}
                    direction="row"
                    spacing={0.75}
                    alignItems="flex-start"
                  >
                    <CheckCircleOutlineIcon
                      sx={{
                        fontSize: 16,
                        color: "success.main",
                        mt: "2px",
                        flexShrink: 0,
                      }}
                    />
                    <Typography
                      variant="caption"
                      color="text.primary"
                      sx={{ lineHeight: 1.45 }}
                    >
                      <strong>{item.title}</strong> — {item.description}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </Paper>

            <Paper
              variant="outlined"
              sx={{ p: 1.5, borderRadius: 2, bgcolor: "#F8FAFC" }}
            >
              <Stack spacing={0.75}>
                <Stack direction="row" justifyContent="space-between" spacing={2}>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    고객명
                  </Typography>
                  <Typography variant="caption" fontWeight={800} color="text.primary">
                    {previewDraft.name || "미입력"}
                  </Typography>
                </Stack>
                <Stack direction="row" justifyContent="space-between" spacing={2}>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    연락처
                  </Typography>
                  <Typography variant="caption" fontWeight={700} color="text.primary">
                    {previewDraft.phone || "미입력"}
                  </Typography>
                </Stack>
                <Box>
                  <Stack direction="row" justifyContent="space-between" spacing={2}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700}>
                      주민번호 앞 7자리
                    </Typography>
                    <Typography variant="caption" fontWeight={700} color="text.primary">
                      {maskedSummaryIdentity(previewDraft.resident_number)}
                    </Typography>
                  </Stack>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    display="block"
                    sx={{ textAlign: "right", fontSize: "0.7rem" }}
                  >
                    뒷자리 6자리는 저장하지 않습니다
                  </Typography>
                </Box>
                {previewFullAddress && (
                  <Stack direction="row" justifyContent="space-between" spacing={2}>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      fontWeight={700}
                      sx={{ flexShrink: 0 }}
                    >
                      주소
                    </Typography>
                    <Typography
                      variant="caption"
                      fontWeight={700}
                      color="text.primary"
                      sx={{ textAlign: "right", wordBreak: "keep-all" }}
                    >
                      {previewFullAddress}
                    </Typography>
                  </Stack>
                )}
                {previewDraft.occupation && (
                  <Stack direction="row" justifyContent="space-between" spacing={2}>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      fontWeight={700}
                      sx={{ flexShrink: 0 }}
                    >
                      직업
                    </Typography>
                    <Typography
                      variant="caption"
                      fontWeight={700}
                      color="text.primary"
                      sx={{ textAlign: "right", wordBreak: "keep-all" }}
                    >
                      {previewDraft.occupation}
                    </Typography>
                  </Stack>
                )}
              </Stack>
            </Paper>
          </Stack>
        </DialogContent>
        <DialogActions
          sx={{
            px: 3,
            pb: 2.5,
            flexWrap: "wrap",
            gap: 1,
          }}
        >
          <Button onClick={onSkipAndProceed} color="inherit">
            등록하지 않고 계속 신청
          </Button>
          <Button
            variant="contained"
            autoFocus
            onClick={onSelectRegister}
            sx={{ fontWeight: 800 }}
          >
            네, 보조개에 고객 등록하기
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
      fullScreen={isMobile}
      TransitionProps={{
        onEntered: () => {
          aliasInputRef.current?.focus();
        },
      }}
      aria-labelledby="insurer-crm-quick-form-title"
    >
      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", flexDirection: "column", height: "100%" }}
      >
        <DialogTitle id="insurer-crm-quick-form-title" sx={{ fontWeight: 800 }}>
          보조개 간편 고객 등록
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2.25} sx={{ pt: 0.5 }}>
            <Typography variant="body2" color="text.secondary">
              입력하신 고객 정보를 채웠습니다. 카카오톡 대화명만 추가하거나
              확인 후 등록하면 바로 보험사 고객등록 신청이 진행됩니다.
            </Typography>

            <Paper
              variant="outlined"
              sx={{
                p: 1.75,
                borderRadius: 2,
                bgcolor: "#F0FDF4",
                borderColor: aliasDuplicate || aliasCheckError ? "error.main" : "success.light",
              }}
            >
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                sx={{ mb: 1 }}
              >
                <Typography variant="caption" fontWeight={800} color="text.primary">
                  카카오톡 대화명 (핸드폰에 입력한 고객이름)
                </Typography>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  {aliasValue.length} / 20자
                </Typography>
              </Stack>
              <TextField
                inputRef={aliasInputRef}
                fullWidth
                size="small"
                name="alias"
                disabled={saving}
                autoComplete="off"
                placeholder="예: 홍길동 고객님 / 핸드폰 저장 이름"
                inputProps={{ maxLength: 20 }}
                value={aliasValue}
                error={aliasDuplicate || Boolean(aliasCheckError)}
                helperText={
                  aliasDuplicate
                    ? "이미 사용 중인 카톡대화명입니다. 다른 대화명으로 수정해 주세요."
                    : aliasCheckError ||
                      "보조개톡 자동매칭에 사용됩니다. 비워 두고 등록할 수도 있습니다."
                }
                onChange={(e) => updateField("alias", e.target.value)}
                sx={{ bgcolor: "#fff" }}
              />
            </Paper>

            <Box sx={FIELD_GRID}>
              <TextField
                required
                fullWidth
                size="small"
                label="고객명"
                name="name"
                disabled={saving}
                autoComplete="off"
                inputProps={{ maxLength: 40 }}
                value={data.name}
                error={!data.name.trim()}
                onChange={(e) => updateField("name", e.target.value)}
              />

              <TextField
                fullWidth
                size="small"
                label="연락처"
                name="phone"
                type="tel"
                disabled={saving}
                autoComplete="off"
                placeholder="010-0000-0000"
                inputProps={{ inputMode: "tel" }}
                value={formatPhone(data.phone)}
                onChange={(e) => updateField("phone", formatPhone(e.target.value))}
              />

              <TextField
                fullWidth
                size="small"
                label="주민번호 앞 7자리"
                name="resident_number"
                disabled={saving}
                autoComplete="off"
                placeholder="850307-1"
                inputProps={{ maxLength: 8 }}
                value={data.resident_number}
                error={invalidResidentNumber}
                helperText={
                  invalidResidentNumber
                    ? residentNumberHelp
                    : "뒷자리 6자리는 저장하지 않습니다."
                }
                onChange={(e) =>
                  setData((prev) => ({
                    ...prev,
                    resident_number: e.target.value,
                    resident_number_manual: true,
                  }))
                }
              />

              <TextField
                select
                fullWidth
                size="small"
                label="성별"
                name="gender"
                disabled={saving}
                value={data.gender}
                onChange={(e) => updateField("gender", e.target.value)}
              >
                <MenuItem value="UNKNOWN">미확인</MenuItem>
                <MenuItem value="FEMALE">여성</MenuItem>
                <MenuItem value="MALE">남성</MenuItem>
              </TextField>

              <TextField
                fullWidth
                size="small"
                label="직업"
                name="occupation"
                disabled={saving}
                autoComplete="off"
                inputProps={{ maxLength: 200 }}
                value={data.occupation}
                onChange={(e) => updateField("occupation", e.target.value)}
                sx={{ gridColumn: "1 / -1" }}
              />

              <TextField
                fullWidth
                size="small"
                label="도로명 주소"
                name="address_base"
                disabled={saving}
                autoComplete="off"
                inputProps={{ maxLength: 500 }}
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

              <TextField
                fullWidth
                size="small"
                label="상세 주소"
                name="address_detail"
                disabled={saving}
                autoComplete="off"
                inputProps={{ maxLength: 500 }}
                value={data.address_detail || ""}
                onChange={(e) => updateField("address_detail", e.target.value)}
              />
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
                    aria-busy={saving}
                    disabled={saving}
                    onClick={onSkipAndProceed}
                    sx={{ alignSelf: "flex-start" }}
                  >
                    이미 등록된 고객이니 등록 없이 신청 계속
                  </Button>
                </Stack>
              </Alert>
            )}

            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2, flexWrap: "wrap", gap: 1 }}>
          <Button
            aria-busy={saving}
            disabled={saving}
            onClick={onClose}
            color="inherit"
          >
            취소
          </Button>
          <Button
            aria-busy={saving}
            disabled={saving}
            onClick={onSkipAndProceed}
          >
            등록 없이 신청
          </Button>
          <Button
            type="submit"
            variant="contained"
            aria-busy={Boolean(saving)}
            disabled={
              saving ||
              aliasDuplicate ||
              invalidResidentNumber ||
              !data.name.trim()
            }
            startIcon={
              saving ? <CircularProgress size={16} color="inherit" /> : null
            }
            sx={{ fontWeight: 800 }}
          >
            {saving ? "등록 중..." : "고객 등록 후 보험사 신청"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
