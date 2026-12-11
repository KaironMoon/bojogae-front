import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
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
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import { useEffect, useState } from "react";

import {
  getMarketTaxonomy,
  getMarketTrends,
  getRiderBenchmarks,
  recommendInsuranceByProfile,
} from "@/services/proposal-market-service";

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

function formatRange(p25, p75) {
  if (p25 == null || p75 == null) return "-";
  return `${formatKrw(p25)} ~ ${formatKrw(p75)}`;
}

const UW_LABEL = {
  STANDARD: "표준형",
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

export default function ProposalMarketPage() {
  const [tab, setTab] = useState(0);
  const [taxonomy, setTaxonomy] = useState(null);

  // Tab 0: Recommender form
  const [recBirthYear, setRecBirthYear] = useState("1958");
  const [recGender, setRecGender] = useState("F");
  const [recCategory, setRecCategory] = useState("CAREGIVER");
  const [recWindowDays, setRecWindowDays] = useState(30);
  const [recFeatureTags, setRecFeatureTags] = useState([]);
  const [recHistories, setRecHistories] = useState([
    { condition_name: "어깨 수술", months_ago: 36, had_surgery: true, had_hospitalization: false, ongoing_medication: false },
  ]);
  const [recResult, setRecResult] = useState(null);
  const [recLoading, setRecLoading] = useState(false);

  // Tab 1: Trends filters
  const [windowDays, setWindowDays] = useState(30);
  const [ageBand, setAgeBand] = useState("ALL");
  const [gender, setGender] = useState("ALL");
  const [productCategory, setProductCategory] = useState("ALL");
  const [underwritingType, setUnderwritingType] = useState("ALL");
  const [trends, setTrends] = useState(null);
  const [trendsLoading, setTrendsLoading] = useState(true);

  // Tab 2: Rider benchmarks filters
  const [riderCode, setRiderCode] = useState("CAREGIVER_DAILY");
  const [benchWindowDays, setBenchWindowDays] = useState(30);
  const [benchAgeBand, setBenchAgeBand] = useState("ALL");
  const [benchGender, setBenchGender] = useState("ALL");
  const [benchUw, setBenchUw] = useState("ALL");
  const [benchRefund, setBenchRefund] = useState("ALL");
  const [benchRenewal, setBenchRenewal] = useState("ALL");
  const [benchFeatureTag, setBenchFeatureTag] = useState("ALL");
  const [benchmarks, setBenchmarks] = useState(null);
  const [benchLoading, setBenchLoading] = useState(false);

  const [error, setError] = useState("");

  useEffect(() => {
    getMarketTaxonomy()
      .then((data) => {
        setTaxonomy(data);
        if (data?.standard_riders?.length && !data.standard_riders.some((r) => r.code === riderCode)) {
          setRiderCode(data.standard_riders[0].code);
        }
      })
      .catch(() => setError("시장 통계 분류 정보를 불러오지 못했습니다."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRunRecommend = async () => {
    setRecLoading(true);
    setError("");
    try {
      const parsedYear = Number(recBirthYear);
      const data = await recommendInsuranceByProfile({
        birth_year: Number.isFinite(parsedYear) && parsedYear >= 1920 ? parsedYear : null,
        gender: recGender,
        product_category: recCategory,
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
      product_category: productCategory,
      underwriting_type: underwritingType,
    })
      .then((data) => {
        if (active) setTrends(data);
      })
      .catch(() => {
        if (active) setError("설계 트렌드 데이터를 불러오지 못했습니다.");
      })
      .finally(() => {
        if (active) setTrendsLoading(false);
      });
    return () => { active = false; };
  }, [tab, windowDays, ageBand, gender, productCategory, underwritingType]);

  useEffect(() => {
    if (tab !== 2 || !riderCode) return undefined;
    let active = true;
    setBenchLoading(true);
    setError("");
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
        if (active) setError("특약 단가 비교 데이터를 불러오지 못했습니다.");
      })
      .finally(() => {
        if (active) setBenchLoading(false);
      });
    return () => { active = false; };
  }, [tab, riderCode, benchWindowDays, benchAgeBand, benchGender, benchUw, benchRefund, benchRenewal, benchFeatureTag]);

  const toggleRecFeatureTag = (code) => {
    setRecFeatureTags((curr) => (curr.includes(code) ? curr.filter((x) => x !== code) : [...curr, code]));
  };

  const overview = trends?.overview || {};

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
              <Chip label="인수+통계 결합" size="small" color="primary" variant="outlined" />
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
              고객 연령·병력에 맞는 고지 티어 판정과 최근 현장 제안서 통계(월보험료·특약 단가)를 함께 비교합니다.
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
            <Tab icon={<TrendingUpRoundedIcon fontSize="small" />} iconPosition="start" label="설계 트렌드" sx={{ fontWeight: 750, minHeight: 40 }} />
            <Tab icon={<VerifiedOutlinedIcon fontSize="small" />} iconPosition="start" label="특약 단가 참고" sx={{ fontWeight: 750, minHeight: 40 }} />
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
            <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1.5 }}>
              고객 조건 및 병력·수술 이력 입력
            </Typography>
            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
              <TextField
                size="small"
                label="출생연도"
                value={recBirthYear}
                onChange={(e) => setRecBirthYear(e.target.value)}
                placeholder="예: 1958"
                sx={{ width: 120 }}
              />
              <FormControl size="small" sx={{ minWidth: 105 }}>
                <InputLabel>성별</InputLabel>
                <Select label="성별" value={recGender} onChange={(e) => setRecGender(e.target.value)}>
                  <MenuItem value="F">여성</MenuItem>
                  <MenuItem value="M">남성</MenuItem>
                  <MenuItem value="ALL">무관</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 150 }}>
                <InputLabel>희망 상품군</InputLabel>
                <Select label="희망 상품군" value={recCategory} onChange={(e) => setRecCategory(e.target.value)}>
                  {(taxonomy?.product_categories || [{ code: "CAREGIVER", label: "간병·재가" }]).map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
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
              <Button variant="contained" onClick={handleRunRecommend} disabled={recLoading} sx={{ fontWeight: 750 }}>
                {recLoading ? "분석 중…" : "인수·추천 후보 조회"}
              </Button>
            </Stack>

            <Box sx={{ mt: 2 }}>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 0.75 }}>
                선호 상품 조건 태그 (선택)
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
                    1. 인수심사(고지 티어) 판정 결과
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

                {recResult.uw_exception_matches?.length > 0 && (
                  <Box sx={{ mt: 2 }}>
                    <Typography variant="body2" fontWeight={750} sx={{ mb: 0.75 }}>
                      등록된 원수사 예외질환 지침 매칭
                    </Typography>
                    <Stack spacing={0.75}>
                      {recResult.uw_exception_matches.map((rule) => (
                        <Alert key={rule.id} severity={rule.constraint_met ? "success" : "warning"}>
                          <b>{rule.insurer_name}</b> ({rule.effective_month}) · {rule.disease_name_ko} [{rule.rule_type}]: {rule.condition_summary_ko || "조건 확인 필요"}
                        </Alert>
                      ))}
                    </Stack>
                  </Box>
                )}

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
                <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 0.5 }}>
                  2. 현장 설계 데이터 추천 후보
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                  {recResult.data_sufficiency_note}
                </Typography>
                {recResult.recommended_candidates?.length ? (
                  <Box sx={{ overflowX: "auto" }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>보험사</TableCell>
                          <TableCell>상품명</TableCell>
                          <TableCell>티어·환급</TableCell>
                          <TableCell align="right">설계 건수</TableCell>
                          <TableCell align="right">중앙값 월보험료</TableCell>
                          <TableCell align="right">사분위 범위</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {recResult.recommended_candidates.map((cand) => (
                          <TableRow key={`${cand.insurer_name}-${cand.product_name}-${cand.underwriting_type}-${cand.refund_type}`}>
                            <TableCell><Typography fontWeight={700} variant="body2">{cand.insurer_name}</Typography></TableCell>
                            <TableCell>{cand.product_name}</TableCell>
                            <TableCell>
                              <Stack direction="row" spacing={0.5}>
                                <Chip size="small" label={UW_LABEL[cand.underwriting_type] || cand.underwriting_type} variant="outlined" />
                                <Chip size="small" label={REFUND_LABEL[cand.refund_type] || cand.refund_type} variant="outlined" />
                              </Stack>
                            </TableCell>
                            <TableCell align="right">
                              {cand.quote_count}건
                              {!cand.is_sufficient_sample && " (초기표본)"}
                            </TableCell>
                            <TableCell align="right"><b>{formatKrw(cand.median_monthly_premium)}</b></TableCell>
                            <TableCell align="right">{formatRange(cand.p25_monthly_premium, cand.p75_monthly_premium)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Box>
                ) : (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                    아직 일치하는 설계 표본이 없습니다. 제안서가 누적되거나 과거 제안서 백필을 실행하면 추천 후보가 표시됩니다.
                  </Typography>
                )}

                {recResult.category_checkpoints?.length > 0 && (
                  <Box sx={{ mt: 2, p: 1.5, borderRadius: 2, bgcolor: "action.hover" }}>
                    <Typography variant="body2" fontWeight={750} sx={{ mb: 0.5 }}>
                      {recResult.profile.product_category_label} 상품 유불리 핵심 체크포인트
                    </Typography>
                    {recResult.category_checkpoints.map((cp, idx) => (
                      <Typography key={idx} variant="body2" color="text.secondary">• {cp}</Typography>
                    ))}
                  </Box>
                )}
              </Paper>

              {recResult.rider_benchmarks?.some((b) => b.items?.length) && (
                <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: 3 }}>
                  <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1.5 }}>
                    3. 핵심 특약 단위 단가 비교
                  </Typography>
                  <Stack spacing={2}>
                    {recResult.rider_benchmarks.filter((b) => b.items?.length).map((bench) => (
                      <Box key={bench.standard_code}>
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                          <Typography fontWeight={750}>{bench.rider_label}</Typography>
                          <Chip size="small" label={bench.unit_basis_label || "단위 기준"} color="primary" variant="outlined" />
                          <Chip size="small" label={`표본 ${bench.total_samples}건`} />
                        </Stack>
                        <Table size="small">
                          <TableHead>
                            <TableRow>
                              <TableCell>보험사</TableCell>
                              <TableCell align="right">표본 수</TableCell>
                              <TableCell align="right">기준 단가 중앙값</TableCell>
                              <TableCell align="right">평균 가입금액</TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {bench.items.map((item) => (
                              <TableRow key={item.insurer_name}>
                                <TableCell>{item.insurer_name}</TableCell>
                                <TableCell align="right">{item.sample_count}건</TableCell>
                                <TableCell align="right">
                                  {item.is_sufficient_sample ? formatKrw(item.median_unit_premium_per_10m) : `집계 중 (${item.sample_count}건)`}
                                </TableCell>
                                <TableCell align="right">{formatKrw(item.median_coverage_amount_krw)}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </Box>
                    ))}
                  </Stack>
                </Paper>
              )}
            </>
          )}
        </Stack>
      )}

      {tab === 1 && (
        <Stack spacing={2.5}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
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
              <FormControl size="small" sx={{ minWidth: 140 }}>
                <InputLabel>상품 유형</InputLabel>
                <Select label="상품 유형" value={productCategory} onChange={(e) => setProductCategory(e.target.value)}>
                  <MenuItem value="ALL">전체 유형</MenuItem>
                  {(taxonomy?.product_categories || []).map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 140 }}>
                <InputLabel>심사 유형</InputLabel>
                <Select label="심사 유형" value={underwritingType} onChange={(e) => setUnderwritingType(e.target.value)}>
                  <MenuItem value="ALL">전체 심사</MenuItem>
                  {(taxonomy?.underwriting_types || []).map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>
          </Paper>

          {trendsLoading ? (
            <Box sx={{ py: 8, display: "grid", placeItems: "center" }}><CircularProgress /></Box>
          ) : trends?.schema_ready === false ? (
            <Paper variant="outlined" sx={{ p: 4, borderRadius: 3, textAlign: "center" }}>
              <Typography fontWeight={700}>아직 시장 통계 수집이 준비 중입니다.</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                데이터 수집이 시작되면 최근 설계 트렌드가 자동으로 표시됩니다.
              </Typography>
            </Paper>
          ) : (
            <>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, 1fr)", md: "repeat(4, 1fr)" }, gap: 1.5 }}>
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
                  <Typography variant="caption" color="text.secondary">전체 설계 표본 ({windowDays}일)</Typography>
                  <Typography variant="h6" fontWeight={800}>{(overview.snapshot_count ?? 0).toLocaleString("ko-KR")}건</Typography>
                </Paper>
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
                  <Typography variant="caption" color="text.secondary">선택 조건 표본</Typography>
                  <Typography variant="h6" fontWeight={800}>{(trends?.slice_snapshot_count ?? 0).toLocaleString("ko-KR")}건</Typography>
                </Paper>
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
                  <Typography variant="caption" color="text.secondary">집계 보험사 / 상품</Typography>
                  <Typography variant="h6" fontWeight={800}>{overview.insurer_count ?? 0}사 · {overview.product_count ?? 0}종</Typography>
                </Paper>
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
                  <Typography variant="caption" color="text.secondary">최근 반영 기준일</Typography>
                  <Typography variant="h6" fontWeight={800}>{overview.latest_quote_date || "-"}</Typography>
                </Paper>
              </Box>

              <Paper variant="outlined" sx={{ p: { xs: 1.5, md: 2.5 }, borderRadius: 3 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                  <Typography variant="subtitle1" fontWeight={800}>현장 설계 TOP 상품</Typography>
                  <Chip size="small" label={`표본 ${trends?.slice_snapshot_count ?? 0}건 기준`} />
                </Stack>
                {trends?.top_products?.length ? (
                  <Box sx={{ overflowX: "auto" }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>순위</TableCell>
                          <TableCell>보험사</TableCell>
                          <TableCell>상품명</TableCell>
                          <TableCell>조건</TableCell>
                          <TableCell align="right">설계 건수(비중)</TableCell>
                          <TableCell align="right">중앙값 월보험료</TableCell>
                          <TableCell align="right">사분위 범위(25~75%)</TableCell>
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
                            <TableCell align="right">{formatRange(row.p25_monthly_premium, row.p75_monthly_premium)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Box>
                ) : (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
                    선택한 조건에 해당하는 설계 표본이 아직 없습니다.
                  </Typography>
                )}
              </Paper>

              <Paper variant="outlined" sx={{ p: { xs: 1.5, md: 2.5 }, borderRadius: 3 }}>
                <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1.5 }}>
                  자주 함께 설계되는 핵심 특약 TOP
                </Typography>
                {trends?.top_riders?.length ? (
                  <Stack spacing={1.25}>
                    {trends.top_riders.map((rider) => (
                      <Box key={rider.standard_code} sx={{ p: 1.25, borderRadius: 2, border: "1px solid", borderColor: "divider" }}>
                        <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={1}>
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Typography fontWeight={750}>{rider.rider_label}</Typography>
                            <Chip size="small" label={`${rider.snapshot_count}건 · 채택률 ${rider.adoption_rate_pct}%`} color="primary" variant="outlined" />
                          </Stack>
                          <Typography variant="body2" color="text.secondary">
                            가입금액 중앙값 <b>{formatKrw(rider.median_coverage_amount_krw)}</b>
                            {rider.p25_coverage_amount_krw != null && rider.p75_coverage_amount_krw != null && (
                              <> ({formatRange(rider.p25_coverage_amount_krw, rider.p75_coverage_amount_krw)})</>
                            )}
                          </Typography>
                        </Stack>
                        <LinearProgress
                          variant="determinate"
                          value={Math.min(100, Number(rider.adoption_rate_pct) || 0)}
                          sx={{ mt: 1, height: 6, borderRadius: 999 }}
                        />
                      </Box>
                    ))}
                  </Stack>
                ) : (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
                    집계된 특약 데이터가 아직 없습니다.
                  </Typography>
                )}
              </Paper>
            </>
          )}
        </Stack>
      )}

      {tab === 2 && (
        <Stack spacing={2.5}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
              <FormControl size="small" sx={{ minWidth: 190 }}>
                <InputLabel>표준 특약</InputLabel>
                <Select label="표준 특약" value={riderCode} onChange={(e) => setRiderCode(e.target.value)}>
                  {(taxonomy?.standard_riders || []).map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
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
              <FormControl size="small" sx={{ minWidth: 120 }}>
                <InputLabel>연령대</InputLabel>
                <Select label="연령대" value={benchAgeBand} onChange={(e) => setBenchAgeBand(e.target.value)}>
                  <MenuItem value="ALL">전체 연령</MenuItem>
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
                <InputLabel>심사 유형</InputLabel>
                <Select label="심사 유형" value={benchUw} onChange={(e) => setBenchUw(e.target.value)}>
                  <MenuItem value="ALL">전체 심사</MenuItem>
                  {(taxonomy?.underwriting_types || []).map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 135 }}>
                <InputLabel>환급 유형</InputLabel>
                <Select label="환급 유형" value={benchRefund} onChange={(e) => setBenchRefund(e.target.value)}>
                  <MenuItem value="ALL">전체 환급</MenuItem>
                  {(taxonomy?.refund_types || []).map((item) => (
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
              <FormControl size="small" sx={{ minWidth: 150 }}>
                <InputLabel>조건 태그</InputLabel>
                <Select label="조건 태그" value={benchFeatureTag} onChange={(e) => setBenchFeatureTag(e.target.value)}>
                  <MenuItem value="ALL">전체 조건</MenuItem>
                  {(taxonomy?.feature_tags || []).map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>
          </Paper>

          {benchLoading ? (
            <Box sx={{ py: 8, display: "grid", placeItems: "center" }}><CircularProgress /></Box>
          ) : (
            <Paper variant="outlined" sx={{ p: { xs: 1.5, md: 2.5 }, borderRadius: 3 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1.5 }}>
                <Typography variant="subtitle1" fontWeight={800}>
                  {benchmarks?.rider_label || riderCode} · {benchmarks?.unit_basis_label || "가입금액 1,000만 원당 월보험료 분포"}
                </Typography>
                <Chip
                  size="small"
                  label={`최근 ${benchWindowDays}일 총 ${benchmarks?.total_samples ?? 0}건 · 최소 표본 기준 보험사당 ${benchmarks?.min_ranking_sample ?? 10}건`}
                />
              </Stack>

              {benchmarks?.insufficient_sample && (
                <Alert severity="warning" sx={{ mb: 2 }}>
                  비교 가능한 최소 표본(보험사별 {benchmarks?.min_ranking_sample ?? 10}건 이상, 2개사 이상)이 아직 부족하여 랭킹을 확정 표시하지 않습니다. 현재 누적 표본은 참고용으로만 확인해 주세요.
                </Alert>
              )}

              {benchmarks?.items?.length ? (
                <Box sx={{ overflowX: "auto" }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>보험사</TableCell>
                        <TableCell align="right">표본 수</TableCell>
                        <TableCell align="right">{benchmarks?.unit_basis === "PER_150K_DAY" ? "1일 15만 원 기준 중앙값" : "1천만 원당 중앙값"}</TableCell>
                        <TableCell align="right">사분위 범위(25~75%)</TableCell>
                        <TableCell align="right">평균적 가입금액(중앙값)</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {benchmarks.items.map((item) => (
                        <TableRow key={item.insurer_name}>
                          <TableCell>
                            <Stack direction="row" spacing={0.75} alignItems="center">
                              <Typography fontWeight={700} variant="body2">{item.insurer_name}</Typography>
                              {!item.is_sufficient_sample && (
                                <Chip size="small" label="표본 부족" color="warning" variant="outlined" />
                              )}
                            </Stack>
                          </TableCell>
                          <TableCell align="right">{item.sample_count}건</TableCell>
                          <TableCell align="right">
                            <b>{item.is_sufficient_sample ? formatKrw(item.median_unit_premium_per_10m) : "집계 대기"}</b>
                          </TableCell>
                          <TableCell align="right">
                            {item.is_sufficient_sample
                              ? formatRange(item.p25_unit_premium_per_10m, item.p75_unit_premium_per_10m)
                              : "-"}
                          </TableCell>
                          <TableCell align="right">{formatKrw(item.median_coverage_amount_krw)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
              ) : (
                <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: "center" }}>
                  특약별 보험료가 표기된 제안서 표본이 아직 없습니다.
                </Typography>
              )}
            </Paper>
          )}
        </Stack>
      )}
    </Container>
  );
}
