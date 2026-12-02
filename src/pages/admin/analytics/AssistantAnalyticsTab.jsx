/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import RestartAltRoundedIcon from "@mui/icons-material/RestartAltRounded";
import { Link } from "react-router-dom";

import {
  HorizontalBarList,
  KpiStatCard,
  TimeSeriesChart,
} from "./AnalyticsCharts";

function formatUsd(val, digits = 2) {
  const num = Number(val || 0);
  if (num > 0 && num < 0.01) return `$${num.toFixed(4)}`;
  return `$${num.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

function formatKrw(val) {
  return `${Math.round(Number(val || 0)).toLocaleString()}원`;
}

function formatCompactTokens(val) {
  const num = Number(val || 0);
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 10_000) return `${Math.round(num / 1_000).toLocaleString()}K`;
  return num.toLocaleString();
}

function formatDateTimeKo(isoStr) {
  if (!isoStr) return "-";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("ko-KR", { hour12: false });
}

function ScopeBadge({ scope, count }) {
  if (scope === "BOTH") {
    return <Chip size="small" color="secondary" label={`개인+단체 중복 (${count || 2})`} sx={{ fontWeight: 700 }} />;
  }
  if (scope === "GROUP") {
    return <Chip size="small" color="info" variant="outlined" label="단체" />;
  }
  return <Chip size="small" variant="outlined" label="개인" />;
}

export default function AssistantAnalyticsTab({ data, loading, granularity = "day" }) {
  const [chartMode, setChartMode] = useState("usage");

  const [simUsers, setSimUsers] = useState(50);
  const [simTurnsPerUser, setSimTurnsPerUser] = useState(30);
  const [simAvgInput, setSimAvgInput] = useState(2800);
  const [simAvgCached, setSimAvgCached] = useState(1200);
  const [simAvgOutput, setSimAvgOutput] = useState(750);
  const [simFxRate, setSimFxRate] = useState(1400);
  const [simInputRate, setSimInputRate] = useState(0.10);
  const [simCachedRate, setSimCachedRate] = useState(0.01);
  const [simOutputRate, setSimOutputRate] = useState(0.50);

  const resetSimulatorToObserved = useCallback((source) => {
    if (!source?.schema_ready) return;
    const totalPop = Number(source.adoption?.total_unique_persons || 0);
    const periodUsers = Number(source.totals?.period_users || 0);
    const defaultUsers = periodUsers > 0 ? periodUsers : Math.max(10, Math.round(totalPop * 0.25));
    const assumptions = source.forecast?.assumptions || {};
    const pricing = source.pricing || {};
    const rates = pricing.per_1m_tokens || {};

    setSimUsers(defaultUsers);
    setSimTurnsPerUser(Number(assumptions.monthly_turns_per_user || 30));
    setSimAvgInput(Number(assumptions.avg_input_tokens_per_turn || 2800));
    setSimAvgCached(Number(assumptions.avg_cached_tokens_per_turn || 1200));
    setSimAvgOutput(Number(assumptions.avg_output_tokens_per_turn || 750));
    setSimFxRate(Math.round(Number(pricing.usd_krw_rate || 1400)));
    setSimInputRate(Number(rates.input ?? 0.10));
    setSimCachedRate(Number(rates.cached_input ?? 0.01));
    setSimOutputRate(Number(rates.output ?? 0.50));
  }, []);

  useEffect(() => {
    resetSimulatorToObserved(data);
  }, [data, resetSimulatorToObserved]);

  const chartConfig = useMemo(() => {
    if (chartMode === "tokens") {
      return {
        series: [
          { key: "input_tokens", label: "입력 토큰", color: "#3B82F6", type: "bar" },
          { key: "output_tokens", label: "출력 토큰", color: "#7C3AED", type: "line" },
          { key: "cached_tokens", label: "캐시 토큰", color: "#03C75A", type: "line" },
        ],
        formatter: (v) => `${Number(v || 0).toLocaleString()} tok`,
      };
    }
    if (chartMode === "cost") {
      return {
        series: [
          { key: "estimated_cost_krw", label: "추정 API 비용(원)", color: "#F59E0B", type: "bar" },
        ],
        formatter: (v) => formatKrw(v),
      };
    }
    return {
      series: [
        { key: "turns", label: "질문·답변(턴)", color: "#7C3AED", type: "bar" },
        { key: "active_users", label: "이용 설계사", color: "#03C75A", type: "line" },
      ],
      formatter: (v, key) => `${Number(v || 0).toLocaleString()}${key === "active_users" ? "명" : "회"}`,
    };
  }, [chartMode]);

  const simResult = useMemo(() => {
    const users = Math.max(0, Number(simUsers) || 0);
    const turnsPerUser = Math.max(0, Number(simTurnsPerUser) || 0);
    const avgIn = Math.max(0, Number(simAvgInput) || 0);
    const avgCached = Math.max(0, Math.min(avgIn, Number(simAvgCached) || 0));
    const uncachedIn = avgIn - avgCached;
    const avgOut = Math.max(0, Number(simAvgOutput) || 0);
    const fx = Math.max(1, Number(simFxRate) || 1400);
    const rIn = Math.max(0, Number(simInputRate) || 0);
    const rCached = Math.max(0, Number(simCachedRate) || 0);
    const rOut = Math.max(0, Number(simOutputRate) || 0);

    const costPerTurnUsd =
      (uncachedIn / 1_000_000) * rIn +
      (avgCached / 1_000_000) * rCached +
      (avgOut / 1_000_000) * rOut;
    const monthlyTurns = Math.round(users * turnsPerUser);
    const monthlyTokens = monthlyTurns * (avgIn + avgOut);
    const monthlyUsd = monthlyTurns * costPerTurnUsd;
    const dailyUsd = monthlyUsd / 30;
    const annualUsd = monthlyUsd * (365 / 30);
    const perUserMonthlyUsd = turnsPerUser * costPerTurnUsd;

    return {
      costPerTurnUsd,
      costPerTurnKrw: costPerTurnUsd * fx,
      perUserMonthlyUsd,
      perUserMonthlyKrw: perUserMonthlyUsd * fx,
      dailyUsd,
      dailyKrw: dailyUsd * fx,
      monthlyUsd,
      monthlyKrw: monthlyUsd * fx,
      annualUsd,
      annualKrw: annualUsd * fx,
      monthlyTurns,
      monthlyTokens,
    };
  }, [
    simUsers,
    simTurnsPerUser,
    simAvgInput,
    simAvgCached,
    simAvgOutput,
    simFxRate,
    simInputRate,
    simCachedRate,
    simOutputRate,
  ]);

  if (loading && !data) {
    return (
      <Box sx={{ py: 8, display: "grid", placeItems: "center" }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!data) return null;

  if (data.schema_ready === false) {
    return (
      <Alert severity="warning" sx={{ borderRadius: 2.5 }}>
        보조개 AI 대화 테이블(<code>118_assistant_chatbot.sql</code> / <code>119_assistant_analytics.sql</code>)이 아직 적용되지 않았습니다.
      </Alert>
    );
  }

  const totals = data.totals || {};
  const adoption = data.adoption || {};
  const forecast = data.forecast || {};
  const pricing = data.pricing || {};
  const rates = pricing.per_1m_tokens || {};
  const totalPersons = Number(adoption.total_unique_persons || 0);

  return (
    <Stack spacing={2.5}>
      {/* Pricing & FX Reference Strip */}
      <Paper variant="outlined" sx={{ p: 1.75, px: 2.25, borderRadius: 2.5, bgcolor: "#F8FAFC" }}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "flex-start", md: "center" }}
          gap={1}
        >
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <Chip size="small" color="secondary" label="보조개 AI 비용 산정 기준" sx={{ fontWeight: 750 }} />
            <Typography variant="caption" color="text.secondary">
              입력 {formatUsd(rates.input ?? 0.1, 2)} · 캐시 입력 {formatUsd(rates.cached_input ?? 0.01, 2)} · 출력{" "}
              {formatUsd(rates.output ?? 0.5, 2)} / 1M 토큰
            </Typography>
            <Typography variant="caption" color="text.secondary">
              · 환율 {Number(pricing.usd_krw_rate || 1400).toLocaleString()}원/USD ({pricing.fx_source || "기본 추정 환율"})
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary">
            카톡 AI 문구 생성 {Number(totals.kakao_ai_calls || 0).toLocaleString()}회 ({formatCompactTokens(totals.kakao_ai_tokens)} tok ·{" "}
            {formatKrw(totals.kakao_ai_cost_krw)}) · 총합 {formatKrw(totals.combined_cost_krw)}
          </Typography>
        </Stack>
      </Paper>

      {forecast.basis === "benchmark" && (
        <Alert severity="info" sx={{ borderRadius: 2.5 }}>
          선택한 기간에 누적된 보조개 AI 질문 이력이 아직 없어, 월간 예상 비용과 시나리오는 표준 벤치마크(질문당 입력 2,800 · 캐시 1,200 · 출력 750 토큰, 인당 월 30회) 기준으로 표시됩니다. 실제 대화가 쌓이면 실측값으로 자동 전환됩니다.
        </Alert>
      )}

      {/* Top 5 KPI Cards */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(5, 1fr)" },
          gap: 1.5,
        }}
      >
        <KpiStatCard
          title="기간 AI 이용 설계사"
          value={`${(totals.period_users || 0).toLocaleString()}명`}
          delta={totals.period_users_delta}
          badge={`전체 대비 ${adoption.adoption_rate_pct || 0}%`}
          subtext={`활성 설계사 대비 ${adoption.active_adoption_rate_pct || 0}% · 재이용률 ${adoption.repeat_rate_pct || 0}% (누적 ${adoption.lifetime_users || 0}명)`}
          accentColor="#7C3AED"
        />
        <KpiStatCard
          title="질문 · 답변 (턴)"
          value={`${(totals.turns || 0).toLocaleString()}회`}
          delta={totals.turns_delta}
          badge={`대화방 ${(totals.conversations || 0).toLocaleString()}개`}
          subtext={`인당 평균 ${totals.avg_turns_per_user || 0}회 · 내부검색 ${totals.tool_assisted_turns || 0}회 · API 라운드 ${totals.api_rounds || 0}회`}
          accentColor="#03C75A"
        />
        <KpiStatCard
          title="토큰 사용량 & 캐시율"
          value={formatCompactTokens(totals.total_tokens)}
          delta={totals.total_tokens_delta}
          badge={`캐시 ${totals.cache_hit_rate_pct || 0}%`}
          subtext={`질문당 평균 ${(totals.avg_tokens_per_turn || 0).toLocaleString()} tok (입력 ${formatCompactTokens(totals.input_tokens)} · 출력 ${formatCompactTokens(totals.output_tokens)})`}
          accentColor="#2563EB"
        />
        <KpiStatCard
          title="기간 추정 API 비용"
          value={formatKrw(totals.estimated_cost_krw)}
          delta={totals.estimated_cost_delta}
          badge={formatUsd(totals.estimated_cost_usd)}
          subtext={`질문 1회당 ${Number(forecast.cost_per_turn_krw || 0).toFixed(2)}원 · 가동 ${data.period?.effective_days || 1}일 기준`}
          accentColor="#F59E0B"
        />
        <KpiStatCard
          title="월간(30일) 예상 비용"
          value={formatKrw(forecast.monthly_runrate_krw)}
          badge={forecast.basis === "observed" ? "실측 추세" : "벤치마크"}
          subtext={`최근 7일 추세 ${formatKrw(forecast.recent_7d_monthly_krw)} · 피크 상한 ${formatKrw(forecast.peak_monthly_krw)} · 연 ${formatKrw(forecast.annual_runrate_krw)}`}
          accentColor="#EC4899"
        />
      </Box>

      {/* Timeseries Chart */}
      <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "flex-start", md: "center" }}
          gap={1.5}
          sx={{ mb: 2 }}
        >
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>
              {granularity === "month" ? "월간" : granularity === "week" ? "주간" : "일간"} 보조개 AI 이용 · 토큰 · 비용 추이
            </Typography>
            <Typography variant="caption" color="text.secondary">
              기간 내 질문 수, 고유 이용 설계사, 토큰 소진 및 일자별 추정 API 비용(원) 변화를 추적합니다.
            </Typography>
          </Box>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={chartMode}
            onChange={(_e, v) => {
              if (v) setChartMode(v);
            }}
          >
            <ToggleButton value="usage">이용 추이</ToggleButton>
            <ToggleButton value="tokens">토큰 추이</ToggleButton>
            <ToggleButton value="cost">추정 비용(원)</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
        <TimeSeriesChart
          data={data.timeseries || []}
          series={chartConfig.series}
          valueFormatter={chartConfig.formatter}
        />
      </Paper>

      {/* Cost Forecast Scenarios & Interactive Simulator */}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "1fr 1.15fr" }, gap: 2 }}>
        {/* Left: Observed Run-rate & Adoption Scenarios */}
        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.5 }}>
            현재 추세 기반 비용 예측 & 이용률 시나리오
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>
            전체 고유 설계사 {totalPersons.toLocaleString()}명 기준 · 1인당 월 {forecast.assumptions?.monthly_turns_per_user || 30}회 질문 가정
          </Typography>

          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1, mb: 2 }}>
            <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: "#F8FAFC" }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                선택 기간 추세 (월)
              </Typography>
              <Typography variant="subtitle1" sx={{ fontWeight: 850, color: "#0F172A" }}>
                {formatKrw(forecast.monthly_runrate_krw)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {formatUsd(forecast.monthly_runrate_usd)}
              </Typography>
            </Paper>
            <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: "#F8FAFC" }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                최근 7일 추세 (월)
              </Typography>
              <Typography variant="subtitle1" sx={{ fontWeight: 850, color: "#7C3AED" }}>
                {formatKrw(forecast.recent_7d_monthly_krw)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {formatUsd(forecast.recent_7d_monthly_usd)}
              </Typography>
            </Paper>
            <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: "#FFFBEB" }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                피크일 지속 상한 (월)
              </Typography>
              <Typography variant="subtitle1" sx={{ fontWeight: 850, color: "#D97706" }}>
                {formatKrw(forecast.peak_monthly_krw)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {formatUsd(forecast.peak_monthly_usd)}
              </Typography>
            </Paper>
          </Box>

          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>이용률 시나리오</TableCell>
                  <TableCell align="right">예상 이용자</TableCell>
                  <TableCell align="right">월 예상 질문</TableCell>
                  <TableCell align="right">월 예상 비용</TableCell>
                  <TableCell align="right">연간 환산</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(forecast.adoption_scenarios || []).map((sc) => (
                  <TableRow key={sc.adoption_pct} hover>
                    <TableCell sx={{ fontWeight: 750 }}>전체 {sc.adoption_pct}%</TableCell>
                    <TableCell align="right">{sc.estimated_users.toLocaleString()}명</TableCell>
                    <TableCell align="right">{sc.estimated_monthly_turns.toLocaleString()}회</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 800, color: "#7C3AED" }}>
                      {formatKrw(sc.estimated_monthly_cost_krw)}
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                        {formatUsd(sc.estimated_monthly_cost_usd)}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">{formatKrw(sc.estimated_annual_cost_krw)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>

        {/* Right: Interactive Cost Simulator */}
        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} sx={{ mb: 1.5 }}>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 800 }}>
                API 비용 예측 시뮬레이터
              </Typography>
              <Typography variant="caption" color="text.secondary">
                이용자 수, 월 질문 수, 토큰 단가·환율을 조정해 월간·연간 비용을 즉시 추산합니다.
              </Typography>
            </Box>
            <Button
              size="small"
              variant="outlined"
              startIcon={<RestartAltRoundedIcon />}
              onClick={() => resetSimulatorToObserved(data)}
            >
              실측값 초기화
            </Button>
          </Stack>

          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
            {[10, 30, 50, 100].map((pct) => {
              const targetUsers = totalPersons > 0 ? Math.max(1, Math.round((totalPersons * pct) / 100)) : pct * 5;
              return (
                <Chip
                  key={pct}
                  size="small"
                  clickable
                  variant={simUsers === targetUsers ? "filled" : "outlined"}
                  color={simUsers === targetUsers ? "secondary" : "default"}
                  label={`전체 ${pct}% (${targetUsers.toLocaleString()}명)`}
                  onClick={() => setSimUsers(targetUsers)}
                  sx={{ fontWeight: 700 }}
                />
              );
            })}
          </Stack>

          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" }, gap: 1.25, mb: 2 }}>
            <TextField
              size="small"
              type="number"
              label="예상 월 이용자 수 (명)"
              value={simUsers}
              onChange={(e) => setSimUsers(Number(e.target.value))}
              inputProps={{ min: 0 }}
            />
            <TextField
              size="small"
              type="number"
              label="1인당 월 질문 수 (회)"
              value={simTurnsPerUser}
              onChange={(e) => setSimTurnsPerUser(Number(e.target.value))}
              inputProps={{ min: 0, step: 1 }}
            />
            <TextField
              size="small"
              type="number"
              label="적용 환율 (원/USD)"
              value={simFxRate}
              onChange={(e) => setSimFxRate(Number(e.target.value))}
              inputProps={{ min: 1 }}
            />
            <TextField
              size="small"
              type="number"
              label="질문당 평균 입력 토큰"
              value={simAvgInput}
              onChange={(e) => setSimAvgInput(Number(e.target.value))}
              inputProps={{ min: 0, step: 100 }}
            />
            <TextField
              size="small"
              type="number"
              label="질문당 평균 캐시 토큰"
              value={simAvgCached}
              onChange={(e) => setSimAvgCached(Number(e.target.value))}
              inputProps={{ min: 0, step: 100 }}
            />
            <TextField
              size="small"
              type="number"
              label="질문당 평균 출력 토큰"
              value={simAvgOutput}
              onChange={(e) => setSimAvgOutput(Number(e.target.value))}
              inputProps={{ min: 0, step: 50 }}
            />
            <TextField
              size="small"
              type="number"
              label="입력 단가 ($/1M)"
              value={simInputRate}
              onChange={(e) => setSimInputRate(Number(e.target.value))}
              inputProps={{ min: 0, step: 0.01 }}
            />
            <TextField
              size="small"
              type="number"
              label="캐시 단가 ($/1M)"
              value={simCachedRate}
              onChange={(e) => setSimCachedRate(Number(e.target.value))}
              inputProps={{ min: 0, step: 0.005 }}
            />
            <TextField
              size="small"
              type="number"
              label="출력 단가 ($/1M)"
              value={simOutputRate}
              onChange={(e) => setSimOutputRate(Number(e.target.value))}
              inputProps={{ min: 0, step: 0.05 }}
            />
          </Box>

          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(4, 1fr)" }, gap: 1.25 }}>
            <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: "#F5F3FF", borderColor: "#C4B5FD" }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                예상 월 비용
              </Typography>
              <Typography variant="h6" sx={{ fontWeight: 900, color: "#6D28D9" }}>
                {formatKrw(simResult.monthlyKrw)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {formatUsd(simResult.monthlyUsd)} · {simResult.monthlyTurns.toLocaleString()}회
              </Typography>
            </Paper>
            <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: "#F8FAFC" }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                예상 일 비용
              </Typography>
              <Typography variant="h6" sx={{ fontWeight: 850 }}>
                {formatKrw(simResult.dailyKrw)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {formatUsd(simResult.dailyUsd)}
              </Typography>
            </Paper>
            <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: "#F8FAFC" }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                1인당 월 원가
              </Typography>
              <Typography variant="h6" sx={{ fontWeight: 850 }}>
                {formatKrw(simResult.perUserMonthlyKrw)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                질문당 {simResult.costPerTurnKrw.toFixed(2)}원
              </Typography>
            </Paper>
            <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: "#F8FAFC" }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                예상 연간 비용
              </Typography>
              <Typography variant="h6" sx={{ fontWeight: 850 }}>
                {formatKrw(simResult.annualKrw)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {formatCompactTokens(simResult.monthlyTokens)} tok/월
              </Typography>
            </Paper>
          </Box>
        </Paper>
      </Box>

      {/* Tool Breakdown & Usage Distribution */}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" }, gap: 2 }}>
        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.5 }}>
            내부 검색 도구 · 질의 유형 분포
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
            설계사가 보조개 AI에서 CRM·제안서·계약·약관·보험사 검색 도구를 얼마나 호출하는지 확인합니다.
          </Typography>
          <HorizontalBarList
            items={(data.tool_breakdown || []).map((t) => ({
              label: t.label,
              sessions: t.calls,
              extra: t.unique_users > 0 ? `${t.unique_users}명 이용` : undefined,
            }))}
            color="#7C3AED"
            unit="회"
            emptyText="선택한 기간에 호출된 도구가 없습니다."
          />
        </Paper>

        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.5 }}>
            전체 설계사 누적 AI 이용 분포
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
            가입 설계사 전체({totalPersons.toLocaleString()}명)의 누적 AI 질문 횟수 분포입니다.
          </Typography>
          <HorizontalBarList
            items={(data.usage_distribution || []).map((d) => ({
              label: d.label,
              sessions: d.count,
            }))}
            color="#03C75A"
            unit="명"
          />
        </Paper>
      </Box>

      {/* Top Users & Top Companies */}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "1.35fr 1fr" }, gap: 2 }}>
        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.5 }}>
            보조개 AI 최다 이용 설계사 TOP 30 (개인+단체 통합)
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
            일 한도(100회/일) 근접 사용자(일 최대 80회 이상)는 한도 배지로 표시됩니다.
          </Typography>
          <TableContainer sx={{ maxHeight: 460 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>#</TableCell>
                  <TableCell>이름</TableCell>
                  <TableCell>계정</TableCell>
                  <TableCell>통합 회사</TableCell>
                  <TableCell align="right">질문 / 대화방</TableCell>
                  <TableCell align="right">토큰</TableCell>
                  <TableCell align="right">추정 비용</TableCell>
                  <TableCell align="right">최근 이용</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(data.top_users || []).map((u, idx) => (
                  <TableRow key={u.person_key} hover>
                    <TableCell sx={{ fontWeight: 750 }}>{idx + 1}</TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.75} alignItems="center">
                        <Link
                          to={`/admin/users?userId=${u.primary_user_id}`}
                          style={{ fontWeight: 750, textDecoration: "none", color: "inherit" }}
                        >
                          {u.name || u.nickname || `#${u.primary_user_id}`}
                        </Link>
                        {u.max_daily_turns >= 80 && (
                          <Chip
                            size="small"
                            color="warning"
                            label={`일최대 ${u.max_daily_turns}`}
                            sx={{ height: 18, fontSize: 10, fontWeight: 750 }}
                          />
                        )}
                      </Stack>
                    </TableCell>
                    <TableCell><ScopeBadge scope={u.account_scope} count={u.account_count} /></TableCell>
                    <TableCell>{u.canonical_company}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 750 }}>
                      {u.turns.toLocaleString()}회 / {u.conversations.toLocaleString()}방
                    </TableCell>
                    <TableCell align="right">{formatCompactTokens(u.total_tokens)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 800, color: "#7C3AED" }}>
                      {formatKrw(u.estimated_cost_krw)}
                    </TableCell>
                    <TableCell align="right" sx={{ fontSize: 12, color: "text.secondary", whiteSpace: "nowrap" }}>
                      {formatDateTimeKo(u.last_used_at)}
                    </TableCell>
                  </TableRow>
                ))}
                {!(data.top_users || []).length && (
                  <TableRow>
                    <TableCell colSpan={8} align="center" sx={{ py: 4, color: "text.secondary" }}>
                      선택한 기간에 보조개 AI 이용 이력이 없습니다.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>

        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.5 }}>
            회사별 보조개 AI 이용 현황
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
            소속별 AI 이용 인원, 전체 인원 대비 이용률, 질문 수 및 추정 비용입니다.
          </Typography>
          <TableContainer sx={{ maxHeight: 460 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>통합 회사</TableCell>
                  <TableCell align="right">이용 / 전체</TableCell>
                  <TableCell align="right">질문 수</TableCell>
                  <TableCell align="right">토큰</TableCell>
                  <TableCell align="right">추정 비용</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(data.top_companies || []).map((c) => (
                  <TableRow key={c.canonical_company} hover>
                    <TableCell sx={{ fontWeight: 750 }}>{c.canonical_company}</TableCell>
                    <TableCell align="right">
                      <Chip
                        size="small"
                        color={c.adoption_rate_pct >= 30 ? "success" : c.adoption_rate_pct >= 10 ? "secondary" : "default"}
                        variant="outlined"
                        label={`${c.ai_users}/${c.total_persons}명 (${c.adoption_rate_pct}%)`}
                        sx={{ fontWeight: 700 }}
                      />
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 750 }}>
                      {c.turns.toLocaleString()}회
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                        비중 {c.share_pct}%
                      </Typography>
                    </TableCell>
                    <TableCell align="right">{formatCompactTokens(c.total_tokens)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 800, color: "#7C3AED" }}>
                      {formatKrw(c.estimated_cost_krw)}
                    </TableCell>
                  </TableRow>
                ))}
                {!(data.top_companies || []).length && (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ py: 4, color: "text.secondary" }}>
                      선택한 기간에 회사별 AI 이용 이력이 없습니다.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </Box>
    </Stack>
  );
}
