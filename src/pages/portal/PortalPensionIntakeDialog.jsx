/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import ExpandLessRoundedIcon from "@mui/icons-material/ExpandLessRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import HelpOutlineRoundedIcon from "@mui/icons-material/HelpOutlineRounded";
import SavingsRoundedIcon from "@mui/icons-material/SavingsRounded";
import UploadFileRoundedIcon from "@mui/icons-material/UploadFileRounded";
import {
  Alert,
  Box,
  Button,
  Chip,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { customerPortalSubmitPensionIntake, portalError } from "@/services/customer-portal-service";

const LIVING_COST_PRESETS = [
  { label: "1인 최소 136만", value: 136, household: "1인" },
  { label: "1인 적정 192만", value: 192, household: "1인" },
  { label: "부부 최소 217만", value: 217, household: "부부" },
  { label: "부부 적정 297만", value: 297, household: "부부" },
  { label: "부부 여유 380만", value: 380, household: "부부" },
];

const RETIRE_AGE_PRESETS = [55, 60, 65];

const INCOME_OPTIONS = [
  { value: "under_55m", label: "총급여 5,500만 / 종합소득 4,500만 이하 (세액공제 16.5%)" },
  { value: "over_55m", label: "총급여 5,500만 / 종합소득 4,500만 초과 (세액공제 13.2%)" },
  { value: "unknown", label: "잘 모르겠어요 (기본 13.2% 기준)" },
];

const ALLOWED_EXT_RE = /\.(jpg|jpeg|png|webp|pdf|xlsx|xls)$/i;
const MAX_FILES = 5;

export default function PortalPensionIntakeDialog({
  open,
  token,
  customer,
  agentName = "담당 설계사",
  themeColor = "#1565c0",
  onClose,
  onSubmitted,
}) {
  const fileInputRef = useRef(null);
  const [birthYear, setBirthYear] = useState("");
  const [householdType, setHouseholdType] = useState("부부");
  const [retireAge, setRetireAge] = useState("60");
  const [targetMonthlyCost, setTargetMonthlyCost] = useState("297");
  const [incomeBracket, setIncomeBracket] = useState("unknown");
  const [memo, setMemo] = useState("");
  const [files, setFiles] = useState([]);
  const [guideOpen, setGuideOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    setDone(false);
    if (customer?.birth_year) {
      setBirthYear(String(customer.birth_year));
    }
  }, [open, customer?.birth_year]);

  const handleClose = () => {
    if (submitting) return;
    if (done) {
      setMemo("");
      setFiles([]);
      setDone(false);
    }
    onClose?.();
  };

  const handlePickFiles = (event) => {
    const incoming = Array.from(event.target.files || []);
    event.target.value = "";
    if (!incoming.length) return;
    setError("");
    const accepted = [];
    for (const f of incoming) {
      if (!ALLOWED_EXT_RE.test(f.name || "")) {
        setError("JPG, PNG, WEBP 이미지, PDF 또는 엑셀(.xlsx·.xls) 파일만 첨부할 수 있어요.");
        continue;
      }
      accepted.push(f);
    }
    setFiles((prev) => [...prev, ...accepted].slice(0, MAX_FILES));
  };

  const handleRemoveFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    setError("");
    if (!files.length && !memo.trim()) {
      setError("연금 앱 캡처·파일을 1개 이상 올리거나, 간단 메모를 적어 주세요.");
      return;
    }
    setSubmitting(true);
    try {
      const result = await customerPortalSubmitPensionIntake(
        token,
        {
          birth_year: birthYear.trim(),
          household_type: householdType,
          retire_age: Number(retireAge) || 60,
          target_monthly_cost_man: Number(targetMonthlyCost) || 297,
          income_bracket: incomeBracket,
          memo: memo.trim(),
        },
        files,
      );
      setDone(true);
      onSubmitted?.(result);
    } catch (err) {
      setError(portalError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ pb: 1, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <SavingsRoundedIcon sx={{ color: themeColor }} />
          <Typography variant="subtitle1" fontWeight={900}>
            1분 은퇴·연금 자료 보내기
          </Typography>
        </Stack>
        <IconButton size="small" onClick={handleClose} disabled={submitting} aria-label="닫기">
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ px: 2, py: 2 }}>
        {done ? (
          <Stack spacing={1.5} alignItems="center" textAlign="center" sx={{ py: 3 }}>
            <CheckCircleRoundedIcon sx={{ fontSize: 52, color: "#16a34a" }} />
            <Typography variant="subtitle1" fontWeight={900}>
              자료가 안전하게 전달됐어요!
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>
              {agentName} 설계사님이 보내주신 연금 정보를 확인해{" "}
              <strong>맞춤 은퇴·연금 통합 브리핑</strong>을 준비해 드릴게요.
            </Typography>
            <Typography variant="caption" color="text.secondary">
              첨부된 파일은 암호화되어 담당 설계사님 외에는 열람할 수 없습니다.
            </Typography>
          </Stack>
        ) : (
          <Stack spacing={1.75}>
            <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.5 }}>
              복잡한 서류 없이 <strong>앱 화면 캡처 사진</strong>이나 <strong>엑셀/PDF</strong>만 올려주시면
              국민·퇴직·개인연금을 합쳐서 은퇴 후 월 수령액을 한눈에 정리해 드려요.
            </Typography>

            {error && <Alert severity="error" sx={{ py: 0.5 }}>{error}</Alert>}

            {/* 출생연도 & 가구 유형 */}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr auto" }, gap: 1, alignItems: "center" }}>
              <TextField
                label="출생연도"
                size="small"
                type="number"
                placeholder="예: 1978"
                value={birthYear}
                onChange={(e) => setBirthYear(e.target.value.slice(0, 4))}
                inputProps={{ min: 1930, max: 2010, inputMode: "numeric" }}
                fullWidth
              />
              <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0.75 }}>
                {["부부", "1인"].map((type) => (
                  <Chip
                    key={type}
                    label={`${type} 가구`}
                    clickable
                    color={householdType === type ? "primary" : "default"}
                    variant={householdType === type ? "filled" : "outlined"}
                    onClick={() => setHouseholdType(type)}
                    sx={{ fontWeight: 700, height: 38 }}
                  />
                ))}
              </Box>
            </Box>

            {/* 희망 은퇴 나이 */}
            <Box>
              <Typography variant="caption" fontWeight={800} display="block" sx={{ mb: 0.5 }}>
                희망 은퇴 나이
              </Typography>
              <Stack direction="row" spacing={0.75} alignItems="center">
                {RETIRE_AGE_PRESETS.map((age) => (
                  <Chip
                    key={age}
                    size="small"
                    clickable
                    label={`${age}세`}
                    color={Number(retireAge) === age ? "primary" : "default"}
                    variant={Number(retireAge) === age ? "filled" : "outlined"}
                    onClick={() => setRetireAge(String(age))}
                    sx={{ fontWeight: 700 }}
                  />
                ))}
                <TextField
                  size="small"
                  type="number"
                  value={retireAge}
                  onChange={(e) => setRetireAge(e.target.value)}
                  inputProps={{ min: 45, max: 80 }}
                  InputProps={{ endAdornment: <Typography variant="caption" color="text.secondary">세</Typography> }}
                  sx={{ width: 92, ml: "auto !important" }}
                />
              </Stack>
            </Box>

            {/* 희망 월 생활비 */}
            <Box>
              <Typography variant="caption" fontWeight={800} display="block" sx={{ mb: 0.5 }}>
                은퇴 후 희망 월 생활비 (현재 물가 기준)
              </Typography>
              <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mb: 0.75 }}>
                {LIVING_COST_PRESETS.map((preset) => (
                  <Chip
                    key={preset.label}
                    size="small"
                    clickable
                    label={preset.label}
                    color={Number(targetMonthlyCost) === preset.value ? "primary" : "default"}
                    variant={Number(targetMonthlyCost) === preset.value ? "filled" : "outlined"}
                    onClick={() => {
                      setTargetMonthlyCost(String(preset.value));
                      setHouseholdType(preset.household);
                    }}
                    sx={{ fontSize: 11, fontWeight: 700 }}
                  />
                ))}
              </Stack>
              <TextField
                fullWidth
                size="small"
                type="number"
                value={targetMonthlyCost}
                onChange={(e) => setTargetMonthlyCost(e.target.value)}
                inputProps={{ min: 50, max: 2000 }}
                InputProps={{
                  endAdornment: <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>만 원 / 월</Typography>,
                }}
              />
            </Box>

            {/* 소득 구간 */}
            <TextField
              select
              fullWidth
              size="small"
              label="소득 구간 (세액공제율 계산용)"
              value={incomeBracket}
              onChange={(e) => setIncomeBracket(e.target.value)}
              SelectProps={{
                MenuProps: {
                  PaperProps: { sx: { maxWidth: "calc(100vw - 24px)" } },
                },
              }}
            >
              {INCOME_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value} sx={{ fontSize: 13, whiteSpace: "normal" }}>
                  {opt.label}
                </MenuItem>
              ))}
            </TextField>

            {/* 30초 캡처 가이드 */}
            <Paper variant="outlined" sx={{ borderRadius: 2, overflow: "hidden", borderColor: "#bfdbfe", bgcolor: "#f8fbff" }}>
              <Button
                fullWidth
                size="small"
                onClick={() => setGuideOpen((v) => !v)}
                startIcon={<HelpOutlineRoundedIcon fontSize="small" />}
                endIcon={guideOpen ? <ExpandLessRoundedIcon /> : <ExpandMoreRoundedIcon />}
                sx={{ justifyContent: "space-between", px: 1.25, py: 0.9, fontWeight: 800, color: themeColor }}
              >
                30초 캡처 가이드 (어디서 찾나요?)
              </Button>
              <Collapse in={guideOpen}>
                <Box sx={{ px: 1.5, pb: 1.25, fontSize: 12, color: "text.secondary", lineHeight: 1.6 }}>
                  <Box sx={{ mb: 0.75 }}>
                    <strong>① 내 곁에 국민연금 앱</strong><br />
                    로그인 → [예상연금액 조회] 화면 캡처 1장
                  </Box>
                  <Box sx={{ mb: 0.75 }}>
                    <strong>② 토스 · 카카오페이 「내 연금」</strong><br />
                    [연금] 메뉴 → 퇴직·개인연금 목록 화면 캡처
                  </Box>
                  <Box>
                    <strong>③ 금감원 통합연금포털 (PC)</strong><br />
                    100lifeplan.fss.or.kr → [내연금조회] → <strong>엑셀(.xlsx) 또는 PDF</strong> 저장 후 첨부
                  </Box>
                </Box>
              </Collapse>
            </Paper>

            {/* 파일 첨부 */}
            <Box>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
                <Typography variant="caption" fontWeight={800}>
                  캡처 사진 · 엑셀 · PDF 첨부 (최대 {MAX_FILES}개)
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {files.length} / {MAX_FILES}
                </Typography>
              </Stack>
              <input
                ref={fileInputRef}
                type="file"
                hidden
                multiple
                accept="image/jpeg,image/png,image/webp,.pdf,.xlsx,.xls"
                onChange={handlePickFiles}
              />
              <Button
                fullWidth
                variant="outlined"
                startIcon={<UploadFileRoundedIcon />}
                disabled={files.length >= MAX_FILES || submitting}
                onClick={() => fileInputRef.current?.click()}
                sx={{ borderStyle: "dashed", borderRadius: 2, py: 1.1, fontWeight: 800 }}
              >
                사진·파일 선택하기
              </Button>
              {files.length > 0 && (
                <Stack spacing={0.5} sx={{ mt: 0.75 }}>
                  {files.map((f, idx) => (
                    <Stack
                      key={`${f.name}-${idx}`}
                      direction="row"
                      alignItems="center"
                      justifyContent="space-between"
                      sx={{ px: 1, py: 0.5, borderRadius: 1.5, bgcolor: "#f1f5f9" }}
                    >
                      <Typography variant="caption" noWrap sx={{ flex: 1, fontWeight: 600 }}>
                        {f.name}
                      </Typography>
                      <IconButton size="small" onClick={() => handleRemoveFile(idx)} aria-label="파일 삭제">
                        <DeleteOutlineRoundedIcon sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Stack>
                  ))}
                </Stack>
              )}
            </Box>

            {/* 간단 메모 */}
            <TextField
              fullWidth
              size="small"
              multiline
              minRows={2}
              label="간단 메모 (파일이 없으면 대략 적어주셔도 돼요)"
              placeholder="예: 국민연금 140만 예상, 현직장 DC 6,000만 원, 연금저축 월 30만 납입 중"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
            />
          </Stack>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 2, py: 1.25 }}>
        {done ? (
          <Button fullWidth variant="contained" onClick={handleClose} sx={{ bgcolor: themeColor, fontWeight: 800 }}>
            확인
          </Button>
        ) : (
          <>
            <Button onClick={handleClose} disabled={submitting}>취소</Button>
            <Button
              variant="contained"
              onClick={handleSubmit}
              disabled={submitting}
              sx={{ bgcolor: themeColor, fontWeight: 800, minWidth: 120 }}
            >
              {submitting ? "전송 중..." : "안전하게 보내기"}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
