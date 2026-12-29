/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import AnalyticsOutlinedIcon from "@mui/icons-material/AnalyticsOutlined";
import ChatBubbleOutlineRoundedIcon from "@mui/icons-material/ChatBubbleOutlineRounded";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import LinkRoundedIcon from "@mui/icons-material/LinkRounded";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import PhoneIphoneRoundedIcon from "@mui/icons-material/PhoneIphoneRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import TodayRoundedIcon from "@mui/icons-material/TodayRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControlLabel,
  InputAdornment,
  Link,
  MenuItem,
  Pagination,
  Paper,
  Stack,
  Switch,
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

import { getAnalyticsPortalMonitor } from "@/services/analytics-service";
import {
  AdminEmptyState,
  AdminFilterBar,
  AdminPageContainer,
  AdminPageHeader,
  AdminStatCard,
  AdminStatGrid,
  AdminTableCard,
} from "./components/AdminPageShell";

const EMPTY_SUMMARY = {
  profile_agents: 0,
  lifetime_agents: 0,
  active_7d_agents: 0,
  total_links: 0,
  visited_links: 0,
  verified_links: 0,
  pwa_installed_links: 0,
  push_subscribed_customers: 0,
  active_consents: 0,
  total_visit_count: 0,
  today_links: 0,
  today_sessions: 0,
  today_interactions: 0,
  pending_claims: 0,
  pending_coverage_reviews: 0,
  unread_customer_chats: 0,
  pending_pension_intakes: 0,
  pending_total: 0,
};

const AGENT_STATUS_OPTIONS = [
  { value: "ALL", label: "전체 설계사" },
  { value: "WITH_PENDING", label: "미처리 있음" },
  { value: "ACTIVE_30D", label: "최근 30일 활동" },
  { value: "WITH_LINKS", label: "활성 링크 보유" },
  { value: "PROFILE_ONLY", label: "명함만 설정" },
];

const ACTIVITY_TYPE_OPTIONS = [
  { value: "ALL", label: "전체 활동" },
  { value: "LINK", label: "고객 링크" },
  { value: "CHAT", label: "1:1 채팅" },
  { value: "CLAIM", label: "보험금 청구" },
  { value: "BOOKING", label: "상담 예약" },
  { value: "PROPOSAL", label: "제안서 열람" },
  { value: "COVERAGE", label: "보장 확인" },
  { value: "CONSENT", label: "전자동의" },
  { value: "PENSION", label: "연금 제출" },
];

const ACTIVITY_CHIP_COLOR = {
  LINK: "info",
  CHAT: "secondary",
  CLAIM: "primary",
  BOOKING: "warning",
  PROPOSAL: "success",
  COVERAGE: "info",
  CONSENT: "success",
  PENSION: "secondary",
};

function formatKst(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}.${map.month}.${map.day} ${map.hour}:${map.minute}`;
}

function ScopeBadge({ scope, count }) {
  if (scope === "BOTH") {
    return <Chip size="small" color="secondary" label={`중복 (${count || 2})`} sx={{ height: 20, fontSize: 10.5, fontWeight: 700 }} />;
  }
  if (scope === "GROUP") {
    return <Chip size="small" color="info" variant="outlined" label="단체" sx={{ height: 20, fontSize: 10.5 }} />;
  }
  return <Chip size="small" variant="outlined" label="개인" sx={{ height: 20, fontSize: 10.5 }} />;
}

export default function AdminPortalMonitoringPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialView = searchParams.get("view") === "activity" ? "activity" : "agents";
  const initialStatus = AGENT_STATUS_OPTIONS.some((o) => o.value === searchParams.get("status"))
    ? searchParams.get("status")
    : "ALL";
  const initialActivityType = ACTIVITY_TYPE_OPTIONS.some((o) => o.value === searchParams.get("activity_type"))
    ? searchParams.get("activity_type")
    : "ALL";

  const [view, setView] = useState(initialView);
  const [status, setStatus] = useState(initialStatus);
  const [activityType, setActivityType] = useState(initialActivityType);
  const [draftQuery, setDraftQuery] = useState("");
  const [query, setQuery] = useState("");
  const [excludeAdmins, setExcludeAdmins] = useState(true);
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);

  const syncParams = useCallback((nextView, nextStatus, nextActivityType) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("view", nextView);
      if (nextView === "agents" && nextStatus !== "ALL") next.set("status", nextStatus);
      else next.delete("status");
      if (nextView === "activity" && nextActivityType !== "ALL") next.set("activity_type", nextActivityType);
      else next.delete("activity_type");
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  const loadMonitor = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getAnalyticsPortalMonitor({
        view,
        q: query || undefined,
        status,
        activity_type: activityType,
        exclude_admins: excludeAdmins,
        page,
        page_size: 25,
      });
      setData(res);
    } catch {
      setError("고객 포털 모니터링 데이터를 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }, [view, query, status, activityType, excludeAdmins, page]);

  useEffect(() => {
    loadMonitor();
  }, [loadMonitor]);

  const handleViewChange = (_e, nextView) => {
    setView(nextView);
    setPage(1);
    syncParams(nextView, status, activityType);
  };

  const handleStatusChange = (nextStatus) => {
    setStatus(nextStatus);
    setPage(1);
    syncParams(view, nextStatus, activityType);
  };

  const handleActivityTypeChange = (nextType) => {
    setActivityType(nextType);
    setPage(1);
    syncParams(view, status, nextType);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setQuery(draftQuery.trim());
    setPage(1);
  };

  const summary = data?.summary || EMPTY_SUMMARY;
  const items = data?.items || [];
  const total = Number(data?.total || 0);
  const totalPages = Number(data?.total_pages || 1);

  return (
    <AdminPageContainer maxWidth={1440}>
      <AdminPageHeader
        icon={PhoneIphoneRoundedIcon}
        badge="PORTAL MONITOR"
        title="고객 포털 모니터링"
        description="설계사별 고객 포털 도입·미처리 현황과 최근 비식별 활동 피드를 실시간으로 점검합니다. 고객 개인정보·채팅 원문은 표시하지 않습니다."
        actions={(
          <>
            <Button
              size="small"
              variant="outlined"
              startIcon={<AnalyticsOutlinedIcon />}
              component={RouterLink}
              to="/admin/usage?tab=portal"
            >
              상세 통계 보기
            </Button>
            <Button
              size="small"
              variant="contained"
              startIcon={<RefreshRoundedIcon />}
              onClick={loadMonitor}
              aria-busy={loading}
              disabled={loading}
              sx={{ bgcolor: "#03C75A", "&:hover": { bgcolor: "#00A84B" } }}
            >
              새로고침
            </Button>
          </>
        )}
      />

      {error && (
        <Alert severity="error" onClose={() => setError("")} sx={{ mb: 2, borderRadius: 2.5 }}>
          {error}
        </Alert>
      )}

      {data?.schema_ready === false ? (
        <Alert severity="warning" sx={{ borderRadius: 2.5 }}>
          고객 포털 테이블(<code>160_customer_portal.sql</code>)이 아직 적용되지 않았습니다.
        </Alert>
      ) : (
        <>
          <AdminStatGrid
            columns={{
              xs: "repeat(2, 1fr)",
              md: "repeat(3, 1fr)",
              xl: "repeat(6, 1fr)",
            }}
          >
            <AdminStatCard
              label="포털 도입 설계사"
              value={`${(summary.lifetime_agents || 0).toLocaleString()}명`}
              subtext={`명함 설정 ${(summary.profile_agents || 0).toLocaleString()}명 · 7일 활성 ${(summary.active_7d_agents || 0).toLocaleString()}명`}
              icon={GroupOutlinedIcon}
              color="#0D9488"
              bg="#F0FDFA"
            />
            <AdminStatCard
              label="활성 고객 링크"
              value={`${(summary.total_links || 0).toLocaleString()}개`}
              subtext={`방문 ${(summary.visited_links || 0).toLocaleString()} · 인증 ${(summary.verified_links || 0).toLocaleString()} · 오늘 +${(summary.today_links || 0).toLocaleString()}`}
              icon={LinkRoundedIcon}
              color="#0284C7"
              bg="#F0F9FF"
            />
            <AdminStatCard
              label="PWA 설치 · 웹푸시"
              value={`${(summary.pwa_installed_links || 0).toLocaleString()}건`}
              subtext={`웹푸시 ${(summary.push_subscribed_customers || 0).toLocaleString()}명 · 전자동의 ${(summary.active_consents || 0).toLocaleString()}건`}
              icon={NotificationsActiveRoundedIcon}
              color="#03C75A"
              bg="#ECFDF5"
            />
            <AdminStatCard
              label="오늘 포털 활동"
              value={`${(summary.today_interactions || 0).toLocaleString()}건`}
              subtext={`오늘 세션 ${(summary.today_sessions || 0).toLocaleString()}회 · 신규 링크 ${(summary.today_links || 0).toLocaleString()}개`}
              icon={TodayRoundedIcon}
              color="#2563EB"
              bg="#EFF6FF"
            />
            <AdminStatCard
              label="미처리 운영 항목"
              value={`${(summary.pending_total || 0).toLocaleString()}건`}
              subtext={`청구 ${(summary.pending_claims || 0)} · 보장검토 ${(summary.pending_coverage_reviews || 0)} · 연금 ${(summary.pending_pension_intakes || 0)}`}
              icon={WarningAmberRoundedIcon}
              color={summary.pending_total > 0 ? "#D97706" : "#475569"}
              bg={summary.pending_total > 0 ? "#FFFBEB" : "#F8FAFC"}
              onClick={() => {
                setView("agents");
                handleStatusChange("WITH_PENDING");
                syncParams("agents", "WITH_PENDING", activityType);
              }}
            />
            <AdminStatCard
              label="미읽음 고객 채팅"
              value={`${(summary.unread_customer_chats || 0).toLocaleString()}건`}
              subtext="고객 발신 확인 대기 메시지"
              icon={ChatBubbleOutlineRoundedIcon}
              color={summary.unread_customer_chats > 0 ? "#DC2626" : "#64748B"}
              bg={summary.unread_customer_chats > 0 ? "#FEF2F2" : "#F8FAFC"}
              onClick={() => {
                setView("activity");
                handleActivityTypeChange("CHAT");
                syncParams("activity", status, "CHAT");
              }}
            />
          </AdminStatGrid>

          <Paper variant="outlined" sx={{ mb: 2, borderRadius: 2.5, overflow: "hidden" }}>
            <Tabs
              value={view}
              onChange={handleViewChange}
              sx={{ px: 1.5, borderBottom: "1px solid var(--bojogae-line)" }}
            >
              <Tab value="agents" label="설계사별 포털 현황" sx={{ fontWeight: 800 }} />
              <Tab value="activity" label="최근 포털 활동 피드" sx={{ fontWeight: 800 }} />
            </Tabs>
          </Paper>

          <AdminFilterBar>
            <Stack
              component="form"
              onSubmit={handleSearchSubmit}
              direction={{ xs: "column", md: "row" }}
              spacing={1.25}
              alignItems={{ xs: "stretch", md: "center" }}
            >
              <TextField
                size="small"
                fullWidth
                placeholder={
                  view === "agents"
                    ? "설계사 이름, 닉네임, 이메일, 소속 회사, 명함 슬러그 검색"
                    : "설계사 이름, 소속 회사, 활동 내용, 고객 번호 검색"
                }
                value={draftQuery}
                onChange={(e) => setDraftQuery(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRoundedIcon fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                }}
              />
              {view === "agents" ? (
                <TextField
                  size="small"
                  select
                  label="상태 필터"
                  value={status}
                  onChange={(e) => handleStatusChange(e.target.value)}
                  sx={{ minWidth: { xs: "100%", md: 170 } }}
                >
                  {AGENT_STATUS_OPTIONS.map((opt) => (
                    <MenuItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </MenuItem>
                  ))}
                </TextField>
              ) : (
                <TextField
                  size="small"
                  select
                  label="활동 유형"
                  value={activityType}
                  onChange={(e) => handleActivityTypeChange(e.target.value)}
                  sx={{ minWidth: { xs: "100%", md: 170 } }}
                >
                  {ACTIVITY_TYPE_OPTIONS.map((opt) => (
                    <MenuItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </MenuItem>
                  ))}
                </TextField>
              )}
              <Button type="submit" variant="outlined" sx={{ flexShrink: 0 }}>
                검색
              </Button>
              <FormControlLabel
                sx={{ flexShrink: 0, ml: { md: 0.5 } }}
                control={
                  <Switch
                    size="small"
                    checked={excludeAdmins}
                    onChange={(e) => {
                      setExcludeAdmins(e.target.checked);
                      setPage(1);
                    }}
                  />
                }
                label={<Typography variant="body2" sx={{ fontWeight: 650, whiteSpace: "nowrap" }}>관리자 제외</Typography>}
              />
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
              조회 결과: <strong>{total.toLocaleString()}건</strong>
              {view === "agents" && " · 미처리 항목이 있는 설계사가 상단에 우선 정렬됩니다."}
              {view === "activity" && " · 각 기능별 최신 150건 내역에서 병합·정렬한 비식별 운영 피드입니다."}
            </Typography>
          </AdminFilterBar>

          {loading && items.length === 0 ? (
            <Paper variant="outlined" sx={{ py: 8, borderRadius: 2.5, display: "grid", placeItems: "center" }}>
              <CircularProgress size={28} />
            </Paper>
          ) : view === "agents" ? (
            <AdminTableCard>
              {items.length === 0 ? (
                <AdminEmptyState
                  icon={PhoneIphoneRoundedIcon}
                  title="조건에 해당하는 설계사가 없습니다."
                  description="필터 조건을 완화하거나 검색어를 변경해 보세요."
                />
              ) : (
                <Table size="small" stickyHeader sx={{ minWidth: 960, "& th": { whiteSpace: "nowrap" } }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>설계사</TableCell>
                      <TableCell>계정</TableCell>
                      <TableCell>소속 회사</TableCell>
                      <TableCell align="right">링크 (활성/방문/인증/PWA)</TableCell>
                      <TableCell align="right">웹푸시·동의</TableCell>
                      <TableCell align="right">최근 30일 활동</TableCell>
                      <TableCell>미처리 현황</TableCell>
                      <TableCell align="right">최근 활동</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {items.map((row) => (
                      <TableRow key={row.person_key} hover>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="nowrap">
                            <Link
                              component={RouterLink}
                              to={`/admin/users?userId=${row.primary_user_id}`}
                              underline="hover"
                              sx={{ fontWeight: 800, color: "#0F172A" }}
                            >
                              {row.name || row.nickname || `회원 #${row.primary_user_id}`}
                            </Link>
                            {row.has_avatar && (
                              <Chip size="small" label="사진" sx={{ height: 18, fontSize: 10, fontWeight: 700 }} />
                            )}
                            {row.is_public && row.slug && (
                              <Link
                                href={`/m/${encodeURIComponent(row.slug)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                underline="none"
                                sx={{ display: "inline-flex", alignItems: "center", fontSize: 11, color: "#0D9488", fontWeight: 700 }}
                              >
                                명함
                                <OpenInNewRoundedIcon sx={{ fontSize: 12, ml: 0.25 }} />
                              </Link>
                            )}
                          </Stack>
                          {row.email && (
                            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                              {row.email}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          <ScopeBadge scope={row.account_scope} count={row.account_count} />
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>{row.canonical_company}</TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                          <strong>{(row.total_links || 0).toLocaleString()}</strong>
                          {" / "}
                          {(row.visited_links || 0).toLocaleString()}
                          {" / "}
                          {(row.verified_links || 0).toLocaleString()}
                          {" / "}
                          {(row.pwa_installed_links || 0).toLocaleString()}
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          {(row.push_subscribers || 0).toLocaleString()}명 · {(row.active_consents || 0).toLocaleString()}건
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          <Typography variant="body2" sx={{ fontWeight: 750, color: "#0D9488" }}>
                            총 {(row.interactions_30d || 0).toLocaleString()}건
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                            채팅 {row.chat_messages_30d || 0} · 제안 {row.proposal_views_30d || 0} · 청구 {row.claims_30d || 0} · 예약 {row.bookings_30d || 0}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          {row.pending_total > 0 ? (
                            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                              {row.pending_claims > 0 && (
                                <Chip size="small" color="warning" label={`청구 ${row.pending_claims}`} sx={{ height: 20, fontSize: 10.5, fontWeight: 750 }} />
                              )}
                              {row.pending_coverage_reviews > 0 && (
                                <Chip size="small" color="warning" variant="outlined" label={`보장 ${row.pending_coverage_reviews}`} sx={{ height: 20, fontSize: 10.5, fontWeight: 750 }} />
                              )}
                              {row.unread_customer_chats > 0 && (
                                <Chip size="small" color="error" label={`채팅 ${row.unread_customer_chats}`} sx={{ height: 20, fontSize: 10.5, fontWeight: 750 }} />
                              )}
                              {row.pending_pension_intakes > 0 && (
                                <Chip size="small" color="info" label={`연금 ${row.pending_pension_intakes}`} sx={{ height: 20, fontSize: 10.5, fontWeight: 750 }} />
                              )}
                            </Stack>
                          ) : (
                            <Typography variant="caption" color="text.secondary">
                              없음
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell align="right" sx={{ fontSize: 12, color: "text.secondary", whiteSpace: "nowrap" }}>
                          {formatKst(row.last_activity_at)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </AdminTableCard>
          ) : (
            <AdminTableCard>
              {items.length === 0 ? (
                <AdminEmptyState
                  icon={ChatBubbleOutlineRoundedIcon}
                  title="조건에 해당하는 포털 활동이 없습니다."
                  description="활동 유형 필터를 전체로 변경하거나 검색어를 확인해 보세요."
                />
              ) : (
                <Table size="small" stickyHeader sx={{ minWidth: 780, "& th": { whiteSpace: "nowrap" } }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>발생 일시 (KST)</TableCell>
                      <TableCell>활동 유형</TableCell>
                      <TableCell>설계사 / 소속</TableCell>
                      <TableCell>고객 구분</TableCell>
                      <TableCell>상태</TableCell>
                      <TableCell>요약 (비식별)</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {items.map((item) => (
                      <TableRow key={item.event_key} hover>
                        <TableCell sx={{ fontSize: 12, whiteSpace: "nowrap", color: "text.secondary" }}>
                          {formatKst(item.created_at)}
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          <Chip
                            size="small"
                            variant="outlined"
                            color={ACTIVITY_CHIP_COLOR[item.activity_type] || "default"}
                            label={item.activity_label}
                            sx={{ height: 22, fontWeight: 750 }}
                          />
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          {item.agent_user_id ? (
                            <Link
                              component={RouterLink}
                              to={`/admin/users?userId=${item.agent_user_id}`}
                              underline="hover"
                              sx={{ fontWeight: 750, color: "#0F172A" }}
                            >
                              {item.agent_name || `회원 #${item.agent_user_id}`}
                            </Link>
                          ) : (
                            item.agent_name || "-"
                          )}
                          <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                            {item.canonical_company}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap", fontSize: 12 }}>
                          {item.customer_ref}
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          <Chip
                            size="small"
                            color={item.is_pending ? "warning" : "default"}
                            variant={item.is_pending ? "filled" : "outlined"}
                            label={item.status_label || item.status || "-"}
                            sx={{ height: 22, fontWeight: 700 }}
                          />
                        </TableCell>
                        <TableCell sx={{ fontSize: 13 }}>
                          <Box component="span">{item.detail_summary}</Box>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </AdminTableCard>
          )}

          {totalPages > 1 && (
            <Box sx={{ mt: 2.5, display: "flex", justifyContent: "center" }}>
              <Pagination
                count={totalPages}
                page={page}
                onChange={(_e, nextPage) => setPage(nextPage)}
                color="primary"
              />
            </Box>
          )}
        </>
      )}
    </AdminPageContainer>
  );
}
