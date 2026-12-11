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
  LinearProgress,
  MenuItem,
  Paper,
  Select,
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
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import AnalyticsOutlinedIcon from "@mui/icons-material/AnalyticsOutlined";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import { Fragment, useEffect, useMemo, useState } from "react";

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
    description: "순수 비급여 암 통합·주요치료비(비통치·비특치), 하이클래스 (중입자·표적 단독 분리)",
    primary_rider_code: "CANCER_NON_REIMBURSED",
  },
  {
    code: "CANCER_INTEGRATED_TX",
    label: "통합암 진단비 (부위별 풀세트)",
    short_label: "통합암 진단비",
    group: "핵심 보장",
    description: "위·폐·간·대장·생식기 등 원발부위별 반복 보장되는 통합암 진단비 풀세트 비교",
    primary_rider_code: "CANCER_INTEGRATED",
  },
  {
    code: "CIRCULATORY_TX",
    label: "순환계 통합치료 (순통치)",
    short_label: "순환계 통합치료",
    group: "핵심 보장",
    description: "특정순환계질환 통합·주요치료비(순통치), 2대 주요기관·뇌·심장 주요치료",
    primary_rider_code: "CIRCULATORY_TX",
  },
  {
    code: "CAREGIVER",
    label: "간병인 사용일당 · 간호간병",
    short_label: "간병인 · 간호간병",
    group: "핵심 보장",
    description: "체증형·요양병원 포함/제외·가족간병 인정·페이백 조건 비교",
    primary_rider_code: "CAREGIVER_DAILY",
  },
  {
    code: "MAJOR_3_DIAG",
    label: "암 · 뇌 · 심 3대 진단비",
    short_label: "암·뇌·심 진단비",
    group: "핵심 보장",
    description: "일반암·유사암·뇌혈관·허혈성심장 진단비 및 감액·유사암 비율",
    primary_rider_code: "CANCER_DIAG",
  },
  {
    code: "DEMENTIA_LTC",
    label: "치매 · 재가(장기요양)",
    short_label: "치매 · 재가급여",
    group: "핵심 보장",
    description: "장기요양등급 재가·시설급여, 경증·중증 치매 및 레켐비 치료",
    primary_rider_code: "LTC_MONTHLY_CARE",
  },
  {
    code: "SURGERY",
    label: "질병 · 상해 수술비",
    short_label: "질병·상해 수술비",
    group: "핵심 보장",
    description: "질병·상해 종수술(1~5종) 및 1대·N대 질환 수술비",
    primary_rider_code: "DISEASE_SURGERY_KIND",
  },
];

const QUICK_RIDER_CODES = [
  "CAREGIVER_FULLSET",
  "CAREGIVER_DAILY",
  "CAREGIVER_YOYANG",
  "NURSING_CARE",
  "CANCER_NON_REIMBURSED",
  "CANCER_INTEGRATED",
  "CANCER_HEAVY_ION",
  "CANCER_TARGETED_DRUG",
  "CIRCULATORY_TX",
  "CANCER_DIAG",
  "SIMILAR_CANCER",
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
  return `${Number.isInteger(man) ? man.toFixed(0) : man.toFixed(1)}만 원`;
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

const SCOPE_LABEL = {
  NEAR_AGE: "인접 연령",
  EXACT_TIER: "동일 티어",
  ELIGIBLE_TIERS: "가입가능 심사군",
  SAME_DEMOGRAPHIC_ALL_TIERS: "동일 연령·성별",
  SAME_AGE_ALL_GENDERS: "동일 연령 전체",
  MARKET_WIDE: "전체 연령 참고",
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
    case "PER_1M":
      return "100만 원 맞췄을 때";
    default:
      return null;
  }
}

function formatCurrencyPremium(value, currencyCode) {
  if (value == null || !Number.isFinite(Number(value))) return "-";
  if (currencyCode === "USD") {
    return `$${Number(value).toLocaleString("en-US")}`;
  }
  return formatKrw(value);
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
  months_ago: 36,
  had_surgery: true,
  had_hospitalization: false,
  ongoing_medication: false,
});

function CaregiverFullsetComparison({ data }) {
  const items = data?.items || [];
  if (!items.length) {
    return (
      <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
        선택한 조건의 간병인 풀세트 비교 데이터가 아직 없습니다.
      </Typography>
    );
  }
  const minSample = data?.min_ranking_sample ?? 3;
  const stableSample = data?.stable_ranking_sample ?? 10;
  const cheapestItem = items.find((x) => x.insurer_name === data?.cheapest_insurer);
  const bestBenefitItem = items.find((x) => x.insurer_name === data?.best_benefit_insurer);

  return (
    <Stack spacing={1.75}>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)" }, gap: 1.5 }}>
        <Paper
          variant="outlined"
          sx={{
            p: 1.75,
            borderRadius: 2.5,
            borderColor: "primary.main",
            bgcolor: "rgba(25, 118, 210, 0.04)",
          }}
        >
          <Typography variant="caption" color="primary.main" fontWeight={800}>
            가격이 가장 저렴한 회사 (풀세트 기준)
          </Typography>
          <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mt: 0.5 }}>
            <Typography variant="h6" fontWeight={850}>
              {cheapestItem?.insurer_name || "-"}
            </Typography>
            <Typography variant="subtitle1" fontWeight={850} color="primary.main">
              {cheapestItem?.median_bundle_premium_krw != null
                ? `보통 월 ${formatKrw(cheapestItem.median_bundle_premium_krw)}`
                : "-"}
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
            일반병원 최대 {formatKrw(cheapestItem?.max_general_daily_krw)} · 요양 {formatKrw(cheapestItem?.max_yoyang_daily_krw)} ·{" "}
            {cheapestItem?.days_365_supported ? "365일 보장 가능" : "최대 180일"} ({cheapestItem?.quote_count ?? 0}건)
          </Typography>
        </Paper>

        <Paper
          variant="outlined"
          sx={{
            p: 1.75,
            borderRadius: 2.5,
            borderColor: "success.main",
            bgcolor: "rgba(46, 125, 50, 0.04)",
          }}
        >
          <Typography variant="caption" color="success.main" fontWeight={800}>
            최대 보장 혜택이 가장 큰 회사 (보장일수 · 한도 기준)
          </Typography>
          <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mt: 0.5 }}>
            <Typography variant="h6" fontWeight={850}>
              {bestBenefitItem?.insurer_name || "-"}
            </Typography>
            <Typography variant="subtitle1" fontWeight={850} color="success.main">
              {bestBenefitItem?.max_general_payout_krw != null
                ? `최대 ${formatRoughMan(bestBenefitItem.max_general_payout_krw)}`
                : "-"}
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
            일반병원 최대 {formatKrw(bestBenefitItem?.max_general_daily_krw)} × {bestBenefitItem?.max_coverage_days ?? 180}일 · 간호간병{" "}
            {formatKrw(bestBenefitItem?.max_nursing_daily_krw)} · 풀세트 월{" "}
            {formatKrw(bestBenefitItem?.median_bundle_premium_krw)} ({bestBenefitItem?.quote_count ?? 0}건)
          </Typography>
        </Paper>
      </Box>

      <Box sx={{ overflowX: "auto" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>보험사</TableCell>
              <TableCell align="right">풀세트 월보험료</TableCell>
              <TableCell align="right">일반병원 최대 일당</TableCell>
              <TableCell align="right">요양병원 최대 일당</TableCell>
              <TableCell align="right">간호간병 (시장기준 7만)</TableCell>
              <TableCell>보장일수·특징</TableCell>
              <TableCell align="right">일반병원 최대 수령 한도</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((item) => {
              const conf = sampleConfidenceChip(item.quote_count, minSample, stableSample);
              const isCheapest = item.insurer_name === data?.cheapest_insurer;
              const isBestBenefit = item.insurer_name === data?.best_benefit_insurer;
              return (
                <TableRow key={item.insurer_name}>
                  <TableCell>
                    <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap">
                      <Typography fontWeight={800} variant="body2">{item.insurer_name}</Typography>
                      <Chip size="small" label={conf.label} color={conf.color} variant="outlined" />
                      {isCheapest && <Chip size="small" label="최저가" color="primary" />}
                      {isBestBenefit && <Chip size="small" label="최대혜택" color="success" />}
                    </Stack>
                  </TableCell>
                  <TableCell align="right">
                    <Typography fontWeight={800} variant="body2">
                      {formatKrw(item.median_bundle_premium_krw)}
                    </Typography>
                    {data?.filters?.gender === "ALL" && (item.male_median_bundle_premium_krw != null || item.female_median_bundle_premium_krw != null) ? (
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                        남 {formatKrw(item.male_median_bundle_premium_krw)} · 여 {formatKrw(item.female_median_bundle_premium_krw)}
                      </Typography>
                    ) : item.p25_bundle_premium_krw != null && item.p75_bundle_premium_krw != null ? (
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                        {formatWonRange(item.p25_bundle_premium_krw, item.p75_bundle_premium_krw)}
                      </Typography>
                    ) : null}
                  </TableCell>
                  <TableCell align="right">
                    <b>{formatKrw(item.max_general_daily_krw)}</b>
                  </TableCell>
                  <TableCell align="right">{formatKrw(item.max_yoyang_daily_krw)}</TableCell>
                  <TableCell align="right">{formatKrw(item.max_nursing_daily_krw)}</TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5} flexWrap="wrap">
                      <Chip
                        size="small"
                        label={item.days_365_supported ? "365일 보장" : "180일 한도"}
                        color={item.days_365_supported ? "success" : "default"}
                        variant={item.days_365_supported ? "filled" : "outlined"}
                      />
                      {item.step_up_supported && <Chip size="small" label="체증형" variant="outlined" />}
                      {item.payback_supported && <Chip size="small" label="페이백" variant="outlined" />}
                    </Stack>
                  </TableCell>
                  <TableCell align="right">
                    <Typography fontWeight={800} variant="body2" color={isBestBenefit ? "success.main" : "text.primary"}>
                      {item.max_general_payout_krw != null ? `최대 ${formatRoughMan(item.max_general_payout_krw)}` : "-"}
                    </Typography>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Box>
    </Stack>
  );
}

function RiderComparisonList({ bench }) {
  const allItems = bench?.items || [];
  if (!allItems.length) {
    return (
      <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
        특약별 월보험료가 확인된 제안서가 아직 없습니다.
      </Typography>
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

  const lowestPrice = primaryList[0]?.median_unit_premium_per_10m || null;
  const highestPrice = primaryList[primaryList.length - 1]?.median_unit_premium_per_10m || lowestPrice || 1;
  const unitText = unitBasisPromptText(bench?.unit_basis) || bench?.unit_basis_short_label || "1,000만 원 맞췄을 때";

  return (
    <Stack spacing={1.5}>
      {isSparseFallback && (
        <Alert severity="info" sx={{ py: 0.5 }}>
          아직 표본이 적은 초기 참고 순위입니다 (보험사당 {minSample}건 미만 포함 · 데이터 누적 중).
        </Alert>
      )}
      {primaryList.length > 0 ? (
        <Stack spacing={1}>
          {primaryList.map((item, idx) => {
            const price = item.median_unit_premium_per_10m;
            const diffPct = lowestPrice && idx > 0 ? Math.round(((price - lowestPrice) * 100) / lowestPrice) : 0;
            const barValue = highestPrice > 0 ? Math.max(12, Math.round((price * 100) / highestPrice)) : 50;
            const conf = sampleConfidenceChip(item.sample_count, minSample, stableSample);
            return (
              <Paper
                key={item.insurer_name}
                variant="outlined"
                sx={{
                  p: 1.5,
                  borderRadius: 2.5,
                  borderColor: idx === 0 ? "primary.main" : "divider",
                  bgcolor: idx === 0 ? "rgba(25, 118, 210, 0.04)" : "background.paper",
                }}
              >
                <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={1}>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                    <Chip
                      size="small"
                      label={isSparseFallback ? `참고 ${idx + 1}위` : `${idx + 1}위`}
                      color={idx === 0 ? "primary" : "default"}
                      sx={{ fontWeight: 800, minWidth: 44 }}
                    />
                    <Typography fontWeight={800} variant="body1">{item.insurer_name}</Typography>
                    <Chip size="small" label={conf.label} color={conf.color} variant="outlined" />
                    {idx === 0 ? (
                      <Chip size="small" label="가장 저렴" color="success" variant="outlined" />
                    ) : diffPct > 0 ? (
                      <Chip size="small" label={`1위 대비 +${diffPct}%`} variant="outlined" />
                    ) : null}
                  </Stack>
                  <Stack direction="row" spacing={1} alignItems="baseline">
                    <Typography variant="caption" color="text.secondary">{unitText}</Typography>
                    <Typography variant="h6" fontWeight={850} color={idx === 0 ? "primary.main" : "text.primary"}>
                      월 {formatKrw(price)}
                    </Typography>
                  </Stack>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={barValue}
                  color={idx === 0 ? "primary" : "inherit"}
                  sx={{ mt: 1, mb: 0.75, height: 7, borderRadius: 999, bgcolor: "action.hover" }}
                />
                <Typography variant="caption" color="text.secondary">
                  {bench?.filters?.gender === "ALL" && (item.male_median_unit_premium != null || item.female_median_unit_premium != null)
                    ? `남 ${formatKrw(item.male_median_unit_premium)} · 여 ${formatKrw(item.female_median_unit_premium)} · `
                    : ""}
                  보통 {formatWonRange(item.p25_unit_premium_per_10m, item.p75_unit_premium_per_10m)}
                  {" · "}보통 가입 {formatKrw(item.median_coverage_amount_krw)}
                  {item.max_coverage_amount_krw != null ? ` · 최대 가입 ${formatKrw(item.max_coverage_amount_krw)}` : ""}
                  {" · "}{item.sample_count}건 비교
                </Typography>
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
            {secondaryList.map((item) => (
              <Paper key={item.insurer_name} variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography fontWeight={700} variant="body2">{item.insurer_name}</Typography>
                  <Chip size="small" label={`${item.sample_count}건 참고`} variant="outlined" />
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                  보통 가입 {formatKrw(item.median_coverage_amount_krw)}
                  {item.max_coverage_amount_krw != null ? ` · 최대 ${formatKrw(item.max_coverage_amount_krw)}` : ""}
                  {item.median_unit_premium_per_10m != null ? ` · 참고 월 ${formatKrw(item.median_unit_premium_per_10m)}` : ""}
                </Typography>
              </Paper>
            ))}
          </Box>
        </Box>
      )}
    </Stack>
  );
}

export default function ProposalMarketPage() {
  const [tab, setTab] = useState(0);
  const [taxonomy, setTaxonomy] = useState(null);

  // Tab 0: Field consultation theme recommender
  const [recBirthYear, setRecBirthYear] = useState("1958");
  const [recGender, setRecGender] = useState("F");
  const [recCategory, setRecCategory] = useState("CAREGIVER");
  const [recWindowDays, setRecWindowDays] = useState(30);
  const [recRenewal, setRecRenewal] = useState("AUTO");
  const [recFeatureTags, setRecFeatureTags] = useState([]);
  const [recHistories, setRecHistories] = useState([
    { condition_name: "어깨 수술", months_ago: 36, had_surgery: true, had_hospitalization: false, ongoing_medication: false },
  ]);
  const [recResult, setRecResult] = useState(null);
  const [recLoading, setRecLoading] = useState(false);
  const [expandedInsurerKeys, setExpandedInsurerKeys] = useState({});

  // Tab 1: Field briefing filters
  const [windowDays, setWindowDays] = useState(30);
  const [ageBand, setAgeBand] = useState("ALL");
  const [gender, setGender] = useState("ALL");
  const [underwritingType, setUnderwritingType] = useState("ALL");
  const [trends, setTrends] = useState(null);
  const [trendsLoading, setTrendsLoading] = useState(true);

  // Tab 2: Easy rider / caregiver fullset comparison filters
  const [riderCode, setRiderCode] = useState("CAREGIVER_FULLSET");
  const [benchWindowDays, setBenchWindowDays] = useState(30);
  const [benchAgeBand, setBenchAgeBand] = useState("ALL");
  const [benchGender, setBenchGender] = useState("ALL");
  const [benchUw, setBenchUw] = useState("ALL");
  const [benchRefund, setBenchRefund] = useState("ALL");
  const [benchRenewal, setBenchRenewal] = useState("NON_RENEWAL");
  const [benchFeatureTag, setBenchFeatureTag] = useState("ALL");
  const [showAdvancedBenchFilters, setShowAdvancedBenchFilters] = useState(false);
  const [benchmarks, setBenchmarks] = useState(null);
  const [fullsetData, setFullsetData] = useState(null);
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

  const allSelectableRiders = useMemo(() => ([
    { code: "CAREGIVER_FULLSET", label: "간병인 풀세트 (일반·요양·간호간병·365일)" },
    ...(taxonomy?.standard_riders || []),
  ]), [taxonomy]);

  const handleRunRecommend = async () => {
    setRecLoading(true);
    setError("");
    try {
      const parsedYear = Number(recBirthYear);
      const data = await recommendInsuranceByProfile({
        birth_year: Number.isFinite(parsedYear) && parsedYear >= 1920 ? parsedYear : null,
        gender: recGender,
        product_category: recCategory,
        renewal_type: recRenewal,
        required_feature_tags: recFeatureTags,
        medical_histories: recHistories
          .filter((h) => h.condition_name.trim())
          .map((h) => ({
            condition_name: h.condition_name.trim(),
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
  }, [tab, windowDays, ageBand, gender, underwritingType]);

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
  }, [tab, riderCode, benchWindowDays, benchAgeBand, benchGender, benchUw, benchRefund, benchRenewal, benchFeatureTag]);

  const toggleRecFeatureTag = (code) => {
    setRecFeatureTags((curr) => (curr.includes(code) ? curr.filter((x) => x !== code) : [...curr, code]));
  };

  const jumpToRecommendTheme = (themeCode) => {
    setRecCategory(themeCode);
    setTab(0);
  };

  const jumpToRiderCompare = (code) => {
    if (code) setRiderCode(code);
    setTab(2);
  };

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
          borderRadius: 3.5,
          mb: 2.5,
          background: "linear-gradient(135deg, #F8FAFC 0%, #EEF2FF 100%)",
        }}
      >
        <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ md: "center" }} gap={2}>
          <Box>
            <Stack direction="row" spacing={1} alignItems="center">
              <AnalyticsOutlinedIcon color="primary" />
              <Typography variant="h5" fontWeight={850}>실시간 GA 설계 트렌드 · 맞춤 추천</Typography>
              <Chip label="현장 기준 개편" size="small" color="primary" variant="outlined" />
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
              고객 병력별 가입 가능 심사와 비통치·순통치·간병인 등 실제 현장 주력 담보의 보험사별 시세를 한눈에 비교합니다.
            </Typography>
          </Box>
          <Tabs
            value={tab}
            onChange={(_, val) => setTab(val)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ minHeight: 40, bgcolor: "background.paper", borderRadius: 2, px: 0.5 }}
          >
            <Tab icon={<AutoAwesomeRoundedIcon fontSize="small" />} iconPosition="start" label="병력·조건 맞춤 추천" sx={{ fontWeight: 750, minHeight: 40 }} />
            <Tab icon={<TrendingUpRoundedIcon fontSize="small" />} iconPosition="start" label="현장 설계 브리핑" sx={{ fontWeight: 750, minHeight: 40 }} />
            <Tab icon={<VerifiedOutlinedIcon fontSize="small" />} iconPosition="start" label="특약 보험료 비교" sx={{ fontWeight: 750, minHeight: 40 }} />
          </Tabs>
        </Stack>
      </Paper>

      <Alert severity="info" sx={{ mb: 2.5, borderRadius: 2.5 }}>
        {trends?.disclaimer || recResult?.disclaimer || "업로드된 제안서 기반 익명 참고 통계이며, 실제 청약 시점의 보험료·인수심사·약관·특약 조건과 다를 수 있습니다."}
      </Alert>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {tab === 0 && (
        <Stack spacing={2.5}>
          <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: 3 }}>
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
                    onClick={() => setRecCategory(item.code)}
                    sx={{ borderRadius: 999, fontWeight: selected ? 800 : 600 }}
                  >
                    {item.label}
                  </Button>
                );
              })}
            </Stack>
            {extraThemes.length > 0 && (
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1.25 }}>
                {extraThemes.map((item) => {
                  const selected = recCategory === item.code;
                  return (
                    <Chip
                      key={item.code}
                      size="small"
                      label={item.label}
                      color={selected ? "primary" : "default"}
                      variant={selected ? "filled" : "outlined"}
                      onClick={() => setRecCategory(item.code)}
                    />
                  );
                })}
              </Stack>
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
            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
              <TextField
                size="small"
                label="출생연도 (4자리)"
                value={recBirthYear}
                onChange={(e) => setRecBirthYear(e.target.value)}
                placeholder="예: 1958"
                sx={{ width: 135 }}
              />
              <FormControl size="small" sx={{ minWidth: 105 }}>
                <InputLabel>성별</InputLabel>
                <Select label="성별" value={recGender} onChange={(e) => setRecGender(e.target.value)}>
                  <MenuItem value="F">여성</MenuItem>
                  <MenuItem value="M">남성</MenuItem>
                  <MenuItem value="ALL">무관</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 120 }}>
                <InputLabel>통계 기간</InputLabel>
                <Select label="통계 기간" value={recWindowDays} onChange={(e) => setRecWindowDays(Number(e.target.value))}>
                  <MenuItem value={7}>최근 7일</MenuItem>
                  <MenuItem value={30}>최근 30일</MenuItem>
                  <MenuItem value={90}>최근 90일</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 135 }}>
                <InputLabel>갱신 기준</InputLabel>
                <Select label="갱신 기준" value={recRenewal} onChange={(e) => setRecRenewal(e.target.value)}>
                  <MenuItem value="AUTO">자동 (테마 권장)</MenuItem>
                  <MenuItem value="NON_RENEWAL">비갱신형 우선</MenuItem>
                  <MenuItem value="RENEWAL">갱신형만</MenuItem>
                  <MenuItem value="ALL">전체</MenuItem>
                </Select>
              </FormControl>
              <Button variant="contained" onClick={handleRunRecommend} disabled={recLoading} sx={{ fontWeight: 800 }}>
                {recLoading ? "분석 중…" : "인수·추천 후보 조회"}
              </Button>
            </Stack>

            <Box sx={{ mt: 2 }}>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 0.75 }}>
                선호 상품 조건 (선택)
              </Typography>
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                {(taxonomy?.feature_tags || []).map((tag) => {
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
                      placeholder="예: 어깨 수술, 고혈압"
                      value={hist.condition_name}
                      onChange={(e) => setRecHistories((curr) => curr.map((item, i) => (i === idx ? { ...item, condition_name: e.target.value } : item)))}
                      sx={{ minWidth: 180 }}
                    />
                    <TextField
                      size="small"
                      type="number"
                      label="경과 개월(예: 3년=36)"
                      value={hist.months_ago}
                      onChange={(e) => setRecHistories((curr) => curr.map((item, i) => (i === idx ? { ...item, months_ago: e.target.value } : item)))}
                      sx={{ width: 170 }}
                    />
                    <FormControlLabel
                      control={<Checkbox size="small" checked={hist.had_surgery} onChange={(e) => setRecHistories((curr) => curr.map((item, i) => (i === idx ? { ...item, had_surgery: e.target.checked } : item)))} />}
                      label="수술"
                    />
                    <FormControlLabel
                      control={<Checkbox size="small" checked={hist.had_hospitalization} onChange={(e) => setRecHistories((curr) => curr.map((item, i) => (i === idx ? { ...item, had_hospitalization: e.target.checked } : item)))} />}
                      label="입원"
                    />
                    <FormControlLabel
                      control={<Checkbox size="small" checked={hist.ongoing_medication} onChange={(e) => setRecHistories((curr) => curr.map((item, i) => (i === idx ? { ...item, ongoing_medication: e.target.checked } : item)))} />}
                      label="현재 투약"
                    />
                    <IconButton
                      size="small"
                      aria-label="이력 삭제"
                      onClick={() => setRecHistories((curr) => curr.filter((_, i) => i !== idx))}
                    >
                      <DeleteOutlineRoundedIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                ))}
              </Stack>
            </Box>
          </Paper>

          {recLoading && <Box sx={{ py: 6, display: "grid", placeItems: "center" }}><CircularProgress /></Box>}

          {recResult && !recLoading && (
            <>
              <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: 3 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1.5 }}>
                  <Typography variant="subtitle1" fontWeight={800}>
                    1. 가입 가능 심사 티어 판정 (고지 기준)
                  </Typography>
                  <Chip
                    size="small"
                    label={`추정 나이 ${recResult.profile.estimated_age ?? "-"}세 (${recResult.profile.age_band_label})`}
                  />
                </Stack>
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

                {(recResult.uw_rule_summary || recResult.uw_exception_matches?.length > 0) && (() => {
                  const rules = recResult.uw_exception_matches || [];
                  const metRules = rules.filter((r) => r.constraint_met);
                  const unmetRules = rules.filter((r) => !r.constraint_met);
                  return (
                    <Box sx={{ mt: 2 }}>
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

                {recResult.underwriting?.pre_uw_checklist?.length > 0 && (
                  <Alert severity="warning" sx={{ mt: 2 }}>
                    <Typography variant="body2" fontWeight={750} sx={{ mb: 0.5 }}>가심사·청약 전 필수 확인</Typography>
                    {recResult.underwriting.pre_uw_checklist.map((item, idx) => (
                      <Typography key={idx} variant="body2">• {item}</Typography>
                    ))}
                  </Alert>
                )}
              </Paper>

              <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: 3 }}>
                {(() => {
                  const comparisonMode =
                    recResult.comparison_mode
                    || (recResult.recommended_candidates?.[0]?.is_whole_policy_basis ? "WHOLE_POLICY" : "RIDER_SET");
                  const themeLabel = recResult.profile.theme_short_label || recResult.profile.product_category_label;
                  const renewalChipLabel =
                    recResult.applied_renewal_type === "NON_RENEWAL"
                      ? "비갱신 기준"
                      : recResult.applied_renewal_type === "RENEWAL"
                        ? "갱신형 기준"
                        : null;
                  const sectionTitle =
                    comparisonMode === "REFUND_RATE"
                      ? `2. 해약환급률 · 납기 비교 (${themeLabel})`
                      : comparisonMode === "WHOLE_POLICY"
                        ? `2. 실설계 보험사별 비교 (${themeLabel})`
                        : `2. 관련 담보만 발라낸 보험사별 비교 (${themeLabel})`;
                  const sectionDesc =
                    comparisonMode === "REFUND_RATE"
                      ? `경과기간별 해약환급률(5년·7년·10년)과 납입기간·통화를 함께 비교합니다. · ${recResult.data_sufficiency_note}`
                      : comparisonMode === "WHOLE_POLICY"
                        ? `전체 상품 월보험료와 세부 유형·보장 구성을 직접 비교합니다. · ${recResult.data_sufficiency_note}`
                        : `제안서 전체 보험료가 아니라 선택한 보장(${themeLabel})에 해당하는 특약 보험료만 합산해 보장한도와 함께 비교합니다. · ${recResult.data_sufficiency_note}`;
                  const colCount = comparisonMode === "WHOLE_POLICY" ? 5 : 6;
                  return (
                    <>
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ mb: 0.5 }}>
                        <Typography variant="subtitle1" fontWeight={800}>
                          {sectionTitle}
                        </Typography>
                        {renewalChipLabel && comparisonMode === "RIDER_SET" && (
                          <Chip size="small" label={renewalChipLabel} color="primary" variant="outlined" />
                        )}
                      </Stack>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                        {sectionDesc}
                      </Typography>
                      {recResult.recommended_candidates?.length ? (
                        <Box sx={{ overflowX: "auto" }}>
                          <Table size="small">
                            <TableHead>
                              {comparisonMode === "REFUND_RATE" ? (
                                <TableRow>
                                  <TableCell>보험사</TableCell>
                                  <TableCell align="right">10년 시점 환급률</TableCell>
                                  <TableCell align="right">5년 · 7년 환급률</TableCell>
                                  <TableCell align="right">대표 납기 · 통화 · 월납액</TableCell>
                                  <TableCell align="right">설계 건수</TableCell>
                                  <TableCell>대표 상품</TableCell>
                                </TableRow>
                              ) : comparisonMode === "WHOLE_POLICY" ? (
                                <TableRow>
                                  <TableCell>보험사</TableCell>
                                  <TableCell align="right">대표 월납입 보험료</TableCell>
                                  <TableCell>유형 · 보장 구성</TableCell>
                                  <TableCell align="right">설계 건수</TableCell>
                                  <TableCell>대표 상품 · 심사</TableCell>
                                </TableRow>
                              ) : (
                                <TableRow>
                                  <TableCell>보험사</TableCell>
                                  <TableCell align="right">관련 담보 합산 월보험료</TableCell>
                                  <TableCell align="right">관련 담보 보장한도</TableCell>
                                  <TableCell align="right">핵심 특약 기준 단가</TableCell>
                                  <TableCell align="right">설계 건수</TableCell>
                                  <TableCell>대표 상품 · 심사</TableCell>
                                </TableRow>
                              )}
                            </TableHead>
                            <TableBody>
                              {recResult.recommended_candidates.map((cand) => {
                                const rowKey = `${cand.insurer_name}-${cand.product_name}-${cand.underwriting_type}-${cand.refund_type}`;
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
                                const hasBreakdown = Boolean(cand.sample_riders?.length);
                                const isExpanded = Boolean(expandedInsurerKeys[rowKey]);
                                const riderCountText = isWholePolicy
                                  ? "상품 월납입 기준"
                                  : cand.median_theme_rider_count != null
                                    ? cand.min_theme_rider_count != null && cand.max_theme_rider_count != null && cand.min_theme_rider_count !== cand.max_theme_rider_count
                                      ? `특약 ${cand.min_theme_rider_count}~${cand.max_theme_rider_count}개 합산`
                                      : `대표 ${cand.median_theme_rider_count}개 특약 합산`
                                    : null;
                                const unitScopeText = cand.primary_rider_scope && cand.primary_rider_scope !== recResult.market_scope
                                  ? SCOPE_LABEL[cand.primary_rider_scope]
                                  : null;
                                const renewalLabel = RENEWAL_LABEL[cand.dominant_renewal_type];
                                const termParts = [cand.dominant_payment_period, cand.dominant_maturity].filter(Boolean);
                                const ageRangeText =
                                  cand.sample_age_min != null && cand.sample_age_max != null
                                    ? cand.sample_age_min === cand.sample_age_max
                                      ? `표본 ${cand.sample_age_min}세`
                                      : `표본 ${cand.sample_age_min}~${cand.sample_age_max}세`
                                    : null;
                                const rr = cand.refund_rates || {};
                                return (
                                  <Fragment key={rowKey}>
                                    <TableRow>
                                      <TableCell>
                                        <Typography fontWeight={800} variant="body2">{cand.insurer_name}</Typography>
                                        {hasBreakdown && (
                                          <Button
                                            size="small"
                                            variant="text"
                                            onClick={() => toggleInsurerExpand(rowKey)}
                                            sx={{ px: 0, py: 0, minWidth: 0, fontSize: "0.72rem", fontWeight: 700 }}
                                          >
                                            {isExpanded ? "산출 근거 닫기 ▲" : "산출 근거 보기 ▼"}
                                          </Button>
                                        )}
                                      </TableCell>
                                      {comparisonMode === "REFUND_RATE" ? (
                                        <>
                                          <TableCell align="right">
                                            <Typography fontWeight={850} variant="body2" color={rr.rate_10y != null && rr.rate_10y >= 100 ? "primary.main" : "text.primary"}>
                                              {rr.rate_10y != null ? formatRatePct(rr.rate_10y) : "환급표 미포함"}
                                            </Typography>
                                            {(rr.rate_15y != null || rr.rate_20y != null) && (
                                              <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                                {rr.rate_15y != null ? `15년 ${formatRatePct(rr.rate_15y)}` : ""}
                                                {rr.rate_15y != null && rr.rate_20y != null ? " · " : ""}
                                                {rr.rate_20y != null ? `20년 ${formatRatePct(rr.rate_20y)}` : ""}
                                              </Typography>
                                            )}
                                          </TableCell>
                                          <TableCell align="right">
                                            <Typography variant="body2" fontWeight={700}>
                                              5년 {formatRatePct(rr.rate_5y)} · 7년 {formatRatePct(rr.rate_7y)}
                                            </Typography>
                                          </TableCell>
                                          <TableCell align="right">
                                            <Typography variant="body2" fontWeight={700}>
                                              {[
                                                cand.dominant_payment_period,
                                                cand.currency_code === "USD" ? "USD ($)" : "KRW (원)",
                                              ].filter(Boolean).join(" · ")}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                              월 {formatCurrencyPremium(cand.median_monthly_premium, cand.currency_code)}
                                            </Typography>
                                          </TableCell>
                                        </>
                                      ) : comparisonMode === "WHOLE_POLICY" ? (
                                        <>
                                          <TableCell align="right">
                                            <b>{themePrem != null ? formatCurrencyPremium(themePrem, cand.currency_code) : "보험료 미확인"}</b>
                                            {hasRange && (
                                              <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                                {formatWonRange(themeP25, themeP75)}
                                              </Typography>
                                            )}
                                            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                              실설계 전체 월보험료
                                            </Typography>
                                          </TableCell>
                                          <TableCell>
                                            {cand.policy_subtype_label && (
                                              <Chip size="small" label={cand.policy_subtype_label} color="primary" variant="outlined" sx={{ mb: 0.4 }} />
                                            )}
                                            {cand.sample_riders?.length > 0 ? (
                                              <Typography variant="caption" color="text.secondary" sx={{ display: "block", maxWidth: 260 }} noWrap>
                                                {cand.sample_riders.slice(0, 2).map((sr) => sr.raw_name).join(" · ")}
                                              </Typography>
                                            ) : (
                                              <Typography variant="caption" color="text.secondary">-</Typography>
                                            )}
                                          </TableCell>
                                        </>
                                      ) : (
                                        <>
                                          <TableCell align="right">
                                            <b>{themePrem != null ? formatKrw(themePrem) : "단가 미확인"}</b>
                                            {hasRange && (
                                              <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                                {formatWonRange(themeP25, themeP75)}
                                              </Typography>
                                            )}
                                            {riderCountText && (
                                              <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                                {riderCountText}
                                              </Typography>
                                            )}
                                          </TableCell>
                                          <TableCell align="right">
                                            <Typography fontWeight={750} variant="body2">
                                              {cand.max_theme_coverage_krw != null ? `최대 ${formatCoverageWithUnit(cand.max_theme_coverage_krw, cand.coverage_unit_label)}` : "-"}
                                            </Typography>
                                            {cand.median_theme_coverage_krw != null && (
                                              <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                                보통 {formatCoverageWithUnit(cand.median_theme_coverage_krw, cand.coverage_unit_label)}
                                              </Typography>
                                            )}
                                          </TableCell>
                                          <TableCell align="right">
                                            {cand.primary_rider_unit_premium != null ? (
                                              <>
                                                <Typography variant="body2" fontWeight={700}>
                                                  월 {formatKrw(cand.primary_rider_unit_premium)}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                                  {cand.primary_rider_basis_label || unitBasisShortText(cand.primary_rider_basis)}
                                                  {unitScopeText ? ` · ${unitScopeText}` : ""}
                                                </Typography>
                                              </>
                                            ) : "-"}
                                          </TableCell>
                                        </>
                                      )}
                                      <TableCell align="right">
                                        <Chip size="small" label={conf.label} color={conf.color} variant="outlined" />
                                      </TableCell>
                                      <TableCell>
                                        <Typography variant="caption" sx={{ display: "block", maxWidth: 260 }} noWrap title={cand.product_name}>
                                          {cand.product_name}
                                        </Typography>
                                        <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mt: 0.25 }}>
                                          {cand.policy_subtype_label && comparisonMode === "REFUND_RATE" && (
                                            <Chip size="small" label={cand.policy_subtype_label} color="primary" variant="outlined" />
                                          )}
                                          <Chip size="small" label={UW_LABEL[cand.underwriting_type] || cand.underwriting_type} variant="outlined" />
                                          <Chip size="small" label={REFUND_LABEL[cand.refund_type] || cand.refund_type} variant="outlined" />
                                          {renewalLabel && <Chip size="small" label={renewalLabel} variant="outlined" />}
                                        </Stack>
                                        {(termParts.length > 0 || ageRangeText) && (
                                          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25 }}>
                                            {[...termParts, ageRangeText].filter(Boolean).join(" · ")}
                                          </Typography>
                                        )}
                                      </TableCell>
                                    </TableRow>
                                    {hasBreakdown && (
                                      <TableRow>
                                        <TableCell colSpan={colCount} sx={{ py: 0, borderBottom: isExpanded ? undefined : "none" }}>
                                          <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                            <Box sx={{ py: 1.25, px: 1.5, my: 0.75, borderRadius: 2, bgcolor: "action.hover" }}>
                                              <Typography variant="caption" fontWeight={800} sx={{ display: "block", mb: 0.75 }}>
                                                대표 설계안 포함 특약 (최근 표본 1건 기준 · 보험료 높은 순)
                                              </Typography>
                                              <Stack spacing={0.5}>
                                                {cand.sample_riders.map((sr, sIdx) => (
                                                  <Stack key={`${rowKey}-sr-${sIdx}`} direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                                                    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                                                      <Chip size="small" label={sr.rider_label || sr.standard_code} variant="outlined" sx={{ height: 20, fontSize: "0.68rem" }} />
                                                      <Typography variant="caption" noWrap title={sr.raw_name}>
                                                        {sr.raw_name}
                                                      </Typography>
                                                    </Stack>
                                                    <Typography variant="caption" fontWeight={700} sx={{ flexShrink: 0 }}>
                                                      {sr.coverage_amount_krw != null ? `보장 ${formatCoverageWithUnit(sr.coverage_amount_krw, cand.coverage_unit_label)}` : "보장 미상"}
                                                      {" · "}
                                                      {sr.rider_premium_krw != null ? `월 ${formatKrw(sr.rider_premium_krw)}` : "보험료 미상"}
                                                      {RENEWAL_LABEL[sr.renewal_type] ? ` (${RENEWAL_LABEL[sr.renewal_type]})` : ""}
                                                    </Typography>
                                                  </Stack>
                                                ))}
                                              </Stack>
                                            </Box>
                                          </Collapse>
                                        </TableCell>
                                      </TableRow>
                                    )}
                                  </Fragment>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </Box>
                      ) : (
                        <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                          아직 일치하는 설계 표본이 없습니다. 제안서가 누적되면 추천 후보가 자동으로 표시됩니다.
                        </Typography>
                      )}
                    </>
                  );
                })()}

                {recResult.category_checkpoints?.length > 0 && (
                  <Box sx={{ mt: 2, p: 1.5, borderRadius: 2, bgcolor: "action.hover" }}>
                    <Typography variant="body2" fontWeight={750} sx={{ mb: 0.5 }}>
                      {recResult.profile.theme_short_label || recResult.profile.product_category_label} 상담 시 핵심 체크포인트
                    </Typography>
                    {recResult.category_checkpoints.map((cp, idx) => (
                      <Typography key={idx} variant="body2" color="text.secondary">• {cp}</Typography>
                    ))}
                  </Box>
                )}
              </Paper>

              {recResult.caregiver_fullset?.items?.length ? (
                <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: 3 }}>
                  <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 0.5 }}>
                    3. 간병인 풀세트 한눈에 비교 (가격 vs 최대 보장 혜택 · 365일)
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                    일반병원·요양병원·간호간병통합(시장기준 7만 원) 특약을 한 번에 묶어 가격과 최대 수령 한도를 동시에 비교합니다.
                  </Typography>
                  <CaregiverFullsetComparison data={recResult.caregiver_fullset} />
                </Paper>
              ) : recResult.rider_benchmarks?.some((b) => b.items?.length) ? (
                <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: 3 }}>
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
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap alignItems="center">
              <FormControl size="small" sx={{ minWidth: 120 }}>
                <InputLabel>집계 기간</InputLabel>
                <Select label="집계 기간" value={windowDays} onChange={(e) => setWindowDays(Number(e.target.value))}>
                  <MenuItem value={7}>최근 7일</MenuItem>
                  <MenuItem value={30}>최근 30일</MenuItem>
                  <MenuItem value={90}>최근 90일</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 130 }}>
                <InputLabel>연령대</InputLabel>
                <Select label="연령대" value={ageBand} onChange={(e) => setAgeBand(e.target.value)}>
                  <MenuItem value="ALL">전체 연령</MenuItem>
                  {(taxonomy?.age_bands || []).map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 110 }}>
                <InputLabel>성별</InputLabel>
                <Select label="성별" value={gender} onChange={(e) => setGender(e.target.value)}>
                  <MenuItem value="ALL">전체</MenuItem>
                  <MenuItem value="M">남성</MenuItem>
                  <MenuItem value="F">여성</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 150 }}>
                <InputLabel>심사 티어</InputLabel>
                <Select label="심사 티어" value={underwritingType} onChange={(e) => setUnderwritingType(e.target.value)}>
                  <MenuItem value="ALL">전체 심사</MenuItem>
                  {(taxonomy?.underwriting_types || []).map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Typography variant="caption" color="text.secondary" sx={{ ml: "auto" }}>
                누적 설계안 {(overview.snapshot_count ?? 0).toLocaleString("ko-KR")}건 · {overview.insurer_count ?? 0}개 보험사 · 기준일 {overview.latest_quote_date || "-"}
              </Typography>
            </Stack>
          </Paper>

          {trendsLoading ? (
            <Box sx={{ py: 8, display: "grid", placeItems: "center" }}><CircularProgress /></Box>
          ) : trends?.schema_ready === false ? (
            <Paper variant="outlined" sx={{ p: 4, borderRadius: 3, textAlign: "center" }}>
              <Typography fontWeight={700}>아직 시장 통계 수집이 준비 중입니다.</Typography>
            </Paper>
          ) : (
            <>
              <Box>
                <Typography variant="subtitle1" fontWeight={850} sx={{ mb: 0.5 }}>
                  요즘 현장 주력 6대 테마별 강세 보험사
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                  제안서 전체 보험료가 아니라 해당 보장(비통치·순통치·간병인 등) 특약만 합산한 금액이며, 성별을 고르지 않아도 남·여 시세가 자동으로 구분되어 표시됩니다.
                </Typography>
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)" }, gap: 1.75 }}>
                  {(trends?.theme_briefings || []).map((b) => {
                    const hasOverallGenderSplit = gender === "ALL" && (b.male_median_theme_premium != null || b.female_median_theme_premium != null);
                    const medTheme = b.is_whole_policy_basis ? b.median_monthly_premium : b.median_theme_premium;
                    const p25Theme = b.is_whole_policy_basis ? b.p25_monthly_premium : b.p25_theme_premium;
                    const p75Theme = b.is_whole_policy_basis ? b.p75_monthly_premium : b.p75_theme_premium;
                    return (
                      <Paper key={b.theme_code} variant="outlined" sx={{ p: 2, borderRadius: 3, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                        <Box>
                          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.75 }}>
                            <Typography fontWeight={850} variant="subtitle1">{b.label}</Typography>
                            <Chip size="small" label={`설계 ${b.snapshot_count}건`} color="primary" variant="outlined" />
                          </Stack>
                          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
                            {b.description}
                          </Typography>
                          {b.top_insurers?.length ? (
                            <Stack spacing={0.75} sx={{ mb: 1.5 }}>
                              {b.top_insurers.slice(0, 3).map((ins, i) => {
                                const showSplit = gender === "ALL" && (ins.male_median_theme_premium != null || ins.female_median_theme_premium != null);
                                const insMed = b.is_whole_policy_basis ? ins.median_monthly_premium : ins.median_theme_premium;
                                return (
                                  <Stack key={ins.insurer_name} direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                                    <Stack direction="row" spacing={0.75} alignItems="center">
                                      <Chip size="small" label={`${i + 1}위`} color={i === 0 ? "primary" : "default"} sx={{ height: 22, fontWeight: 750 }} />
                                      <Typography variant="body2" fontWeight={750}>{ins.insurer_name}</Typography>
                                      <Typography variant="caption" color="text.secondary">({ins.quote_count}건 · {ins.share_pct}%)</Typography>
                                    </Stack>
                                    <Typography variant="body2" fontWeight={700} sx={{ textAlign: "right" }}>
                                      {showSplit
                                        ? `남 ${formatRoughMan(ins.male_median_theme_premium)} · 여 ${formatRoughMan(ins.female_median_theme_premium)}`
                                        : insMed != null
                                          ? `해당 담보 월 ${formatKrw(insMed)}`
                                          : "-"}
                                    </Typography>
                                  </Stack>
                                );
                              })}
                            </Stack>
                          ) : (
                            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
                              선택한 조건에 해당하는 설계가 아직 없습니다.
                            </Typography>
                          )}
                        </Box>
                        <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ pt: 1.25, borderTop: "1px solid", borderColor: "divider" }}>
                          <Typography variant="caption" color="text.secondary">
                            관련 특약 합산:{" "}
                            {hasOverallGenderSplit ? (
                              <b>남 {formatKrw(b.male_median_theme_premium)} · 여 {formatKrw(b.female_median_theme_premium)}</b>
                            ) : (
                              <b>{medTheme != null ? `${formatKrw(medTheme)} (${formatPriceBand(p25Theme, p75Theme)})` : "-"}</b>
                            )}
                          </Typography>
                          <Stack direction="row" spacing={0.75}>
                            <Button size="small" variant="outlined" onClick={() => jumpToRecommendTheme(b.theme_code)}>
                              맞춤 추천
                            </Button>
                            <Button
                              size="small"
                              variant="contained"
                              onClick={() => jumpToRiderCompare(b.theme_code === "CAREGIVER" ? "CAREGIVER_FULLSET" : b.primary_rider_code)}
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

              <Paper variant="outlined" sx={{ p: { xs: 1.5, md: 2.5 }, borderRadius: 3 }}>
                <Typography variant="subtitle1" fontWeight={850} sx={{ mb: 0.5 }}>
                  보험사별 주력 강세 분야
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                  최근 현장에서 자주 설계되는 보험사별로 어떤 보장에 주로 활용되는지 요약했습니다.
                </Typography>
                {trends?.insurer_strengths?.length ? (
                  <Box sx={{ overflowX: "auto" }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>보험사</TableCell>
                          <TableCell align="right">전체 비중</TableCell>
                          <TableCell>현장 주력 설계 분야</TableCell>
                          <TableCell align="right">보통 월보험료</TableCell>
                          <TableCell align="right">현장 가격대</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {trends.insurer_strengths.map((row) => (
                          <TableRow key={row.insurer_name}>
                            <TableCell><Typography fontWeight={750} variant="body2">{row.insurer_name}</Typography></TableCell>
                            <TableCell align="right">{row.total_quotes}건 ({row.share_pct}%)</TableCell>
                            <TableCell>
                              <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                                {(row.strong_themes || []).map((label) => (
                                  <Chip key={label} size="small" label={label} variant="outlined" />
                                ))}
                              </Stack>
                            </TableCell>
                            <TableCell align="right"><b>{formatRoughMan(row.median_monthly_premium)}</b></TableCell>
                            <TableCell align="right">{formatPriceBand(row.p25_monthly_premium, row.p75_monthly_premium)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Box>
                ) : (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
                    선택한 조건에 해당하는 설계 내역이 아직 없습니다.
                  </Typography>
                )}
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
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>순위</TableCell>
                            <TableCell>보험사</TableCell>
                            <TableCell>정식 상품명</TableCell>
                            <TableCell>심사·환급</TableCell>
                            <TableCell align="right">설계 비중</TableCell>
                            <TableCell align="right">보통 월보험료</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {trends.top_products.map((row, idx) => (
                            <TableRow key={`${row.insurer_name}-${row.product_name}-${row.underwriting_type}-${row.refund_type}`}>
                              <TableCell>{idx + 1}</TableCell>
                              <TableCell><Typography fontWeight={700} variant="body2">{row.insurer_name}</Typography></TableCell>
                              <TableCell>{row.product_name}</TableCell>
                              <TableCell>
                                <Stack direction="row" spacing={0.5}>
                                  <Chip size="small" label={UW_LABEL[row.underwriting_type] || row.underwriting_type} variant="outlined" />
                                  <Chip size="small" label={REFUND_LABEL[row.refund_type] || row.refund_type} variant="outlined" />
                                </Stack>
                              </TableCell>
                              <TableCell align="right">{row.quote_count}건 ({row.share_pct}%)</TableCell>
                              <TableCell align="right"><b>{formatKrw(row.median_monthly_premium)}</b></TableCell>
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
          <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: 3 }}>
            <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1 }}>
              자주 비교하는 핵심 특약 바로 선택
            </Typography>
            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
              {quickRiders.map((item) => {
                const selected = riderCode === item.code;
                return (
                  <Button
                    key={item.code}
                    size="small"
                    variant={selected ? "contained" : "outlined"}
                    onClick={() => setRiderCode(item.code)}
                    sx={{ borderRadius: 999, fontWeight: selected ? 800 : 600 }}
                  >
                    {item.label}
                  </Button>
                );
              })}
            </Stack>

            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap alignItems="center">
              <FormControl size="small" sx={{ minWidth: 250 }}>
                <InputLabel>전체 특약에서 고르기</InputLabel>
                <Select label="전체 특약에서 고르기" value={riderCode} onChange={(e) => setRiderCode(e.target.value)}>
                  {allSelectableRiders.map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 145 }}>
                <InputLabel>연령대</InputLabel>
                <Select label="연령대" value={benchAgeBand} onChange={(e) => setBenchAgeBand(e.target.value)}>
                  <MenuItem value="ALL">전체 성인 (20세+)</MenuItem>
                  {(taxonomy?.age_bands || []).map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 105 }}>
                <InputLabel>성별</InputLabel>
                <Select label="성별" value={benchGender} onChange={(e) => setBenchGender(e.target.value)}>
                  <MenuItem value="ALL">전체</MenuItem>
                  <MenuItem value="M">남성</MenuItem>
                  <MenuItem value="F">여성</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 135 }}>
                <InputLabel>심사 티어</InputLabel>
                <Select label="심사 티어" value={benchUw} onChange={(e) => setBenchUw(e.target.value)}>
                  <MenuItem value="ALL">전체 심사</MenuItem>
                  {(taxonomy?.underwriting_types || []).map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 120 }}>
                <InputLabel>갱신 여부</InputLabel>
                <Select label="갱신 여부" value={benchRenewal} onChange={(e) => setBenchRenewal(e.target.value)}>
                  <MenuItem value="ALL">전체</MenuItem>
                  <MenuItem value="NON_RENEWAL">비갱신형</MenuItem>
                  <MenuItem value="RENEWAL">갱신형</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 115 }}>
                <InputLabel>집계 기간</InputLabel>
                <Select label="집계 기간" value={benchWindowDays} onChange={(e) => setBenchWindowDays(Number(e.target.value))}>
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
                  <Select label="환급 유형" value={benchRefund} onChange={(e) => setBenchRefund(e.target.value)}>
                    <MenuItem value="ALL">전체 환급</MenuItem>
                    {(taxonomy?.refund_types || []).map((item) => (
                      <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <FormControl size="small" sx={{ minWidth: 165 }}>
                  <InputLabel>세부 조건</InputLabel>
                  <Select label="세부 조건" value={benchFeatureTag} onChange={(e) => setBenchFeatureTag(e.target.value)}>
                    <MenuItem value="ALL">전체 조건</MenuItem>
                    {(taxonomy?.feature_tags || []).map((item) => (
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
            <Paper variant="outlined" sx={{ p: { xs: 1.5, md: 2.5 }, borderRadius: 3 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
                <Typography variant="subtitle1" fontWeight={850}>
                  {isFullsetMode
                    ? "간병인 풀세트 (일반·요양·간호간병·365일) 가격 vs 혜택 비교"
                    : `${benchmarks?.rider_label || riderCode} 보험사별 보험료 · 최대 가입금액 비교`}
                </Typography>
                <Chip
                  size="small"
                  color="primary"
                  variant="outlined"
                  label={isFullsetMode
                    ? `최근 ${benchWindowDays}일 총 ${fullsetData?.total_quotes ?? 0}건 비교`
                    : `최근 ${benchWindowDays}일 총 ${benchmarks?.total_samples ?? 0}건 비교`}
                />
              </Stack>
              <Alert severity="info" sx={{ mb: 2, py: 0.5 }}>
                {benchGuideText}
              </Alert>

              {isFullsetMode ? (
                <CaregiverFullsetComparison data={fullsetData} />
              ) : (
                <RiderComparisonList bench={benchmarks} />
              )}
            </Paper>
          )}
        </Stack>
      )}
    </Container>
  );
}
