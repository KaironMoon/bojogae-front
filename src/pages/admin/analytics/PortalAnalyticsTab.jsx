/* eslint-disable react/prop-types */
import { useMemo, useState } from "react";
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
import { Link } from "react-router-dom";

import {
  DonutChart,
  FunnelChart,
  HorizontalBarList,
  KpiStatCard,
  TimeSeriesChart,
} from "./AnalyticsCharts";
import {
  buildPortalChartConfig,
  formatPortalDuration,
  summarizePortalPending,
} from "./portal-analytics-utils";

function formatDateTimeKo(isoStr) {
  if (!isoStr) return "-";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return "-";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}.${map.month}.${map.day} ${map.hour}:${map.minute}`;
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

export default function PortalAnalyticsTab({ data, loading, granularity = "day" }) {
  const [chartMode, setChartMode] = useState("overview");

  const chartConfig = useMemo(() => buildPortalChartConfig(chartMode), [chartMode]);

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
        고객 포털 테이블(<code>160_customer_portal.sql</code>)이 아직 적용되지 않았습니다.
      </Alert>
    );
  }

  const totals = data.totals || {};
  const adoption = data.adoption || {};
  const breakdowns = data.status_breakdowns || {};
  const chatRoles = breakdowns.chat_roles || {};
  const pending = summarizePortalPending(breakdowns.pending);
  const totalPersons = Number(adoption.total_unique_persons || 0);
  const actionBundleCount =
    Number(totals.period_consents || 0)
    + Number(totals.period_claims || 0)
    + Number(totals.period_pension_intakes || 0);

  return (
    <Stack spacing={2.5}>
      {/* Cumulative Adoption Strip */}
      <Paper
        variant="outlined"
        sx={{
          p: 1.75,
          px: 2.25,
          borderRadius: 2.5,
          bgcolor: "#F0FDFA",
          borderColor: "#99F6E4",
        }}
      >
        <Stack
          direction={{ xs: "column", md: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "flex-start", md: "center" }}
          gap={1}
        >
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <Chip
              size="small"
              label="고객 포털 누적 현황"
              sx={{ fontWeight: 800, bgcolor: "#0D9488", color: "#FFFFFF" }}
            />
            <Typography variant="caption" sx={{ color: "#0F172A" }}>
              명함 설정 <strong>{(totals.profile_agents || 0).toLocaleString()}명</strong>
              {" · "}링크 발급 설계사 <strong>{(totals.lifetime_agents || 0).toLocaleString()}명</strong>
              {" "}({adoption.lifetime_adoption_rate_pct || 0}%)
              {" · "}활성 링크 <strong>{(totals.total_links || 0).toLocaleString()}개</strong>
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap>
            <Typography variant="caption" color="text.secondary">
              누적 방문 {(totals.total_visit_count || 0).toLocaleString()}회
              {" · "}웹푸시 구독 {(totals.total_push_subscribers || 0).toLocaleString()}명
              {" · "}활성 통합 전자동의 {(totals.total_active_consents || 0).toLocaleString()}건
            </Typography>
            <Button
              size="small"
              variant="outlined"
              component={Link}
              to="/admin/portal"
              sx={{
                fontWeight: 750,
                color: "#0F766E",
                borderColor: "#0D9488",
                "&:hover": { borderColor: "#0F766E", bgcolor: "rgba(13, 148, 136, 0.06)" },
              }}
            >
              포털 모니터링 →
            </Button>
          </Stack>
        </Stack>
      </Paper>

      {/* Top 6 KPI Cards */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(3, 1fr)", xl: "repeat(6, 1fr)" },
          gap: 1.5,
        }}
      >
        <KpiStatCard
          title="기간 포털 활성 설계사"
          value={`${(totals.period_active_agents || 0).toLocaleString()}명`}
          delta={totals.period_active_agents_delta}
          badge={`전체 대비 ${adoption.period_adoption_rate_pct || 0}%`}
          subtext={`활성 설계사 대비 ${adoption.active_adoption_rate_pct || 0}% · 누적 도입 ${(totals.lifetime_agents || 0).toLocaleString()}명`}
          accentColor="#0D9488"
        />
        <KpiStatCard
          title="신규 고객 링크 발급"
          value={`${(totals.period_links_created || 0).toLocaleString()}개`}
          delta={totals.period_links_created_delta}
          badge={`누적 ${(totals.total_links || 0).toLocaleString()}개`}
          subtext={`방문율 ${adoption.link_visit_rate_pct || 0}% · 본인확인율 ${adoption.link_verify_rate_pct || 0}% · PWA ${(totals.total_pwa_installed || 0).toLocaleString()}건`}
          accentColor="#0284C7"
        />
        <KpiStatCard
          title="고객 포털 접속 세션"
          value={`${(totals.period_customer_sessions || 0).toLocaleString()}회`}
          delta={totals.period_customer_sessions_delta}
          badge={`본인확인 +${(totals.period_verified_links || 0).toLocaleString()}`}
          subtext={`기간 PWA +${(totals.period_pwa_installs || 0).toLocaleString()}건 · 누적 방문 ${(totals.total_visit_count || 0).toLocaleString()}회`}
          accentColor="#2563EB"
        />
        <KpiStatCard
          title="기간 포털 상호작용"
          value={`${(totals.period_total_interactions || 0).toLocaleString()}건`}
          delta={totals.period_total_interactions_delta}
          badge="전체 기능"
          subtext={`채팅 ${(totals.period_chat_messages || 0).toLocaleString()} · 제안서 ${(totals.period_proposal_views || 0).toLocaleString()} · 청구 ${(totals.period_claims || 0).toLocaleString()} · 예약 ${(totals.period_bookings || 0).toLocaleString()}`}
          accentColor="#03C75A"
        />
        <KpiStatCard
          title="1:1 채팅 · 상담 예약"
          value={`${(totals.period_chat_messages || 0).toLocaleString()}건`}
          delta={totals.period_chat_messages_delta}
          badge={`채팅방 ${(chatRoles.active_rooms || 0).toLocaleString()}개`}
          subtext={`고객 ${(chatRoles.customer_messages || 0).toLocaleString()} · 설계사 ${(chatRoles.agent_messages || 0).toLocaleString()} · 예약 ${(totals.period_bookings || 0).toLocaleString()}건`}
          accentColor="#7C3AED"
        />
        <KpiStatCard
          title="전자동의 · 청구 · 연금"
          value={`${actionBundleCount.toLocaleString()}건`}
          badge={`미처리 ${pending.total.toLocaleString()}건`}
          subtext={`동의 ${(totals.period_consents || 0).toLocaleString()} · 청구 ${(totals.period_claims || 0).toLocaleString()} · 보장확인 ${(totals.period_coverage_checks || 0).toLocaleString()} · 연금 ${(totals.period_pension_intakes || 0).toLocaleString()}`}
          accentColor="#F59E0B"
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
              {granularity === "month" ? "월간" : granularity === "week" ? "주간" : "일간"} 고객 포털 활동 추이
            </Typography>
            <Typography variant="caption" color="text.secondary">
              고객 포털 링크 발급, 고객 세션, 제안서 열람, 1:1 채팅, 청구·예약·동의·연금 제출 추이를 추적합니다.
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
            <ToggleButton value="overview">종합 활동</ToggleButton>
            <ToggleButton value="engagement">방문·열람·채팅</ToggleButton>
            <ToggleButton value="actions">청구·예약·동의·연금</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
        <TimeSeriesChart
          data={data.timeseries || []}
          series={chartConfig.series}
          valueFormatter={chartConfig.formatter}
          emptyText="선택한 기간에 집계된 고객 포털 활동이 없습니다."
        />
      </Paper>

      {/* Funnels */}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" }, gap: 2 }}>
        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.5 }}>
            설계사 고객 포털 도입 퍼널
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>
            전체 고유 설계사 {totalPersons.toLocaleString()}명 기준 누적 도입 단계별 전환율입니다.
          </Typography>
          <FunnelChart steps={data.funnel || []} />
        </Paper>

        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.5 }}>
            고객 포털 연결 · 설치 퍼널
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>
            활성 고객 링크 {(totals.total_links || 0).toLocaleString()}개 기준 고객 온보딩·홈화면(PWA) 설치 전환입니다.
          </Typography>
          <FunnelChart steps={data.customer_funnel || []} />
        </Paper>
      </Box>

      {/* Feature Breakdown & Chat Roles / Pending */}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "1.15fr 1fr" }, gap: 2 }}>
        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.5 }}>
            포털 기능별 사용 비중
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
            선택 기간 동안 고객·설계사가 가장 많이 사용한 고객 포털 기능 순위입니다.
          </Typography>
          <HorizontalBarList
            items={data.feature_breakdown || []}
            color="#0D9488"
            unit="건"
            emptyText="선택한 기간에 사용된 고객 포털 기능이 없습니다."
          />
        </Paper>

        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.5 }}>
            1:1 채팅 발신 비중 · 미처리 현황
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>
            채팅 메시지 내용은 비식별·집계 수치로만 표시됩니다.
          </Typography>
          <DonutChart
            centerValue={`${(totals.period_chat_messages || 0).toLocaleString()}`}
            centerLabel="기간 메시지"
            segments={[
              { label: "고객 발신", value: chatRoles.customer_messages || 0, color: "#0D9488" },
              { label: "설계사 발신", value: chatRoles.agent_messages || 0, color: "#0284C7" },
            ]}
          />
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 2 }}>
            <Chip
              size="small"
              variant={pending.claims > 0 ? "filled" : "outlined"}
              color={pending.claims > 0 ? "warning" : "default"}
              label={`청구 접수대기 ${pending.claims.toLocaleString()}건`}
              sx={{ fontWeight: 700 }}
            />
            <Chip
              size="small"
              variant={pending.coverage > 0 ? "filled" : "outlined"}
              color={pending.coverage > 0 ? "warning" : "default"}
              label={`보장확인 검토대기 ${pending.coverage.toLocaleString()}건`}
              sx={{ fontWeight: 700 }}
            />
            <Chip
              size="small"
              variant={pending.chats > 0 ? "filled" : "outlined"}
              color={pending.chats > 0 ? "error" : "default"}
              label={`미읽음 고객채팅 ${pending.chats.toLocaleString()}건`}
              sx={{ fontWeight: 700 }}
            />
            <Chip
              size="small"
              variant={pending.pension > 0 ? "filled" : "outlined"}
              color={pending.pension > 0 ? "info" : "default"}
              label={`연금 미연동 ${pending.pension.toLocaleString()}건`}
              sx={{ fontWeight: 700 }}
            />
          </Stack>
        </Paper>
      </Box>

      {/* 3-Column Status Breakdowns */}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" }, gap: 2 }}>
        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 0.5 }}>
            제안서 고객 반응 분포
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
            평균 열람 체류시간: <strong>{formatPortalDuration(totals.period_avg_proposal_dwell_sec || 0)}</strong>
          </Typography>
          <HorizontalBarList
            items={breakdowns.proposal_reactions || []}
            color="#7C3AED"
            unit="건"
            emptyText="선택한 기간에 등록된 제안서 반응이 없습니다."
          />
        </Paper>

        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 0.5 }}>
            청구 접수 상태 분포
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
            누적 청구 접수 건의 현재 처리 단계별 분포입니다.
          </Typography>
          <HorizontalBarList
            items={breakdowns.claim_statuses || []}
            color="#2563EB"
            unit="건"
            emptyText="접수된 포털 보험금 청구가 없습니다."
          />
        </Paper>

        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 0.5 }}>
            상담 예약 유형 분포
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
            선택 기간 접수된 상담 예약의 진행 방식 비중입니다.
          </Typography>
          <HorizontalBarList
            items={breakdowns.booking_types || []}
            color="#F59E0B"
            unit="건"
            emptyText="선택한 기간에 접수된 상담 예약이 없습니다."
          />
        </Paper>
      </Box>

      {/* Top Agents & Top Companies */}
      <Stack spacing={2}>
        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5, minWidth: 0 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.5 }}>
            고객 포털 최다 활용 설계사 TOP 30 (개인+단체 통합)
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
            개인·단체 중복 계정은 동일인 기준으로 통합 집계됩니다. 고객 개인정보는 노출하지 않습니다.
          </Typography>
          <TableContainer sx={{ maxHeight: 460 }}>
            <Table size="small" stickyHeader sx={{ minWidth: 880, "& th, & td": { whiteSpace: "nowrap" } }}>
              <TableHead>
                <TableRow>
                  <TableCell>#</TableCell>
                  <TableCell>설계사</TableCell>
                  <TableCell>계정</TableCell>
                  <TableCell>통합 회사</TableCell>
                  <TableCell align="right">링크 (기간/누적)</TableCell>
                  <TableCell align="right">인증 / PWA</TableCell>
                  <TableCell align="right">채팅·제안·청구·예약</TableCell>
                  <TableCell align="right">총 상호작용</TableCell>
                  <TableCell align="right">최근 활동</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(data.top_agents || []).map((a, idx) => (
                  <TableRow key={a.person_key} hover>
                    <TableCell sx={{ fontWeight: 750 }}>{idx + 1}</TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.75} alignItems="center">
                        <Link
                          to={`/admin/users?userId=${a.primary_user_id}`}
                          style={{ fontWeight: 750, textDecoration: "none", color: "inherit" }}
                        >
                          {a.name || a.nickname || `#${a.primary_user_id}`}
                        </Link>
                        {a.has_avatar && (
                          <Chip size="small" label="사진" sx={{ height: 18, fontSize: 10, fontWeight: 700 }} />
                        )}
                      </Stack>
                    </TableCell>
                    <TableCell><ScopeBadge scope={a.account_scope} count={a.account_count} /></TableCell>
                    <TableCell>{a.canonical_company}</TableCell>
                    <TableCell align="right">
                      {Number(a.period_links || 0).toLocaleString()} / {Number(a.total_links || 0).toLocaleString()}
                    </TableCell>
                    <TableCell align="right">
                      {Number(a.verified_links || 0).toLocaleString()} / {Number(a.pwa_installed || 0).toLocaleString()}
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                      {Number(a.period_chat_messages || 0)} · {Number(a.period_proposal_views || 0)} · {Number(a.period_claims || 0)} · {Number(a.period_bookings || 0)}
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 800, color: "#0D9488" }}>
                      {Number(a.total_interactions || 0).toLocaleString()}건
                    </TableCell>
                    <TableCell align="right" sx={{ fontSize: 12, color: "text.secondary", whiteSpace: "nowrap" }}>
                      {formatDateTimeKo(a.last_activity_at)}
                    </TableCell>
                  </TableRow>
                ))}
                {!(data.top_agents || []).length && (
                  <TableRow>
                    <TableCell colSpan={9} align="center" sx={{ py: 4, color: "text.secondary" }}>
                      아직 고객 포털 활동 이력이 있는 설계사가 없습니다.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>

        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5, minWidth: 0 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.5 }}>
            회사별 고객 포털 도입 현황
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
            소속별 포털 도입 설계사 수, 도입률, 활성 링크 및 기간 상호작용 비중입니다.
          </Typography>
          <TableContainer sx={{ maxHeight: 460 }}>
            <Table size="small" stickyHeader sx={{ minWidth: 480, "& th, & td": { whiteSpace: "nowrap" } }}>
              <TableHead>
                <TableRow>
                  <TableCell>통합 회사</TableCell>
                  <TableCell align="right">도입 / 전체</TableCell>
                  <TableCell align="right">활성 링크</TableCell>
                  <TableCell align="right">상호작용</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(data.top_companies || []).map((c) => (
                  <TableRow key={c.canonical_company} hover>
                    <TableCell sx={{ fontWeight: 750 }}>{c.canonical_company}</TableCell>
                    <TableCell align="right">
                      <Chip
                        size="small"
                        color={c.adoption_rate_pct >= 30 ? "success" : c.adoption_rate_pct >= 10 ? "info" : "default"}
                        variant="outlined"
                        label={`${c.portal_agents}/${c.total_persons}명 (${c.adoption_rate_pct}%)`}
                        sx={{ fontWeight: 700 }}
                      />
                    </TableCell>
                    <TableCell align="right">
                      {Number(c.total_links || 0).toLocaleString()}개
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 800, color: "#0D9488" }}>
                      {Number(c.period_interactions || 0).toLocaleString()}건
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                        비중 {c.share_pct}%
                      </Typography>
                    </TableCell>
                  </TableRow>
                ))}
                {!(data.top_companies || []).length && (
                  <TableRow>
                    <TableCell colSpan={4} align="center" sx={{ py: 4, color: "text.secondary" }}>
                      회사별 고객 포털 도입 이력이 없습니다.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </Stack>
    </Stack>
  );
}
