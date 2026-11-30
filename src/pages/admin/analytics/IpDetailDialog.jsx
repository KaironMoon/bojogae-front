/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Typography,
} from "@mui/material";
import { Link } from "react-router-dom";

import { getAnalyticsIpDetail } from "@/services/analytics-service";

function formatDuration(seconds) {
  const sec = Math.max(0, Math.round(Number(seconds) || 0));
  if (sec < 60) return `${sec}초`;
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  if (mins < 60) return rem > 0 ? `${mins}분 ${rem}초` : `${mins}분`;
  const hrs = Math.floor(mins / 60);
  const remMin = mins % 60;
  return `${hrs}시간 ${remMin}분`;
}

function formatKstDateTime(isoStr) {
  if (!isoStr) return "-";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false });
}

function formatKstDate(isoStr) {
  if (!isoStr) return "-";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });
}

function IpDetailDialog({
  open,
  onClose,
  ipEntry,
  dateFrom,
  dateTo,
  excludeAdmins,
  onOpenGeoOverride,
}) {
  const [tab, setTab] = useState("users");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    if (!open || !ipEntry?.ip_address) return;
    let active = true;
    setTab("users");
    setLoading(true);
    setError("");
    getAnalyticsIpDetail({
      ip_address: ipEntry.ip_address,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      exclude_admins: excludeAdmins,
      limit: 50,
    })
      .then((res) => {
        if (!active) return;
        setDetail(res);
      })
      .catch(() => {
        if (!active) return;
        setError("IP 상세 접속 이력을 불러오지 못했습니다.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, ipEntry?.ip_address, dateFrom, dateTo, excludeAdmins]);

  const geo = detail?.geo || ipEntry || {};
  const summary = detail?.summary || {};
  const users = detail?.users || [];
  const recentSessions = detail?.recent_sessions || [];
  const geoSource = geo.geo_source || ipEntry?.geo_source;
  const regionDisplay = geo.region_name || "미확인";
  const cityDisplay = geo.city_name && geo.city_name !== regionDisplay ? ` · ${geo.city_name}` : "";

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="lg">
      <DialogTitle sx={{ pb: 1 }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "flex-start", sm: "center" }}
          gap={1.5}
        >
          <Box>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography variant="h6" sx={{ fontFamily: "monospace", fontWeight: 850 }}>
                {ipEntry?.ip_address || "-"}
              </Typography>
              <Chip
                size="small"
                color={
                  geoSource === "manual"
                    ? "success"
                    : geoSource === "kisa-whois"
                      ? "info"
                      : geoSource === "private"
                        ? "default"
                        : "warning"
                }
                variant={geoSource === "manual" ? "filled" : "outlined"}
                label={
                  geoSource === "manual"
                    ? "수동 고정"
                    : geoSource === "kisa-whois"
                      ? "KISA 공식"
                      : geoSource === "private"
                        ? "사설망"
                        : "자동 추정"
                }
              />
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {regionDisplay}{cityDisplay}
              </Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.35 }}>
              {geo.isp_name ? `${geo.isp_name} · ` : ""}
              조회 기간: {detail?.period ? `${detail.period.date_from} ~ ${detail.period.date_to}` : `${dateFrom || "-"} ~ ${dateTo || "-"}`} (KST)
            </Typography>
          </Box>
          {onOpenGeoOverride && ipEntry && (
            <Button
              size="small"
              variant="outlined"
              onClick={() => onOpenGeoOverride(ipEntry)}
            >
              지역 보정
            </Button>
          )}
        </Stack>
      </DialogTitle>

      <DialogContent dividers>
        {loading && !detail ? (
          <Box sx={{ py: 8, display: "grid", placeItems: "center" }}>
            <CircularProgress />
          </Box>
        ) : error ? (
          <Alert severity="error">{error}</Alert>
        ) : detail && (
          <Stack spacing={2}>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "repeat(2, 1fr)", md: "repeat(5, 1fr)" },
                gap: 1.25,
              }}
            >
              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                <Typography variant="caption" color="text.secondary">중복 제거 접속</Typography>
                <Typography variant="h6" sx={{ fontWeight: 850 }}>
                  {(summary.sessions || 0).toLocaleString()}회
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  웹 {(summary.web_sessions || 0).toLocaleString()} · 로그인단독 {(summary.legacy_login_sessions || 0).toLocaleString()}
                </Typography>
              </Paper>
              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                <Typography variant="caption" color="text.secondary">고유 인원</Typography>
                <Typography variant="h6" sx={{ fontWeight: 850, color: "#1D4ED8" }}>
                  {(summary.unique_persons || 0).toLocaleString()}명
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  계정 {(summary.unique_accounts || 0).toLocaleString()}개
                </Typography>
              </Paper>
              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                <Typography variant="caption" color="text.secondary">비로그인 접속</Typography>
                <Typography
                  variant="h6"
                  sx={{ fontWeight: 850, color: (summary.anon_sessions || 0) > 0 ? "#D97706" : "text.primary" }}
                >
                  {(summary.anon_sessions || 0).toLocaleString()}회
                </Typography>
                <Typography variant="caption" color="text.secondary">user_id 미확인</Typography>
              </Paper>
              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                <Typography variant="caption" color="text.secondary">봇 의심</Typography>
                <Typography
                  variant="h6"
                  sx={{ fontWeight: 850, color: (summary.bot_sessions || 0) > 0 ? "#DC2626" : "text.primary" }}
                >
                  {(summary.bot_sessions || 0).toLocaleString()}회
                </Typography>
                <Typography variant="caption" color="text.secondary">UA 기준</Typography>
              </Paper>
              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                <Typography variant="caption" color="text.secondary">평균 체류시간</Typography>
                <Typography variant="h6" sx={{ fontWeight: 850 }}>
                  {formatDuration(summary.avg_engaged_seconds)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  총 {formatDuration(summary.total_engaged_seconds)}
                </Typography>
              </Paper>
            </Box>

            <Tabs
              value={tab}
              onChange={(_e, val) => setTab(val)}
              sx={{ borderBottom: "1px solid var(--bojogae-line)" }}
            >
              <Tab value="users" label={`접속 계정 (${users.length})`} sx={{ fontWeight: 750 }} />
              <Tab value="sessions" label={`최근 접속 이력 (최대 50건 · ${recentSessions.length})`} sx={{ fontWeight: 750 }} />
            </Tabs>

            {tab === "users" && (
              <Box>
                {(summary.anon_sessions || 0) > 0 && (
                  <Alert severity="info" sx={{ mb: 1.5 }}>
                    비로그인 상태(로그인 전 페이지·공유 링크 등)로 발생한 접속{" "}
                    <strong>{summary.anon_sessions.toLocaleString()}회</strong>는 계정 목록에 포함되지 않으며,{" "}
                    &quot;최근 접속 이력&quot; 탭에서 경로와 기기를 확인할 수 있습니다.
                  </Alert>
                )}
                <TableContainer sx={{ maxHeight: 400 }}>
                  <Table size="small" stickyHeader>
                    <TableHead>
                      <TableRow>
                        <TableCell>이름 / 닉네임</TableCell>
                        <TableCell>계정 구분</TableCell>
                        <TableCell>소속 / 지점</TableCell>
                        <TableCell>연락처</TableCell>
                        <TableCell>가입일</TableCell>
                        <TableCell align="right">접속 (웹/로그인)</TableCell>
                        <TableCell align="right">체류 / 뷰</TableCell>
                        <TableCell>최근 접속</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {users.map((row) => (
                        <TableRow key={row.user_id} hover>
                          <TableCell>
                            <Typography
                              component={Link}
                              to={`/admin/users?userId=${row.user_id}`}
                              onClick={onClose}
                              variant="body2"
                              sx={{ fontWeight: 750, color: "primary.main", textDecoration: "none", "&:hover": { textDecoration: "underline" } }}
                            >
                              {row.name || row.nickname || `회원 #${row.user_id}`}
                            </Typography>
                            {row.name && row.nickname && row.nickname !== row.name && (
                              <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                {row.nickname}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                              <Chip
                                size="small"
                                color={row.account_type === "단체" ? "info" : "default"}
                                variant="outlined"
                                label={row.account_type}
                              />
                              {row.account_scope === "BOTH" && (
                                <Chip size="small" color="secondary" label="개인+단체 중복" />
                              )}
                            </Stack>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 650 }}>
                              {row.canonical_company || "미입력"}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                              {[row.affiliation, row.branch_name, row.group_name].filter(Boolean).join(" · ") || "-"}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2">{row.phone || "-"}</Typography>
                            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                              {row.email || "-"}
                            </Typography>
                          </TableCell>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>
                            {formatKstDate(row.signup_at)}
                          </TableCell>
                          <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                            <Typography variant="body2" sx={{ fontWeight: 750 }}>
                              {row.sessions.toLocaleString()}회
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              웹 {row.web_sessions} / 로그인 {row.login_sessions}
                            </Typography>
                          </TableCell>
                          <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                            <Typography variant="body2">{formatDuration(row.engaged_seconds)}</Typography>
                            <Typography variant="caption" color="text.secondary">
                              {row.page_views.toLocaleString()}뷰
                            </Typography>
                          </TableCell>
                          <TableCell sx={{ whiteSpace: "nowrap", fontSize: 12 }}>
                            {formatKstDateTime(row.last_seen_at)}
                          </TableCell>
                        </TableRow>
                      ))}
                      {!users.length && (
                        <TableRow>
                          <TableCell colSpan={8} align="center" sx={{ py: 4, color: "text.secondary" }}>
                            이 기간에 해당 IP로 로그인한 계정이 없습니다.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>
            )}

            {tab === "sessions" && (
              <TableContainer sx={{ maxHeight: 420 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell>시각 (KST)</TableCell>
                      <TableCell>구분</TableCell>
                      <TableCell>사용자</TableCell>
                      <TableCell>진입 경로 / 활동</TableCell>
                      <TableCell>유입 채널</TableCell>
                      <TableCell>기기 / OS / 브라우저</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {recentSessions.map((row, idx) => (
                      <TableRow key={`${row.source}-${row.occurred_at}-${idx}`} hover>
                        <TableCell sx={{ whiteSpace: "nowrap", fontSize: 12 }}>
                          {formatKstDateTime(row.occurred_at)}
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            color={row.source === "web" ? "primary" : "default"}
                            variant="outlined"
                            label={row.source === "web" ? "웹" : "로그인"}
                          />
                        </TableCell>
                        <TableCell>
                          {row.user_id ? (
                            <Stack direction="row" spacing={0.5} alignItems="center">
                              <Typography
                                component={Link}
                                to={`/admin/users?userId=${row.user_id}`}
                                onClick={onClose}
                                variant="body2"
                                sx={{ fontWeight: 700, color: "primary.main", textDecoration: "none" }}
                              >
                                {row.user_name || row.user_nickname || `회원 #${row.user_id}`}
                              </Typography>
                              {row.account_type && (
                                <Chip size="small" variant="outlined" label={row.account_type} sx={{ height: 20, fontSize: 11 }} />
                              )}
                            </Stack>
                          ) : (
                            <Chip size="small" color="warning" variant="outlined" label="비로그인" />
                          )}
                        </TableCell>
                        <TableCell>
                          {row.source === "web" ? (
                            <>
                              <Typography variant="body2" sx={{ fontFamily: "monospace", fontSize: 12 }}>
                                {row.entry_path || "/"}
                                {row.exit_path && row.exit_path !== row.entry_path ? ` → ${row.exit_path}` : ""}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {row.page_view_count}뷰 · {formatDuration(row.engaged_seconds)}
                                {row.is_bounce ? " · 이탈" : ""}
                              </Typography>
                            </>
                          ) : (
                            <Typography variant="caption" color="text.secondary">로그인 세션 발급</Typography>
                          )}
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">{row.channel || "-"}</Typography>
                          {row.referrer_host && (
                            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                              {row.referrer_host}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap>
                            {row.device_type === "BOT" ? (
                              <Chip size="small" color="error" label="BOT" sx={{ height: 20, fontSize: 11, fontWeight: 800 }} />
                            ) : (
                              <Typography variant="caption" sx={{ fontWeight: 650 }}>
                                {row.device_type || "-"}
                              </Typography>
                            )}
                            <Typography variant="caption" color="text.secondary">
                              {[row.os_name, row.browser_name].filter(Boolean).join(" · ") || "-"}
                            </Typography>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))}
                    {!recentSessions.length && (
                      <TableRow>
                        <TableCell colSpan={6} align="center" sx={{ py: 4, color: "text.secondary" }}>
                          이 기간에 기록된 접속 이력이 없습니다.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Stack>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 1.5 }}>
        <Button onClick={onClose}>닫기</Button>
      </DialogActions>
    </Dialog>
  );
}

export default IpDetailDialog;
