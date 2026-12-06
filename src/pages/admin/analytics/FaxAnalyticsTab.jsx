/* eslint-disable react/prop-types */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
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
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";

import {
  DonutChart,
  HorizontalBarList,
  KpiStatCard,
  TimeSeriesChart,
} from "./AnalyticsCharts";

export default function FaxAnalyticsTab({ data, loading, granularity = "day" }) {
  const [chartMode, setChartMode] = useState("status");

  const chartConfig = useMemo(() => {
    if (chartMode === "source") {
      return {
        series: [
          { key: "claim_count", label: "청구 서류 팩스", color: "#2563EB", type: "bar" },
          { key: "consent_count", label: "가입설계동의서 팩스", color: "#0EA5E9", type: "line" },
        ],
        formatter: (v) => `${Number(v || 0).toLocaleString()}건`,
      };
    }
    if (chartMode === "volume") {
      return {
        series: [
          { key: "total_pages", label: "발송 페이지", color: "#03C75A", type: "bar" },
          { key: "fax_kkomak", label: "팩스 꼬막", color: "#6B38FB", type: "line" },
        ],
        formatter: (v, key) =>
          key === "fax_kkomak"
            ? `${Number(v || 0).toLocaleString()}꼬막`
            : `${Number(v || 0).toLocaleString()}쪽`,
      };
    }
    return {
      series: [
        { key: "total_count", label: "전체 발송", color: "#3B82F6", type: "bar" },
        { key: "success_count", label: "성공", color: "#03C75A", type: "line" },
        { key: "failed_count", label: "실패·미상", color: "#F04452", type: "line" },
      ],
      formatter: (v) => `${Number(v || 0).toLocaleString()}건`,
    };
  }, [chartMode]);

  if (loading && !data) {
    return (
      <Box sx={{ py: 8, display: "grid", placeItems: "center" }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!data) return null;

  const totals = data.totals || {};
  const totalCount = Number(totals.total_count || 0);
  const claimCount = Number(totals.claim_count || 0);
  const consentCount = Number(totals.consent_count || 0);
  const claimShare = totalCount > 0 ? Math.round((claimCount / totalCount) * 1000) / 10 : 0;
  const consentShare = totalCount > 0 ? Math.round((consentCount / totalCount) * 1000) / 10 : 0;

  return (
    <Stack spacing={2.5}>
      {data.fallback_mode && (
        <Alert severity="info" sx={{ borderRadius: 2.5 }}>
          전용 팩스 통계 API가 연결되지 않아, 최근 청구 서류·고객등록 이력과 꼬막 원장 집계를 조합한 호환 모드로 표시 중입니다.
        </Alert>
      )}

      {/* Top 6 KPI Cards */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(3, 1fr)", lg: "repeat(6, 1fr)" },
          gap: 1.5,
        }}
      >
        <KpiStatCard
          title="기간 팩스 발송"
          value={`${totalCount.toLocaleString()}건`}
          subtext={`진행 중 ${(totals.pending_count || 0).toLocaleString()}건 · 총 ${(totals.total_pages || 0).toLocaleString()}쪽`}
          accentColor="#2563EB"
        />
        <KpiStatCard
          title="발송 성공률"
          value={`${totals.success_rate_pct ?? 0}%`}
          subtext={`성공 ${(totals.success_count || 0).toLocaleString()}건`}
          accentColor="#03C75A"
        />
        <KpiStatCard
          title="실패 · 결과 미상"
          value={`${(totals.issue_count || 0).toLocaleString()}건`}
          subtext={`실패 ${(totals.failed_count || 0).toLocaleString()} · 미상 ${(totals.unknown_count || 0).toLocaleString()}`}
          accentColor="#F04452"
        />
        <KpiStatCard
          title="청구 서류 팩스"
          value={`${claimCount.toLocaleString()}건`}
          subtext={`전체 대비 ${claimShare}%`}
          accentColor="#0F172A"
        />
        <KpiStatCard
          title="가입설계동의서 팩스"
          value={`${consentCount.toLocaleString()}건`}
          subtext={`전체 대비 ${consentShare}%`}
          accentColor="#0EA5E9"
        />
        <KpiStatCard
          title="팩스 꼬막 · 환불 검토"
          value={`${(totals.fax_kkomak || 0).toLocaleString()}개`}
          subtext={`환불 검토 필요 ${(totals.review_required_count || 0).toLocaleString()}건`}
          accentColor="#6B38FB"
        />
      </Box>

      {/* Timeseries */}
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
              {granularity === "month" ? "월간" : granularity === "week" ? "주간" : "일간"} 팩스 발송 추이
            </Typography>
            <Typography variant="caption" color="text.secondary">
              청구 서류 팩스와 가입설계동의서 팩스의 성공·실패 추이 및 발송량을 비교합니다.
            </Typography>
          </Box>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={chartMode}
            onChange={(_e, val) => {
              if (val) setChartMode(val);
            }}
          >
            <ToggleButton value="status">성공 · 실패</ToggleButton>
            <ToggleButton value="source">청구 · 동의서</ToggleButton>
            <ToggleButton value="volume">페이지 · 꼬막</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
        <TimeSeriesChart
          data={data.timeseries || []}
          series={chartConfig.series}
          valueFormatter={chartConfig.formatter}
          emptyText="선택한 기간에 집계된 팩스 발송 추이가 없습니다."
        />
      </Paper>

      {/* Donut & By Source */}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" }, gap: 2 }}>
        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 800 }}>
                발송 상태 분포
              </Typography>
              <Typography variant="caption" color="text.secondary">
                성공·실패·결과 미상·진행 중 비중을 확인합니다.
              </Typography>
            </Box>
            <Button
              size="small"
              variant="outlined"
              component={Link}
              to="/admin/fax-history"
            >
              팩스 발송 모니터링 →
            </Button>
          </Stack>
          <DonutChart
            centerValue={`${totals.success_rate_pct ?? 0}%`}
            centerLabel="발송 성공률"
            segments={[
              { label: "발송 성공", value: totals.success_count || 0, color: "#03C75A" },
              { label: "발송 실패", value: totals.failed_count || 0, color: "#F04452" },
              { label: "결과 미상", value: totals.unknown_count || 0, color: "#F59E0B" },
              { label: "대기 · 전송 중", value: totals.pending_count || 0, color: "#3B82F6" },
            ]}
          />
        </Paper>

        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.5 }}>
            유형별 팩스 발송 비중
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>
            청구 서류 팩스와 고객등록 가입설계동의서 팩스 비율입니다.
          </Typography>
          <HorizontalBarList
            items={data.by_source || []}
            color="#0EA5E9"
            unit="건"
            emptyText="집계된 유형별 발송 데이터가 없습니다."
          />
        </Paper>
      </Box>

      {/* By Insurer & Top Error Codes */}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" }, gap: 2 }}>
        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, mb: 1.5 }}>
            보험사별 팩스 발송 TOP 15
          </Typography>
          <HorizontalBarList
            items={data.by_insurer || []}
            color="#2563EB"
            unit="건"
            emptyText="보험사별 발송 데이터가 없습니다."
          />
        </Paper>

        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, mb: 1.5 }}>
            주요 실패 · 오류 사유 TOP 10
          </Typography>
          <HorizontalBarList
            items={data.by_error_code || []}
            color="#F04452"
            unit="건"
            emptyText="선택한 기간에 발생한 팩스 오류가 없습니다."
          />
        </Paper>
      </Box>

      {/* Top Senders */}
      <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
        <Typography variant="h6" sx={{ fontWeight: 800, mb: 1.5 }}>
          팩스 발송 상위 설계사 TOP 20
        </Typography>
        <TableContainer sx={{ maxHeight: 420 }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell>#</TableCell>
                <TableCell>설계사</TableCell>
                <TableCell align="right">전체 발송</TableCell>
                <TableCell align="right">청구 / 동의서</TableCell>
                <TableCell align="right">성공 / 실패·미상</TableCell>
                <TableCell align="right">발송 페이지</TableCell>
                <TableCell align="right">팩스 꼬막</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(data.top_senders || []).map((row, idx) => (
                <TableRow key={row.user_id || idx} hover>
                  <TableCell sx={{ fontWeight: 750 }}>{idx + 1}</TableCell>
                  <TableCell>
                    {row.user_id ? (
                      <Link
                        to={`/admin/users?userId=${row.user_id}`}
                        style={{ fontWeight: 750, textDecoration: "none", color: "inherit" }}
                      >
                        {row.name || `회원 #${row.user_id}`}
                      </Link>
                    ) : (
                      row.name || "-"
                    )}
                    {row.email && (
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                        {row.email}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 800 }}>
                    {(row.total_count || 0).toLocaleString()}건
                  </TableCell>
                  <TableCell align="right">
                    {(row.claim_count || 0).toLocaleString()} / {(row.consent_count || 0).toLocaleString()}
                  </TableCell>
                  <TableCell align="right">
                    <Chip
                      size="small"
                      color={row.issue_count > 0 ? "warning" : "success"}
                      variant="outlined"
                      label={`${row.success_count || 0} / ${row.issue_count || 0}`}
                    />
                  </TableCell>
                  <TableCell align="right">{(row.total_pages || 0).toLocaleString()}쪽</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 750, color: "#6B38FB" }}>
                    {(row.fax_kkomak || 0).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
              {!(data.top_senders || []).length && (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 4, color: "text.secondary" }}>
                    선택한 기간에 팩스 발송 이력이 없습니다.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Stack>
  );
}
