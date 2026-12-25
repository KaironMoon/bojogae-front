/* eslint-disable react/prop-types */
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Collapse,
  Container,
  Divider,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import AnalyticsOutlinedIcon from "@mui/icons-material/AnalyticsOutlined";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import CompareArrowsRoundedIcon from "@mui/icons-material/CompareArrowsRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import ShareOutlinedIcon from "@mui/icons-material/ShareOutlined";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import {
  CaregiverCoverageBars,
  InsurerThemeHeatmap,
  PriceRangeBar,
  PriceRangeLegend,
  ThemeBriefingVisuals,
  UwTrafficLightBoard,
  ValueQuadrantChart,
} from "./MarketVisuals";
import {
  TrendCustomerBar,
  TrendCustomerPickerDialog,
} from "./TrendCustomerBar";
import {
  ClientShareDialog,
  ExecutiveSummaryCard,
  InsurerSideBySideDialog,
  JargonTooltip,
  PinnedCompareBar,
} from "./TrendActionDialogs";
import {
  buildAssistantBriefingPrompt,
  buildCustomerShareText,
  buildShareRowsFromItems,
  downloadSummaryCardPng,
  extractCustomerTrendProfile,
  getFilterableTagsForRider,
} from "./customer-profile-utils";

import { crmGet } from "@/services/crm-service";
import {
  MAX_TALK_COMPOSE_CHARS,
  createTalkComposeHandoff,
  isMobileShareEnvironment,
  launchBojogaeTalk,
  normalizeTalkComposeText,
  shareMessageOnMobile,
  talkComposeError,
} from "@/services/talk-compose";
import {
  getCaregiverFullsetComparison,
  getMarketTaxonomy,
  getMarketTrends,
  getRiderBenchmarks,
  recommendInsuranceByProfile,
} from "@/services/proposal-market-service";

const FALLBACK_THEMES = [
  {
    code: "CANCER_NON_REIMBURSED_TX",
    label: "비급여 암 통합치료 (비통치·중입자)",
    short_label: "비급여 암 통합치료",
    group: "핵심 보장",
    description: "연간 통합형(비통치)·정액 특정치료(비특치·비주치)·중입자·표적항암 항목별 비교",
    primary_rider_code: "CANCER_NON_REIMBURSED",
    comparison_mode: "COMPONENT_MATRIX",
  },
  {
    code: "CANCER_INTEGRATED_TX",
    label: "통합암 진단비 (부위별 풀세트)",
    short_label: "통합암 진단비",
    group: "핵심 보장",
    description: "위·폐·간·대장·생식기 등 원발부위별 반복 보장되는 통합암 진단비 풀세트 비교",
    primary_rider_code: "CANCER_INTEGRATED",
    comparison_mode: "COMPONENT_MATRIX",
  },
  {
    code: "CIRCULATORY_TX",
    label: "순환계 통합치료 (순통치 · 순주치)",
    short_label: "순환계 통합치료",
    group: "핵심 보장",
    description: "연간 한도 통합형(5천 기준)과 정액 주요치료비(1천 기준)를 분리해 공정 비교",
    primary_rider_code: "CIRCULATORY_TX",
    comparison_mode: "COMPONENT_MATRIX",
  },
  {
    code: "CAREGIVER",
    label: "간병인 사용일당 · 간호간병",
    short_label: "간병인 · 간호간병",
    group: "핵심 보장",
    description: "체증형·요양병원 포함/제외·가족간병 인정·페이백 조건 비교",
    primary_rider_code: "CAREGIVER_DAILY",
    comparison_mode: "FULLSET_MATRIX",
  },
  {
    code: "CANCER_DIAG_SET",
    label: "암 진단비 (일반암 · 유사암)",
    short_label: "암 진단비",
    group: "핵심 보장",
    description: "일반암 1천만당 · 유사암 1천만당 단가와 표준세트(암 3천+유사 1천) 공정 비교",
    primary_rider_code: "CANCER_DIAG",
    comparison_mode: "COMPONENT_MATRIX",
  },
  {
    code: "BRAIN_HEART_DIAG",
    label: "뇌 · 심장 진단비 (뇌혈관 · 허혈성)",
    short_label: "뇌·심 진단비",
    group: "핵심 보장",
    description: "뇌혈관질환 · 허혈성심장질환 1천만당 단가와 2대 표준세트(뇌 1천+심 1천) 비교",
    primary_rider_code: "BRAIN_VASCULAR",
    comparison_mode: "COMPONENT_MATRIX",
  },
  {
    code: "DEMENTIA_LTC",
    label: "치매 · 재가(장기요양)",
    short_label: "치매 · 재가급여",
    group: "핵심 보장",
    description: "장기요양등급 재가·시설급여, 경증·중증 치매 및 레켐비 치료",
    primary_rider_code: "LTC_MONTHLY_CARE",
    comparison_mode: "COMPONENT_MATRIX",
  },
  {
    code: "SURGERY",
    label: "질병 · 상해 수술비",
    short_label: "질병·상해 수술비",
    group: "핵심 보장",
    description: "질병·상해 종수술(1~5종) 및 일반 수술비(회당 30만) 분리 비교",
    primary_rider_code: "DISEASE_SURGERY_KIND",
    comparison_mode: "COMPONENT_MATRIX",
  },
];

const QUICK_RIDER_CODES = [
  "CAREGIVER_FULLSET",
  "CAREGIVER_DAILY",
  "CAREGIVER_YOYANG",
  "NURSING_CARE",
  "CANCER_NON_REIMBURSED",
  "CANCER_NON_REIMBURSED_FIXED",
  "CANCER_INTEGRATED",
  "CANCER_HEAVY_ION",
  "CIRCULATORY_TX",
  "CIRCULATORY_MAJOR_TX",
  "CANCER_DIAG",
  "SIMILAR_CANCER",
  "BRAIN_VASCULAR",
  "ISCHEMIC_HEART",
  "LTC_MONTHLY_CARE",
  "DISEASE_SURGERY_KIND",
  "DISEASE_SURGERY",
];

function sampleConfidenceChip(count, minSample = 3, stableSample = 10) {
  const n = Number(count || 0);
  if (n >= stableSample) return { label: `안정 ${n}건`, color: "success" };
  if (n >= minSample) return { label: `초기 참고 ${n}건`, color: "primary" };
  return { label: `소수 참고 ${n}건`, color: "default" };
}

function formatKrw(value) {
  if (value === null || value === undefined) return "-";
  const num = Number(value);
  if (!Number.isFinite(num)) return "-";
  if (num >= 100_000_000) {
    const eok = Math.floor(num / 100_000_000);
    const man = Math.round((num % 100_000_000) / 10_000);
    return man > 0 ? `${eok}억 ${man.toLocaleString("ko-KR")}만 원` : `${eok}억 원`;
  }
  if (num >= 10_000 && num % 10_000 === 0) {
    return `${(num / 10_000).toLocaleString("ko-KR")}만 원`;
  }
  return `${num.toLocaleString("ko-KR")}원`;
}

function formatRoughMan(value) {
  if (value === null || value === undefined) return "-";
  const num = Number(value);
  if (!Number.isFinite(num)) return "-";
  if (num < 10_000) return `${num.toLocaleString("ko-KR")}원`;
  const man = Math.round(num / 1_000) / 10;
  const formatted = man.toLocaleString("ko-KR", {
    minimumFractionDigits: Number.isInteger(man) ? 0 : 1,
    maximumFractionDigits: 1,
  });
  return `${formatted}만 원`;
}

function formatPriceBand(low, high) {
  if (low == null || high == null) return "-";
  const a = formatRoughMan(low);
  const b = formatRoughMan(high);
  return a === b ? `약 ${a}` : `${a} ~ ${b}대`;
}

function formatWonRange(low, high) {
  if (low == null || high == null) return "-";
  return `${formatKrw(low)} ~ ${formatKrw(high)}`;
}

const UW_LABEL = {
  STANDARD: "표준체",
  "3.0.5": "3.0.5 간편",
  "3.1.5": "3.1.5 간편",
  "3.2.5": "3.2.5 간편",
  "3.3.5": "3.3.5 간편",
  "3.5.5": "3.5.5 간편",
  "3.10.5": "3.10.5 간편",
  ULTRA_SIMPLE: "초간편",
  OTHER_SIMPLE: "기타 간편",
  UNKNOWN: "심사 미상",
};

const REFUND_LABEL = {
  NO_REFUND: "무해지",
  LOW_REFUND: "저해지",
  PARTIAL_REFUND: "일부지급",
  STANDARD: "표준환급",
  UNKNOWN: "환급 미상",
};

const RENEWAL_LABEL = {
  NON_RENEWAL: "비갱신",
  RENEWAL: "갱신형",
  MIXED: "혼합",
};

const MATURITY_LABEL = {
  AUTO: "동일 만기 자동",
  ALL: "전체 만기",
  "100Y": "100세만기",
  "90Y": "90세만기",
  "95Y": "95세만기",
  "80Y": "80세만기",
  "70Y": "70세만기",
  WHOLE: "종신",
  TERM_20Y: "20년만기",
  TERM_15Y: "15년만기",
  TERM_10Y: "10년만기",
  TERM_SHORT: "단기(1~5년)",
  OTHER: "기타 만기",
};

const MATURITY_SHORT_LABEL = {
  "100Y": "100세",
  "90Y": "90세",
  "95Y": "95세",
  "80Y": "80세",
  "70Y": "70세",
  WHOLE: "종신",
  TERM_20Y: "20년",
  TERM_15Y: "15년",
  TERM_10Y: "10년",
  TERM_SHORT: "단기",
};

const MATURITY_AUTO_OPTIONS = [
  { code: "AUTO", label: "자동 (동일 만기 맞춤)" },
  { code: "100Y", label: "100세만기" },
  { code: "90Y", label: "90세만기" },
  { code: "95Y", label: "95세만기" },
  { code: "WHOLE", label: "종신" },
  { code: "TERM_20Y", label: "20년만기" },
  { code: "TERM_10Y", label: "10년만기" },
  { code: "80Y", label: "80세만기" },
  { code: "ALL", label: "전체 만기 (혼합 비교)" },
];

const MATURITY_ALL_OPTIONS = [
  { code: "ALL", label: "전체 만기" },
  { code: "100Y", label: "100세만기" },
  { code: "90Y", label: "90세만기" },
  { code: "95Y", label: "95세만기" },
  { code: "WHOLE", label: "종신" },
  { code: "TERM_20Y", label: "20년만기" },
  { code: "TERM_10Y", label: "10년만기" },
  { code: "80Y", label: "80세만기" },
];

function _formatMixedMaturityChip(observedGroups, dominantGroup) {
  const valid = (observedGroups || []).filter((g) => MATURITY_SHORT_LABEL[g]);
  if (valid.length > 1) {
    return {
      label: `만기 혼합(${valid.map((g) => MATURITY_SHORT_LABEL[g]).join("/")})`,
      mixed: true,
    };
  }
  const single = valid[0] || (MATURITY_SHORT_LABEL[dominantGroup] ? dominantGroup : null);
  if (!single) return null;
  return { label: MATURITY_LABEL[single] || MATURITY_SHORT_LABEL[single], mixed: false };
}

function MaturityBreakdownBar({
  appliedMaturity,
  appliedMaturityLabel,
  breakdown = [],
  hasMixedMaturities = false,
  onSelectMaturity,
}) {
  const validRows = (breakdown || []).filter((row) => Number(row?.count ?? row?.quote_count ?? 0) > 0);
  if (!validRows.length && !hasMixedMaturities) return null;

  return (
    <Box sx={{ mb: 1.5 }}>
      {hasMixedMaturities && (
        <Alert severity="warning" sx={{ mb: 1, py: 0.5, wordBreak: "keep-all" }}>
          현재 비교 결과에 서로 다른 만기(예: 90세·100세·종신 등)가 함께 집계되어 보험료 차이가 커 보일 수 있습니다.
          아래 만기 버튼을 눌러 동일 만기끼리 비교해 보세요.
        </Alert>
      )}
      {validRows.length > 0 && (
        <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
          <Typography variant="caption" fontWeight={750} color="text.secondary">
            만기별 표본{appliedMaturityLabel ? ` · 현재 ${appliedMaturityLabel}` : ""}:
          </Typography>
          {validRows.map((row) => {
            const rowCode = row.code || row.maturity_group;
            const rowCount = row.count ?? row.quote_count ?? 0;
            const selected = appliedMaturity === rowCode;
            const label = row.label || MATURITY_LABEL[rowCode] || rowCode;
            return (
              <Chip
                key={rowCode}
                size="small"
                clickable={Boolean(onSelectMaturity)}
                onClick={onSelectMaturity ? () => onSelectMaturity(rowCode) : undefined}
                color={selected ? "primary" : "default"}
                variant={selected ? "filled" : "outlined"}
                label={`${label} (${rowCount}건 · ${row.insurer_count}개사)`}
                sx={{ fontWeight: selected ? 800 : 600 }}
              />
            );
          })}
          {validRows.length > 1 && onSelectMaturity && (
            <Chip
              size="small"
              clickable
              onClick={() => onSelectMaturity("ALL")}
              color={appliedMaturity === "ALL" ? "warning" : "default"}
              variant={appliedMaturity === "ALL" ? "filled" : "outlined"}
              label="전체 만기 합산"
              sx={{ fontWeight: appliedMaturity === "ALL" ? 800 : 600 }}
            />
          )}
        </Stack>
      )}
    </Box>
  );
}

const SCOPE_LABEL = {
  NEAR_AGE: "인접 연령",
  EXACT_TIER: "동일 심사유형",
  ELIGIBLE_TIERS: "가입가능 심사군",
  SAME_DEMOGRAPHIC_ALL_TIERS: "동일 연령·성별",
  SAME_GENDER_ALL_AGES: "동일 성별 전체 연령",
  SAME_AGE_ALL_GENDERS: "동일 연령 전체 성별",
  MARKET_WIDE: "전체 연령 참고",
};

const GENDER_LABEL = { M: "남", F: "여" };

const CHRONIC_QUICK_PRESETS = [
  {
    key: "htn",
    label: "고혈압",
    offLabel: "고혈압 · 없음",
    onLabel: "고혈압 투약 중",
    matchRe: /고혈압|혈압|I10/i,
    pureRe: /^(?:본태성\s*)?고혈압(?:\s*(?:투약\s*중|투약|약물|경구약|약|복용))?$/i,
  },
  {
    key: "hld",
    label: "고지혈증",
    offLabel: "고지혈증 · 없음",
    onLabel: "고지혈증 투약 중",
    matchRe: /고지혈|이상지질|콜레스테롤|E78/i,
    pureRe: /^(?:고지혈증?|이상지질혈증?)(?:\s*(?:투약\s*중|투약|약물|경구약|약|복용))?$/i,
  },
  {
    key: "dm",
    label: "당뇨",
    offLabel: "당뇨 · 없음",
    onLabel: "당뇨 (경구약)",
    matchRe: /당뇨|인슐린|E10|E11/i,
    pureRe: /^(?:2형\s*)?당뇨(?:병)?(?:\s*(?:투약\s*중|투약|경구약|약))?$/i,
  },
];

const UW_VERDICT_COLOR = {
  PRIORITY_ACCEPT: "success",
  CONDITIONAL_DOCS: "info",
  EXCLUSION_COMPARE: "primary",
  STANDARD_PASS: "default",
  WAIT_OR_DOWNGRADE: "warning",
  DECLINE_RISK: "error",
};

const OPAQUE_MENU_PROPS = {
  PaperProps: {
    sx: {
      bgcolor: "background.paper",
      backgroundImage: "none",
      opacity: 1,
      boxShadow: 6,
    },
  },
};

const THEME_FEATURE_TAG_MAP = {
  CAREGIVER: [
    "CARE_STEP_UP",
    "CARE_NURSING_HOSP",
    "CARE_NURSING_EXCL",
    "CARE_FAMILY_ALLOWED",
    "CARE_PAYBACK",
    "NO_EXEMPT_REDUCE",
    "WAIVER_INCLUDED",
  ],
  CANCER_NON_REIMBURSED_TX: [
    "CANCER_MATURITY_RESET",
    "CANCER_TERM_LIMITED",
    "WAIVER_INCLUDED",
    "NO_EXEMPT_REDUCE",
    "NO_ACCIDENT_CONV",
  ],
  CIRCULATORY_TX: [
    "CIRC_BROAD_ALL",
    "CIRC_2MAJOR_ONLY",
    "CANCER_MATURITY_RESET",
    "CANCER_TERM_LIMITED",
    "WAIVER_INCLUDED",
    "NO_EXEMPT_REDUCE",
  ],
  DRIVER_LIABILITY: [
    "DRIVER_LAWYER_IN_KIND",
    "DRIVER_POLICE_INV",
    "DRIVER_NON_BOARDING",
    "DRIVER_6W_INCL",
    "WAIVER_INCLUDED",
  ],
  CANCER_DIAG_SET: ["WAIVER_INCLUDED", "NO_EXEMPT_REDUCE", "NO_ACCIDENT_CONV", "CARE_PAYBACK"],
  CANCER_INTEGRATED_TX: ["WAIVER_INCLUDED", "NO_EXEMPT_REDUCE", "NO_ACCIDENT_CONV", "CARE_PAYBACK"],
  BRAIN_HEART_DIAG: ["WAIVER_INCLUDED", "NO_EXEMPT_REDUCE", "NO_ACCIDENT_CONV", "CARE_PAYBACK"],
  SURGERY: ["SURG_EVERY_TIME", "SURG_ONCE_PER_YEAR", "WAIVER_INCLUDED", "NO_EXEMPT_REDUCE"],
  DEMENTIA_LTC: ["LTC_COGNITIVE_INCL", "WAIVER_INCLUDED", "NO_EXEMPT_REDUCE", "CARE_PAYBACK"],
  WOMEN: ["WAIVER_INCLUDED", "NO_EXEMPT_REDUCE", "NO_ACCIDENT_CONV", "CARE_PAYBACK"],
  FETAL_CHILD: ["WAIVER_INCLUDED", "NO_EXEMPT_REDUCE", "NO_ACCIDENT_CONV", "CARE_PAYBACK"],
};

const FEATURE_TONE_SX = {
  info: { bgcolor: "rgba(25, 118, 210, 0.08)", borderColor: "primary.light", color: "primary.dark" },
  success: { bgcolor: "rgba(46, 125, 50, 0.08)", borderColor: "success.light", color: "success.dark" },
  warning: { bgcolor: "rgba(237, 108, 2, 0.08)", borderColor: "warning.light", color: "warning.dark" },
  default: {},
};

function unitBasisShortText(basis) {
  switch (basis) {
    case "PER_100M":
      return "연간 1억 원 기준";
    case "PER_50M":
      return "5,000만 원 기준";
    case "PER_200M":
      return "2억 원 기준";
    case "PER_5M":
      return "500만 원당";
    case "PER_200K_DAY":
      return "1일 20만 원 기준";
    case "PER_70K_DAY":
      return "1일 7만 원 기준";
    case "PER_150K_DAY":
      return "1일 15만 원 기준";
    case "PER_50K_DAY":
      return "요양 1일 5만 원 기준";
    case "PER_30K_DAY":
      return "1일 3만 원 기준";
    case "PER_500K_MONTH":
      return "월 50만 원 기준";
    case "PER_300K":
      return "회당 30만 원 기준";
    case "PER_300K_DRIVER":
      return "14급 30만 원 기준";
    case "PER_1M":
      return "100만 원당";
    default:
      return "1,000만 원당";
  }
}

function unitBasisPromptText(basis) {
  switch (basis) {
    case "PER_100M":
      return "연간 1억 원 맞췄을 때";
    case "PER_50M":
      return "5,000만 원 맞췄을 때";
    case "PER_200M":
      return "2억 원 맞췄을 때";
    case "PER_5M":
      return "500만 원 맞췄을 때";
    case "PER_200K_DAY":
      return "1일 20만 원 맞췄을 때";
    case "PER_70K_DAY":
      return "1일 7만 원 맞췄을 때";
    case "PER_150K_DAY":
      return "1일 15만 원 맞췄을 때";
    case "PER_50K_DAY":
      return "요양 1일 5만 원 맞췄을 때";
    case "PER_30K_DAY":
      return "1일 3만 원 맞췄을 때";
    case "PER_500K_MONTH":
      return "월 50만 원 맞췄을 때";
    case "PER_300K":
      return "회당 30만 원 맞췄을 때";
    case "PER_300K_DRIVER":
      return "14급 30만 원 맞췄을 때";
    case "PER_1M":
      return "100만 원 맞췄을 때";
    default:
      return null;
  }
}

function formatPolicyPayment(value, currencyCode, paymentPeriodLabel, isLumpSum) {
  if (value == null || !Number.isFinite(Number(value))) return "-";
  const num = Number(value);
  const lump = Boolean(isLumpSum) || String(paymentPeriodLabel || "").includes("일시납");
  const prefix = lump ? "일시납 " : "월 ";
  if (currencyCode === "USD") {
    // Guard against KRW-converted premiums stored in monthly_premium_krw
    if (num >= 50_000) {
      return `${prefix}약 ${formatKrw(num)} (원화환산)`;
    }
    return `${prefix}$${num.toLocaleString("en-US")}`;
  }
  return `${prefix}${formatKrw(num)}`;
}

function formatCurrencyPremium(value, currencyCode) {
  if (value == null || !Number.isFinite(Number(value))) return "-";
  const num = Number(value);
  if (currencyCode === "USD") {
    if (num >= 50_000) {
      return `원화환산 ${formatKrw(num)}`;
    }
    return `$${num.toLocaleString("en-US")}`;
  }
  return formatKrw(num);
}

function StructuralFeatureChips({
  features = [],
  comparisonNote = "",
  representativeNames = [],
  showRepName = false,
}) {
  const [showNote, setShowNote] = useState(false);
  if (!features?.length && !comparisonNote && (!showRepName || !representativeNames?.length)) {
    return null;
  }
  return (
    <Stack spacing={0.45}>
      <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap alignItems="center">
        {(features || []).slice(0, 4).map((f, idx) => (
          <Chip
            key={`${f.label}-${idx}`}
            size="small"
            label={f.label}
            variant="outlined"
            sx={{ height: 22, fontSize: "0.7rem", fontWeight: 700, ...(FEATURE_TONE_SX[f.tone] || {}) }}
          />
        ))}
        {comparisonNote && (
          <Chip
            size="small"
            clickable
            variant="outlined"
            onClick={() => setShowNote((v) => !v)}
            label={showNote ? "약관 요약 닫기" : "약관 특징"}
            sx={{ height: 22, fontSize: "0.68rem", color: "text.secondary" }}
          />
        )}
      </Stack>
      {showNote && comparisonNote && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.45, wordBreak: "keep-all" }}>
          {comparisonNote}
        </Typography>
      )}
      {showNote && showRepName && representativeNames?.length > 0 && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", fontSize: "0.68rem", opacity: 0.85 }} noWrap title={representativeNames.join(" · ")}>
          대표 특약: {representativeNames[0]}
        </Typography>
      )}
    </Stack>
  );
}

function SampleQuotesPanel({ quotes = [], legacyRiders = [], coverageUnitLabel = "", currencyCode = "KRW" }) {
  if (quotes?.length > 0) {
    return (
      <Stack spacing={1.25}>
        <Typography variant="caption" fontWeight={800}>
          동일·유사 조건 실제 익명 설계 사례 ({quotes.length}건 · 특약 원문 그대로)
        </Typography>
        {quotes.map((q, qIdx) => {
          const specParts = [
            q.insured_age != null ? `만 ${q.insured_age}세` : null,
            GENDER_LABEL[q.gender] || null,
            UW_LABEL[q.underwriting_type] || q.underwriting_type,
            REFUND_LABEL[q.refund_type] || null,
            RENEWAL_LABEL[q.renewal_type] || null,
            q.payment_period_label,
            q.maturity_label,
          ].filter(Boolean);
          return (
            <Paper key={`${q.snapshot_id}-${qIdx}`} variant="outlined" sx={{ p: 1.25, borderRadius: 2, bgcolor: "background.paper" }}>
              <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={0.5} sx={{ mb: 0.75 }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="caption" fontWeight={800} sx={{ display: "block" }} noWrap title={q.product_name}>
                    사례 {qIdx + 1}. {q.product_name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {specParts.join(" · ")}
                  </Typography>
                </Box>
                <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap alignItems="center" sx={{ flexShrink: 0 }}>
                  {q.caregiver_bundle_premium_krw != null && q.caregiver_bundle_premium_krw > 0 && (
                    <Chip
                      size="small"
                      color="success"
                      label={`간병특약 합계 월 ${formatKrw(q.caregiver_bundle_premium_krw)}`}
                      sx={{ fontWeight: 800 }}
                    />
                  )}
                  <Chip
                    size="small"
                    color="primary"
                    variant="outlined"
                    label={`전체 ${formatPolicyPayment(q.monthly_premium_krw, q.currency_code || currencyCode, q.payment_period_label, q.is_lump_sum)}`}
                  />
                </Stack>
              </Stack>
              {q.riders?.length > 0 && (
                <Stack spacing={0.35}>
                  {q.riders.map((sr, sIdx) => (
                    <Stack key={`${q.snapshot_id}-r-${sIdx}`} direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                      <Stack direction="row" spacing={0.5} alignItems="center" sx={{ minWidth: 0 }}>
                        <Chip size="small" label={sr.rider_label || sr.standard_code} variant="outlined" sx={{ height: 19, fontSize: "0.66rem" }} />
                        <Typography variant="caption" noWrap title={sr.raw_name}>
                          {sr.raw_name}
                        </Typography>
                      </Stack>
                      <Typography variant="caption" fontWeight={700} sx={{ flexShrink: 0 }}>
                        {sr.coverage_amount_krw != null ? `보장 ${formatCoverageWithUnit(sr.coverage_amount_krw, coverageUnitLabel)}` : "보장 미상"}
                        {" · "}
                        {sr.rider_premium_krw != null ? `월 ${formatKrw(sr.rider_premium_krw)}` : "보험료 미상"}
                      </Typography>
                    </Stack>
                  ))}
                </Stack>
              )}
            </Paper>
          );
        })}
      </Stack>
    );
  }
  return (
    <Stack spacing={0.5}>
      <Typography variant="caption" fontWeight={800} sx={{ display: "block", mb: 0.5 }}>
        대표 설계안 포함 특약 (최근 표본 1건 기준)
      </Typography>
      {legacyRiders.map((sr, sIdx) => (
        <Stack key={`leg-sr-${sIdx}`} direction="row" justifyContent="space-between" alignItems="center" gap={1}>
          <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
            <Chip size="small" label={sr.rider_label || sr.standard_code} variant="outlined" sx={{ height: 20, fontSize: "0.68rem" }} />
            <Typography variant="caption" noWrap title={sr.raw_name}>{sr.raw_name}</Typography>
          </Stack>
          <Typography variant="caption" fontWeight={700} sx={{ flexShrink: 0 }}>
            {sr.coverage_amount_krw != null ? `보장 ${formatCoverageWithUnit(sr.coverage_amount_krw, coverageUnitLabel)}` : "보장 미상"}
            {" · "}
            {sr.rider_premium_krw != null ? `월 ${formatKrw(sr.rider_premium_krw)}` : "보험료 미상"}
          </Typography>
        </Stack>
      ))}
    </Stack>
  );
}

function formatRatePct(value) {
  if (value == null || !Number.isFinite(Number(value))) return "-";
  return `${Number(value).toFixed(1)}%`;
}

function formatCoverageWithUnit(value, unitLabel) {
  const formatted = formatKrw(value);
  if (formatted === "-") return "-";
  if (unitLabel === "1일") return `${formatted}/일`;
  return formatted;
}

const TIER_STATUS_META = {
  ELIGIBLE_SAFE: { label: "안전 통과", color: "success" },
  BOUNDARY_CHECK: { label: "경계일 확인", color: "warning" },
  CONDITIONAL_EXCLUSION_COMPARE: { label: "부담보 비교", color: "info" },
  INELIGIBLE: { label: "고지 제한", color: "default" },
};

const EMPTY_HISTORY = () => ({
  condition_name: "",
  kcd_code: "",
  months_ago: "",
  had_surgery: false,
  had_hospitalization: false,
  ongoing_medication: false,
});

function MetricTile({ label, subLabel, value, subValue, highlight = false, highlightColor = "primary" }) {
  const paletteColor = highlightColor === "success" ? "success" : "primary";
  return (
    <Box
      sx={{
        p: 1.25,
        borderRadius: 2,
        bgcolor: highlight
          ? paletteColor === "success"
            ? "rgba(46, 125, 50, 0.06)"
            : "rgba(25, 118, 210, 0.05)"
          : "#F8FAFC",
        border: "1px solid",
        borderColor: highlight ? `${paletteColor}.light` : "divider",
        minWidth: 0,
      }}
    >
      <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: "block", wordBreak: "keep-all", lineHeight: 1.3 }}>
        {label}
        {subLabel ? ` · ${subLabel}` : ""}
      </Typography>
      <Typography
        variant="subtitle2"
        fontWeight={850}
        color={highlight ? `${paletteColor}.main` : "text.primary"}
        sx={{ mt: 0.35, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
      >
        {value ?? "-"}
      </Typography>
      {subValue && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: "block", mt: 0.25, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
        >
          {subValue}
        </Typography>
      )}
    </Box>
  );
}

function _formatObservedUwLabel(item) {
  const obs = (item?.observed_underwriting_types || []).filter((t) => t && t !== "UNKNOWN");
  if (obs.length) {
    const shown = obs.slice(0, 3).map((t) => UW_LABEL[t] || t).join("·");
    return obs.length > 3 ? `${shown} 외 ${obs.length - 3}` : shown;
  }
  const single = item?.underwriting_type;
  if (single && single !== "UNKNOWN") return UW_LABEL[single] || single;
  return "";
}

function _itemRowId(item, isFullset, isRiderBench = false) {
  if (!item) return "";
  if (isFullset || isRiderBench) return item.insurer_name || "";
  return `${item.insurer_name || ""}-${item.product_name || ""}-${item.underwriting_type || ""}-${item.refund_type || ""}`;
}

const _UW_TIER_RANK = {
  STANDARD: 0,
  "3.10.5": 1,
  "3.8.5": 2,
  "3.5.5": 3,
  "3.3.5": 4,
  "3.2.5": 5,
  "3.1.5": 6,
  "3.0.5": 7,
  ULTRA_SIMPLE: 8,
  OTHER_SIMPLE: 9,
};

const _UW_VERDICT_FALLBACK_RANK = {
  PRIORITY_ACCEPT: 0,
  CONDITIONAL_DOCS: 1,
  EXCLUSION_COMPARE: 2,
  STANDARD_PASS: 2,
  WAIT_OR_DOWNGRADE: 3,
  DECLINE_RISK: 4,
};

function _uwPriorityRank(item) {
  const raw = item?.uw_verdict?.priority_rank;
  if (raw !== null && raw !== undefined && Number.isFinite(Number(raw))) {
    return Number(raw);
  }
  const verdict = item?.uw_verdict?.verdict;
  return _UW_VERDICT_FALLBACK_RANK[verdict] ?? 2;
}

function _uwTierRank(item) {
  const raw = item?.uw_verdict?.best_tier_rank;
  if (raw !== null && raw !== undefined && Number.isFinite(Number(raw))) {
    return Number(raw);
  }
  const code = item?.uw_verdict?.best_tier_code;
  return code && _UW_TIER_RANK[code] !== undefined ? _UW_TIER_RANK[code] : 99;
}

function _uwEasingScore(item) {
  return Number(item?.uw_verdict?.easing_score ?? item?.uw_policy?.easing_score ?? 0);
}

function _getItemSampleCount(item) {
  return Number(item?.quote_count ?? item?.sample_count ?? 0);
}

function _getItemPriceValue(item, isFullset, comparisonMode, isRiderBench = false) {
  if (!item) return null;
  if (isRiderBench) return item.median_unit_premium_per_10m ?? null;
  if (isFullset) return item.median_bundle_premium_krw ?? null;
  if (comparisonMode === "REFUND_RATE") {
    const r = item.refund_rates?.rate_10y;
    return r != null ? -Number(r) : (item.median_monthly_premium ?? null);
  }
  return item.standard_bundle_premium ?? item.median_theme_premium_krw ?? item.median_monthly_premium ?? null;
}

function _getItemCoverageValue(item, isFullset, comparisonMode, productCategory, isRiderBench = false) {
  if (!item) return 0;
  if (isRiderBench) {
    return item.max_coverage_amount_krw ?? item.median_coverage_amount_krw ?? 0;
  }
  if (isFullset) {
    return (
      item.max_general_payout_krw
      || ((item.max_general_daily_krw || 0) * (item.max_coverage_days || 180))
      || 0
    );
  }
  if (comparisonMode === "REFUND_RATE") {
    return item.refund_rates?.rate_20y ?? item.refund_rates?.rate_10y ?? 0;
  }
  let base = item.max_theme_coverage_krw ?? item.median_theme_coverage_krw ?? 0;
  if (!base && item.matrix_values) {
    base = Object.values(item.matrix_values).reduce(
      (acc, mv) => Math.max(acc, Number(mv?.max_coverage_krw || mv?.median_coverage_krw || 0)),
      0,
    );
  }
  if (productCategory === "DRIVER_LIABILITY") {
    const statusBonus = item.driver_lawyer_summary?.in_kind_status === "PROVIDED"
      ? 2_000_000
      : item.driver_lawyer_summary?.in_kind_status === "SELECTABLE"
        ? 1_000_000
        : 0;
    return base + statusBonus;
  }
  return base;
}

function computeComparisonRankings(
  items,
  {
    isFullset = false,
    isRiderBench = false,
    comparisonMode = "RIDER_SET",
    productCategory = "",
    hasMedicalHistories = false,
    uwGuidance = null,
  } = {},
) {
  const list = items || [];
  const emptyUwAdvantage = {
    isDifferentiated: false,
    isAllSame: true,
    primaryWinner: null,
    tiedWinners: [],
    tiedWinnerIds: new Set(),
    externalTopUw: uwGuidance?.top_uw_insurers?.[0] || null,
    sharedBadge: uwGuidance?.baseline_best_tier_label || "일반 심사 기준",
  };
  if (!list.length) {
    return {
      priorityWinner: null,
      priceWinner: null,
      coverageWinner: null,
      valueWinner: null,
      uwAdvantage: emptyUwAdvantage,
      priorityScoreMap: new Map(),
      valueScoreMap: new Map(),
      isFullset,
      isRiderBench,
      comparisonMode,
      productCategory,
    };
  }

  // UW advantage analysis across candidates + guidance
  const uwPairs = list.map((x) => {
    const es = _uwEasingScore(x);
    const eb = es >= 18 ? 0 : es >= 10 ? 1 : 2;
    return `${_uwPriorityRank(x)}:${_uwTierRank(x)}:${eb}`;
  });
  const hasCandidateUwDiff = Boolean(
    hasMedicalHistories
    && (new Set(uwPairs).size > 1 || list.some((x) => _uwPriorityRank(x) <= 1 || _uwPriorityRank(x) >= 4)),
  );
  const nonDeclined = list.filter((x) => _uwPriorityRank(x) < 4);
  const uwPool = nonDeclined.length ? nonDeclined : list;
  const bestPr = Math.min(...uwPool.map((x) => _uwPriorityRank(x)));
  const bestAtPr = uwPool.filter((x) => _uwPriorityRank(x) === bestPr);
  const bestTr = Math.min(...bestAtPr.map((x) => _uwTierRank(x)));
  const bestAtTr = bestAtPr.filter((x) => _uwTierRank(x) === bestTr);
  const bestEase = Math.max(...bestAtTr.map((x) => _uwEasingScore(x)));
  const tiedWinners = [...bestAtTr.filter((x) => _uwEasingScore(x) >= bestEase - 2)].sort((a, b) => {
    if (_uwEasingScore(b) !== _uwEasingScore(a)) return _uwEasingScore(b) - _uwEasingScore(a);
    if (_getItemSampleCount(b) !== _getItemSampleCount(a)) return _getItemSampleCount(b) - _getItemSampleCount(a);
    const pa = _getItemPriceValue(a, isFullset, comparisonMode, isRiderBench) ?? Number.MAX_SAFE_INTEGER;
    const pb = _getItemPriceValue(b, isFullset, comparisonMode, isRiderBench) ?? Number.MAX_SAFE_INTEGER;
    return pa - pb;
  });
  const tiedWinnerIds = new Set(tiedWinners.map((x) => _itemRowId(x, isFullset, isRiderBench)));

  const candidateTopExt = uwGuidance?.top_uw_insurers?.[0] || null;
  let externalTopUw = null;
  if (hasMedicalHistories && candidateTopExt) {
    const extPr = Number.isFinite(Number(candidateTopExt.priority_rank)) ? Number(candidateTopExt.priority_rank) : 99;
    const extTr = Number.isFinite(Number(candidateTopExt.best_tier_rank)) ? Number(candidateTopExt.best_tier_rank) : 99;
    if (extPr < bestPr || (extPr === bestPr && extTr < bestTr)) {
      externalTopUw = candidateTopExt;
    }
  }
  const uwAdvantage = {
    isDifferentiated: Boolean(hasMedicalHistories && (hasCandidateUwDiff || externalTopUw)),
    isAllSame: Boolean(hasMedicalHistories && !hasCandidateUwDiff && !externalTopUw),
    hasCandidateUwDiff,
    primaryWinner: tiedWinners[0] || null,
    tiedWinners,
    tiedWinnerIds,
    externalTopUw,
    sharedBadge: list.find((x) => x.uw_verdict?.short_badge)?.uw_verdict?.short_badge
      || uwGuidance?.baseline_best_tier_label
      || "일반 심사 기준",
  };

  // Price winner
  const priced = list.filter((x) => _getItemPriceValue(x, isFullset, comparisonMode, isRiderBench) != null);
  const nonDeclinedPriced = nonDeclined.filter((x) => _getItemPriceValue(x, isFullset, comparisonMode, isRiderBench) != null);
  const pricePool = nonDeclinedPriced.length ? nonDeclinedPriced : priced;
  const priceWinner = [...pricePool].sort((a, b) => {
    const pa = _getItemPriceValue(a, isFullset, comparisonMode, isRiderBench) ?? Number.MAX_SAFE_INTEGER;
    const pb = _getItemPriceValue(b, isFullset, comparisonMode, isRiderBench) ?? Number.MAX_SAFE_INTEGER;
    if (pa !== pb) return pa - pb;
    return _getItemSampleCount(b) - _getItemSampleCount(a);
  })[0] || list[0];

  // Coverage winner
  const coverageWinner = [...uwPool].sort((a, b) => {
    const ca = _getItemCoverageValue(a, isFullset, comparisonMode, productCategory, isRiderBench);
    const cb = _getItemCoverageValue(b, isFullset, comparisonMode, productCategory, isRiderBench);
    if (cb !== ca) return cb - ca;
    if (isRiderBench) {
      const ma = Number(a.median_coverage_amount_krw || 0);
      const mb = Number(b.median_coverage_amount_krw || 0);
      if (mb !== ma) return mb - ma;
    }
    if (_getItemSampleCount(b) !== _getItemSampleCount(a)) return _getItemSampleCount(b) - _getItemSampleCount(a);
    const pa = _getItemPriceValue(a, isFullset, comparisonMode, isRiderBench) ?? Number.MAX_SAFE_INTEGER;
    const pb = _getItemPriceValue(b, isFullset, comparisonMode, isRiderBench) ?? Number.MAX_SAFE_INTEGER;
    return pa - pb;
  })[0] || list[0];

  // Value (가성비) score & Priority (우선 의뢰) score
  const priceValues = priced.map((x) => _getItemPriceValue(x, isFullset, comparisonMode, isRiderBench));
  const minP = priceValues.length ? Math.min(...priceValues) : 0;
  const maxP = priceValues.length ? Math.max(...priceValues) : 0;
  const covValues = list.map((x) => _getItemCoverageValue(x, isFullset, comparisonMode, productCategory, isRiderBench));
  const minC = covValues.length ? Math.min(...covValues) : 0;
  const maxC = covValues.length ? Math.max(...covValues) : 0;

  const valueScoreMap = new Map();
  const priorityScoreMap = new Map();
  list.forEach((x) => {
    const id = _itemRowId(x, isFullset, isRiderBench);
    const p = _getItemPriceValue(x, isFullset, comparisonMode, isRiderBench);
    const c = _getItemCoverageValue(x, isFullset, comparisonMode, productCategory, isRiderBench);
    const pScore = p == null ? 0.25 : maxP === minP ? 0.5 : (maxP - p) / (maxP - minP);
    const cScore = maxC === minC ? 0.5 : (c - minC) / (maxC - minC);
    const pr = _uwPriorityRank(x);
    const tr = _uwTierRank(x);
    const es = _uwEasingScore(x);
    const uwValueAdj = pr === 0 ? 0.14 : pr === 1 ? 0.08 : pr === 3 ? -0.15 : pr >= 4 ? -0.55 : 0;
    const sampleCnt = _getItemSampleCount(x);
    const sampleBonus = Math.min(0.08, sampleCnt * 0.01);
    const easingValBonus = Math.min(0.06, es * 0.002);
    const vScore = pScore * 0.52 + cScore * 0.48 + uwValueAdj + sampleBonus + easingValBonus;
    valueScoreMap.set(id, vScore);

    const uwPriBonus = pr === 0
      ? 0.45
      : pr === 1
        ? 0.30
        : pr === 2
          ? 0.05
          : pr === 3
            ? -0.25
            : -1.0;
    const tierBonus = tr < 99 ? (9 - Math.min(9, tr)) * 0.025 : 0;
    const easingPriBonus = Math.min(0.18, es * 0.006);
    const priSampleBonus = Math.min(0.15, sampleCnt * 0.02);
    priorityScoreMap.set(id, uwPriBonus + tierBonus + easingPriBonus + vScore * 0.45 + priSampleBonus);
  });

  const valueWinner = [...list].sort(
    (a, b) =>
      (valueScoreMap.get(_itemRowId(b, isFullset, isRiderBench)) || 0)
      - (valueScoreMap.get(_itemRowId(a, isFullset, isRiderBench)) || 0),
  )[0] || list[0];

  const priorityWinner = [...uwPool].sort(
    (a, b) =>
      (priorityScoreMap.get(_itemRowId(b, isFullset, isRiderBench)) || 0)
      - (priorityScoreMap.get(_itemRowId(a, isFullset, isRiderBench)) || 0),
  )[0] || list[0];

  return {
    priorityWinner,
    priceWinner,
    coverageWinner,
    valueWinner,
    uwAdvantage,
    priorityScoreMap,
    valueScoreMap,
    isFullset,
    isRiderBench,
    comparisonMode,
    productCategory,
  };
}

function sortComparisonItems(items, sortMode, rankings) {
  const list = [...(items || [])];
  if (!list.length) return list;
  const isFullset = Boolean(rankings?.isFullset);
  const isRiderBench = Boolean(rankings?.isRiderBench);
  const comparisonMode = rankings?.comparisonMode || "RIDER_SET";
  const productCategory = rankings?.productCategory || "";

  if (sortMode === "uw_advantage") {
    return list.sort((a, b) => {
      const pa = _uwPriorityRank(a);
      const pb = _uwPriorityRank(b);
      if (pa !== pb) return pa - pb;
      const ta = _uwTierRank(a);
      const tb = _uwTierRank(b);
      if (ta !== tb) return ta - tb;
      if (_getItemSampleCount(b) !== _getItemSampleCount(a)) return _getItemSampleCount(b) - _getItemSampleCount(a);
      const pra = _getItemPriceValue(a, isFullset, comparisonMode, isRiderBench) ?? Number.MAX_SAFE_INTEGER;
      const prb = _getItemPriceValue(b, isFullset, comparisonMode, isRiderBench) ?? Number.MAX_SAFE_INTEGER;
      return pra - prb;
    });
  }
  if (sortMode === "uw") {
    const pMap = rankings?.priorityScoreMap;
    return list.sort(
      (a, b) =>
        (pMap?.get(_itemRowId(b, isFullset, isRiderBench)) || 0)
        - (pMap?.get(_itemRowId(a, isFullset, isRiderBench)) || 0),
    );
  }
  if (sortMode === "price") {
    return list.sort((a, b) => {
      const pa = _getItemPriceValue(a, isFullset, comparisonMode, isRiderBench) ?? Number.MAX_SAFE_INTEGER;
      const pb = _getItemPriceValue(b, isFullset, comparisonMode, isRiderBench) ?? Number.MAX_SAFE_INTEGER;
      if (pa !== pb) return pa - pb;
      return _getItemSampleCount(b) - _getItemSampleCount(a);
    });
  }
  if (sortMode === "coverage") {
    return list.sort((a, b) => {
      const ca = _getItemCoverageValue(a, isFullset, comparisonMode, productCategory, isRiderBench);
      const cb = _getItemCoverageValue(b, isFullset, comparisonMode, productCategory, isRiderBench);
      if (cb !== ca) return cb - ca;
      if (isRiderBench) {
        const ma = Number(a.median_coverage_amount_krw || 0);
        const mb = Number(b.median_coverage_amount_krw || 0);
        if (mb !== ma) return mb - ma;
      }
      if (_getItemSampleCount(b) !== _getItemSampleCount(a)) return _getItemSampleCount(b) - _getItemSampleCount(a);
      const pa = _getItemPriceValue(a, isFullset, comparisonMode, isRiderBench) ?? Number.MAX_SAFE_INTEGER;
      const pb = _getItemPriceValue(b, isFullset, comparisonMode, isRiderBench) ?? Number.MAX_SAFE_INTEGER;
      return pa - pb;
    });
  }
  if (sortMode === "value") {
    const scoreMap = rankings?.valueScoreMap;
    return list.sort(
      (a, b) =>
        (scoreMap?.get(_itemRowId(b, isFullset, isRiderBench)) || 0)
        - (scoreMap?.get(_itemRowId(a, isFullset, isRiderBench)) || 0),
    );
  }
  return list;
}

function FourAxisHighlightStrip({
  rankings,
  activeSort,
  onSelectSort,
  showUwAdvantageAxis = false,
  showPriorityAxis = true,
  isFullset = false,
  isRiderBench = false,
  comparisonMode = "RIDER_SET",
}) {
  if (!rankings) return null;
  const formatPriceMetric = (item) => {
    if (!item) return "-";
    if (comparisonMode === "REFUND_RATE" && !isFullset) {
      return item.refund_rates?.rate_10y != null ? `10년 ${item.refund_rates.rate_10y}%` : formatKrw(item.median_monthly_premium);
    }
    const p = _getItemPriceValue(item, isFullset, comparisonMode, isRiderBench);
    return p != null ? `월 ${formatKrw(p)}` : "-";
  };
  const formatCovMetric = (item) => {
    if (!item) return "-";
    if (isRiderBench) {
      return item.max_coverage_amount_krw != null ? `최대 ${formatKrw(item.max_coverage_amount_krw)}` : "-";
    }
    if (isFullset) {
      return item.max_general_payout_krw != null ? `최대 ${formatRoughMan(item.max_general_payout_krw)}` : "-";
    }
    if (comparisonMode === "REFUND_RATE") {
      const r = item.refund_rates?.rate_20y ?? item.refund_rates?.rate_10y;
      return r != null ? `환급 ${r}%` : formatKrw(item.max_theme_coverage_krw);
    }
    return item.max_theme_coverage_krw != null
      ? `최대 ${formatRoughMan(item.max_theme_coverage_krw)}`
      : formatPriceMetric(item);
  };

  const cards = [];
  if (showUwAdvantageAxis) {
    const adv = rankings.uwAdvantage || {};
    const w = adv.primaryWinner;
    const tiedCount = adv.tiedWinners?.length || 0;
    if (adv.isAllSame) {
      cards.push({
        key: "uw_advantage",
        title: "인수조건 우위",
        insurer: "전 보험사 동일",
        metric: adv.sharedBadge || "일반 심사 기준",
        sub: "질병 예외지침 차등 없음 · 가격/담보 비교",
        palette: "info",
        bg: "rgba(2, 136, 209, 0.05)",
      });
    } else if (!adv.hasCandidateUwDiff && adv.externalTopUw) {
      const ext = adv.externalTopUw;
      cards.push({
        key: "uw_advantage",
        title: "인수조건 우위",
        insurer: ext.insurer_name || "-",
        metric: ext.short_badge || "예외 통과 후보",
        sub: "예외지침 최상 (현재 테마 설계표본 외)",
        palette: "info",
        bg: "rgba(2, 136, 209, 0.05)",
      });
    } else {
      cards.push({
        key: "uw_advantage",
        title: "인수조건 우위",
        insurer: w ? `${w.insurer_name}${tiedCount > 1 ? ` 외 ${tiedCount - 1}개사` : ""}` : "-",
        metric: (w?.uw_verdict?.easing_badges?.[0] || w?.uw_verdict?.short_badge || "인수 유리"),
        sub: [
          w?.uw_verdict?.split_uw_applicable && w?.uw_verdict?.split_uw_level === "HIGH"
            ? w?.uw_verdict?.split_uw_label
            : null,
          ...(w?.uw_verdict?.easing_badges || []).slice(0, 2),
        ].filter(Boolean).join(" · ") || w?.uw_verdict?.reason_summary || (w ? `${formatPriceMetric(w)} · ${_getItemSampleCount(w)}건` : "-"),
        palette: "info",
        bg: "rgba(2, 136, 209, 0.05)",
      });
    }
  }
  if (showPriorityAxis) {
    const w = rankings.priorityWinner;
    cards.push({
      key: "uw",
      title: "우선 의뢰",
      insurer: w?.insurer_name || "-",
      metric: w?.uw_verdict?.short_badge || formatPriceMetric(w),
      sub: w ? `${formatPriceMetric(w)} · ${_getItemSampleCount(w)}건` : "데이터 확인 중",
      palette: "secondary",
      bg: "rgba(156, 39, 176, 0.04)",
    });
  }
  {
    const w = rankings.priceWinner;
    cards.push({
      key: "price",
      title: "가격 우위",
      insurer: w?.insurer_name || "-",
      metric: formatPriceMetric(w),
      sub: w
        ? (isRiderBench
          ? `최대 가입 ${formatKrw(w.max_coverage_amount_krw)} · ${w.sample_count ?? 0}건`
          : isFullset
            ? `일반 ${formatKrw(w.max_general_daily_krw)} · ${w.days_365_supported ? "365일" : "180일"} (${w.quote_count ?? 0}건)`
            : `${formatCovMetric(w)} · ${_getItemSampleCount(w)}건`)
        : "-",
      palette: "primary",
      bg: "rgba(25, 118, 210, 0.04)",
    });
  }
  {
    const w = rankings.coverageWinner;
    cards.push({
      key: "coverage",
      title: "담보 우위",
      insurer: w?.insurer_name || "-",
      metric: formatCovMetric(w),
      sub: w
        ? (isRiderBench
          ? `단위 월 ${formatKrw(w.median_unit_premium_per_10m)} · ${w.sample_count ?? 0}건`
          : isFullset
            ? `일반 ${formatKrw(w.max_general_daily_krw)}×${w.max_coverage_days ?? 180}일 · 월 ${formatKrw(w.median_bundle_premium_krw)}`
            : `${formatPriceMetric(w)} · ${_getItemSampleCount(w)}건`)
        : "-",
      palette: "success",
      bg: "rgba(46, 125, 50, 0.04)",
    });
  }
  {
    const w = rankings.valueWinner;
    cards.push({
      key: "value",
      title: "가성비 우위",
      insurer: w?.insurer_name || "-",
      metric: formatPriceMetric(w),
      sub: w
        ? (isRiderBench
          ? `최대 ${formatKrw(w.max_coverage_amount_krw)} 균형 · ${w.sample_count ?? 0}건`
          : `${formatCovMetric(w)} 균형 · ${_getItemSampleCount(w)}건`)
        : "-",
      palette: "warning",
      bg: "rgba(237, 108, 2, 0.05)",
    });
  }

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "1fr",
          sm: "repeat(2, minmax(0, 1fr))",
          md: cards.length >= 5 ? "repeat(3, minmax(0, 1fr))" : `repeat(${cards.length}, minmax(0, 1fr))`,
          lg: `repeat(${cards.length}, minmax(0, 1fr))`,
        },
        gap: 1.1,
      }}
    >
      {cards.map((card) => {
        const isSelected = activeSort === card.key;
        return (
          <Paper
            key={card.key}
            variant="outlined"
            onClick={onSelectSort ? () => onSelectSort(card.key) : undefined}
            sx={{
              p: 1.35,
              minWidth: 0,
              borderRadius: "14px",
              borderColor: isSelected ? `${card.palette}.main` : "divider",
              borderWidth: isSelected ? 2 : 1,
              bgcolor: card.bg,
              cursor: onSelectSort ? "pointer" : "default",
              transition: "border-color 0.15s ease",
            }}
          >
            <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={0.5}>
              <Typography variant="caption" color={`${card.palette}.main`} fontWeight={850} noWrap>
                {card.title}
              </Typography>
              {isSelected && (
                <Chip size="small" label="정렬중" color={card.palette} sx={{ height: 18, fontSize: "0.65rem", fontWeight: 800 }} />
              )}
            </Stack>
            <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={0.5} sx={{ mt: 0.4, minWidth: 0 }}>
              <Typography variant="subtitle1" fontWeight={850} noWrap sx={{ minWidth: 0 }}>
                {card.insurer}
              </Typography>
              <Typography variant="subtitle2" fontWeight={850} color={`${card.palette}.main`} noWrap sx={{ flexShrink: 0 }}>
                {card.metric}
              </Typography>
            </Stack>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
                mt: 0.35,
                wordBreak: "keep-all",
              }}
            >
              {card.sub}
            </Typography>
          </Paper>
        );
      })}
    </Box>
  );
}

function CaregiverFullsetComparison({
  data,
  showUwBadge = true,
  sortMode = "price",
  onChangeSort,
  rankings: externalRankings,
  showHighlightStrip = true,
  showPriorityAxis = false,
  hasMedicalHistories = false,
  disableWinnerBadges = false,
  hideQuadrantChart = false,
  isReferenceOnly = false,
  onSelectMaturity,
  cardIdPrefix = "tab2",
  highlightedInsurer = "",
  onFocusInsurer,
  targetGender = "ALL",
  pinnedIds = new Set(),
  onTogglePin = null,
}) {
  const [expandedInsurer, setExpandedInsurer] = useState({});
  const rawItems = data?.items || [];
  const pricedItems = rawItems.filter((x) => x.median_bundle_premium_krw != null);
  const baseItems = pricedItems.length ? pricedItems : rawItems;
  if (!baseItems.length) {
    return (
      <Stack spacing={1.25}>
        {showHighlightStrip && onSelectMaturity && (
          <MaturityBreakdownBar
            appliedMaturity={data?.applied_maturity_group}
            appliedMaturityLabel={data?.applied_maturity_label}
            breakdown={data?.maturity_breakdown}
            hasMixedMaturities={Boolean(data?.has_mixed_maturities)}
            onSelectMaturity={onSelectMaturity}
          />
        )}
        <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
          선택한 조건의 간병인 풀세트 비교 데이터가 아직 없습니다.
        </Typography>
      </Stack>
    );
  }
  const minSample = data?.min_ranking_sample ?? 3;
  const stableSample = data?.stable_ranking_sample ?? 10;
  const rankings = externalRankings || computeComparisonRankings(baseItems, {
    isFullset: true,
    comparisonMode: "FULLSET_MATRIX",
    hasMedicalHistories,
  });
  const items = sortComparisonItems(baseItems, sortMode, rankings);
  const toggleRow = (ins) => setExpandedInsurer((curr) => ({ ...curr, [ins]: !curr[ins] }));

  const bundleBounds = items.flatMap((x) => [
    x.p25_bundle_premium_krw,
    x.median_bundle_premium_krw,
    x.p75_bundle_premium_krw,
  ].filter((v) => v != null && Number.isFinite(Number(v))));
  const minBundleAll = bundleBounds.length ? Math.min(...bundleBounds) : 0;
  const maxBundleAll = bundleBounds.length ? Math.max(...bundleBounds) : 0;
  const maxGeneralScale = Math.max(
    200000,
    ...items.map((x) => Number(x.max_general_daily_krw || 0) + Number(x.max_tertiary_add_daily_krw || 0)),
  );
  const maxYoyangScale = Math.max(100000, ...items.map((x) => Number(x.max_yoyang_daily_krw || 0)));
  const maxNursingScale = Math.max(100000, ...items.map((x) => Number(x.max_nursing_daily_krw || 0)));

  return (
    <Stack spacing={1.75}>
      {showHighlightStrip && (
        <MaturityBreakdownBar
          appliedMaturity={data?.applied_maturity_group}
          appliedMaturityLabel={data?.applied_maturity_label}
          breakdown={data?.maturity_breakdown}
          hasMixedMaturities={Boolean(data?.has_mixed_maturities)}
          onSelectMaturity={onSelectMaturity}
        />
      )}
      {showHighlightStrip && (
        <FourAxisHighlightStrip
          rankings={rankings}
          activeSort={sortMode}
          onSelectSort={onChangeSort}
          showUwAdvantageAxis={hasMedicalHistories}
          showPriorityAxis={showPriorityAxis}
          isFullset
          comparisonMode="FULLSET_MATRIX"
        />
      )}
      {!hideQuadrantChart && (
        <ValueQuadrantChart
          items={items}
          mode="FULLSET"
          title="간병인 풀세트 가성비 포지셔닝 맵"
          subtitle="오른쪽일수록 풀세트 월보험료가 저렴하고, 위쪽일수록 최대 수령 한도가 큽니다."
          onSelectInsurer={onFocusInsurer}
          selectedInsurer={highlightedInsurer}
          valueWinnerName={disableWinnerBadges ? "" : (rankings.valueWinner?.insurer_name || "")}
        />
      )}

      <PriceRangeLegend showGenderMarkers={data?.filters?.gender === "ALL"} sx={{ px: 0.5 }} />

      <Stack spacing={1.25}>
        {items.map((item, idx) => {
          const conf = sampleConfidenceChip(item.quote_count, minSample, stableSample);
          const isUwAdvWinner = !disableWinnerBadges && Boolean(
            hasMedicalHistories
            && rankings.uwAdvantage?.isDifferentiated
            && rankings.uwAdvantage.tiedWinnerIds.has(item.insurer_name),
          );
          const isPriorityWinner = !disableWinnerBadges && showPriorityAxis && item.insurer_name === rankings.priorityWinner?.insurer_name;
          const isCheapest = !disableWinnerBadges && item.insurer_name === rankings.priceWinner?.insurer_name;
          const isBestBenefit = !disableWinnerBadges && item.insurer_name === rankings.coverageWinner?.insurer_name;
          const isValueWinner = !disableWinnerBadges && item.insurer_name === rankings.valueWinner?.insurer_name;
          const sampleTierLabel = _formatObservedUwLabel(item);
          const isExpanded = Boolean(expandedInsurer[item.insurer_name]);
          const hasSamples = Boolean(item.sample_quotes?.length);
          const pinId = `fullset:${item.insurer_name}`;
          const isPinned = pinnedIds.has(pinId);
          const missingTargetGender =
            (targetGender === "F" && item.female_median_bundle_premium_krw == null && item.male_median_bundle_premium_krw != null)
            || (targetGender === "M" && item.male_median_bundle_premium_krw == null && item.female_median_bundle_premium_krw != null);

          // Deduplicate structural_features vs fullset boolean flags
          const rawStruct = item.structural_features || [];
          const hasDaysFeat = rawStruct.some((f) => /365일|180일/.test(f.label || ""));
          const hasStepFeat = rawStruct.some((f) => /체증/.test(f.label || ""));
          const hasPaybackFeat = rawStruct.some((f) => /페이백/.test(f.label || ""));
          const mergedFeatures = (
            item.tertiary_add_supported && item.max_tertiary_add_daily_krw
              ? rawStruct.filter((f) => !/상급종합\s*추가/.test(f.label || ""))
              : [...rawStruct]
          );
          if (!hasDaysFeat) {
            mergedFeatures.unshift({
              label: item.days_365_supported ? "365일 보장" : "180일 한도",
              tone: item.days_365_supported ? "success" : "default",
            });
          }
          if (item.tertiary_add_supported && item.max_tertiary_add_daily_krw) {
            mergedFeatures.push({
              label: `상급종합 +${formatRoughMan(item.max_tertiary_add_daily_krw)}`,
              tone: "info",
            });
          }
          if (item.step_up_supported && !hasStepFeat) {
            mergedFeatures.push({ label: "체증형", tone: "info" });
          }
          if (item.payback_supported && !hasPaybackFeat) {
            mergedFeatures.push({ label: "페이백·납입지원", tone: "info" });
          }

          const showGenderSplit = data?.filters?.gender === "ALL" && (
            item.male_median_bundle_premium_krw != null || item.female_median_bundle_premium_krw != null
          );
          const bundleSub = showGenderSplit
            ? `남 ${formatKrw(item.male_median_bundle_premium_krw)} · 여 ${formatKrw(item.female_median_bundle_premium_krw)}`
            : item.p25_bundle_premium_krw != null && item.p75_bundle_premium_krw != null && item.p25_bundle_premium_krw !== item.p75_bundle_premium_krw
              ? formatWonRange(item.p25_bundle_premium_krw, item.p75_bundle_premium_krw)
              : null;

          const isCardHighlighted = highlightedInsurer === item.insurer_name;
          return (
            <Paper
              key={item.insurer_name}
              id={`insurer-card-${cardIdPrefix}-${item.insurer_name}`}
              variant="outlined"
              sx={{
                p: { xs: 1.5, md: 2 },
                borderRadius: "14px",
                borderWidth: isCardHighlighted ? 2 : 1,
                borderColor: isCardHighlighted ? "success.main" : isCheapest ? "primary.main" : isBestBenefit ? "success.main" : "divider",
                bgcolor: isCardHighlighted ? "rgba(16, 185, 129, 0.05)" : isCheapest ? "rgba(25, 118, 210, 0.02)" : "background.paper",
                transition: "all 0.2s ease",
              }}
            >
              <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={1}>
                <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                  <Chip
                    size="small"
                    label={`${idx + 1}위`}
                    color={idx === 0 ? "primary" : "default"}
                    sx={{ fontWeight: 800, minWidth: 42 }}
                  />
                  <Typography variant="subtitle1" fontWeight={850}>{item.insurer_name}</Typography>
                  <Chip size="small" label={conf.label} color={conf.color} variant="outlined" />
                  {sampleTierLabel && (
                    <Chip
                      size="small"
                      label={isReferenceOnly ? `참고 표본: ${sampleTierLabel}` : `심사표본: ${sampleTierLabel}`}
                      color={isReferenceOnly ? "warning" : "default"}
                      variant="outlined"
                      sx={{ fontWeight: isReferenceOnly ? 750 : 600 }}
                    />
                  )}
                  {item.sample_age_min != null && item.sample_age_max != null && (
                    <Chip
                      size="small"
                      label={
                        item.sample_age_min === item.sample_age_max
                          ? `표본 ${item.sample_age_min}세`
                          : `표본 ${item.sample_age_min}~${item.sample_age_max}세`
                      }
                      variant="outlined"
                    />
                  )}
                  {showUwBadge && item.uw_verdict?.short_badge && (
                    <Chip
                      size="small"
                      label={item.uw_verdict.short_badge}
                      color={UW_VERDICT_COLOR[item.uw_verdict.verdict] || "default"}
                      variant="outlined"
                    />
                  )}
                  {(hasMedicalHistories || (item.uw_verdict?.easing_badges?.length > 0)) && item.uw_verdict?.split_uw_applicable && item.uw_verdict?.split_uw_level === "HIGH" && (
                    <Chip size="small" label={item.uw_verdict.split_uw_label || "분리심사 가능"} color="info" variant="outlined" />
                  )}
                  {(item.uw_verdict?.easing_badges || []).slice(0, 2).map((badgeLabel) => (
                    <Chip key={badgeLabel} size="small" label={badgeLabel} color="success" variant="outlined" />
                  ))}
                  {isUwAdvWinner && <Chip size="small" label="인수우위" color="info" />}
                  {isPriorityWinner && <Chip size="small" label="우선의뢰" color="secondary" />}
                  {isCheapest && <Chip size="small" label="가격우위" color="primary" />}
                  {isBestBenefit && <Chip size="small" label="담보우위" color="success" />}
                  {isValueWinner && <Chip size="small" label="가성비우위" color="warning" />}
                  {missingTargetGender && (
                    <Chip
                      size="small"
                      color="warning"
                      variant="outlined"
                      label={targetGender === "F" ? "여성 표본 없음(남성 참고)" : "남성 표본 없음(여성 참고)"}
                    />
                  )}
                  {(() => {
                    const mBadge = _formatMixedMaturityChip(item.observed_maturity_groups, item.dominant_maturity_group);
                    if (!mBadge) return null;
                    return (
                      <Chip
                        size="small"
                        label={mBadge.label}
                        color={mBadge.mixed ? "warning" : "default"}
                        variant="outlined"
                      />
                    );
                  })()}
                </Stack>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ flexShrink: 0, alignSelf: { xs: "flex-start", sm: "center" } }}>
                  {onTogglePin && (
                    <Button
                      size="small"
                      variant={isPinned ? "contained" : "text"}
                      color={isPinned ? "primary" : "inherit"}
                      startIcon={<CompareArrowsRoundedIcon fontSize="small" />}
                      onClick={() => onTogglePin({
                        pinId,
                        insurerName: item.insurer_name,
                        productName: "간병인 풀세트",
                        price: item.median_bundle_premium_krw,
                        p25: item.p25_bundle_premium_krw,
                        p75: item.p75_bundle_premium_krw,
                        maxCoverage: item.max_general_payout_krw,
                        coverageNote: item.days_365_supported ? "365일" : "180일",
                        sampleCount: item.quote_count || 0,
                        ageText: item.sample_age_min != null && item.sample_age_max != null ? `${item.sample_age_min}~${item.sample_age_max}세` : "",
                        uwBadge: item.uw_verdict?.short_badge || (item.uw_verdict?.easing_badges || [])[0] || "",
                        featureLabels: (mergedFeatures || []).slice(0, 4).map((f) => f.label),
                        comparisonNote: item.comparison_note || "",
                      })}
                      sx={{ borderRadius: 999, fontSize: "0.73rem", fontWeight: 700, whiteSpace: "nowrap" }}
                    >
                      {isPinned ? "비교중" : "비교 담기"}
                    </Button>
                  )}
                  {hasSamples && (
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => toggleRow(item.insurer_name)}
                      sx={{ borderRadius: 999, px: 1.5, py: 0.45, fontSize: "0.75rem", fontWeight: 700, whiteSpace: "nowrap" }}
                    >
                      {isExpanded ? "사례 닫기 ▲" : `실제 사례 보기 (${item.sample_quotes.length}건) ▼`}
                    </Button>
                  )}
                </Stack>
              </Stack>

              <Stack direction={{ xs: "column", md: "row" }} spacing={1.25} alignItems={{ md: "stretch" }} sx={{ my: 1.25 }}>
                <Box
                  sx={{
                    p: 1.25,
                    borderRadius: 2,
                    bgcolor: isCheapest ? "rgba(25, 118, 210, 0.05)" : "#F8FAFC",
                    border: "1px solid",
                    borderColor: isCheapest ? "primary.light" : "divider",
                    minWidth: { xs: "100%", md: 215 },
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                  }}
                >
                  <Box>
                    <Typography variant="caption" color="text.secondary" fontWeight={700}>풀세트 월보험료</Typography>
                    <Typography variant="h6" fontWeight={850} color={isCheapest ? "primary.main" : "text.primary"} sx={{ lineHeight: 1.2, mt: 0.25 }}>
                      {item.median_bundle_premium_krw != null ? `월 ${formatKrw(item.median_bundle_premium_krw)}` : "-"}
                    </Typography>
                    {bundleSub && (
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25 }}>
                        {bundleSub}
                      </Typography>
                    )}
                  </Box>
                  {maxBundleAll > minBundleAll && item.median_bundle_premium_krw != null && (
                    <PriceRangeBar
                      minAll={minBundleAll}
                      maxAll={maxBundleAll}
                      p25={item.p25_bundle_premium_krw}
                      median={item.median_bundle_premium_krw}
                      p75={item.p75_bundle_premium_krw}
                      maleMedian={item.male_median_bundle_premium_krw}
                      femaleMedian={item.female_median_bundle_premium_krw}
                      showGenderMarkers={data?.filters?.gender === "ALL"}
                      highlightColor={isCheapest ? "#059669" : "#1976D2"}
                    />
                  )}
                </Box>
                <CaregiverCoverageBars
                  item={item}
                  maxGeneralScale={maxGeneralScale}
                  maxYoyangScale={maxYoyangScale}
                  maxNursingScale={maxNursingScale}
                />
              </Stack>

              {(mergedFeatures.length > 0 || item.comparison_note) && (
                <StructuralFeatureChips
                  features={mergedFeatures}
                  comparisonNote={item.comparison_note}
                  showRepName={false}
                />
              )}

              {hasSamples && (
                <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                  <Box sx={{ mt: 1.25, p: 1.25, borderRadius: 2, bgcolor: "action.hover" }}>
                    <SampleQuotesPanel quotes={item.sample_quotes} coverageUnitLabel="1일" />
                  </Box>
                </Collapse>
              )}
            </Paper>
          );
        })}
      </Stack>
    </Stack>
  );
}

function RiderComparisonList({
  bench,
  sortMode = "price",
  onChangeSort,
  showHighlightStrip = false,
  onSelectMaturity,
  highlightedInsurer = "",
  onFocusInsurer,
  pinnedIds = new Set(),
  onTogglePin = null,
}) {
  const [expandedInsurer, setExpandedInsurer] = useState({});
  const allItems = bench?.items || [];
  if (!allItems.length) {
    return (
      <Stack spacing={1.25}>
        {showHighlightStrip && onSelectMaturity && (
          <MaturityBreakdownBar
            appliedMaturity={bench?.applied_maturity_group}
            appliedMaturityLabel={bench?.applied_maturity_label}
            breakdown={bench?.maturity_breakdown}
            hasMixedMaturities={Boolean(bench?.has_mixed_maturities)}
            onSelectMaturity={onSelectMaturity}
          />
        )}
        <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
          특약별 월보험료가 확인된 제안서가 아직 없습니다.
        </Typography>
      </Stack>
    );
  }
  const minSample = bench?.min_ranking_sample ?? 3;
  const stableSample = bench?.stable_ranking_sample ?? 10;
  const pricedItems = allItems.filter((item) => item.median_unit_premium_per_10m != null);
  const rankedItems = pricedItems.filter((item) => item.sample_count >= minSample);
  const sparsePriced = pricedItems.filter((item) => item.sample_count < minSample);
  const unpricedItems = allItems.filter((item) => item.median_unit_premium_per_10m == null);

  const primaryList = rankedItems.length > 0 ? rankedItems : sparsePriced;
  const secondaryList = rankedItems.length > 0 ? [...sparsePriced, ...unpricedItems] : unpricedItems;
  const isSparseFallback = rankedItems.length === 0 && sparsePriced.length > 0;

  const rankings = computeComparisonRankings(primaryList, {
    isRiderBench: true,
    comparisonMode: "RIDER_BENCH",
  });
  const sortedPrimary = sortComparisonItems(primaryList, sortMode, rankings);

  const allPrices = primaryList
    .map((item) => item.median_unit_premium_per_10m)
    .filter((v) => v != null && Number.isFinite(Number(v)));
  const lowestPrice = allPrices.length ? Math.min(...allPrices) : null;
  const allBounds = primaryList.flatMap((item) => [
    item.p25_unit_premium_per_10m,
    item.median_unit_premium_per_10m,
    item.p75_unit_premium_per_10m,
  ].filter((v) => v != null && Number.isFinite(Number(v))));
  const minPriceAll = allBounds.length ? Math.min(...allBounds) : 0;
  const maxPriceAll = allBounds.length ? Math.max(...allBounds) : 0;
  const activeColorKey = sortMode === "coverage" ? "success" : sortMode === "value" ? "warning" : "primary";

  const unitText = unitBasisPromptText(bench?.unit_basis) || bench?.unit_basis_short_label || "1,000만 원 맞췄을 때";
  const unitLabelSuffix = String(bench?.unit_basis || "").includes("_DAY") ? "1일" : "";
  const toggleItem = (ins) => setExpandedInsurer((curr) => ({ ...curr, [ins]: !curr[ins] }));

  return (
    <Stack spacing={1.5}>
      {showHighlightStrip && (
        <MaturityBreakdownBar
          appliedMaturity={bench?.applied_maturity_group}
          appliedMaturityLabel={bench?.applied_maturity_label}
          breakdown={bench?.maturity_breakdown}
          hasMixedMaturities={Boolean(bench?.has_mixed_maturities)}
          onSelectMaturity={onSelectMaturity}
        />
      )}
      {isSparseFallback && (
        <Alert severity="info" sx={{ py: 0.5 }}>
          아직 표본이 적은 초기 참고 순위입니다 (보험사당 {minSample}건 미만 포함 · 데이터 누적 중).
        </Alert>
      )}
      {showHighlightStrip && primaryList.length > 0 && (
        <FourAxisHighlightStrip
          rankings={rankings}
          activeSort={sortMode}
          onSelectSort={onChangeSort}
          showUwAdvantageAxis={false}
          showPriorityAxis={false}
          isRiderBench
        />
      )}
      <ValueQuadrantChart
        items={primaryList}
        mode="RIDER_BENCH"
        title="기준 단가 · 최대 가입금액 4사분면 맵"
        subtitle="오른쪽일수록 기준 단가가 저렴하고, 위쪽일수록 최대 가입 한도가 높습니다."
        onSelectInsurer={onFocusInsurer}
        selectedInsurer={highlightedInsurer}
        valueWinnerName={rankings.valueWinner?.insurer_name || ""}
      />
      <PriceRangeLegend showGenderMarkers={bench?.filters?.gender === "ALL"} sx={{ px: 0.5 }} />
      {sortedPrimary.length > 0 ? (
        <Stack spacing={1}>
          {sortedPrimary.map((item, idx) => {
            const price = item.median_unit_premium_per_10m;
            const diffPct = lowestPrice && price != null && price > lowestPrice
              ? Math.round(((price - lowestPrice) * 100) / lowestPrice)
              : 0;
            const conf = sampleConfidenceChip(item.sample_count, minSample, stableSample);
            const isPriceWinner = item.insurer_name === rankings.priceWinner?.insurer_name;
            const isCoverageWinner = item.insurer_name === rankings.coverageWinner?.insurer_name;
            const isValueWinner = item.insurer_name === rankings.valueWinner?.insurer_name;
            const repNames = item.representative_rider_names?.length
              ? item.representative_rider_names
              : (item.representative_rider_name ? [item.representative_rider_name] : []);
            const hasStruct = Boolean(item.structural_features?.length || item.comparison_note || repNames.length);
            const hasSamples = Boolean(item.sample_quotes?.length);
            const isExpanded = Boolean(expandedInsurer[item.insurer_name]);
            const isCardHighlighted = highlightedInsurer === item.insurer_name;
            const pinId = `rider:${bench?.standard_code || ""}:${item.insurer_name}`;
            const isPinned = pinnedIds.has(pinId);
            return (
              <Paper
                key={item.insurer_name}
                id={`insurer-card-tab2-${item.insurer_name}`}
                variant="outlined"
                sx={{
                  p: 1.5,
                  borderRadius: "14px",
                  borderWidth: isCardHighlighted ? 2 : 1,
                  borderColor: isCardHighlighted ? "success.main" : idx === 0 ? `${activeColorKey}.main` : "divider",
                  bgcolor: isCardHighlighted
                    ? "rgba(16, 185, 129, 0.05)"
                    : idx === 0
                      ? (sortMode === "coverage"
                        ? "rgba(46, 125, 50, 0.04)"
                        : sortMode === "value"
                          ? "rgba(237, 108, 2, 0.04)"
                          : "rgba(25, 118, 210, 0.04)")
                      : "background.paper",
                  transition: "all 0.2s ease",
                }}
              >
                <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={1}>
                  <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                    <Chip
                      size="small"
                      label={isSparseFallback ? `참고 ${idx + 1}위` : `${idx + 1}위`}
                      color={idx === 0 ? activeColorKey : "default"}
                      sx={{ fontWeight: 800, minWidth: 44 }}
                    />
                    <Typography fontWeight={800} variant="body1">{item.insurer_name}</Typography>
                    <Chip size="small" label={conf.label} color={conf.color} variant="outlined" />
                    {isPriceWinner && <Chip size="small" label="가격우위" color="primary" />}
                    {isCoverageWinner && <Chip size="small" label="담보우위" color="success" />}
                    {isValueWinner && <Chip size="small" label="가성비우위" color="warning" />}
                    {!isPriceWinner && diffPct > 0 && (
                      <Chip size="small" label={`최저가 대비 +${diffPct}%`} variant="outlined" />
                    )}
                    {(() => {
                      const mBadge = _formatMixedMaturityChip(item.observed_maturity_groups, item.dominant_maturity_group);
                      if (!mBadge) return null;
                      return (
                        <Chip
                          size="small"
                          label={mBadge.label}
                          color={mBadge.mixed ? "warning" : "default"}
                          variant="outlined"
                        />
                      );
                    })()}
                  </Stack>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                    {onTogglePin && (
                      <Button
                        size="small"
                        variant={isPinned ? "contained" : "text"}
                        color={isPinned ? "primary" : "inherit"}
                        startIcon={<CompareArrowsRoundedIcon fontSize="small" />}
                        onClick={() => onTogglePin({
                          pinId,
                          insurerName: item.insurer_name,
                          productName: bench?.rider_label || "",
                          price,
                          p25: item.p25_unit_premium_per_10m,
                          p75: item.p75_unit_premium_per_10m,
                          maxCoverage: item.max_coverage_amount_krw,
                          coverageNote: "",
                          sampleCount: item.sample_count || 0,
                          ageText: item.sample_age_min != null && item.sample_age_max != null ? `${item.sample_age_min}~${item.sample_age_max}세` : "",
                          uwBadge: "",
                          featureLabels: (item.structural_features || []).slice(0, 4).map((f) => f.label),
                          comparisonNote: item.comparison_note || "",
                        })}
                        sx={{ borderRadius: 999, fontSize: "0.72rem", fontWeight: 700, whiteSpace: "nowrap" }}
                      >
                        {isPinned ? "비교중" : "비교 담기"}
                      </Button>
                    )}
                    <Stack direction="row" spacing={1} alignItems="baseline">
                      <Typography variant="caption" color="text.secondary">{unitText}</Typography>
                      <Typography variant="h6" fontWeight={850} color={idx === 0 ? `${activeColorKey}.main` : "text.primary"}>
                        월 {formatKrw(price)}
                      </Typography>
                    </Stack>
                  </Stack>
                </Stack>
                <PriceRangeBar
                  minAll={minPriceAll}
                  maxAll={maxPriceAll}
                  p25={item.p25_unit_premium_per_10m}
                  median={price}
                  p75={item.p75_unit_premium_per_10m}
                  maleMedian={item.male_median_unit_premium}
                  femaleMedian={item.female_median_unit_premium}
                  showGenderMarkers={bench?.filters?.gender === "ALL"}
                  highlightColor={idx === 0 ? "#059669" : "#1976D2"}
                />
                <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={0.5}>
                  <Typography variant="caption" color="text.secondary">
                    {bench?.filters?.gender === "ALL" && (item.male_median_unit_premium != null || item.female_median_unit_premium != null)
                      ? `남 ${formatKrw(item.male_median_unit_premium)} · 여 ${formatKrw(item.female_median_unit_premium)} · `
                      : ""}
                    보통 {formatWonRange(item.p25_unit_premium_per_10m, item.p75_unit_premium_per_10m)}
                    {" · "}보통 가입 {formatKrw(item.median_coverage_amount_krw)}
                    {item.max_coverage_amount_krw != null ? ` · 최대 가입 ${formatKrw(item.max_coverage_amount_krw)}` : ""}
                    {" · "}{item.sample_count}건 비교
                    {item.sample_age_min != null && item.sample_age_max != null
                      ? ` · 표본 ${item.sample_age_min === item.sample_age_max ? `${item.sample_age_min}세` : `${item.sample_age_min}~${item.sample_age_max}세`}`
                      : ""}
                  </Typography>
                  {hasSamples && (
                    <Button
                      size="small"
                      variant="text"
                      onClick={() => toggleItem(item.insurer_name)}
                      sx={{ px: 0, py: 0, minWidth: 0, fontSize: "0.72rem", fontWeight: 700, alignSelf: "flex-start" }}
                    >
                      {isExpanded ? "사례 닫기 ▲" : `실제 설계 사례 (${item.sample_quotes.length}건) ▼`}
                    </Button>
                  )}
                </Stack>
                {hasStruct && (
                  <Box sx={{ mt: 0.85 }}>
                    <StructuralFeatureChips
                      features={item.structural_features}
                      comparisonNote={item.comparison_note}
                      representativeNames={repNames}
                    />
                  </Box>
                )}
                {hasSamples && (
                  <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                    <Box sx={{ mt: 1, p: 1.25, borderRadius: 2, bgcolor: "action.hover" }}>
                      <SampleQuotesPanel quotes={item.sample_quotes} coverageUnitLabel={unitLabelSuffix} />
                    </Box>
                  </Collapse>
                )}
              </Paper>
            );
          })}
        </Stack>
      ) : (
        <Alert severity="info">
          아직 보험료 숫자가 확인된 설계가 충분하지 않습니다. 아래 수집 현황을 참고해 주세요.
        </Alert>
      )}

      {secondaryList.length > 0 && (
        <Box sx={{ pt: 0.5 }}>
          <Divider sx={{ mb: 1.25 }}>
            <Typography variant="caption" color="text.secondary">
              소수 표본 참고 ({minSample}건 미만)
            </Typography>
          </Divider>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)" }, gap: 1 }}>
            {secondaryList.map((item) => {
              const repNames = item.representative_rider_names?.length
                ? item.representative_rider_names
                : (item.representative_rider_name ? [item.representative_rider_name] : []);
              return (
                <Paper key={item.insurer_name} variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography fontWeight={700} variant="body2">{item.insurer_name}</Typography>
                    <Chip size="small" label={`${item.sample_count}건 참고`} variant="outlined" />
                  </Stack>
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                    보통 가입 {formatKrw(item.median_coverage_amount_krw)}
                    {item.max_coverage_amount_krw != null ? ` · 최대 ${formatKrw(item.max_coverage_amount_krw)}` : ""}
                    {item.median_unit_premium_per_10m != null ? ` · 참고 월 ${formatKrw(item.median_unit_premium_per_10m)}` : ""}
                    {item.sample_age_min != null && item.sample_age_max != null
                      ? ` · 표본 ${item.sample_age_min === item.sample_age_max ? `${item.sample_age_min}세` : `${item.sample_age_min}~${item.sample_age_max}세`}`
                      : ""}
                  </Typography>
                  {(item.structural_features?.length > 0 || item.comparison_note || repNames.length > 0) && (
                    <Box sx={{ mt: 0.75 }}>
                      <StructuralFeatureChips
                        features={item.structural_features}
                        comparisonNote={item.comparison_note}
                        representativeNames={repNames}
                      />
                    </Box>
                  )}
                </Paper>
              );
            })}
          </Box>
        </Box>
      )}
    </Stack>
  );
}

function InsurerComparisonCard({
  cand,
  idx,
  recResult,
  comparisonMode,
  isComponentMatrix,
  matrixColumns,
  hasDifferentiatedUw,
  recGender,
  winnerBadges = {},
  isReferenceOnly = false,
  disableWinnerBadges = false,
  isExpanded,
  onToggleExpand,
  isHighlighted = false,
  minPriceAll = 0,
  maxPriceAll = 0,
  isPinned = false,
  onTogglePin = null,
}) {
  const isWholePolicy = Boolean(cand.is_whole_policy_basis);
  const themePrem = isWholePolicy ? cand.median_monthly_premium : cand.median_theme_premium_krw;
  const themeP25 = isWholePolicy ? cand.p25_monthly_premium : cand.p25_theme_premium_krw;
  const themeP75 = isWholePolicy ? cand.p75_monthly_premium : cand.p75_theme_premium_krw;
  const hasRange = cand.quote_count > 1 && themeP25 != null && themeP75 != null && themeP25 !== themeP75;
  const conf = sampleConfidenceChip(
    cand.quote_count,
    recResult.min_ranking_sample ?? 3,
    recResult.stable_ranking_sample ?? 10,
  );
  const sampleCount = cand.sample_quotes?.length || cand.sample_riders?.length || 0;
  const hasBreakdown = sampleCount > 0;
  const riderCountText = isWholePolicy
    ? "실설계 전체 월보험료"
    : cand.median_theme_rider_count != null
      ? cand.min_theme_rider_count != null && cand.max_theme_rider_count != null && cand.min_theme_rider_count !== cand.max_theme_rider_count
        ? `특약 ${cand.min_theme_rider_count}~${cand.max_theme_rider_count}개 합산`
        : `대표 ${cand.median_theme_rider_count}개 특약 합산`
      : null;
  const unitScopeText = cand.primary_rider_scope && cand.primary_rider_scope !== recResult.market_scope
    ? SCOPE_LABEL[cand.primary_rider_scope]
    : null;
  const renewalLabel = RENEWAL_LABEL[cand.dominant_renewal_type];
  const ageRangeText =
    cand.sample_age_min != null && cand.sample_age_max != null
      ? cand.sample_age_min === cand.sample_age_max
        ? `표본 ${cand.sample_age_min}세`
        : `표본 ${cand.sample_age_min}~${cand.sample_age_max}세`
      : null;
  const metaSummary = [
    UW_LABEL[cand.underwriting_type] || cand.underwriting_type,
    REFUND_LABEL[cand.refund_type] || cand.refund_type,
    renewalLabel,
    cand.dominant_payment_period,
    cand.dominant_maturity,
    ageRangeText,
  ].filter(Boolean).join(" · ");
  const observedGenders = cand.observed_genders || [];
  const isCrossGenderSample = Boolean(
    observedGenders.length > 0 && recGender !== "ALL" && !observedGenders.includes(recGender),
  );
  const rr = cand.refund_rates || {};
  const isDeclineRisk = cand.uw_verdict?.verdict === "DECLINE_RISK";
  const sampleTierLabel = _formatObservedUwLabel(cand);

  return (
    <Paper
      id={`insurer-card-tab0-${cand.insurer_name}`}
      variant="outlined"
      sx={{
        p: { xs: 1.5, md: 2 },
        borderRadius: "14px",
        borderWidth: isHighlighted ? 2 : 1,
        borderColor: isHighlighted
          ? "success.main"
          : isDeclineRisk
            ? "error.light"
            : !disableWinnerBadges && idx === 0 && !hasDifferentiatedUw
              ? "primary.main"
              : "divider",
        bgcolor: isHighlighted
          ? "rgba(16, 185, 129, 0.05)"
          : !disableWinnerBadges && idx === 0 && !isDeclineRisk
            ? "rgba(25, 118, 210, 0.02)"
            : "background.paper",
        transition: "all 0.2s ease",
      }}
    >
      <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ md: "flex-start" }} gap={1}>
        <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
          <Chip
            size="small"
            label={`${idx + 1}위`}
            color={!disableWinnerBadges && idx === 0 && !isDeclineRisk ? "primary" : "default"}
            sx={{ fontWeight: 800, minWidth: 42 }}
          />
          <Typography variant="subtitle1" fontWeight={850} sx={{ whiteSpace: "nowrap" }}>
            {cand.insurer_name}
          </Typography>
          <Chip size="small" label={conf.label} color={conf.color} variant="outlined" />
          {isReferenceOnly && sampleTierLabel && (
            <Chip
              size="small"
              label={`참고 표본: ${sampleTierLabel}`}
              color="warning"
              variant="outlined"
              sx={{ fontWeight: 750 }}
            />
          )}
          {hasDifferentiatedUw && cand.uw_verdict?.short_badge && (
            <Chip
              size="small"
              label={cand.uw_verdict.short_badge}
              color={UW_VERDICT_COLOR[cand.uw_verdict.verdict] || "default"}
              variant="outlined"
              sx={{ fontWeight: 700 }}
            />
          )}
          {cand.uw_verdict?.split_uw_applicable && cand.uw_verdict?.split_uw_level === "HIGH" && (
            <Chip
              size="small"
              label={cand.uw_verdict.split_uw_label || "분리심사 가능"}
              color="info"
              variant="outlined"
            />
          )}
          {(cand.uw_verdict?.easing_badges || []).slice(0, 2).map((badgeLabel) => (
            <Chip key={badgeLabel} size="small" label={badgeLabel} color="success" variant="outlined" />
          ))}
          {cand.policy_subtype_label && (
            <Chip size="small" label={cand.policy_subtype_label} color="primary" variant="outlined" />
          )}
          {!disableWinnerBadges && winnerBadges.isUwAdvantageWinner && <Chip size="small" label="인수우위" color="info" />}
          {!disableWinnerBadges && winnerBadges.isPriorityWinner && <Chip size="small" label="우선의뢰" color="secondary" />}
          {!disableWinnerBadges && winnerBadges.isPriceWinner && <Chip size="small" label="가격우위" color="primary" />}
          {!disableWinnerBadges && winnerBadges.isCoverageWinner && <Chip size="small" label="담보우위" color="success" />}
          {!disableWinnerBadges && winnerBadges.isValueWinner && <Chip size="small" label="가성비우위" color="warning" />}
          {(() => {
            const mBadge = _formatMixedMaturityChip(cand.observed_maturity_groups, cand.dominant_maturity_group);
            if (!mBadge?.mixed) return null;
            return <Chip size="small" label={mBadge.label} color="warning" variant="outlined" />;
          })()}
          {isCrossGenderSample && (
            <Chip
              size="small"
              color="warning"
              variant="outlined"
              label={`타성별 표본(${observedGenders.map((g) => GENDER_LABEL[g] || g).join("/")})`}
            />
          )}
        </Stack>
        <Box sx={{ textAlign: { xs: "left", md: "right" }, minWidth: 0 }}>
          <Typography
            variant="caption"
            fontWeight={700}
            color="text.primary"
            sx={{ display: "block", maxWidth: { xs: "100%", md: 420 }, ml: { md: "auto" } }}
            noWrap
            title={cand.product_name}
          >
            {cand.product_name}
          </Typography>
          {metaSummary && (
            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
              {metaSummary}
            </Typography>
          )}
        </Box>
      </Stack>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(auto-fit, minmax(155px, 1fr))" },
          gap: 1,
          my: 1.25,
        }}
      >
        {isComponentMatrix ? (
          <>
            {matrixColumns.map((col) => {
              const mv = cand.matrix_values?.[col.key];
              const val = col.mode === "actual_sum" ? mv?.actual_sum : mv?.unit_premium;
              return (
                <MetricTile
                  key={col.key}
                  label={col.label}
                  subLabel={col.unit_label}
                  value={val != null ? `월 ${formatKrw(val)}` : "-"}
                  subValue={mv?.median_coverage_krw != null ? `보통 ${formatKrw(mv.median_coverage_krw)}` : null}
                />
              );
            })}
            {recResult.standard_bundle && (
              <MetricTile
                label={recResult.standard_bundle.label}
                value={cand.standard_bundle_premium != null ? `월 ${formatKrw(cand.standard_bundle_premium)}` : "-"}
                highlight
              />
            )}
            {recResult.show_actual_bundle_sum && (
              <MetricTile
                label={recResult.actual_sum_label || "관련 담보 합산"}
                value={cand.median_theme_premium_krw != null ? `월 ${formatKrw(cand.median_theme_premium_krw)}` : "-"}
                subValue={hasRange ? formatWonRange(themeP25, themeP75) : riderCountText}
              />
            )}
          </>
        ) : comparisonMode === "REFUND_RATE" ? (
          <>
            <MetricTile
              label="10년 시점 환급률"
              value={rr.rate_10y != null ? formatRatePct(rr.rate_10y) : "환급표 미포함"}
              subValue={[
                rr.rate_15y != null ? `15년 ${formatRatePct(rr.rate_15y)}` : null,
                rr.rate_20y != null ? `20년 ${formatRatePct(rr.rate_20y)}` : null,
              ].filter(Boolean).join(" · ") || null}
              highlight={rr.rate_10y != null && rr.rate_10y >= 100}
            />
            <MetricTile
              label="5년 · 7년 환급률"
              value={`5년 ${formatRatePct(rr.rate_5y)} · 7년 ${formatRatePct(rr.rate_7y)}`}
            />
            <MetricTile
              label="대표 납기 · 납입액"
              value={formatPolicyPayment(cand.median_monthly_premium, cand.currency_code, cand.dominant_payment_period, cand.is_lump_sum)}
              subValue={[
                cand.dominant_payment_period,
                cand.currency_code === "USD" ? "USD ($)" : "KRW (원)",
              ].filter(Boolean).join(" · ")}
            />
          </>
        ) : comparisonMode === "WHOLE_POLICY" ? (
          <>
            <MetricTile
              label="대표 월납입 보험료"
              value={themePrem != null ? formatCurrencyPremium(themePrem, cand.currency_code) : "보험료 미확인"}
              subValue={hasRange ? formatWonRange(themeP25, themeP75) : "실설계 전체 월보험료"}
              highlight
            />
            {cand.policy_subtype_label && (
              <MetricTile
                label="세부 설계 유형"
                value={cand.policy_subtype_label}
              />
            )}
          </>
        ) : recResult.profile?.product_category === "DRIVER_LIABILITY" ? (
          <>
            <MetricTile
              label="운전자 4대 핵심 세트"
              value={themePrem != null ? `월 ${formatKrw(themePrem)}` : "보험료 미확인"}
              subValue={hasRange ? formatWonRange(themeP25, themeP75) : riderCountText}
              highlight
            />
            <MetricTile
              label="실설계 전체 월보험료"
              value={cand.median_monthly_premium != null ? `월 ${formatKrw(cand.median_monthly_premium)}` : "-"}
              subValue="상해·부수특약 포함"
            />
            <MetricTile
              label="형사합의(교처) 한도"
              value={cand.max_theme_coverage_krw != null ? `최대 ${formatKrw(cand.max_theme_coverage_krw)}` : "-"}
              subValue={cand.median_theme_coverage_krw != null ? `보통 ${formatKrw(cand.median_theme_coverage_krw)}` : null}
            />
            <MetricTile
              label="변호사 현물급부"
              value={cand.driver_lawyer_summary?.in_kind_label || "현물 기준 미확인"}
              subValue={
                cand.driver_lawyer_summary?.police_investigation
                  ? "경찰조사 포함"
                  : cand.driver_lawyer_summary?.cash_limit_krw
                    ? `선임한도 ${formatKrw(cand.driver_lawyer_summary.cash_limit_krw)}`
                    : null
              }
              highlight={
                cand.driver_lawyer_summary?.in_kind_status === "PROVIDED"
                || cand.driver_lawyer_summary?.in_kind_status === "SELECTABLE"
              }
              highlightColor={cand.driver_lawyer_summary?.in_kind_status === "PROVIDED" ? "success" : "primary"}
            />
          </>
        ) : (
          <>
            <MetricTile
              label="관련 담보 합산"
              value={themePrem != null ? `월 ${formatKrw(themePrem)}` : "단가 미확인"}
              subValue={hasRange ? formatWonRange(themeP25, themeP75) : riderCountText}
              highlight
            />
            <MetricTile
              label="관련 담보 보장한도"
              value={cand.max_theme_coverage_krw != null ? `최대 ${formatCoverageWithUnit(cand.max_theme_coverage_krw, cand.coverage_unit_label)}` : "-"}
              subValue={cand.median_theme_coverage_krw != null ? `보통 ${formatCoverageWithUnit(cand.median_theme_coverage_krw, cand.coverage_unit_label)}` : null}
            />
            <MetricTile
              label="핵심 특약 기준 단가"
              subLabel={cand.primary_rider_basis_label || unitBasisShortText(cand.primary_rider_basis)}
              value={cand.primary_rider_unit_premium != null ? `월 ${formatKrw(cand.primary_rider_unit_premium)}` : "-"}
              subValue={unitScopeText || null}
            />
          </>
        )}
      </Box>

      {comparisonMode !== "REFUND_RATE" && maxPriceAll > minPriceAll && (cand.standard_bundle_premium ?? themePrem) != null && (
        <Box sx={{ mb: 1 }}>
          <PriceRangeBar
            minAll={minPriceAll}
            maxAll={maxPriceAll}
            p25={cand.standard_bundle_premium ? null : themeP25}
            median={cand.standard_bundle_premium ?? themePrem}
            p75={cand.standard_bundle_premium ? null : themeP75}
            highlightColor={idx === 0 && !isDeclineRisk ? "#059669" : "#1976D2"}
          />
        </Box>
      )}

      {(cand.structural_features?.length > 0 || cand.comparison_note || hasBreakdown) && (
        <Stack
          direction={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "flex-start", sm: "center" }}
          gap={1}
          sx={{ pt: 1, borderTop: "1px dashed", borderColor: "divider" }}
        >
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <StructuralFeatureChips
              features={cand.structural_features}
              comparisonNote={cand.comparison_note}
              showRepName={false}
            />
          </Box>
          <Stack direction="row" spacing={0.75} alignItems="center" sx={{ flexShrink: 0 }}>
            {onTogglePin && (
              <Button
                size="small"
                variant={isPinned ? "contained" : "text"}
                color={isPinned ? "primary" : "inherit"}
                startIcon={<CompareArrowsRoundedIcon fontSize="small" />}
                onClick={() => onTogglePin({
                  pinId: `cand:${cand.insurer_name}:${cand.product_name}`,
                  insurerName: cand.insurer_name,
                  productName: cand.product_name || "",
                  price: cand.standard_bundle_premium ?? themePrem,
                  p25: cand.standard_bundle_premium ? null : themeP25,
                  p75: cand.standard_bundle_premium ? null : themeP75,
                  maxCoverage: cand.max_theme_coverage_krw ?? cand.median_theme_coverage_krw,
                  coverageNote: cand.coverage_unit_label || "",
                  sampleCount: cand.quote_count || 0,
                  ageText: ageRangeText || "",
                  uwBadge: cand.uw_verdict?.short_badge || (cand.uw_verdict?.easing_badges || [])[0] || "",
                  featureLabels: (cand.structural_features || []).slice(0, 4).map((f) => f.label),
                  comparisonNote: cand.comparison_note || "",
                })}
                sx={{ borderRadius: 999, fontSize: "0.73rem", fontWeight: 700, whiteSpace: "nowrap" }}
              >
                {isPinned ? "비교중" : "비교 담기"}
              </Button>
            )}
            {hasBreakdown && (
              <Button
                size="small"
                variant="outlined"
                onClick={onToggleExpand}
                sx={{ borderRadius: 999, px: 1.5, py: 0.45, fontSize: "0.75rem", fontWeight: 700, whiteSpace: "nowrap" }}
              >
                {isExpanded
                  ? "사례 닫기 ▲"
                  : cand.sample_quotes?.length
                    ? `실제 사례 보기 (${cand.sample_quotes.length}건) ▼`
                    : "실제 사례 보기 ▼"}
              </Button>
            )}
          </Stack>
        </Stack>
      )}

      {hasBreakdown && (
        <Collapse in={isExpanded} timeout="auto" unmountOnExit>
          <Box sx={{ mt: 1.25, p: 1.25, borderRadius: 2, bgcolor: "action.hover" }}>
            <SampleQuotesPanel
              quotes={cand.sample_quotes}
              legacyRiders={cand.sample_riders}
              coverageUnitLabel={cand.coverage_unit_label || ""}
              currencyCode={cand.currency_code || "KRW"}
            />
          </Box>
        </Collapse>
      )}
    </Paper>
  );
}

export default function ProposalMarketPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  const isMobileShare = isMobileShareEnvironment();

  const [tab, setTab] = useState(0);
  const [taxonomy, setTaxonomy] = useState(null);

  // Selected CRM customer context (synced across all 3 tabs)
  const [customerPickerOpen, setCustomerPickerOpen] = useState(false);
  const [customerProfile, setCustomerProfile] = useState(null);
  const initialAutoRunRef = useRef(false);
  const loadedCustomerIdRef = useRef(null);

  // Pinned insurers for side-by-side comparison (max 3)
  const [pinnedItems, setPinnedItems] = useState([]);
  const [compareDialogOpen, setCompareDialogOpen] = useState(false);
  const pinnedIds = useMemo(() => new Set(pinnedItems.map((it) => it.pinId)), [pinnedItems]);

  // Client share / toast / BojogaeTalk state
  const [shareDialogState, setShareDialogState] = useState({
    open: false,
    text: "",
    title: "",
    subtitle: "",
    summaryLine: "",
    rows: [],
  });
  const [talkLoading, setTalkLoading] = useState(false);
  const [toast, setToast] = useState({ open: false, severity: "info", message: "", actionLabel: "", onAction: null });

  const showToast = (severity, message, extra = {}) => {
    setToast({
      open: true,
      severity,
      message,
      actionLabel: extra.actionLabel || "",
      onAction: extra.onAction || null,
    });
  };

  // Tab 0: Field consultation theme recommender
  const [recBirthYear, setRecBirthYear] = useState("1965");
  const [recGender, setRecGender] = useState("F");
  const [recCategory, setRecCategory] = useState("CAREGIVER");
  const [recWindowDays, setRecWindowDays] = useState(90);
  const [recRenewal, setRecRenewal] = useState("NON_RENEWAL");
  const [recMaturity, setRecMaturity] = useState("100Y");
  const [recRefund, setRecRefund] = useState("NO_REFUND");
  const [recSortMode, setRecSortMode] = useState("uw");
  const [recFeatureTags, setRecFeatureTags] = useState([]);
  const [recChronicFlags, setRecChronicFlags] = useState({ htn: false, hld: false, dm: false });
  const [recHistories, setRecHistories] = useState([
    { condition_name: "어깨 수술", months_ago: 36, had_surgery: true, had_hospitalization: false, ongoing_medication: false },
  ]);
  const [recResult, setRecResult] = useState(null);
  const [recLoading, setRecLoading] = useState(false);
  const [expandedInsurerKeys, setExpandedInsurerKeys] = useState({});
  const [highlightedInsurer, setHighlightedInsurer] = useState("");
  const [showTab0Guide, setShowTab0Guide] = useState(false);
  const [showExtraThemes, setShowExtraThemes] = useState(false);
  const [showTab0Advanced, setShowTab0Advanced] = useState(false);

  const focusInsurerCard = (prefix, insurerName) => {
    if (!insurerName) return;
    const el = document.getElementById(`insurer-card-${prefix}-${insurerName}`);
    if (!el) {
      if (prefix === "tab0") {
        const curMatLabel =
          recResult?.caregiver_fullset?.applied_maturity_label
          || recResult?.applied_maturity_label
          || "현재 선택 만기";
        showToast("info", `${insurerName}은(는) ${curMatLabel} 비교 표본이 없습니다.`, {
          actionLabel: "전체 만기 보기",
          onAction: () => {
            setRecMaturity("ALL");
            handleRunRecommend({ maturity: "ALL" });
          },
        });
      } else {
        showToast("info", `${insurerName}의 비교 카드가 현재 필터 목록에 없습니다.`);
      }
      return;
    }
    setHighlightedInsurer(insurerName);
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => {
      setHighlightedInsurer((curr) => (curr === insurerName ? "" : curr));
    }, 2400);
  };

  // Tab 1: Field briefing filters
  const [windowDays, setWindowDays] = useState(90);
  const [ageBand, setAgeBand] = useState("ALL");
  const [gender, setGender] = useState("ALL");
  const [underwritingType, setUnderwritingType] = useState("ALL");
  const [trendMaturity, setTrendMaturity] = useState("ALL");
  const [trendScope, setTrendScope] = useState("HEALTH");
  const [trends, setTrends] = useState(null);
  const [trendsLoading, setTrendsLoading] = useState(true);

  // Tab 2: Easy rider / caregiver fullset comparison filters
  const [riderCode, setRiderCode] = useState("CAREGIVER_FULLSET");
  const [riderQuickGroup, setRiderQuickGroup] = useState("TOP");
  const [benchWindowDays, setBenchWindowDays] = useState(90);
  const [benchAgeBand, setBenchAgeBand] = useState("ALL");
  const [benchGender, setBenchGender] = useState("ALL");
  const [benchUw, setBenchUw] = useState("ALL");
  const [benchRefund, setBenchRefund] = useState("ALL");
  const [benchRenewal, setBenchRenewal] = useState("NON_RENEWAL");
  const [benchMaturity, setBenchMaturity] = useState("AUTO");
  const [benchFeatureTag, setBenchFeatureTag] = useState("ALL");
  const [showAdvancedBenchFilters, setShowAdvancedBenchFilters] = useState(false);
  const [benchmarks, setBenchmarks] = useState(null);
  const [fullsetData, setFullsetData] = useState(null);
  const [tab2FullsetSort, setTab2FullsetSort] = useState("price");
  const [benchLoading, setBenchLoading] = useState(false);

  const [error, setError] = useState("");

  useEffect(() => {
    getMarketTaxonomy()
      .then((data) => {
        setTaxonomy(data);
      })
      .catch(() => setError("시장 통계 분류 정보를 불러오지 못했습니다."));
  }, []);

  const themes = useMemo(() => (
    taxonomy?.consultation_themes?.length ? taxonomy.consultation_themes : FALLBACK_THEMES
  ), [taxonomy]);

  const coreThemes = useMemo(() => themes.filter((t) => t.group === "핵심 보장"), [themes]);
  const extraThemes = useMemo(() => themes.filter((t) => t.group !== "핵심 보장"), [themes]);
  const selectedTheme = useMemo(
    () => themes.find((t) => t.code === recCategory) || themes[0],
    [recCategory, themes],
  );

  const quickRiders = useMemo(() => {
    const all = [
      { code: "CAREGIVER_FULLSET", label: "간병인 풀세트 (일반·요양·간호간병·365일)" },
      ...(taxonomy?.standard_riders || []),
    ];
    const byCode = new Map(all.map((item) => [item.code, item]));
    return QUICK_RIDER_CODES.map((code) => byCode.get(code)).filter(Boolean);
  }, [taxonomy]);

  const displayedQuickRiders = useMemo(() => {
    const groupCodes = {
      TOP: ["CAREGIVER_FULLSET", "CANCER_NON_REIMBURSED", "CIRCULATORY_TX", "CANCER_DIAG", "BRAIN_VASCULAR", "DISEASE_SURGERY_KIND"],
      CARE: ["CAREGIVER_FULLSET", "CAREGIVER_DAILY", "CAREGIVER_YOYANG", "NURSING_CARE"],
      CANCER: ["CANCER_NON_REIMBURSED", "CANCER_NON_REIMBURSED_FIXED", "CANCER_INTEGRATED", "CANCER_HEAVY_ION", "CANCER_DIAG", "SIMILAR_CANCER"],
      CIRC: ["CIRCULATORY_TX", "CIRCULATORY_MAJOR_TX", "BRAIN_VASCULAR", "ISCHEMIC_HEART"],
      SURG: ["DISEASE_SURGERY_KIND", "DISEASE_SURGERY", "LTC_MONTHLY_CARE"],
    };
    if (riderQuickGroup === "ALL") return quickRiders;
    const allow = new Set(groupCodes[riderQuickGroup] || groupCodes.TOP);
    const filtered = quickRiders.filter((item) => allow.has(item.code));
    const currentItem = quickRiders.find((item) => item.code === riderCode);
    if (currentItem && !allow.has(riderCode)) {
      return [currentItem, ...filtered];
    }
    return filtered;
  }, [quickRiders, riderQuickGroup, riderCode]);

  const filteredBenchFeatureTags = useMemo(
    () => getFilterableTagsForRider(riderCode, taxonomy?.filterable_feature_tags || taxonomy?.feature_tags || []),
    [riderCode, taxonomy],
  );

  const handleTogglePin = (item) => {
    if (!item?.pinId) return;
    setPinnedItems((curr) => {
      if (curr.some((x) => x.pinId === item.pinId)) {
        return curr.filter((x) => x.pinId !== item.pinId);
      }
      if (curr.length >= 3) {
        showToast("info", "나란히 비교는 최대 3개사까지 담을 수 있습니다.");
        return curr;
      }
      return [...curr, item];
    });
  };

  const allSelectableRiders = useMemo(() => {
    const excludedDriverCodes = new Set(["DRIVER_SETTLEMENT", "DRIVER_LAWYER", "DRIVER_FINE", "DRIVER_INJURY"]);
    return [
      { code: "CAREGIVER_FULLSET", label: "간병인 풀세트 (일반·요양·간호간병·365일)" },
      ...(taxonomy?.standard_riders || []).filter((item) => !excludedDriverCodes.has(item.code)),
    ];
  }, [taxonomy]);

  const effectiveChronicFlags = useMemo(() => {
    const out = {};
    for (const preset of CHRONIC_QUICK_PRESETS) {
      const fromHist = recHistories.some((h) => preset.matchRe.test(h.condition_name || ""));
      out[preset.key] = Boolean(recChronicFlags[preset.key] || fromHist);
    }
    return out;
  }, [recChronicFlags, recHistories]);

  const allChronicsSelected = CHRONIC_QUICK_PRESETS.every((p) => effectiveChronicFlags[p.key]);
  const activeChronicCount = CHRONIC_QUICK_PRESETS.filter((p) => effectiveChronicFlags[p.key]).length;

  const handleToggleChronicFlag = (key) => {
    const preset = CHRONIC_QUICK_PRESETS.find((p) => p.key === key);
    if (!preset) return;
    const nextVal = !effectiveChronicFlags[key];
    setRecChronicFlags((curr) => ({ ...curr, [key]: nextVal }));
    if (!nextVal) {
      setRecHistories((curr) => curr.filter((h) => !preset.pureRe.test((h.condition_name || "").trim())));
    }
  };

  const handleToggleAllChronics = () => {
    const nextVal = !allChronicsSelected;
    setRecChronicFlags({ htn: nextVal, hld: nextVal, dm: nextVal });
    if (!nextVal) {
      setRecHistories((curr) =>
        curr.filter((h) => !CHRONIC_QUICK_PRESETS.some((p) => p.pureRe.test((h.condition_name || "").trim()))),
      );
    }
  };

  const handleRunRecommend = async (override = null) => {
    const opts = typeof override === "string" ? { maturity: override } : (override || {});
    const targetBirthYear = opts.birthYear !== undefined ? opts.birthYear : recBirthYear;
    const targetGender = opts.gender !== undefined ? opts.gender : recGender;
    const targetCategory = opts.category !== undefined ? opts.category : recCategory;
    const targetRenewal = opts.renewal !== undefined ? opts.renewal : recRenewal;
    const targetMaturity = opts.maturity !== undefined ? opts.maturity : recMaturity;
    const targetRefund = opts.refund !== undefined ? opts.refund : recRefund;
    const targetTags = opts.featureTags !== undefined ? opts.featureTags : recFeatureTags;
    const targetChronic = opts.chronicFlags !== undefined ? opts.chronicFlags : effectiveChronicFlags;
    const targetHistories = opts.histories !== undefined ? opts.histories : recHistories;

    setRecLoading(true);
    setError("");
    try {
      const parsedYear = Number(targetBirthYear);
      const data = await recommendInsuranceByProfile({
        birth_year: Number.isFinite(parsedYear) && parsedYear >= 1920 ? parsedYear : null,
        gender: targetGender,
        product_category: targetCategory,
        renewal_type: targetRenewal,
        maturity_group: targetMaturity,
        refund_type: targetRefund,
        required_feature_tags: targetTags,
        has_hypertension: Boolean(targetChronic.htn),
        has_hyperlipidemia: Boolean(targetChronic.hld),
        has_diabetes: Boolean(targetChronic.dm),
        medical_histories: targetHistories
          .filter((h) => (h.condition_name || "").trim() || (h.kcd_code || "").trim())
          .map((h) => ({
            condition_name: (h.condition_name || h.kcd_code || "").trim(),
            kcd_code: (h.kcd_code || "").trim().toUpperCase(),
            months_ago: h.months_ago === "" || h.months_ago == null ? null : Number(h.months_ago),
            had_surgery: Boolean(h.had_surgery),
            had_hospitalization: Boolean(h.had_hospitalization),
            ongoing_medication: Boolean(h.ongoing_medication),
          })),
        window_days: recWindowDays,
      });
      setRecResult(data);
      setExpandedInsurerKeys({});
    } catch {
      setError("맞춤 추천 결과를 조회하지 못했습니다.");
    } finally {
      setRecLoading(false);
    }
  };

  const applyCustomerDetail = (detail, { syncUrl = true } = {}) => {
    const profile = extractCustomerTrendProfile(detail);
    if (!profile) return;
    setCustomerProfile(profile);
    setCustomerPickerOpen(false);
    loadedCustomerIdRef.current = profile.id;

    const nextBirth = profile.birthYear ? String(profile.birthYear) : recBirthYear;
    const nextGender = profile.gender || "ALL";
    const nextAgeBand = profile.ageBand && profile.ageBand !== "UNKNOWN" ? profile.ageBand : "ALL";
    const nextHist = profile.medicalHistories;
    const nextChronic = profile.chronicFlags;

    setRecBirthYear(nextBirth);
    setRecGender(nextGender);
    setRecChronicFlags(nextChronic);
    setRecHistories(nextHist);

    setAgeBand(nextAgeBand);
    setGender(nextGender);
    setBenchAgeBand(nextAgeBand);
    setBenchGender(nextGender);

    if (syncUrl) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set("customerId", String(profile.id));
      setSearchParams(nextParams, { replace: true });
    }

    showToast("success", `${profile.name}님 정보(${profile.age != null ? `${profile.age}세·` : ""}${profile.genderLabel})를 3개 탭 전체에 반영했습니다.`);
    handleRunRecommend({
      birthYear: nextBirth,
      gender: nextGender,
      chronicFlags: nextChronic,
      histories: nextHist,
    });
  };

  const handleClearCustomer = () => {
    setCustomerProfile(null);
    loadedCustomerIdRef.current = null;
    const nextParams = new URLSearchParams(searchParams);
    if (nextParams.has("customerId")) {
      nextParams.delete("customerId");
      setSearchParams(nextParams, { replace: true });
    }
    showToast("info", "전체 기준으로 전환했습니다.");
  };

  const handleReapplyCustomerFilters = () => {
    if (!customerProfile) return;
    const targetBand = customerProfile.ageBand && customerProfile.ageBand !== "UNKNOWN" ? customerProfile.ageBand : "ALL";
    const targetGen = customerProfile.gender || "ALL";
    if (tab === 1) {
      setAgeBand(targetBand);
      setGender(targetGen);
    } else if (tab === 2) {
      setBenchAgeBand(targetBand);
      setBenchGender(targetGen);
    }
    showToast("info", `${customerProfile.name}님 기준 조건(${customerProfile.ageBandLabel}·${customerProfile.genderLabel})을 다시 적용했습니다.`);
  };

  const handleApplyPreset = (preset) => {
    setRecBirthYear(preset.birthYear);
    setRecGender(preset.gender);
    setRecCategory(preset.category);
    setRecRenewal(preset.renewal);
    setRecMaturity(preset.maturity);
    setRecRefund(preset.refund);
    setRecChronicFlags(preset.chronicFlags);
    setRecHistories(preset.histories);
    setRecFeatureTags([]);
    setTab(0);
    handleRunRecommend({
      birthYear: preset.birthYear,
      gender: preset.gender,
      category: preset.category,
      renewal: preset.renewal,
      maturity: preset.maturity,
      refund: preset.refund,
      chronicFlags: preset.chronicFlags,
      histories: preset.histories,
      featureTags: [],
    });
  };

  // Auto-load CRM customer when ?customerId=... is provided in URL
  useEffect(() => {
    const cid = Number(searchParams.get("customerId"));
    if (!Number.isInteger(cid) || cid <= 0) return;
    if (loadedCustomerIdRef.current === cid) return;
    loadedCustomerIdRef.current = cid;
    initialAutoRunRef.current = true;
    crmGet(`/customers/${cid}`)
      .then((detail) => applyCustomerDetail(detail, { syncUrl: false }))
      .catch(() => showToast("warning", "URL에 지정된 고객 정보를 불러오지 못했습니다."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Run initial recommendation once on mount so Tab 0 is never blank
  useEffect(() => {
    if (initialAutoRunRef.current) return;
    if (searchParams.get("customerId")) return;
    initialAutoRunRef.current = true;
    handleRunRecommend();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCopyText = async (text, label = "내용") => {
    try {
      await navigator.clipboard.writeText(text);
      showToast("success", `${label}을(를) 클립보드에 복사했습니다.`);
    } catch {
      showToast("error", "클립보드 복사에 실패했습니다.");
    }
  };

  const handleSendToTalk = async (rawText, title = "보조개 시세 비교 요약") => {
    if (talkLoading) return;
    const normalized = normalizeTalkComposeText(rawText);
    if (!normalized.trim()) {
      showToast("error", "발송할 문구가 비어 있습니다.");
      return;
    }
    if (!isMobileShare && normalized.length > MAX_TALK_COMPOSE_CHARS) {
      showToast("error", `보조개톡에는 최대 ${MAX_TALK_COMPOSE_CHARS.toLocaleString()}자까지 전달할 수 있습니다.`);
      return;
    }
    setTalkLoading(true);
    try {
      if (isMobileShare) {
        const result = await shareMessageOnMobile({ text: normalized });
        if (result.status === "cancelled") return;
        if (result.status === "copied") {
          showToast("info", "문구를 클립보드에 복사했습니다. 카카오톡에 붙여넣어 발송해 주세요.");
          return;
        }
        showToast("success", "공유 창을 열었습니다. 카카오톡 대화방을 선택해 발송해 주세요.");
        return;
      }
      const handoff = await createTalkComposeHandoff({
        text: normalized,
        title,
        customerIds: customerProfile?.id ? [customerProfile.id] : [],
        friendNames: customerProfile?.name ? [customerProfile.name] : [],
      });
      launchBojogaeTalk(handoff.launch_url);
      showToast("success", "보조개톡으로 문구를 전달했습니다.");
    } catch (err) {
      showToast("error", talkComposeError(err));
    } finally {
      setTalkLoading(false);
    }
  };

  useEffect(() => {
    if (tab !== 1) return undefined;
    let active = true;
    setTrendsLoading(true);
    setError("");
    getMarketTrends({
      window_days: windowDays,
      age_band: ageBand,
      gender,
      product_category: "ALL",
      underwriting_type: underwritingType,
      maturity_group: trendMaturity,
      product_scope: trendScope,
    })
      .then((data) => {
        if (active) setTrends(data);
      })
      .catch(() => {
        if (active) setError("현장 설계 브리핑을 불러오지 못했습니다.");
      })
      .finally(() => {
        if (active) setTrendsLoading(false);
      });
    return () => { active = false; };
  }, [tab, windowDays, ageBand, gender, underwritingType, trendMaturity, trendScope]);

  useEffect(() => {
    if (tab !== 2 || !riderCode) return undefined;
    let active = true;
    setBenchLoading(true);
    setError("");
    if (riderCode === "CAREGIVER_FULLSET") {
      getCaregiverFullsetComparison({
        window_days: benchWindowDays,
        age_band: benchAgeBand,
        gender: benchGender,
        underwriting_type: benchUw,
        renewal_type: benchRenewal,
        refund_type: benchRefund,
        maturity_group: benchMaturity,
      })
        .then((data) => {
          if (active) setFullsetData(data);
        })
        .catch(() => {
          if (active) setError("간병인 풀세트 비교 데이터를 불러오지 못했습니다.");
        })
        .finally(() => {
          if (active) setBenchLoading(false);
        });
    } else {
      getRiderBenchmarks({
        standard_code: riderCode,
        window_days: benchWindowDays,
        age_band: benchAgeBand,
        gender: benchGender,
        underwriting_type: benchUw,
        refund_type: benchRefund,
        renewal_type: benchRenewal,
        maturity_group: benchMaturity,
        feature_tag: benchFeatureTag,
      })
        .then((data) => {
          if (active) setBenchmarks(data);
        })
        .catch(() => {
          if (active) setError("특약 보험료 비교 데이터를 불러오지 못했습니다.");
        })
        .finally(() => {
          if (active) setBenchLoading(false);
        });
    }
    return () => { active = false; };
  }, [tab, riderCode, benchWindowDays, benchAgeBand, benchGender, benchUw, benchRefund, benchRenewal, benchMaturity, benchFeatureTag]);

  const toggleRecFeatureTag = (code) => {
    setRecFeatureTags((curr) => (curr.includes(code) ? curr.filter((x) => x !== code) : [...curr, code]));
  };

  const visibleFeatureTags = useMemo(() => {
    const allowed = THEME_FEATURE_TAG_MAP[recCategory] || [];
    if (!allowed.length) return [];
    const allowedSet = new Set(allowed);
    const pool = taxonomy?.filterable_feature_tags || taxonomy?.feature_tags || [];
    return pool.filter((tag) => allowedSet.has(tag.code));
  }, [taxonomy, recCategory]);

  const handleSelectCategory = (code, { runNow = false } = {}) => {
    setRecCategory(code);
    const nextTheme = themes.find((t) => t.code === code);
    const isExtra = nextTheme && nextTheme.group !== "핵심 보장";
    if (isExtra) setShowExtraThemes(true);
    const defaultMat =
      nextTheme?.default_maturity_preference
      || (code === "DEMENTIA_LTC"
        ? "95Y"
        : code === "DRIVER_LIABILITY"
          ? "TERM_20Y"
          : code === "DENTAL"
            ? "TERM_10Y"
            : code === "WHOLE_LIFE" || code === "ANNUITY"
              ? "WHOLE"
              : code === "INDEMNITY" || code === "FIRE" || code === "PET" || code === "FETAL_CHILD"
                ? "ALL"
                : "100Y");
    setRecMaturity(defaultMat);
    const allowedSet = new Set(THEME_FEATURE_TAG_MAP[code] || []);
    const nextTags = recFeatureTags.filter((tagCode) => allowedSet.has(tagCode));
    setRecFeatureTags(nextTags);
    if (runNow) {
      handleRunRecommend({ category: code, maturity: defaultMat, featureTags: nextTags });
    }
  };

  const jumpToRecommendTheme = (themeCode) => {
    const nextMat = trendMaturity !== "ALL" ? trendMaturity : undefined;
    handleSelectCategory(themeCode, { runNow: false });
    if (nextMat) setRecMaturity(nextMat);
    setTab(0);
    handleRunRecommend({
      category: themeCode,
      ...(nextMat ? { maturity: nextMat } : {}),
    });
  };

  const handleSelectRiderCode = (nextCode) => {
    setRiderCode(nextCode);
    const nextTags = getFilterableTagsForRider(
      nextCode,
      taxonomy?.filterable_feature_tags || taxonomy?.feature_tags || [],
    );
    if (benchFeatureTag !== "ALL" && !nextTags.some((t) => t.code === benchFeatureTag)) {
      setBenchFeatureTag("ALL");
    }
  };

  const jumpToRiderCompare = (code) => {
    if (code) handleSelectRiderCode(code);
    setBenchMaturity(trendMaturity !== "ALL" ? trendMaturity : "AUTO");
    setTab(2);
  };

  const customerFilterDrifted = Boolean(
    customerProfile && (
      (tab === 1 && (ageBand !== (customerProfile.ageBand || "ALL") || gender !== (customerProfile.gender || "ALL")))
      || (tab === 2 && (benchAgeBand !== (customerProfile.ageBand || "ALL") || benchGender !== (customerProfile.gender || "ALL")))
    ),
  );

  const toggleInsurerExpand = (rowKey) => {
    setExpandedInsurerKeys((curr) => ({ ...curr, [rowKey]: !curr[rowKey] }));
  };

  const overview = trends?.overview || {};
  const isFullsetMode = riderCode === "CAREGIVER_FULLSET";
  const benchGuideText = isFullsetMode
    ? "간병인은 일반병원·요양병원·간호간병통합서비스·365일 확장 특약을 묶은 풀세트 월보험료와 최대 보장 혜택(보장일수·최대 수령 한도)을 한눈에 비교합니다."
    : benchmarks?.unit_basis_label
      ? `가입금액이 회사마다 달라도 공정하게 비교할 수 있도록 '${benchmarks.unit_basis_label}' 기준으로 환산한 월 보험료와 최대 가입금액을 함께 비교합니다.`
      : "가입금액이 회사마다 달라도 공정하게 비교할 수 있도록 표준 단위 기준으로 환산한 월 보험료와 최대 가입금액을 함께 비교합니다.";

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2.5, md: 3.5 } }}>
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 2, md: 3 },
          borderRadius: "18px",
          mb: 2.5,
          background: "linear-gradient(135deg, #F8FAFC 0%, #EEF2FF 100%)",
        }}
      >
        <Box>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <AnalyticsOutlinedIcon color="primary" />
            <Typography variant="h5" fontWeight={850}>실시간 GA 설계 트렌드 · 맞춤 추천</Typography>
            <Chip label="현장 기준 개편" size="small" color="primary" variant="outlined" />
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75, wordBreak: "keep-all" }}>
            고객 병력별 가입 가능 심사와 비통치·순통치·간병인 등 실제 현장 주력 담보의 보험사별 시세를 한눈에 비교합니다.
          </Typography>
        </Box>
        <Tabs
          value={tab}
          onChange={(_, val) => setTab(val)}
          variant={isMobile ? "fullWidth" : "standard"}
          sx={{
            mt: 2,
            minHeight: 42,
            bgcolor: "background.paper",
            borderRadius: 2,
            px: { xs: 0.25, sm: 0.75 },
            border: "1px solid",
            borderColor: "divider",
            "& .MuiTab-root": {
              minHeight: 42,
              minWidth: 0,
              px: { xs: 0.75, sm: 2 },
              fontSize: { xs: "0.78rem", sm: "0.875rem" },
              fontWeight: 750,
              whiteSpace: "nowrap",
            },
          }}
        >
          <Tab icon={<AutoAwesomeRoundedIcon fontSize="small" />} iconPosition={isMobile ? "top" : "start"} label={isMobile ? "맞춤 추천" : "병력·조건 맞춤 추천"} />
          <Tab icon={<TrendingUpRoundedIcon fontSize="small" />} iconPosition={isMobile ? "top" : "start"} label={isMobile ? "설계 브리핑" : "현장 설계 브리핑"} />
          <Tab icon={<VerifiedOutlinedIcon fontSize="small" />} iconPosition={isMobile ? "top" : "start"} label={isMobile ? "특약 비교" : "특약 보험료 비교"} />
        </Tabs>
      </Paper>

      <TrendCustomerBar
        customerProfile={customerProfile}
        onOpenPicker={() => setCustomerPickerOpen(true)}
        onClearCustomer={handleClearCustomer}
        onApplyPreset={handleApplyPreset}
        onJumpSuggestedTheme={(code) => {
          setTab(0);
          handleSelectCategory(code, { runNow: true });
        }}
        filterDrifted={customerFilterDrifted}
        onReapplyCustomerFilters={handleReapplyCustomerFilters}
      />

      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 2, px: 1 }}>
        <InfoOutlinedIcon sx={{ fontSize: 16, color: "info.main", flexShrink: 0 }} />
        <Typography variant="caption" color="text.secondary" sx={{ wordBreak: "keep-all" }}>
          {trends?.disclaimer || recResult?.disclaimer || "업로드된 제안서 기반 익명 참고 통계이며, 실제 청약 시점의 보험료·인수심사·약관·특약 조건과 다를 수 있습니다."}
        </Typography>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {tab === 0 && (
        <Stack spacing={2.5}>
          <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: "16px" }}>
            <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1.25 }}>
              1) 어떤 보장을 찾고 계신가요? (상담 테마 선택)
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1 }}>
              주력 상담 분야 (해당 특약이 포함된 종합·단독 제안서를 모두 비교합니다)
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 1.25 }}>
              {coreThemes.map((item) => {
                const selected = recCategory === item.code;
                return (
                  <Button
                    key={item.code}
                    size="small"
                    variant={selected ? "contained" : "outlined"}
                    onClick={() => handleSelectCategory(item.code)}
                    sx={{ borderRadius: 999, fontWeight: selected ? 800 : 600 }}
                  >
                    {item.label}
                  </Button>
                );
              })}
            </Stack>
            {extraThemes.length > 0 && (
              <Box sx={{ mb: 1.25 }}>
                <Button
                  size="small"
                  variant="text"
                  onClick={() => setShowExtraThemes((v) => !v)}
                  sx={{ px: 0, fontWeight: 700, fontSize: "0.78rem" }}
                >
                  {showExtraThemes ? "기타 테마 접기 ▲" : `기타 테마 ${extraThemes.length}개 더보기 (여성·태아·운전자·화재·실손·연금 등) ▼`}
                </Button>
                <Collapse in={showExtraThemes}>
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>
                    {extraThemes.map((item) => {
                      const selected = recCategory === item.code;
                      return (
                        <Chip
                          key={item.code}
                          size="small"
                          label={item.label}
                          color={selected ? "primary" : "default"}
                          variant={selected ? "filled" : "outlined"}
                          onClick={() => handleSelectCategory(item.code)}
                        />
                      );
                    })}
                  </Stack>
                </Collapse>
              </Box>
            )}
            {selectedTheme?.description && (
              <Typography variant="caption" color="primary.main" sx={{ display: "block", mb: 2, fontWeight: 600 }}>
                • {selectedTheme.description}
              </Typography>
            )}

            <Divider sx={{ my: 2 }} />

            <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1.5 }}>
              2) 고객 기본 조건 및 과거 병력
            </Typography>
            <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap alignItems="center">
              <TextField
                size="small"
                label="출생연도 (4자리)"
                value={recBirthYear}
                onChange={(e) => setRecBirthYear(e.target.value)}
                placeholder="예: 1965"
                sx={{ width: 135 }}
              />
              <FormControl size="small" sx={{ minWidth: 105 }}>
                <InputLabel>성별</InputLabel>
                <Select label="성별" value={recGender} onChange={(e) => setRecGender(e.target.value)} MenuProps={OPAQUE_MENU_PROPS}>
                  <MenuItem value="F">여성</MenuItem>
                  <MenuItem value="M">남성</MenuItem>
                  <MenuItem value="ALL">무관</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 155 }}>
                <InputLabel>만기 기준</InputLabel>
                <Select label="만기 기준" value={recMaturity} onChange={(e) => setRecMaturity(e.target.value)} MenuProps={OPAQUE_MENU_PROPS}>
                  {MATURITY_AUTO_OPTIONS.map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Button variant="contained" onClick={() => handleRunRecommend()} data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={recLoading} sx={{ fontWeight: 800 }}>
                {recLoading ? "분석 중…" : "인수·추천 후보 조회"}
              </Button>
              <Button
                size="small"
                variant="text"
                startIcon={<TuneRoundedIcon />}
                onClick={() => setShowTab0Advanced((v) => !v)}
                sx={{ fontWeight: 700 }}
              >
                {showTab0Advanced ? "상세 조건 접기" : `상세 조건 (${recWindowDays}일·${recRenewal === "NON_RENEWAL" ? "비갱신" : recRenewal === "RENEWAL" ? "갱신" : "전체"}·${REFUND_LABEL[recRefund] || "전체환급"})`}
              </Button>
            </Stack>

            <Collapse in={showTab0Advanced}>
              <Stack spacing={1.5} sx={{ mt: 1.5, pt: 1.5, borderTop: "1px dashed", borderColor: "divider" }}>
                <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
                  <FormControl size="small" sx={{ minWidth: 120 }}>
                    <InputLabel>통계 기간</InputLabel>
                    <Select label="통계 기간" value={recWindowDays} onChange={(e) => setRecWindowDays(Number(e.target.value))} MenuProps={OPAQUE_MENU_PROPS}>
                      <MenuItem value={7}>최근 7일</MenuItem>
                      <MenuItem value={30}>최근 30일</MenuItem>
                      <MenuItem value={90}>최근 90일</MenuItem>
                    </Select>
                  </FormControl>
                  <FormControl size="small" sx={{ minWidth: 135 }}>
                    <InputLabel>갱신 기준</InputLabel>
                    <Select label="갱신 기준" value={recRenewal} onChange={(e) => setRecRenewal(e.target.value)} MenuProps={OPAQUE_MENU_PROPS}>
                      <MenuItem value="AUTO">자동 (테마 권장)</MenuItem>
                      <MenuItem value="NON_RENEWAL">비갱신형 우선</MenuItem>
                      <MenuItem value="RENEWAL">갱신형만</MenuItem>
                      <MenuItem value="ALL">전체</MenuItem>
                    </Select>
                  </FormControl>
                  <FormControl size="small" sx={{ minWidth: 135 }}>
                    <InputLabel>환급유형</InputLabel>
                    <Select label="환급유형" value={recRefund} onChange={(e) => setRecRefund(e.target.value)} MenuProps={OPAQUE_MENU_PROPS}>
                      <MenuItem value="ALL">전체 환급</MenuItem>
                      {(taxonomy?.refund_types?.length
                        ? taxonomy.refund_types
                        : [
                            { code: "NO_REFUND", label: "무해지(미지급형)" },
                            { code: "LOW_REFUND", label: "저해지(50% 등)" },
                            { code: "PARTIAL_REFUND", label: "일부지급형" },
                            { code: "STANDARD", label: "표준형(만기/해약환급)" },
                          ]
                      ).map((item) => (
                        <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Stack>

                {visibleFeatureTags.length > 0 && (
                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 0.75 }}>
                      선호 상품 조건 (선택 · 선택한 테마 기준)
                    </Typography>
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                      {visibleFeatureTags.map((tag) => {
                        const selected = recFeatureTags.includes(tag.code);
                        return (
                          <Chip
                            key={tag.code}
                            size="small"
                            label={tag.label}
                            color={selected ? "primary" : "default"}
                            variant={selected ? "filled" : "outlined"}
                            onClick={() => toggleRecFeatureTag(tag.code)}
                          />
                        );
                      })}
                    </Stack>
                  </Box>
                )}
              </Stack>
            </Collapse>

            <Box
              sx={{
                mt: 2,
                p: 1.5,
                borderRadius: 2,
                border: "1px solid",
                borderColor: "divider",
                bgcolor: "rgba(248, 250, 252, 0.8)",
              }}
            >
              <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
                <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                  <JargonTooltip termKey="고당지">
                    <Typography variant="body2" fontWeight={750}>필수 만성질환 (고·당·지) 유무</Typography>
                  </JargonTooltip>
                  <Chip size="small" label="원클릭 토글" variant="outlined" color="primary" />
                </Stack>
                <Button size="small" variant="text" onClick={handleToggleAllChronics} sx={{ fontWeight: 700 }}>
                  {allChronicsSelected ? "3종 모두 해제" : "3종 모두 선택"}
                </Button>
              </Stack>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 0.75 }}>
                {CHRONIC_QUICK_PRESETS.map((preset) => {
                  const selected = effectiveChronicFlags[preset.key];
                  return (
                    <Chip
                      key={preset.key}
                      clickable
                      icon={selected ? <CheckRoundedIcon /> : undefined}
                      label={selected ? preset.onLabel : preset.offLabel}
                      color={selected ? "primary" : "default"}
                      variant={selected ? "filled" : "outlined"}
                      onClick={() => handleToggleChronicFlag(preset.key)}
                      sx={{ fontWeight: selected ? 750 : 600 }}
                    />
                  );
                })}
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", wordBreak: "keep-all" }}>
                {activeChronicCount === 0
                  ? "• 고·당·지 3종 모두 없음 상태 — 간편심사 가입 시 삼성화재 365 당당한·흥국화재·KB·롯데·메리츠·신한라이프 등의 고당지 미보유 할인(약 10~20% 절감) 후보를 함께 우선 안내합니다."
                  : activeChronicCount === 3
                    ? "• 고혈압·고지혈증·당뇨 3종 모두 투약 중 — 미보유 할인은 제외되고 3.10.5 즉시 인수 및 고당지 완화사(KB·흥국화재·DB·삼성·신한라이프·흥국생명) 기준으로 심사합니다."
                    : `• 선택된 만성질환(${CHRONIC_QUICK_PRESETS.filter((p) => effectiveChronicFlags[p.key]).map((p) => p.label).join("·")})은 자동 병력에 포함되며, 미선택 질환(${CHRONIC_QUICK_PRESETS.filter((p) => !effectiveChronicFlags[p.key]).map((p) => p.label).join("·")}) 기준 조합 할인(삼성 365 당당한·3655 고고, KB·흥국·신한)이 자동 반영됩니다.`}
              </Typography>
            </Box>

            <Box sx={{ mt: 2 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                <Typography variant="body2" fontWeight={750}>과거 병력 · 수술 이력</Typography>
                <Button
                  size="small"
                  startIcon={<AddRoundedIcon />}
                  onClick={() => setRecHistories((curr) => [...curr, EMPTY_HISTORY()])}
                >
                  이력 추가
                </Button>
              </Stack>
              <Stack spacing={1}>
                {recHistories.map((hist, idx) => (
                  <Stack key={idx} direction={{ xs: "column", md: "row" }} spacing={1} alignItems={{ md: "center" }}>
                    <TextField
                      size="small"
                      label="질환·수술명"
                      placeholder="예: 어깨 수술, 급성 담낭염"
                      value={hist.condition_name}
                      onChange={(e) => setRecHistories((curr) => curr.map((item, i) => (i === idx ? { ...item, condition_name: e.target.value } : item)))}
                      sx={{ flex: 1, minWidth: { md: 240 } }}
                    />
                    <TextField
                      size="small"
                      label="KCD"
                      placeholder="예: K80.00"
                      value={hist.kcd_code || ""}
                      onChange={(e) => setRecHistories((curr) => curr.map((item, i) => (i === idx ? { ...item, kcd_code: e.target.value.toUpperCase() } : item)))}
                      sx={{ width: { xs: "100%", md: 112 } }}
                    />
                    <TextField
                      size="small"
                      type="number"
                      label="경과 개월"
                      placeholder="미상"
                      value={hist.months_ago ?? ""}
                      onChange={(e) => setRecHistories((curr) => curr.map((item, i) => (i === idx ? { ...item, months_ago: e.target.value } : item)))}
                      sx={{ width: { xs: "100%", md: 120 } }}
                    />
                    <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="nowrap" sx={{ flexShrink: 0 }}>
                      <FormControlLabel
                        control={<Checkbox size="small" checked={hist.had_surgery} onChange={(e) => setRecHistories((curr) => curr.map((item, i) => (i === idx ? { ...item, had_surgery: e.target.checked } : item)))} />}
                        label="수술"
                        sx={{ mr: 0.75 }}
                      />
                      <FormControlLabel
                        control={<Checkbox size="small" checked={hist.had_hospitalization} onChange={(e) => setRecHistories((curr) => curr.map((item, i) => (i === idx ? { ...item, had_hospitalization: e.target.checked } : item)))} />}
                        label="입원"
                        sx={{ mr: 0.75 }}
                      />
                      <FormControlLabel
                        control={<Checkbox size="small" checked={hist.ongoing_medication} onChange={(e) => setRecHistories((curr) => curr.map((item, i) => (i === idx ? { ...item, ongoing_medication: e.target.checked } : item)))} />}
                        label="투약"
                        sx={{ mr: 0.25 }}
                      />
                      <IconButton
                        size="small"
                        aria-label="이력 삭제"
                        onClick={() => setRecHistories((curr) => curr.filter((_, i) => i !== idx))}
                      >
                        <DeleteOutlineRoundedIcon fontSize="small" />
                      </IconButton>
                    </Stack>
                  </Stack>
                ))}
              </Stack>
            </Box>
          </Paper>

          {recLoading && <Box sx={{ py: 6, display: "grid", placeItems: "center" }}><CircularProgress /></Box>}

          {recResult && !recLoading && (
            <>
              {(() => {
                const cmpMode =
                  recResult.comparison_mode
                  || (recResult.recommended_candidates?.[0]?.is_whole_policy_basis ? "WHOLE_POLICY" : "RIDER_SET");
                const isFs = cmpMode === "FULLSET_MATRIX" && Boolean(recResult.caregiver_fullset?.items?.length);
                const fsItems = recResult.caregiver_fullset?.items || [];
                const fsPriced = fsItems.filter((x) => x.median_bundle_premium_krw != null);
                const baseList = isFs ? (fsPriced.length ? fsPriced : fsItems) : (recResult.recommended_candidates || []);
                const hasHist = Boolean(recResult.insurer_uw_guidance?.has_medical_histories);
                const rks = computeComparisonRankings(baseList, {
                  isFullset: isFs,
                  comparisonMode: cmpMode,
                  productCategory: recResult.profile?.product_category || "",
                  hasMedicalHistories: hasHist,
                  uwGuidance: recResult.insurer_uw_guidance,
                });
                const themeShort = recResult.profile.theme_short_label || recResult.profile.product_category_label;
                const genderTxt = recGender === "F" ? "여성" : recGender === "M" ? "남성" : "성별무관";
                const histSummary = recHistories.filter((h) => (h.condition_name || "").trim()).map((h) => h.condition_name.trim()).slice(0, 2).join("·");
                const condParts = [
                  recResult.profile.estimated_age != null ? `${recResult.profile.estimated_age}세` : null,
                  genderTxt,
                  activeChronicCount > 0 ? `고당지 ${activeChronicCount}종` : "고당지 없음",
                  histSummary || (hasHist ? null : "무병력"),
                ].filter(Boolean);
                const condLine = condParts.join(" · ");
                const uwRisk = recResult.insurer_uw_guidance?.uw_risk_level;
                const baselineTier = recResult.insurer_uw_guidance?.baseline_best_tier;
                const hasDeclineGroup = (recResult.insurer_uw_guidance?.groups || []).some((g) => g.bucket === "DECLINE_RISK");
                const cardRiskLevel = hasDeclineGroup
                  ? "danger"
                  : uwRisk === "HIGH" || (hasHist && (!baselineTier || baselineTier === "3.0.5" || baselineTier === "3.1.5"))
                    ? "warning"
                    : "normal";
                const isTierMismatched = Boolean(
                  recResult.is_tier_mismatched
                  || (isFs && recResult.caregiver_fullset?.is_tier_mismatched),
                );
                const allowWinnerBadges =
                  recResult.allow_winner_badges !== false
                  && !isTierMismatched
                  && cardRiskLevel === "normal";
                const eligibleTierText = (recResult.eligible_tier_codes || [])
                  .map((t) => UW_LABEL[t] || t)
                  .join("·")
                  || recResult.insurer_uw_guidance?.baseline_best_tier_label
                  || "초간편";
                const strategyText =
                  recResult.insurer_uw_guidance?.headline_summary
                  || recResult.uw_policy_guidance?.strategy_summary
                  || (hasHist ? "표준체 부담보 vs 간편심사(3.N.5) 병행 비교 권장" : "표준체(일반심사) 우선 비교 권장");
                const topVal = rks.valueWinner;
                const topPriceVal = _getItemPriceValue(topVal, isFs, cmpMode, false);
                const matBadgeLabel =
                  (isFs ? recResult.caregiver_fullset?.applied_maturity_label : null)
                  || recResult.applied_maturity_label
                  || MATURITY_LABEL[recMaturity];
                const summaryHeadline = isTierMismatched
                  ? `${condLine} → ${eligibleTierText} 가심사 대상 (일치 실설계 표본 0건 · 타 심사유형 시세는 직접 비교 제외)`
                  : cardRiskLevel !== "normal"
                    ? `${condLine} → 최근 반복·합병증 입원·수술 이력으로 인수 거절·보류 주의 (${recResult.insurer_uw_guidance?.baseline_best_tier_label || "초간편"} 가심사 필수).`
                    : topVal
                      ? `${condLine} 기준 → ${topVal.insurer_name}${topPriceVal != null ? `(월 약 ${formatKrw(topPriceVal)})` : ""}이 ${matBadgeLabel} 가성비 1위입니다.`
                      : `${condLine} · ${themeShort} 기준 인수 전략을 확인하세요.`;
                const summaryBadges = !allowWinnerBadges
                  ? [
                      { label: `${eligibleTierText} 가심사 대상`, color: "warning" },
                      isTierMismatched ? { label: "일치 심사유형 표본 0건", color: "error" } : null,
                      matBadgeLabel ? { label: matBadgeLabel, color: "default" } : null,
                    ].filter(Boolean)
                  : [
                      matBadgeLabel ? { label: matBadgeLabel, color: "info" } : null,
                      rks.priceWinner ? { label: `최저가 ${rks.priceWinner.insurer_name}`, color: "primary" } : null,
                      rks.coverageWinner ? { label: `최대보장 ${rks.coverageWinner.insurer_name}`, color: "success" } : null,
                    ].filter(Boolean);
                const sortedTop = sortComparisonItems(baseList, "value", rks);
                const shareRows = isTierMismatched ? [] : buildShareRowsFromItems(sortedTop, { isFullset: isFs });
                const shareText = buildCustomerShareText({
                  customerProfile,
                  themeLabel: themeShort,
                  conditionLine: `${condLine} (${matBadgeLabel})`,
                  uwStrategyLine: strategyText,
                  topRows: shareRows,
                  checkpoints: recResult.category_checkpoints || [],
                });
                const openShare = () =>
                  setShareDialogState({
                    open: true,
                    text: shareText,
                    title: `${customerProfile?.name ? `${customerProfile.name}님 ` : ""}${themeShort} 시세 비교`,
                    subtitle: `${condLine} · ${matBadgeLabel}`,
                    summaryLine: summaryHeadline,
                    rows: shareRows,
                  });
                const openAssistant = () => {
                  const prefillPrompt = buildAssistantBriefingPrompt({
                    customerProfile,
                    themeLabel: themeShort,
                    conditionLine: `${condLine} · ${matBadgeLabel}`,
                    uwStrategyLine: strategyText,
                    topRows: shareRows,
                  });
                  navigate("/assistant", { state: { prefillPrompt, startNewChat: true } });
                };
                const openProposals = () => {
                  const qs = new URLSearchParams();
                  if (customerProfile?.id) qs.set("customerId", String(customerProfile.id));
                  qs.set("promptQuery", themeShort);
                  navigate(`/proposals?${qs.toString()}`);
                };
                return (
                  <ExecutiveSummaryCard
                    headline={summaryHeadline}
                    subLine={strategyText}
                    winnerBadges={summaryBadges}
                    riskLevel={cardRiskLevel}
                    onOpenShare={openShare}
                    onSendTalk={() => handleSendToTalk(shareText, `${themeShort} 시세 비교 요약`)}
                    talkLoading={talkLoading}
                    onOpenAssistant={openAssistant}
                    onOpenProposals={openProposals}
                  />
                );
              })()}

              <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: "16px" }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1.5 }}>
                  <Typography variant="subtitle1" fontWeight={800}>
                    1. 보험사별 인수·거절 판정 및 우선 의뢰 가이드
                  </Typography>
                  <Chip
                    size="small"
                    label={`추정 나이 ${recResult.profile.estimated_age ?? "-"}세 (${recResult.profile.age_band_label})`}
                  />
                </Stack>

                {(recResult.insurer_uw_guidance?.has_medical_histories || recResult.uw_policy_guidance?.has_policy_guidance) && (
                  <UwTrafficLightBoard
                    guidance={recResult.insurer_uw_guidance}
                    policyGuidance={recResult.uw_policy_guidance}
                    onFocusInsurer={(insName) => focusInsurerCard("tab0", insName)}
                  />
                )}

                {!(recResult.insurer_uw_guidance?.groups?.length) && (recResult.uw_rule_summary || recResult.uw_exception_matches?.length > 0) && (() => {
                  const rules = recResult.uw_exception_matches || [];
                  const metRules = rules.filter((r) => r.constraint_met);
                  const unmetRules = rules.filter((r) => !r.constraint_met);
                  return (
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="body2" fontWeight={750} sx={{ mb: 0.75 }}>
                        원수사 예외질환 지침 확인
                      </Typography>
                      {recResult.uw_rule_summary && (
                        <Alert severity={metRules.length > 0 ? "info" : "warning"} sx={{ mb: 1 }}>
                          {recResult.uw_rule_summary}
                        </Alert>
                      )}
                      {metRules.length > 0 && (
                        <Stack spacing={0.75} sx={{ mb: 1 }}>
                          {metRules.map((rule) => (
                            <Alert key={rule.id} severity="success">
                              <b>{rule.insurer_name}</b> ({rule.effective_month}) · {rule.disease_name_ko} [{rule.rule_type}]: {rule.condition_summary_ko || "예외 통과 가능 후보"}
                            </Alert>
                          ))}
                        </Stack>
                      )}
                      {unmetRules.length > 0 && (
                        <Accordion variant="outlined" sx={{ borderRadius: "10px !important", "&:before": { display: "none" } }}>
                          <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />}>
                            <Typography variant="caption" color="text.secondary" fontWeight={650}>
                              수술·조건 미충족 원수사 예외지침 참고 보기 ({unmetRules.length}개사)
                            </Typography>
                          </AccordionSummary>
                          <AccordionDetails>
                            <Stack spacing={0.75}>
                              {unmetRules.map((rule) => (
                                <Alert key={rule.id} severity="warning" sx={{ py: 0.25 }}>
                                  <b>{rule.insurer_name}</b> ({rule.effective_month}) · {rule.disease_name_ko}: {rule.condition_summary_ko || "조건 미충족"}
                                </Alert>
                              ))}
                            </Stack>
                          </AccordionDetails>
                        </Accordion>
                      )}
                    </Box>
                  );
                })()}

                <Accordion
                  variant="outlined"
                  defaultExpanded={!(recResult.insurer_uw_guidance?.groups?.length)}
                  sx={{ borderRadius: "10px !important", "&:before": { display: "none" } }}
                >
                  <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />}>
                    <Typography variant="body2" fontWeight={750}>
                      일반 고지기간 기준 심사유형별 가입 가능 여부 (표준체 · 간편 3.N.5)
                    </Typography>
                  </AccordionSummary>
                  <AccordionDetails>
                    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)" }, gap: 1.25 }}>
                      {(recResult.underwriting?.tiers || []).map((tier) => {
                        const meta = TIER_STATUS_META[tier.status] || { label: tier.status, color: "default" };
                        return (
                          <Paper key={tier.tier_code} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.75 }}>
                              <Typography fontWeight={750} variant="body2">{tier.tier_label}</Typography>
                              <Chip size="small" label={meta.label} color={meta.color} />
                            </Stack>
                            {tier.reasons.map((reason, rIdx) => (
                              <Typography key={rIdx} variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                • {reason}
                              </Typography>
                            ))}
                          </Paper>
                        );
                      })}
                    </Box>
                  </AccordionDetails>
                </Accordion>

                {recResult.underwriting?.pre_uw_checklist?.length > 0 && (
                  <Accordion
                    variant="outlined"
                    sx={{ mt: 1.25, borderRadius: "10px !important", borderColor: "warning.light", bgcolor: "rgba(245, 158, 11, 0.04)", "&:before": { display: "none" } }}
                  >
                    <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />}>
                      <Typography variant="body2" fontWeight={750} color="warning.dark">
                        가심사·청약 전 필수 확인 체크 ({recResult.underwriting.pre_uw_checklist.length}건)
                      </Typography>
                    </AccordionSummary>
                    <AccordionDetails sx={{ pt: 0 }}>
                      {recResult.underwriting.pre_uw_checklist.map((item, idx) => (
                        <Typography key={idx} variant="caption" color="text.secondary" sx={{ display: "block", mb: 0.4, wordBreak: "keep-all" }}>
                          • {item}
                        </Typography>
                      ))}
                    </AccordionDetails>
                  </Accordion>
                )}
              </Paper>

              <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: "16px" }}>
                {(() => {
                  const comparisonMode =
                    recResult.comparison_mode
                    || (recResult.recommended_candidates?.[0]?.is_whole_policy_basis ? "WHOLE_POLICY" : "RIDER_SET");
                  const matrixColumns = recResult.matrix_columns || [];
                  const isComponentMatrix = comparisonMode === "COMPONENT_MATRIX" && matrixColumns.length > 0;
                  const isCaregiverFullset = comparisonMode === "FULLSET_MATRIX" && Boolean(recResult.caregiver_fullset?.items?.length);
                  const hasMedicalHistories = Boolean(recResult.insurer_uw_guidance?.has_medical_histories);
                  const themeLabel = recResult.profile.theme_short_label || recResult.profile.product_category_label;
                  const renewalChipLabel =
                    recResult.applied_renewal_type === "NON_RENEWAL"
                      ? "비갱신 기준"
                      : recResult.applied_renewal_type === "RENEWAL"
                        ? "갱신형 기준"
                        : null;
                  const activeMatGroup =
                    (isCaregiverFullset ? recResult.caregiver_fullset?.applied_maturity_group : null)
                    || recResult.applied_maturity_group;
                  const activeMatLabel =
                    (isCaregiverFullset ? recResult.caregiver_fullset?.applied_maturity_label : null)
                    || recResult.applied_maturity_label
                    || MATURITY_LABEL[activeMatGroup];
                  const activeMatBreakdown =
                    (isCaregiverFullset ? recResult.caregiver_fullset?.maturity_breakdown : null)
                    || recResult.maturity_breakdown
                    || [];
                  const activeHasMixedMat = Boolean(
                    isCaregiverFullset
                      ? (recResult.caregiver_fullset?.has_mixed_maturities ?? recResult.has_mixed_maturities)
                      : recResult.has_mixed_maturities,
                  );
                  const sectionTitle =
                    isCaregiverFullset
                      ? "2. 간병인 풀세트 한눈에 비교 (가격 vs 최대 보장 혜택 · 365일)"
                      : comparisonMode === "REFUND_RATE"
                        ? `2. 해약환급률 · 납기 비교 (${themeLabel})`
                        : comparisonMode === "WHOLE_POLICY"
                          ? `2. 실설계 보험사별 비교 (${themeLabel})`
                          : isComponentMatrix
                            ? `2. 핵심 담보 항목별 공정 비교 (${themeLabel})`
                            : `2. 관련 담보만 발라낸 보험사별 비교 (${themeLabel})`;
                  const sectionDesc =
                    isCaregiverFullset
                      ? `일반병원·요양병원·간호간병통합(시장기준 7만 원)·365일 연장 특약을 한 번에 묶어 가격과 최대 수령 한도를 비교합니다. · ${recResult.data_sufficiency_note}`
                      : comparisonMode === "REFUND_RATE"
                        ? `경과기간별 해약환급률(5년·7년·10년)과 납입기간·통화·상품 특징을 함께 비교합니다. · ${recResult.data_sufficiency_note}`
                        : comparisonMode === "WHOLE_POLICY"
                          ? `전체 상품 월보험료와 세부 유형·보장 구성을 직접 비교합니다. · ${recResult.data_sufficiency_note}`
                          : `제안서 전체 보험료가 아니라 선택한 보장(${themeLabel})의 세부 담보별 단가·보장한도·약관 특징을 분리해 비교합니다. · ${recResult.data_sufficiency_note}`;
                  const rawCandidates = recResult.recommended_candidates || [];
                  const fullsetRawItems = recResult.caregiver_fullset?.items || [];
                  const fullsetPricedItems = fullsetRawItems.filter((x) => x.median_bundle_premium_krw != null);
                  const tab0BaseItems = isCaregiverFullset
                    ? (fullsetPricedItems.length ? fullsetPricedItems : fullsetRawItems)
                    : rawCandidates;
                  const effectiveSortMode = !hasMedicalHistories && recSortMode === "uw_advantage" ? "uw" : recSortMode;
                  const tab0Rankings = computeComparisonRankings(tab0BaseItems, {
                    isFullset: isCaregiverFullset,
                    comparisonMode,
                    productCategory: recResult.profile?.product_category || "",
                    hasMedicalHistories,
                    uwGuidance: recResult.insurer_uw_guidance,
                  });
                  const sortedCandidates = isCaregiverFullset
                    ? []
                    : sortComparisonItems(rawCandidates, effectiveSortMode, tab0Rankings);
                  const sortButtons = [
                    ...(hasMedicalHistories ? [{ key: "uw_advantage", label: "인수조건 우위" }] : []),
                    { key: "uw", label: "우선 의뢰" },
                    { key: "price", label: "가격 우위" },
                    { key: "coverage", label: "담보 우위" },
                    { key: "value", label: "가성비 우위" },
                  ];
                  const isTierMismatched = Boolean(
                    recResult.is_tier_mismatched
                    || (isCaregiverFullset && recResult.caregiver_fullset?.is_tier_mismatched),
                  );
                  const uwRiskSec2 = recResult.insurer_uw_guidance?.uw_risk_level;
                  const allowWinnerBadgesSec2 =
                    recResult.allow_winner_badges !== false
                    && !isTierMismatched
                    && uwRiskSec2 !== "HIGH";
                  const eligibleTierTextSec2 = (recResult.eligible_tier_codes || [])
                    .map((t) => UW_LABEL[t] || t)
                    .join("·")
                    || recResult.insurer_uw_guidance?.baseline_best_tier_label
                    || "초간편";
                  const renderComparisonContent = (refMode = false, disableBadges = false) => (
                    isCaregiverFullset ? (
                      <CaregiverFullsetComparison
                        data={recResult.caregiver_fullset}
                        showUwBadge={hasMedicalHistories}
                        sortMode={effectiveSortMode}
                        onChangeSort={setRecSortMode}
                        rankings={tab0Rankings}
                        showHighlightStrip={false}
                        showPriorityAxis={!disableBadges}
                        hasMedicalHistories={hasMedicalHistories}
                        disableWinnerBadges={disableBadges}
                        hideQuadrantChart={refMode}
                        isReferenceOnly={refMode}
                        cardIdPrefix="tab0"
                        highlightedInsurer={highlightedInsurer}
                        onFocusInsurer={(name) => focusInsurerCard("tab0", name)}
                        targetGender={recGender}
                        pinnedIds={pinnedIds}
                        onTogglePin={handleTogglePin}
                      />
                    ) : sortedCandidates.length ? (() => {
                      const candBounds = sortedCandidates.flatMap((c) => {
                        const w = Boolean(c.is_whole_policy_basis);
                        return [
                          c.standard_bundle_premium,
                          w ? c.p25_monthly_premium : c.p25_theme_premium_krw,
                          w ? c.median_monthly_premium : c.median_theme_premium_krw,
                          w ? c.p75_monthly_premium : c.p75_theme_premium_krw,
                        ].filter((v) => v != null && Number.isFinite(Number(v)));
                      });
                      const candMinAll = candBounds.length ? Math.min(...candBounds) : 0;
                      const candMaxAll = candBounds.length ? Math.max(...candBounds) : 0;
                      return (
                        <>
                          {!refMode && (
                            <ValueQuadrantChart
                              items={sortedCandidates}
                              mode={comparisonMode === "REFUND_RATE" ? "REFUND_RATE" : "CANDIDATE"}
                              title={
                                comparisonMode === "REFUND_RATE"
                                  ? "월납액 · 10년 환급률 포지셔닝 맵"
                                  : "가격 · 보장한도 4사분면 포지셔닝 맵"
                              }
                              onSelectInsurer={(name) => focusInsurerCard("tab0", name)}
                              selectedInsurer={highlightedInsurer}
                              valueWinnerName={disableBadges ? "" : (tab0Rankings.valueWinner?.insurer_name || "")}
                            />
                          )}
                          {comparisonMode !== "REFUND_RATE" && (
                            <PriceRangeLegend sx={{ mb: 1.25, px: 0.5 }} />
                          )}
                          <Stack spacing={1.5}>
                            {sortedCandidates.map((cand, idx) => {
                              const rowKey = `${cand.insurer_name}-${cand.product_name}-${cand.underwriting_type}-${cand.refund_type}`;
                              const candId = _itemRowId(cand, false);
                              const winnerBadges = disableBadges ? {} : {
                                isUwAdvantageWinner: Boolean(
                                  hasMedicalHistories
                                  && tab0Rankings.uwAdvantage?.isDifferentiated
                                  && tab0Rankings.uwAdvantage.tiedWinnerIds.has(candId),
                                ),
                                isPriorityWinner: candId === _itemRowId(tab0Rankings.priorityWinner, false),
                                isPriceWinner: candId === _itemRowId(tab0Rankings.priceWinner, false),
                                isCoverageWinner: candId === _itemRowId(tab0Rankings.coverageWinner, false),
                                isValueWinner: candId === _itemRowId(tab0Rankings.valueWinner, false),
                              };
                              return (
                                <InsurerComparisonCard
                                  key={rowKey}
                                  cand={cand}
                                  idx={idx}
                                  recResult={recResult}
                                  comparisonMode={comparisonMode}
                                  isComponentMatrix={isComponentMatrix}
                                  matrixColumns={matrixColumns}
                                  hasDifferentiatedUw={hasMedicalHistories}
                                  recGender={recGender}
                                  winnerBadges={winnerBadges}
                                  isReferenceOnly={refMode}
                                  disableWinnerBadges={disableBadges}
                                  isExpanded={Boolean(expandedInsurerKeys[rowKey])}
                                  onToggleExpand={() => toggleInsurerExpand(rowKey)}
                                  isHighlighted={highlightedInsurer === cand.insurer_name}
                                  minPriceAll={candMinAll}
                                  maxPriceAll={candMaxAll}
                                  isPinned={pinnedIds.has(`cand:${cand.insurer_name}:${cand.product_name}`)}
                                  onTogglePin={handleTogglePin}
                                />
                              );
                            })}
                          </Stack>
                        </>
                      );
                    })() : (
                      <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                        아직 일치하는 설계 표본이 없습니다. 제안서가 누적되면 추천 후보가 자동으로 표시됩니다.
                      </Typography>
                    )
                  );
                  return (
                    <>
                      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 0.5 }}>
                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                          <Typography variant="subtitle1" fontWeight={800}>
                            {sectionTitle}
                          </Typography>
                          {renewalChipLabel && comparisonMode !== "REFUND_RATE" && comparisonMode !== "WHOLE_POLICY" && (
                            <Chip size="small" label={renewalChipLabel} color="primary" variant="outlined" />
                          )}
                          {activeMatLabel && (
                            <Chip
                              size="small"
                              label={activeMatLabel}
                              color={activeHasMixedMat ? "warning" : "info"}
                              variant="outlined"
                            />
                          )}
                          {isCaregiverFullset && Number(recResult.caregiver_fullset?.applied_window_days || 0) > recWindowDays && (
                            <Chip
                              size="small"
                              color="info"
                              variant="outlined"
                              label={`동일 연령대 ${recResult.caregiver_fullset.applied_window_days}일 표본 보강`}
                            />
                          )}
                          {isCaregiverFullset && Array.isArray(recResult.caregiver_fullset?.age_guard_range) && recResult.caregiver_fullset.age_guard_range.length === 2 && (
                            <Chip
                              size="small"
                              color="default"
                              variant="outlined"
                              label={`비교 연령 ${recResult.caregiver_fullset.age_guard_range[0]}~${recResult.caregiver_fullset.age_guard_range[1]}세`}
                            />
                          )}
                        </Stack>
                        {!isTierMismatched && tab0BaseItems.length > 0 && (
                          <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap>
                            {sortButtons.map((btn) => (
                              <Button
                                key={btn.key}
                                size="small"
                                variant={effectiveSortMode === btn.key ? "contained" : "outlined"}
                                onClick={() => setRecSortMode(btn.key)}
                                sx={{ borderRadius: 999, py: 0.25, px: 1.25, fontSize: "0.75rem", fontWeight: 700, whiteSpace: "nowrap" }}
                              >
                                {btn.label}
                              </Button>
                            ))}
                          </Stack>
                        )}
                      </Stack>
                      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" flexWrap="wrap" gap={1} sx={{ mb: 1.25 }}>
                        <Typography variant="body2" color="text.secondary" sx={{ wordBreak: "keep-all", flex: 1, minWidth: 240 }}>
                          {sectionDesc}
                        </Typography>
                        {recResult.comparison_guide && (
                          <Button
                            size="small"
                            variant="text"
                            onClick={() => setShowTab0Guide((v) => !v)}
                            sx={{ flexShrink: 0, py: 0, fontSize: "0.75rem", fontWeight: 700 }}
                          >
                            {showTab0Guide ? "비교 기준 접기 ▲" : "비교 기준 보기 ▼"}
                          </Button>
                        )}
                      </Stack>
                      <Collapse in={Boolean(showTab0Guide && recResult.comparison_guide)}>
                        <Alert severity="info" sx={{ mb: 1.25, py: 0.5, wordBreak: "keep-all" }}>
                          {recResult.comparison_guide}
                        </Alert>
                      </Collapse>
                      <MaturityBreakdownBar
                        appliedMaturity={activeMatGroup}
                        appliedMaturityLabel={activeMatLabel}
                        breakdown={activeMatBreakdown}
                        hasMixedMaturities={activeHasMixedMat}
                        onSelectMaturity={(mg) => {
                          setRecMaturity(mg);
                          handleRunRecommend(mg);
                        }}
                      />
                      {isTierMismatched ? (
                        <Stack spacing={1.5}>
                          <Alert
                            severity="warning"
                            action={(
                              <Button
                                color="warning"
                                variant="outlined"
                                size="small"
                                onClick={() => {
                                  setRecMaturity("ALL");
                                  setRecRefund("ALL");
                                  setRecRenewal("ALL");
                                  handleRunRecommend({ maturity: "ALL", refund: "ALL", renewal: "ALL" });
                                }}
                                sx={{ fontWeight: 800, whiteSpace: "nowrap" }}
                              >
                                조건 완화해서 다시 찾기
                              </Button>
                            )}
                            sx={{ alignItems: { xs: "flex-start", sm: "center" }, flexDirection: { xs: "column", sm: "row" }, gap: 1 }}
                          >
                            <Typography variant="body2" fontWeight={800} sx={{ mb: 0.25 }}>
                              {eligibleTierTextSec2} 기준 일치 실설계 표본이 아직 없습니다 (0건)
                            </Typography>
                            <Typography variant="caption" sx={{ display: "block", wordBreak: "keep-all" }}>
                              {recResult.tier_mismatch_warning || `${eligibleTierTextSec2} 심사유형과 일치하는 설계 표본이 없어 가격·보장 우위 추천을 숨겼습니다.`}
                            </Typography>
                          </Alert>
                          {tab0BaseItems.length > 0 && (
                            <Accordion
                              variant="outlined"
                              defaultExpanded={false}
                              sx={{ borderRadius: "10px !important", borderColor: "warning.light", "&:before": { display: "none" } }}
                            >
                              <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />}>
                                <Typography variant="body2" fontWeight={750} color="text.secondary" sx={{ wordBreak: "keep-all" }}>
                                  참고용: 타 심사유형(3.10.5·3.2.5 등) 전체 시장 시세 펼쳐보기 ({tab0BaseItems.length}개사 · 이 고객의 실제 보험료 아님 · 우위 추천 미적용)
                                </Typography>
                              </AccordionSummary>
                              <AccordionDetails>
                                {renderComparisonContent(true, true)}
                              </AccordionDetails>
                            </Accordion>
                          )}
                        </Stack>
                      ) : (
                        <>
                          {uwRiskSec2 === "HIGH" && (
                            <Alert severity="info" sx={{ mb: 1.5, wordBreak: "keep-all" }}>
                              최근 반복·합병증 입원·수술 이력으로 가심사가 필수입니다. 아래는 실제 <b>{eligibleTierTextSec2}</b> 기준 표본만 표시하며, 확정 우위 추천 배지는 표시하지 않습니다.
                            </Alert>
                          )}
                          {allowWinnerBadgesSec2 && tab0BaseItems.length > 0 && (
                            <Box sx={{ mb: 1.75 }}>
                              <FourAxisHighlightStrip
                                rankings={tab0Rankings}
                                activeSort={effectiveSortMode}
                                onSelectSort={setRecSortMode}
                                showUwAdvantageAxis={hasMedicalHistories}
                                showPriorityAxis
                                isFullset={isCaregiverFullset}
                                comparisonMode={comparisonMode}
                              />
                            </Box>
                          )}
                          {renderComparisonContent(false, !allowWinnerBadgesSec2)}
                        </>
                      )}
                    </>
                  );
                })()}

                {recResult.category_checkpoints?.length > 0 && (
                  <Accordion
                    variant="outlined"
                    sx={{ mt: 1.75, borderRadius: "10px !important", bgcolor: "rgba(248, 250, 252, 0.7)", "&:before": { display: "none" } }}
                  >
                    <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />}>
                      <Typography variant="body2" fontWeight={750}>
                        {recResult.profile.theme_short_label || recResult.profile.product_category_label} 상담 체크포인트 ({recResult.category_checkpoints.length}건)
                      </Typography>
                    </AccordionSummary>
                    <AccordionDetails sx={{ pt: 0 }}>
                      {recResult.category_checkpoints.map((cp, idx) => (
                        <Typography key={idx} variant="caption" color="text.secondary" sx={{ display: "block", mb: 0.4, wordBreak: "keep-all" }}>
                          • {cp}
                        </Typography>
                      ))}
                    </AccordionDetails>
                  </Accordion>
                )}
              </Paper>

              {recResult.comparison_mode !== "FULLSET_MATRIX" && recResult.rider_benchmarks?.some((b) => b.items?.length) ? (
                <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: "16px" }}>
                  <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1.5 }}>
                    3. 핵심 특약별 회사 간 보험료 · 최대 가입금액 비교
                  </Typography>
                  <Stack spacing={2.5}>
                    {recResult.rider_benchmarks.filter((b) => b.items?.length).map((bench) => (
                      <Box key={bench.standard_code}>
                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ mb: 1.25 }}>
                          <Typography fontWeight={800}>{bench.rider_label}</Typography>
                          <Chip size="small" label={bench.unit_basis_label || "단위 기준"} color="primary" variant="outlined" />
                          <Chip size="small" label={`총 ${bench.total_samples}건 비교`} />
                        </Stack>
                        <RiderComparisonList bench={bench} />
                      </Box>
                    ))}
                  </Stack>
                </Paper>
              ) : null}
            </>
          )}
        </Stack>
      )}

      {tab === 1 && (
        <Stack spacing={2.5}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: "16px" }}>
            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap alignItems="center">
              <FormControl size="small" sx={{ minWidth: 120 }}>
                <InputLabel>집계 기간</InputLabel>
                <Select label="집계 기간" value={windowDays} onChange={(e) => setWindowDays(Number(e.target.value))} MenuProps={OPAQUE_MENU_PROPS}>
                  <MenuItem value={7}>최근 7일</MenuItem>
                  <MenuItem value={30}>최근 30일</MenuItem>
                  <MenuItem value={90}>최근 90일</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 150 }}>
                <InputLabel>연령대</InputLabel>
                <Select label="연령대" value={ageBand} onChange={(e) => setAgeBand(e.target.value)} MenuProps={OPAQUE_MENU_PROPS}>
                  <MenuItem value="ALL">전체 성인 (20세+)</MenuItem>
                  {(taxonomy?.age_bands || []).map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 110 }}>
                <InputLabel>성별</InputLabel>
                <Select label="성별" value={gender} onChange={(e) => setGender(e.target.value)} MenuProps={OPAQUE_MENU_PROPS}>
                  <MenuItem value="ALL">전체</MenuItem>
                  <MenuItem value="M">남성</MenuItem>
                  <MenuItem value="F">여성</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 150 }}>
                <InputLabel>심사유형</InputLabel>
                <Select label="심사유형" value={underwritingType} onChange={(e) => setUnderwritingType(e.target.value)} MenuProps={OPAQUE_MENU_PROPS}>
                  <MenuItem value="ALL">전체 심사</MenuItem>
                  {(taxonomy?.underwriting_types || []).map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 130 }}>
                <InputLabel>만기 기준</InputLabel>
                <Select label="만기 기준" value={trendMaturity} onChange={(e) => setTrendMaturity(e.target.value)} MenuProps={OPAQUE_MENU_PROPS}>
                  {MATURITY_ALL_OPTIONS.map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Stack direction="row" spacing={0.5} alignItems="center">
                <Chip
                  size="small"
                  clickable
                  label="보장성 중심"
                  color={trendScope === "HEALTH" ? "primary" : "default"}
                  variant={trendScope === "HEALTH" ? "filled" : "outlined"}
                  onClick={() => setTrendScope("HEALTH")}
                  sx={{ fontWeight: 750 }}
                />
                <Chip
                  size="small"
                  clickable
                  label="전체(연금·종신 포함)"
                  color={trendScope === "ALL" ? "primary" : "default"}
                  variant={trendScope === "ALL" ? "filled" : "outlined"}
                  onClick={() => setTrendScope("ALL")}
                  sx={{ fontWeight: 700 }}
                />
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ ml: { md: "auto" } }}>
                현재 조건 <b>{(trends?.slice_snapshot_count ?? overview.snapshot_count ?? 0).toLocaleString("ko-KR")}건</b>
                {trends?.slice_snapshot_count != null && overview.snapshot_count != null && trends.slice_snapshot_count !== overview.snapshot_count
                  ? ` (전체 ${overview.snapshot_count.toLocaleString("ko-KR")}건 중)`
                  : ""}
                {" · "}{overview.insurer_count ?? 0}개 보험사 · 기준일 {overview.latest_quote_date || "-"}
              </Typography>
            </Stack>
          </Paper>

          {trendsLoading ? (
            <Box sx={{ py: 8, display: "grid", placeItems: "center" }}><CircularProgress /></Box>
          ) : trends?.schema_ready === false ? (
            <Paper variant="outlined" sx={{ p: 4, borderRadius: "16px", textAlign: "center" }}>
              <Typography fontWeight={700}>아직 시장 통계 수집이 준비 중입니다.</Typography>
            </Paper>
          ) : (
            <>
              {(trends?.trend_movers?.rising_themes?.length > 0 || trends?.trend_movers?.rising_insurers?.length > 0) && (
                <Paper
                  variant="outlined"
                  sx={{
                    p: 1.75,
                    borderRadius: "16px",
                    borderColor: "rgba(5, 150, 105, 0.35)",
                    bgcolor: "rgba(5, 150, 105, 0.04)",
                  }}
                >
                  <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 1 }}>
                    <TrendingUpRoundedIcon color="success" fontSize="small" />
                    <Typography variant="subtitle2" fontWeight={850} color="success.dark">
                      직전 {windowDays}일 대비 급상승 트렌드
                    </Typography>
                  </Stack>
                  <Stack direction={{ xs: "column", md: "row" }} spacing={1.25} flexWrap="wrap" useFlexGap>
                    {(trends?.trend_movers?.rising_themes || []).map((rt) => (
                      <Chip
                        key={rt.theme_code}
                        clickable
                        onClick={() => jumpToRecommendTheme(rt.theme_code)}
                        color="success"
                        variant="outlined"
                        label={`${rt.short_label} ▲ +${rt.delta_pct}% (+${rt.delta_count}건)`}
                        sx={{ fontWeight: 750, bgcolor: "background.paper" }}
                      />
                    ))}
                    {(trends?.trend_movers?.rising_insurers || []).map((ri) => (
                      <Chip
                        key={ri.insurer_name}
                        color="primary"
                        variant="outlined"
                        label={`${ri.insurer_name} 비중 ▲ +${ri.delta_share_pct}%p`}
                        sx={{ fontWeight: 700, bgcolor: "background.paper" }}
                      />
                    ))}
                  </Stack>
                </Paper>
              )}

              <Box>
                <Typography variant="subtitle1" fontWeight={850} sx={{ mb: 0.5 }}>
                  요즘 현장 주력 8대 테마별 강세 보험사
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                  제안서별 가입금액 차이에 따른 왜곡을 없애기 위해 비갱신·표준 가입금액 기준(예: 비통치 1억·일반암 1천만·간병 15만)으로 환산한 시세이며, 성별 미선택 시 남·여 시세가 자동 구분됩니다.
                </Typography>
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)" }, gap: 1.75 }}>
                  {(trends?.theme_briefings || []).map((b) => {
                    const hasOverallGenderSplit = gender === "ALL" && (b.male_median_theme_premium != null || b.female_median_theme_premium != null);
                    const medTheme = b.is_whole_policy_basis ? b.median_monthly_premium : b.median_theme_premium;
                    const p25Theme = b.is_whole_policy_basis ? b.p25_monthly_premium : b.p25_theme_premium;
                    const p75Theme = b.is_whole_policy_basis ? b.p75_monthly_premium : b.p75_theme_premium;
                    return (
                      <Paper key={b.theme_code} variant="outlined" sx={{ p: 2, borderRadius: "16px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                        <Box>
                          <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={0.75} sx={{ mb: 0.75 }}>
                            <Typography fontWeight={850} variant="subtitle1">{b.label}</Typography>
                            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap alignItems="center">
                              {b.delta_count != null && b.delta_count !== 0 && (
                                <Chip
                                  size="small"
                                  label={b.delta_count > 0 ? `▲ +${b.delta_pct}%` : `▼ ${b.delta_pct}%`}
                                  color={b.delta_count > 0 ? "success" : "default"}
                                  variant="outlined"
                                  sx={{ height: 22, fontWeight: 750 }}
                                />
                              )}
                              {b.briefing_price_basis_label && (
                                <Chip size="small" label={b.briefing_price_basis_label} variant="outlined" />
                              )}
                              <Chip size="small" label={`설계 ${b.snapshot_count}건`} color="primary" variant="outlined" />
                            </Stack>
                          </Stack>
                          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.25 }}>
                            {b.description}
                          </Typography>
                          <ThemeBriefingVisuals
                            briefing={b}
                            gender={gender}
                            trendMaturity={trendMaturity}
                            onSelectMaturity={setTrendMaturity}
                          />
                        </Box>
                        <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ pt: 1.25, borderTop: "1px solid", borderColor: "divider" }}>
                          <Typography variant="caption" color="text.secondary">
                            {b.briefing_price_basis_label ? `${b.briefing_price_basis_label} 시세:` : "관련 특약 합산:"}{" "}
                            {hasOverallGenderSplit ? (
                              <b>남 {formatKrw(b.male_median_theme_premium)} · 여 {formatKrw(b.female_median_theme_premium)}</b>
                            ) : (
                              <b>{medTheme != null ? `${formatKrw(medTheme)} (${formatPriceBand(p25Theme, p75Theme)})` : "-"}</b>
                            )}
                          </Typography>
                          <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
                            <Button size="small" variant="outlined" onClick={() => jumpToRecommendTheme(b.theme_code)} sx={{ whiteSpace: "nowrap" }}>
                              맞춤 추천
                            </Button>
                            <Button
                              size="small"
                              variant="contained"
                              onClick={() => jumpToRiderCompare(b.theme_code === "CAREGIVER" ? "CAREGIVER_FULLSET" : b.primary_rider_code)}
                              sx={{ whiteSpace: "nowrap" }}
                            >
                              특약 보험료 비교
                            </Button>
                          </Stack>
                        </Stack>
                      </Paper>
                    );
                  })}
                </Box>
              </Box>

              <Paper variant="outlined" sx={{ p: { xs: 1.5, md: 2.5 }, borderRadius: "16px" }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1.25 }}>
                  <Box>
                    <Typography variant="subtitle1" fontWeight={850}>
                      보험사 × 8대 테마 강세 매트릭스
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      녹색 ★ 셀은 해당 보장 1위 보험사이며, 셀을 클릭하면 맞춤 추천으로 바로 이동합니다.
                    </Typography>
                  </Box>
                </Stack>
                <InsurerThemeHeatmap
                  insurerStrengths={trends?.insurer_strengths || []}
                  themeBriefings={trends?.theme_briefings || []}
                  onJumpTheme={jumpToRecommendTheme}
                />
              </Paper>

              <Accordion variant="outlined" sx={{ borderRadius: "12px !important", "&:before": { display: "none" } }}>
                <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />}>
                  <Typography fontWeight={750} variant="body2">
                    상세 상품명별 설계 현황 보기 ({trends?.top_products?.length ?? 0}개 상품 · 참고용)
                  </Typography>
                </AccordionSummary>
                <AccordionDetails>
                  {trends?.top_products?.length ? (
                    <Box sx={{ overflowX: "auto" }}>
                      <Table size="small" sx={{ minWidth: 740 }}>
                        <TableHead>
                          <TableRow>
                            <TableCell sx={{ whiteSpace: "nowrap", fontWeight: 800 }}>순위</TableCell>
                            <TableCell sx={{ whiteSpace: "nowrap", fontWeight: 800 }}>보험사</TableCell>
                            <TableCell sx={{ fontWeight: 800 }}>정식 상품명</TableCell>
                            <TableCell sx={{ whiteSpace: "nowrap", fontWeight: 800 }}>심사·환급</TableCell>
                            <TableCell align="right" sx={{ whiteSpace: "nowrap", fontWeight: 800 }}>설계 비중</TableCell>
                            <TableCell align="right" sx={{ whiteSpace: "nowrap", fontWeight: 800 }}>보통 월보험료</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {trends.top_products.map((row, idx) => (
                            <TableRow key={`${row.insurer_name}-${row.product_name}-${row.underwriting_type}-${row.refund_type}`}>
                              <TableCell sx={{ whiteSpace: "nowrap" }}>{idx + 1}</TableCell>
                              <TableCell sx={{ whiteSpace: "nowrap" }}><Typography fontWeight={700} variant="body2">{row.insurer_name}</Typography></TableCell>
                              <TableCell sx={{ minWidth: 220, wordBreak: "keep-all" }}>{row.product_name}</TableCell>
                              <TableCell sx={{ whiteSpace: "nowrap" }}>
                                <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                                  <Chip size="small" label={row.display_uw_label || UW_LABEL[row.underwriting_type] || row.underwriting_type} variant="outlined" />
                                  <Chip size="small" label={REFUND_LABEL[row.refund_type] || row.refund_type} variant="outlined" />
                                  {row.dominant_maturity && <Chip size="small" label={row.dominant_maturity} variant="outlined" />}
                                </Stack>
                              </TableCell>
                              <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>{row.quote_count}건 ({row.share_pct}%)</TableCell>
                              <TableCell align="right" sx={{ whiteSpace: "nowrap" }}><b>{formatKrw(row.median_monthly_premium)}</b></TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </Box>
                  ) : (
                    <Typography variant="body2" color="text.secondary">표시할 상품이 없습니다.</Typography>
                  )}
                </AccordionDetails>
              </Accordion>
            </>
          )}
        </Stack>
      )}

      {tab === 2 && (
        <Stack spacing={2.5}>
          <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: "16px" }}>
            <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={1} sx={{ mb: 1 }}>
              <Typography variant="subtitle1" fontWeight={800}>
                자주 비교하는 핵심 특약 바로 선택
              </Typography>
              <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                {[
                  { key: "TOP", label: "인기 TOP 6" },
                  { key: "CARE", label: "간병" },
                  { key: "CANCER", label: "암" },
                  { key: "CIRC", label: "뇌·심" },
                  { key: "SURG", label: "수술·치매" },
                  { key: "ALL", label: "전체 17개" },
                ].map((grp) => (
                  <Chip
                    key={grp.key}
                    size="small"
                    clickable
                    label={grp.label}
                    color={riderQuickGroup === grp.key ? "primary" : "default"}
                    variant={riderQuickGroup === grp.key ? "filled" : "outlined"}
                    onClick={() => setRiderQuickGroup(grp.key)}
                    sx={{ height: 22, fontWeight: 700 }}
                  />
                ))}
              </Stack>
            </Stack>
            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
              {displayedQuickRiders.map((item) => {
                const selected = riderCode === item.code;
                return (
                  <Button
                    key={item.code}
                    size="small"
                    variant={selected ? "contained" : "outlined"}
                    onClick={() => handleSelectRiderCode(item.code)}
                    sx={{ borderRadius: 999, fontWeight: selected ? 800 : 600 }}
                  >
                    {item.label}
                  </Button>
                );
              })}
            </Stack>

            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap alignItems="center">
              <FormControl size="small" sx={{ minWidth: { xs: "100%", sm: 250 } }}>
                <InputLabel>전체 특약에서 고르기</InputLabel>
                <Select label="전체 특약에서 고르기" value={riderCode} onChange={(e) => handleSelectRiderCode(e.target.value)} MenuProps={OPAQUE_MENU_PROPS}>
                  {allSelectableRiders.map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 145 }}>
                <InputLabel>연령대</InputLabel>
                <Select label="연령대" value={benchAgeBand} onChange={(e) => setBenchAgeBand(e.target.value)} MenuProps={OPAQUE_MENU_PROPS}>
                  <MenuItem value="ALL">전체 성인 (20세+)</MenuItem>
                  {(taxonomy?.age_bands || []).map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 105 }}>
                <InputLabel>성별</InputLabel>
                <Select label="성별" value={benchGender} onChange={(e) => setBenchGender(e.target.value)} MenuProps={OPAQUE_MENU_PROPS}>
                  <MenuItem value="ALL">전체</MenuItem>
                  <MenuItem value="M">남성</MenuItem>
                  <MenuItem value="F">여성</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 135 }}>
                <InputLabel>심사유형</InputLabel>
                <Select label="심사유형" value={benchUw} onChange={(e) => setBenchUw(e.target.value)} MenuProps={OPAQUE_MENU_PROPS}>
                  <MenuItem value="ALL">전체 심사</MenuItem>
                  {(taxonomy?.underwriting_types || []).map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 120 }}>
                <InputLabel>갱신 여부</InputLabel>
                <Select label="갱신 여부" value={benchRenewal} onChange={(e) => setBenchRenewal(e.target.value)} MenuProps={OPAQUE_MENU_PROPS}>
                  <MenuItem value="ALL">전체</MenuItem>
                  <MenuItem value="NON_RENEWAL">비갱신형</MenuItem>
                  <MenuItem value="RENEWAL">갱신형</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 155 }}>
                <InputLabel>만기 기준</InputLabel>
                <Select label="만기 기준" value={benchMaturity} onChange={(e) => setBenchMaturity(e.target.value)} MenuProps={OPAQUE_MENU_PROPS}>
                  {MATURITY_AUTO_OPTIONS.map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 115 }}>
                <InputLabel>집계 기간</InputLabel>
                <Select label="집계 기간" value={benchWindowDays} onChange={(e) => setBenchWindowDays(Number(e.target.value))} MenuProps={OPAQUE_MENU_PROPS}>
                  <MenuItem value={7}>최근 7일</MenuItem>
                  <MenuItem value={30}>최근 30일</MenuItem>
                  <MenuItem value={90}>최근 90일</MenuItem>
                </Select>
              </FormControl>
              <Button
                size="small"
                variant="text"
                startIcon={<TuneRoundedIcon />}
                onClick={() => setShowAdvancedBenchFilters((v) => !v)}
              >
                {showAdvancedBenchFilters ? "세부 조건 접기" : "세부 조건 (환급·옵션)"}
              </Button>
            </Stack>

            <Collapse in={showAdvancedBenchFilters}>
              <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap sx={{ mt: 1.5, pt: 1.5, borderTop: "1px dashed", borderColor: "divider" }}>
                <FormControl size="small" sx={{ minWidth: 135 }}>
                  <InputLabel>환급 유형</InputLabel>
                  <Select label="환급 유형" value={benchRefund} onChange={(e) => setBenchRefund(e.target.value)} MenuProps={OPAQUE_MENU_PROPS}>
                    <MenuItem value="ALL">전체 환급</MenuItem>
                    {(taxonomy?.refund_types || []).map((item) => (
                      <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <FormControl size="small" sx={{ minWidth: 185 }}>
                  <InputLabel>세부 조건 (현재 특약 전용)</InputLabel>
                  <Select label="세부 조건 (현재 특약 전용)" value={benchFeatureTag} onChange={(e) => setBenchFeatureTag(e.target.value)} MenuProps={OPAQUE_MENU_PROPS}>
                    <MenuItem value="ALL">전체 조건</MenuItem>
                    {filteredBenchFeatureTags.map((item) => (
                      <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Stack>
            </Collapse>
          </Paper>

          {benchLoading ? (
            <Box sx={{ py: 8, display: "grid", placeItems: "center" }}><CircularProgress /></Box>
          ) : (
            <Paper variant="outlined" sx={{ p: { xs: 1.5, md: 2.5 }, borderRadius: "16px" }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
                <Typography variant="subtitle1" fontWeight={850}>
                  {isFullsetMode
                    ? "간병인 풀세트 (일반·요양·간호간병·365일) 가격 vs 혜택 비교"
                    : `${benchmarks?.rider_label || riderCode} 보험사별 보험료 · 최대 가입금액 비교`}
                </Typography>
                <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                  {(isFullsetMode
                    ? (fullsetData?.items?.length || 0) > 0
                    : (benchmarks?.items?.some((x) => x.median_unit_premium_per_10m != null) || false)) && (
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      {[
                        { key: "price", label: "가격 우위" },
                        { key: "coverage", label: "담보 우위" },
                        { key: "value", label: "가성비 우위" },
                      ].map((btn) => (
                        <Button
                          key={btn.key}
                          size="small"
                          variant={tab2FullsetSort === btn.key ? "contained" : "outlined"}
                          onClick={() => setTab2FullsetSort(btn.key)}
                          sx={{ borderRadius: 999, py: 0.25, px: 1.25, fontSize: "0.75rem", fontWeight: 700, whiteSpace: "nowrap" }}
                        >
                          {btn.label}
                        </Button>
                      ))}
                    </Stack>
                  )}
                  {(isFullsetMode ? fullsetData?.applied_maturity_label : benchmarks?.applied_maturity_label) && (
                    <Chip
                      size="small"
                      color={(isFullsetMode ? fullsetData?.has_mixed_maturities : benchmarks?.has_mixed_maturities) ? "warning" : "info"}
                      variant="outlined"
                      label={isFullsetMode ? fullsetData.applied_maturity_label : benchmarks.applied_maturity_label}
                    />
                  )}
                  <Chip
                    size="small"
                    color="primary"
                    variant="outlined"
                    label={isFullsetMode
                      ? `최근 ${benchWindowDays}일 총 ${fullsetData?.total_quotes ?? 0}건 비교`
                      : `최근 ${benchWindowDays}일 총 ${benchmarks?.total_samples ?? 0}건 비교`}
                  />
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<ShareOutlinedIcon fontSize="small" />}
                    onClick={() => {
                      const srcItems = isFullsetMode ? (fullsetData?.items || []) : (benchmarks?.items || []).filter((x) => x.median_unit_premium_per_10m != null);
                      const labelTitle = isFullsetMode ? "간병인 풀세트" : (benchmarks?.rider_label || riderCode);
                      const rows = buildShareRowsFromItems(srcItems, { isFullset: isFullsetMode, isRiderBench: !isFullsetMode });
                      const condTxt = `${benchAgeBand === "ALL" ? "전체 성인" : benchAgeBand} · ${benchGender === "F" ? "여성" : benchGender === "M" ? "남성" : "성별무관"} · ${isFullsetMode ? (fullsetData?.applied_maturity_label || "") : (benchmarks?.applied_maturity_label || "")}`;
                      const text = buildCustomerShareText({
                        customerProfile,
                        themeLabel: labelTitle,
                        conditionLine: condTxt,
                        topRows: rows,
                      });
                      setShareDialogState({
                        open: true,
                        text,
                        title: `${labelTitle} 시세 비교`,
                        subtitle: condTxt,
                        summaryLine: rows[0] ? `${rows[0].insurer} 기준 월 약 ${formatKrw(rows[0].price)}부터 비교됩니다.` : "선택 조건 비교 요약",
                        rows,
                      });
                    }}
                    sx={{ borderRadius: 999, fontSize: "0.73rem", fontWeight: 700, whiteSpace: "nowrap" }}
                  >
                    고객용 공유
                  </Button>
                </Stack>
              </Stack>
              <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 1.5 }}>
                <InfoOutlinedIcon sx={{ fontSize: 16, color: "info.main", flexShrink: 0 }} />
                <Typography variant="caption" color="text.secondary" sx={{ wordBreak: "keep-all" }}>
                  {benchGuideText}
                  {!isFullsetMode && benchmarks?.comparison_guide ? ` · ${benchmarks.comparison_guide}` : ""}
                </Typography>
              </Stack>

              {isFullsetMode ? (
                <CaregiverFullsetComparison
                  data={fullsetData}
                  sortMode={tab2FullsetSort}
                  onChangeSort={setTab2FullsetSort}
                  showHighlightStrip
                  showPriorityAxis={false}
                  showUwBadge={false}
                  onSelectMaturity={setBenchMaturity}
                  cardIdPrefix="tab2"
                  highlightedInsurer={highlightedInsurer}
                  onFocusInsurer={(name) => focusInsurerCard("tab2", name)}
                  targetGender={benchGender}
                  pinnedIds={pinnedIds}
                  onTogglePin={handleTogglePin}
                />
              ) : (
                <RiderComparisonList
                  bench={benchmarks}
                  sortMode={tab2FullsetSort}
                  onChangeSort={setTab2FullsetSort}
                  showHighlightStrip
                  onSelectMaturity={setBenchMaturity}
                  highlightedInsurer={highlightedInsurer}
                  onFocusInsurer={(name) => focusInsurerCard("tab2", name)}
                  pinnedIds={pinnedIds}
                  onTogglePin={handleTogglePin}
                />
              )}
            </Paper>
          )}
        </Stack>
      )}

      <TrendCustomerPickerDialog
        open={customerPickerOpen}
        onClose={() => setCustomerPickerOpen(false)}
        onSelect={applyCustomerDetail}
      />

      <ClientShareDialog
        open={shareDialogState.open}
        onClose={() => setShareDialogState((curr) => ({ ...curr, open: false }))}
        initialText={shareDialogState.text}
        customerName={customerProfile?.name || ""}
        talkLoading={talkLoading}
        onCopy={(txt) => handleCopyText(txt, "고객용 요약 문구")}
        onDownloadPng={() => {
          const ok = downloadSummaryCardPng({
            title: shareDialogState.title,
            subtitle: shareDialogState.subtitle,
            summaryLine: shareDialogState.summaryLine,
            rows: shareDialogState.rows,
            filename: `${(shareDialogState.title || "보조개_시세비교").replace(/[^\w가-힣]/g, "_")}.png`,
          });
          if (ok) showToast("success", "요약 카드 이미지를 저장했습니다.");
        }}
        onSendTalk={(txt) => handleSendToTalk(txt, shareDialogState.title || "보조개 시세 비교 요약")}
      />

      <PinnedCompareBar
        items={pinnedItems}
        onOpenCompare={() => setCompareDialogOpen(true)}
        onRemove={(pinId) => setPinnedItems((curr) => curr.filter((x) => x.pinId !== pinId))}
        onClear={() => setPinnedItems([])}
      />

      <InsurerSideBySideDialog
        open={compareDialogOpen}
        onClose={() => setCompareDialogOpen(false)}
        items={pinnedItems}
        onCopy={(txt) => handleCopyText(txt, "나란히 비교표")}
      />

      <Snackbar
        open={toast.open}
        autoHideDuration={4200}
        onClose={() => setToast((curr) => ({ ...curr, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        sx={{ bottom: { xs: "calc(76px + env(safe-area-inset-bottom, 0px))", md: 24 } }}
      >
        <Alert
          severity={toast.severity}
          variant="filled"
          onClose={() => setToast((curr) => ({ ...curr, open: false }))}
          action={
            toast.actionLabel && toast.onAction ? (
              <Button
                color="inherit"
                size="small"
                onClick={() => {
                  const fn = toast.onAction;
                  setToast((curr) => ({ ...curr, open: false }));
                  fn();
                }}
                sx={{ fontWeight: 800, whiteSpace: "nowrap" }}
              >
                {toast.actionLabel}
              </Button>
            ) : undefined
          }
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Container>
  );
}
