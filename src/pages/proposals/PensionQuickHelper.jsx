/* eslint-disable react/prop-types */
import { useState } from "react";
import { Link } from "react-router-dom";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import BoltRoundedIcon from "@mui/icons-material/BoltRounded";
import CalculateRoundedIcon from "@mui/icons-material/CalculateRounded";
import DescriptionRoundedIcon from "@mui/icons-material/DescriptionRounded";
import ExpandLessRoundedIcon from "@mui/icons-material/ExpandLessRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import LightbulbRoundedIcon from "@mui/icons-material/LightbulbRounded";
import {
  Alert,
  Box,
  Button,
  Chip,
  Collapse,
  Grid,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";

export function isPensionBriefingPrompt(promptOption) {
  const keys = new Set((promptOption?.input_schema || []).map((field) => field.key));
  return keys.has("birth_year") && keys.has("target_monthly_cost") && keys.has("quick_pension_info");
}

const LIVING_COST_PRESETS = [
  { label: "1인 최소 136만", value: 136, household: "1인" },
  { label: "1인 적정 192만", value: 192, household: "1인" },
  { label: "부부 최소 217만", value: 217, household: "부부" },
  { label: "부부 적정 297만", value: 297, household: "부부" },
  { label: "부부 여유 380만", value: 380, household: "부부" },
];

const RETIRE_AGE_PRESETS = [
  { label: "조기 55세", value: 55 },
  { label: "직장인 표준 60세", value: 60 },
  { label: "자영업 65세", value: 65 },
];

const INCOME_OPTIONS = [
  "모름 (13.2% 기준)",
  "총급여 5,500만 / 종합소득 4,500만 이하 (16.5%)",
  "총급여 5,500만 / 종합소득 4,500만 초과 (13.2%)",
];

export const QUICK_EXAMPLES = {
  office40: {
    customer_name: "박준호",
    birth_year: "1982",
    household_type: "부부",
    retire_age: "60",
    target_monthly_cost: "350",
    income_bracket: "총급여 5,500만 / 종합소득 4,500만 초과 (13.2%)",
    national_monthly: "138",
    retirement_balance: "5800",
    retirement_monthly: "55",
    personal_balance: "1800",
    personal_monthly: "30",
    quick_pension_info:
      "부부 가구. 국민연금 65세 월 138만 예상. 퇴직연금 DC 5,800만(월 55만 적립). 연금저축펀드 1,800만(월 30만 납입).",
  },
  preRetire50: {
    customer_name: "김민수",
    birth_year: "1972",
    household_type: "부부",
    retire_age: "60",
    target_monthly_cost: "380",
    income_bracket: "총급여 5,500만 / 종합소득 4,500만 초과 (13.2%)",
    national_monthly: "152",
    retirement_balance: "14500",
    retirement_monthly: "0",
    personal_balance: "11500",
    personal_monthly: "30",
    quick_pension_info:
      "부부 가구. 국민연금 65세 월 152만 예상. 직장 DB 예상 퇴직금 1억 4,500만. 연금저축보험 1억 1,500만(월 30만 납입).",
  },
};

export function buildQuickSummaryMemo(v = {}) {
  const parts = [];
  parts.push(`${v.household_type === "1인" ? "1인" : "부부"} 가구.`);
  if (Number(v.national_monthly) > 0) parts.push(`국민연금 월 ${Number(v.national_monthly)}만원 예상.`);
  if (Number(v.retirement_balance) > 0 || Number(v.retirement_monthly) > 0) {
    parts.push(`퇴직연금 ${Number(v.retirement_balance || 0)}만원(월 ${Number(v.retirement_monthly || 0)}만원 적립).`);
  }
  if (Number(v.personal_balance) > 0 || Number(v.personal_monthly) > 0) {
    parts.push(`개인연금 ${Number(v.personal_balance || 0)}만원(월 ${Number(v.personal_monthly || 0)}만원 납입).`);
  }
  if (parts.length === 1) parts.push("간편 입력 퀵 진단.");
  return parts.join(" ");
}

export default function PensionQuickHelper({
  mode = "quick",
  onModeChange = () => {},
  values = {},
  disabled = false,
  onPatchValues,
  precisionPointCost = 10,
}) {
  const [estimatorOpen, setEstimatorOpen] = useState(false);
  const [salary, setSalary] = useState("450");
  const [tenure, setTenure] = useState("10");
  const [monthlyPersonal, setMonthlyPersonal] = useState("30");

  const parsedSalary = Math.max(0, Number(salary) || 0);
  const parsedTenure = Math.max(0, Number(tenure) || 0);
  const parsedPersonal = Math.max(0, Number(monthlyPersonal) || 0);

  const estNational = Math.min(170, Math.max(50, Math.round(Math.min(parsedSalary, 617) * 0.26)));
  const estRetireBal = Math.round(parsedSalary * parsedTenure);
  const estRetireMonthly = Math.round(parsedSalary / 12);

  const patchWithMemo = (patch) => {
    const merged = { ...values, ...patch };
    onPatchValues({
      ...patch,
      quick_pension_info: buildQuickSummaryMemo(merged),
    });
  };

  const applyEstimate = () => {
    patchWithMemo({
      national_monthly: String(estNational),
      retirement_balance: String(estRetireBal),
      retirement_monthly: String(estRetireMonthly),
      personal_monthly: String(parsedPersonal),
    });
  };

  const household = values.household_type === "1인" ? "1인" : "부부";

  return (
    <Paper
      variant="outlined"
      sx={{
        borderRadius: "16px",
        borderColor: mode === "quick" ? "#6EE7B7" : "#93C5FD",
        bgcolor: mode === "quick" ? "#F0FDF4" : "#F0F7FF",
        overflow: "hidden",
      }}
    >
      <Tabs
        value={mode}
        onChange={(_e, next) => onModeChange(next)}
        variant="fullWidth"
        sx={{
          bgcolor: "#FFFFFF",
          borderBottom: "1px solid",
          borderColor: "divider",
          minHeight: 48,
          "& .MuiTab-root": { minHeight: 48, fontWeight: 850, fontSize: { xs: 12.5, sm: 13.5 } },
        }}
      >
        <Tab
          value="quick"
          icon={<BoltRoundedIcon fontSize="small" sx={{ color: mode === "quick" ? "#059669" : undefined }} />}
          iconPosition="start"
          label="1분 무료 퀵 진단 (0꼬막 · 1초)"
          sx={{ color: mode === "quick" ? "#047857 !important" : "text.secondary" }}
        />
        <Tab
          value="precision"
          icon={<DescriptionRoundedIcon fontSize="small" sx={{ color: mode === "precision" ? "#1D4ED8" : undefined }} />}
          iconPosition="start"
          label={`실제 자료 AI 정밀 (${precisionPointCost}꼬막)`}
          sx={{ color: mode === "precision" ? "#1D4ED8 !important" : "text.secondary" }}
        />
      </Tabs>

      <Box sx={{ p: { xs: 1.5, sm: 2 } }}>
        {mode === "precision" ? (
          <Stack spacing={1.25}>
            <Alert severity="info" icon={<AutoAwesomeRoundedIcon fontSize="small" />} sx={{ borderRadius: "12px", py: 0.5 }}>
              <strong>국민연금 앱 캡처, 통합연금포털 엑셀(.xlsx)·PDF, 신규 연금 제안서 PDF</strong>를 아래에 올리면
              AI가 모든 계좌와 특약을 자동 추출해 2차 소득절벽·세금·건보료까지 정밀 분석합니다.
            </Alert>
            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                고객에게 자료가 없다면 포털 링크로 1분 만에 받아보세요.
              </Typography>
              <Button
                component={Link}
                to="/crm/portal?tab=links"
                size="small"
                variant="outlined"
                sx={{ borderRadius: "999px", fontWeight: 800, bgcolor: "#FFFFFF" }}
              >
                고객 포털 요청 링크 보내기
              </Button>
            </Stack>
          </Stack>
        ) : (
          <Stack spacing={1.5}>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1}
              justifyContent="space-between"
              alignItems={{ xs: "flex-start", sm: "center" }}
            >
              <Typography variant="caption" fontWeight={850} color="#065F46">
                ⚡ 꼬막 차감 없이 · AI 대기 없이 숫자만 넣으면 1초 만에 4페이지 브리핑이 완성됩니다.
              </Typography>
              <Stack direction="row" spacing={0.65} flexWrap="wrap" useFlexGap>
                <Button
                  size="small"
                  variant="outlined"
                  disabled={disabled}
                  onClick={() => onPatchValues(QUICK_EXAMPLES.office40)}
                  sx={{ borderRadius: "999px", fontSize: 11.5, fontWeight: 800, bgcolor: "#FFFFFF", py: 0.25 }}
                >
                  연습 예시: 40대 직장인
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  disabled={disabled}
                  onClick={() => onPatchValues(QUICK_EXAMPLES.preRetire50)}
                  sx={{ borderRadius: "999px", fontSize: 11.5, fontWeight: 800, bgcolor: "#FFFFFF", py: 0.25 }}
                >
                  연습 예시: 50대 은퇴 직전
                </Button>
              </Stack>
            </Stack>

            {/* 1. 기본 정보 */}
            <Grid container spacing={1}>
              <Grid item xs={12} sm={4}>
                <TextField
                  size="small"
                  fullWidth
                  label="고객명 (선택)"
                  placeholder="비워두면 '고객님'"
                  value={values.customer_name || ""}
                  disabled={disabled}
                  onChange={(e) => patchWithMemo({ customer_name: e.target.value })}
                  sx={{ bgcolor: "#FFFFFF" }}
                />
              </Grid>
              <Grid item xs={6} sm={4}>
                <TextField
                  size="small"
                  fullWidth
                  required
                  type="number"
                  label="출생연도 (4자리)"
                  placeholder="예: 1982"
                  value={values.birth_year || ""}
                  disabled={disabled}
                  onChange={(e) => patchWithMemo({ birth_year: e.target.value.slice(0, 4) })}
                  sx={{ bgcolor: "#FFFFFF" }}
                />
              </Grid>
              <Grid item xs={6} sm={4}>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ height: "100%" }}>
                  {["부부", "1인"].map((type) => (
                    <Chip
                      key={type}
                      label={`${type} 가구`}
                      clickable={!disabled}
                      disabled={disabled}
                      color={household === type ? "success" : "default"}
                      variant={household === type ? "filled" : "outlined"}
                      onClick={() => patchWithMemo({ household_type: type })}
                      sx={{ flex: 1, height: 38, fontWeight: 800, bgcolor: household === type ? undefined : "#FFFFFF" }}
                    />
                  ))}
                </Stack>
              </Grid>
            </Grid>

            {/* 2. 은퇴 나이 & 희망 월 생활비 */}
            <Grid container spacing={1.25}>
              <Grid item xs={12} sm={5}>
                <Typography variant="caption" fontWeight={800} color="#334155" display="block" sx={{ mb: 0.5 }}>
                  희망 은퇴 나이
                </Typography>
                <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap alignItems="center">
                  {RETIRE_AGE_PRESETS.map((preset) => {
                    const active = String(values.retire_age || "60") === String(preset.value);
                    return (
                      <Chip
                        key={preset.value}
                        label={preset.label}
                        size="small"
                        clickable={!disabled}
                        disabled={disabled}
                        color={active ? "success" : "default"}
                        variant={active ? "filled" : "outlined"}
                        onClick={() => patchWithMemo({ retire_age: String(preset.value) })}
                        sx={{ fontWeight: 750, bgcolor: active ? undefined : "#FFFFFF" }}
                      />
                    );
                  })}
                  <TextField
                    size="small"
                    type="number"
                    value={values.retire_age || "60"}
                    disabled={disabled}
                    onChange={(e) => patchWithMemo({ retire_age: e.target.value })}
                    sx={{ width: 72, bgcolor: "#FFFFFF" }}
                    InputProps={{ endAdornment: <Typography variant="caption">세</Typography> }}
                  />
                </Stack>
              </Grid>
              <Grid item xs={12} sm={7}>
                <Typography variant="caption" fontWeight={800} color="#334155" display="block" sx={{ mb: 0.5 }}>
                  희망 월 생활비 (오늘 돈 기준 · 만원)
                </Typography>
                <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap alignItems="center" sx={{ mb: 0.6 }}>
                  {LIVING_COST_PRESETS.map((preset) => {
                    const active = String(values.target_monthly_cost || "") === String(preset.value);
                    return (
                      <Chip
                        key={preset.value}
                        label={preset.label}
                        size="small"
                        clickable={!disabled}
                        disabled={disabled}
                        color={active ? "success" : "default"}
                        variant={active ? "filled" : "outlined"}
                        onClick={() => patchWithMemo({ target_monthly_cost: String(preset.value), household_type: preset.household })}
                        sx={{ fontSize: 11, fontWeight: 750, bgcolor: active ? undefined : "#FFFFFF" }}
                      />
                    );
                  })}
                </Stack>
                <TextField
                  size="small"
                  fullWidth
                  required
                  type="number"
                  placeholder="예: 297"
                  value={values.target_monthly_cost || ""}
                  disabled={disabled}
                  onChange={(e) => patchWithMemo({ target_monthly_cost: e.target.value })}
                  InputProps={{ endAdornment: <Typography variant="caption" sx={{ whiteSpace: "nowrap" }}>만 원 / 월</Typography> }}
                  sx={{ bgcolor: "#FFFFFF" }}
                />
              </Grid>
            </Grid>

            {/* 3. 3층 연금 간편 입력 카드 */}
            <Paper variant="outlined" sx={{ p: 1.25, borderRadius: "12px", bgcolor: "#FFFFFF", borderColor: "#CBD5E1" }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }} flexWrap="wrap" gap={0.5}>
                <Typography variant="caption" fontWeight={900} color="#0F294A">
                  3층 연금 숫자 간편 입력 (모르는 칸은 비워두셔도 됩니다)
                </Typography>
                <Button
                  size="small"
                  color="success"
                  startIcon={<CalculateRoundedIcon fontSize="small" />}
                  endIcon={estimatorOpen ? <ExpandLessRoundedIcon /> : <ExpandMoreRoundedIcon />}
                  onClick={() => setEstimatorOpen((prev) => !prev)}
                  sx={{ fontWeight: 800, py: 0.1 }}
                >
                  월급으로 자동 계산
                </Button>
              </Stack>

              <Collapse in={estimatorOpen}>
                <Box sx={{ p: 1.25, mb: 1.25, borderRadius: "10px", bgcolor: "#F8FAFC", border: "1px dashed #94A3B8" }}>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                    <TextField size="small" type="number" label="현재 세전 월급 (만원)" value={salary} disabled={disabled} onChange={(e) => setSalary(e.target.value)} fullWidth sx={{ bgcolor: "#FFFFFF" }} />
                    <TextField size="small" type="number" label="근속연수 (년)" value={tenure} disabled={disabled} onChange={(e) => setTenure(e.target.value)} fullWidth sx={{ bgcolor: "#FFFFFF" }} />
                    <TextField size="small" type="number" label="월 개인연금 (만원)" value={monthlyPersonal} disabled={disabled} onChange={(e) => setMonthlyPersonal(e.target.value)} fullWidth sx={{ bgcolor: "#FFFFFF" }} />
                  </Stack>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1} justifyContent="space-between" alignItems={{ xs: "stretch", sm: "center" }} sx={{ mt: 1 }}>
                    <Typography variant="caption" color="#334155" fontWeight={700}>
                      <LightbulbRoundedIcon sx={{ fontSize: 14, verticalAlign: "middle", color: "#D97706", mr: 0.4 }} />
                      추정: 국민 <strong>월 {estNational}만</strong> · 퇴직 <strong>약 {estRetireBal.toLocaleString("ko-KR")}만</strong>(월 +{estRetireMonthly}만)
                    </Typography>
                    <Button size="small" variant="contained" color="success" disabled={disabled || parsedSalary <= 0} onClick={applyEstimate} sx={{ borderRadius: "8px", fontWeight: 800 }}>
                      위 숫자로 채우기
                    </Button>
                  </Stack>
                </Box>
              </Collapse>

              <Grid container spacing={1}>
                <Grid item xs={12} sm={4}>
                  <Box sx={{ p: 1, borderRadius: "10px", bgcolor: "#EFF6FF", border: "1px solid #BFDBFE", height: "100%" }}>
                    <Typography variant="caption" fontWeight={900} color="#1D4ED8" display="block" sx={{ mb: 0.75 }}>
                      1층 · 국민연금
                    </Typography>
                    <TextField
                      size="small"
                      fullWidth
                      type="number"
                      label="예상 월 수령액 (만원)"
                      placeholder="예: 138"
                      value={values.national_monthly || ""}
                      disabled={disabled}
                      onChange={(e) => patchWithMemo({ national_monthly: e.target.value })}
                      sx={{ bgcolor: "#FFFFFF" }}
                    />
                  </Box>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Box sx={{ p: 1, borderRadius: "10px", bgcolor: "#ECFDF5", border: "1px solid #A7F3D0", height: "100%" }}>
                    <Typography variant="caption" fontWeight={900} color="#047857" display="block" sx={{ mb: 0.75 }}>
                      2층 · 퇴직연금 / IRP
                    </Typography>
                    <Stack spacing={0.75}>
                      <TextField
                        size="small"
                        fullWidth
                        type="number"
                        label="현재 적립/예상금 (만원)"
                        placeholder="예: 5800"
                        value={values.retirement_balance || ""}
                        disabled={disabled}
                        onChange={(e) => patchWithMemo({ retirement_balance: e.target.value })}
                        sx={{ bgcolor: "#FFFFFF" }}
                      />
                      <TextField
                        size="small"
                        fullWidth
                        type="number"
                        label="월 추가 적립액 (만원)"
                        placeholder="예: 55"
                        value={values.retirement_monthly || ""}
                        disabled={disabled}
                        onChange={(e) => patchWithMemo({ retirement_monthly: e.target.value })}
                        sx={{ bgcolor: "#FFFFFF" }}
                      />
                    </Stack>
                  </Box>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Box sx={{ p: 1, borderRadius: "10px", bgcolor: "#F5F3FF", border: "1px solid #DDD6FE", height: "100%" }}>
                    <Typography variant="caption" fontWeight={900} color="#6D28D9" display="block" sx={{ mb: 0.75 }}>
                      3층 · 개인연금
                    </Typography>
                    <Stack spacing={0.75}>
                      <TextField
                        size="small"
                        fullWidth
                        type="number"
                        label="현재 적립금 (만원)"
                        placeholder="예: 1800"
                        value={values.personal_balance || ""}
                        disabled={disabled}
                        onChange={(e) => patchWithMemo({ personal_balance: e.target.value })}
                        sx={{ bgcolor: "#FFFFFF" }}
                      />
                      <TextField
                        size="small"
                        fullWidth
                        type="number"
                        label="월 납입액 (만원)"
                        placeholder="예: 30"
                        value={values.personal_monthly || ""}
                        disabled={disabled}
                        onChange={(e) => patchWithMemo({ personal_monthly: e.target.value })}
                        sx={{ bgcolor: "#FFFFFF" }}
                      />
                    </Stack>
                  </Box>
                </Grid>
              </Grid>
            </Paper>

            {/* 4. 소득 구간 */}
            <TextField
              select
              size="small"
              fullWidth
              label="연말정산 소득 구간 (세액공제 환급액 계산용)"
              value={values.income_bracket || INCOME_OPTIONS[0]}
              disabled={disabled}
              onChange={(e) => patchWithMemo({ income_bracket: e.target.value })}
              sx={{ bgcolor: "#FFFFFF" }}
            >
              {INCOME_OPTIONS.map((opt) => (
                <MenuItem key={opt} value={opt} sx={{ fontSize: 13 }}>
                  {opt}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        )}
      </Box>
    </Paper>
  );
}
