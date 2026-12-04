/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import PublicOutlinedIcon from "@mui/icons-material/PublicOutlined";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import ShuffleRoundedIcon from "@mui/icons-material/ShuffleRounded";
import WbSunnyOutlinedIcon from "@mui/icons-material/WbSunnyOutlined";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";

import { assistantApi, extractAssistantError } from "@/services/assistant-service";
import { createTalkComposeHandoff, launchBojogaeTalk, talkComposeError } from "@/services/talk-compose";

export default function KakaoSuggestionsPanel({ isAdmin = false, onCustomizeWithAi, onNotify }) {
  const navigate = useNavigate();
  const [period, setPeriod] = useState("daily");
  const [category, setCategory] = useState("ALL");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [poolData, setPoolData] = useState({
    categories: [],
    items: [],
    context: null,
    live_item_count: 0,
    total_pool_size: 0,
    cached: false,
    cache_key: "",
    ai_generating: false,
  });
  const [copiedId, setCopiedId] = useState("");
  const [sendingTalkId, setSendingTalkId] = useState("");
  const [randomSeed, setRandomSeed] = useState(0);
  const [randomMode, setRandomMode] = useState(false);
  const [liveOnly, setLiveOnly] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const loadPool = useCallback(async (targetPeriod, targetCategory, targetQuery, { silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
      setError("");
    }
    try {
      const data = await assistantApi.listKakaoSuggestions({
        period: targetPeriod,
        category: targetCategory,
        q: targetQuery,
      });
      setPoolData(data);
    } catch (err) {
      if (!silent) {
        setError(extractAssistantError(err, "카톡 추천 문구를 불러오지 못했습니다."));
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPool(period, category, debouncedQuery);
  }, [period, category, debouncedQuery, loadPool]);

  useEffect(() => {
    if (!poolData.ai_generating) return undefined;
    let cancelled = false;
    let attempts = 0;
    const timer = setInterval(async () => {
      if (cancelled || attempts >= 8) {
        clearInterval(timer);
        return;
      }
      attempts += 1;
      try {
        const data = await assistantApi.listKakaoSuggestions({
          period,
          category,
          q: debouncedQuery,
        });
        if (!cancelled) {
          setPoolData(data);
          if (!data.ai_generating) clearInterval(timer);
        }
      } catch {
        /* Keep curated pool visible even if background refresh fails. */
      }
    }, 4000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [poolData.ai_generating, period, category, debouncedQuery]);

  const hasLiveItems = useMemo(
    () => (poolData.live_item_count || 0) > 0 || (poolData.items || []).some((i) => i.source === "ai_live" || i.source === "ai"),
    [poolData.items, poolData.live_item_count]
  );

  const displayedItems = useMemo(() => {
    let items = poolData.items || [];
    if (liveOnly) {
      items = items.filter((item) => item.source === "ai_live" || item.source === "ai");
    }
    if (!randomMode || items.length <= 5) return items;
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = (i * 17 + randomSeed * 13 + 7) % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, 5);
  }, [poolData.items, liveOnly, randomMode, randomSeed]);

  const handleCopy = async (item) => {
    try {
      await navigator.clipboard.writeText(item.body);
      setCopiedId(item.id);
      onNotify?.("success", "카톡 문구를 클립보드에 복사했습니다.");
      setTimeout(() => setCopiedId((prev) => (prev === item.id ? "" : prev)), 1800);
    } catch {
      onNotify?.("error", "클립보드 복사에 실패했습니다.");
    }
  };

  const handleSendToTalk = async (item) => {
    if (sendingTalkId) return;
    setSendingTalkId(item.id);
    try {
      const handoff = await createTalkComposeHandoff({ text: item.body, title: item.title });
      launchBojogaeTalk(handoff.launch_url);
      onNotify?.("success", "보조개톡으로 문구를 전달했습니다. 앱이 열리지 않으면 설치형 보조개톡을 먼저 설치해 주세요.");
    } catch (err) {
      onNotify?.("error", talkComposeError(err));
    } finally {
      setSendingTalkId("");
    }
  };

  const handleAiRefresh = async () => {
    setRefreshing(true);
    try {
      const data = await assistantApi.refreshKakaoSuggestions(period, 5);
      setPoolData(data);
      setRandomMode(false);
      onNotify?.("success", `AI 추천 문구 ${data.added_count || 5}개를 캐시에 추가했습니다.`);
    } catch (err) {
      onNotify?.("error", extractAssistantError(err, "AI 추천 문구 생성에 실패했습니다."));
    } finally {
      setRefreshing(false);
    }
  };

  const liveContext = poolData.context;
  const industryNews = liveContext?.industry_news || [];
  const koreaNews = liveContext?.korea_news || [];
  const weather = liveContext?.weather;

  return (
    <Box sx={{ p: { xs: 1.5, md: 2.5 }, flex: 1 }}>
      <Paper
        elevation={0}
        sx={{
          p: 2,
          mb: 2,
          borderRadius: "14px",
          border: "1px solid #D1FAE5",
          bgcolor: "#ECFDF5",
        }}
      >
        <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" spacing={1.5} alignItems={{ md: "center" }}>
          <Box>
            <Typography sx={{ fontWeight: 800, fontSize: 16, color: "#075A3E" }}>
              오늘의 안부 · 이번 주 카톡 문자 추천
            </Typography>
            <Typography sx={{ fontSize: 13, color: "#006E43", mt: 0.3 }}>
              오늘 날짜·실시간 서울 날씨·보조개 업계소식·최신 뉴스를 기준으로 오늘 상황에 맞는 문구만 골라 추천합니다.
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
              <Typography sx={{ fontSize: 12, color: "#065F46", fontWeight: 600 }}>
                보조개톡(설치형)이 PC에 설치되어 있으면 메시지 작성창으로 바로 전달됩니다.
              </Typography>
              <Button
                component={Link}
                to="/talk/download"
                size="small"
                variant="text"
                sx={{ minWidth: 0, p: 0, fontSize: 12, fontWeight: 800, color: "#075A3E", textDecoration: "underline" }}
              >
                설치형 다운로드
              </Button>
            </Stack>
          </Box>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={period}
              onChange={(_, next) => {
                if (!next) return;
                setPeriod(next);
                setCategory("ALL");
                setRandomMode(false);
                setLiveOnly(false);
              }}
              sx={{ bgcolor: "#FFFFFF", borderRadius: "10px" }}
            >
              <ToggleButton value="daily" sx={{ px: 1.75, fontWeight: 700 }}>
                {`오늘의 안부${period === "daily" && poolData.total_pool_size ? ` (${poolData.total_pool_size})` : ""}`}
              </ToggleButton>
              <ToggleButton value="weekly" sx={{ px: 1.75, fontWeight: 700 }}>
                {`이번 주 카톡${period === "weekly" && poolData.total_pool_size ? ` (${poolData.total_pool_size})` : ""}`}
              </ToggleButton>
            </ToggleButtonGroup>
            {isAdmin && (
              <Button
                size="small"
                variant="outlined"
                startIcon={refreshing ? <CircularProgress size={14} /> : <RefreshRoundedIcon />}
                onClick={handleAiRefresh}
                disabled={refreshing}
                sx={{ bgcolor: "#FFFFFF" }}
              >
                AI 문구 추가 생성
              </Button>
            )}
          </Stack>
        </Stack>

        {liveContext && (
          <Box
            sx={{
              mt: 1.5,
              pt: 1.5,
              borderTop: "1px dashed #A7F3D0",
              display: "flex",
              flexDirection: "column",
              gap: 1,
            }}
          >
            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography sx={{ fontSize: 12.5, fontWeight: 800, color: "#065F46", mr: 0.5 }}>
                {period === "weekly" ? "이번 주 추천 기준" : "오늘의 추천 기준"}
              </Typography>
              <Chip
                icon={<CalendarTodayOutlinedIcon sx={{ fontSize: 14 }} />}
                label={
                  period === "weekly"
                    ? `${liveContext.iso_week} · ${liveContext.season}`
                    : `${liveContext.date} (${liveContext.weekday}) · ${liveContext.season} · ${liveContext.month_phase}`
                }
                size="small"
                sx={{ bgcolor: "#FFFFFF", color: "#065F46", fontWeight: 600, border: "1px solid #A7F3D0" }}
              />
              {weather && (
                <Chip
                  icon={<WbSunnyOutlinedIcon sx={{ fontSize: 15 }} />}
                  label={period === "weekly" ? weather.week_summary : weather.summary}
                  size="small"
                  sx={{ bgcolor: "#FFFFFF", color: "#0369A1", fontWeight: 600, border: "1px solid #BAE6FD" }}
                />
              )}
              <Chip
                label={period === "weekly" ? "이번 주 예보·시즌 외 문구 자동 제외" : "오늘 날씨·시즌 외 문구 자동 제외"}
                size="small"
                sx={{ bgcolor: "#D1FAE5", color: "#065F46", fontWeight: 600, fontSize: 11.5 }}
              />
            </Stack>

            {industryNews.length > 0 && (
              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                <Stack direction="row" spacing={0.4} alignItems="center" sx={{ color: "#065F46", minWidth: "fit-content" }}>
                  <ArticleOutlinedIcon sx={{ fontSize: 15 }} />
                  <Typography sx={{ fontSize: 12, fontWeight: 700 }}>보조개 업계소식</Typography>
                </Stack>
                {industryNews.slice(0, 4).map((post) => (
                  <Chip
                    key={post.id}
                    label={post.title}
                    size="small"
                    clickable
                    onClick={() => navigate(`/boards/industry-news/${post.id}`)}
                    sx={{
                      maxWidth: 280,
                      bgcolor: "#FFFFFF",
                      color: "#1E293B",
                      border: "1px solid #CBD5E1",
                      fontSize: 12,
                    }}
                  />
                ))}
              </Stack>
            )}

            {koreaNews.length > 0 && (
              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                <Stack direction="row" spacing={0.4} alignItems="center" sx={{ color: "#065F46", minWidth: "fit-content" }}>
                  <PublicOutlinedIcon sx={{ fontSize: 15 }} />
                  <Typography sx={{ fontSize: 12, fontWeight: 700 }}>오늘 주요 뉴스</Typography>
                </Stack>
                {koreaNews.slice(0, 4).map((news, idx) => (
                  <Chip
                    key={`${news.link}-${idx}`}
                    component="a"
                    href={news.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    clickable
                    size="small"
                    label={news.title}
                    icon={<OpenInNewRoundedIcon sx={{ fontSize: 13 }} />}
                    sx={{
                      maxWidth: 300,
                      bgcolor: "#FFFFFF",
                      color: "#1E293B",
                      border: "1px solid #CBD5E1",
                      fontSize: 12,
                    }}
                  />
                ))}
              </Stack>
            )}
          </Box>
        )}
      </Paper>

      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} alignItems={{ sm: "center" }} sx={{ mb: 1.5 }}>
        <TextField
          size="small"
          placeholder="상황, 대상, 기준, 키워드 검색 (예: 실손, 건강검진, 연말정산, 부모님, 생일)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          sx={{ flex: 1, bgcolor: "#FFFFFF" }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRoundedIcon fontSize="small" sx={{ color: "#64748B" }} />
              </InputAdornment>
            ),
          }}
        />
        {hasLiveItems && (
          <Button
            size="small"
            variant={liveOnly ? "contained" : "outlined"}
            color={liveOnly ? "secondary" : "primary"}
            startIcon={<AutoAwesomeOutlinedIcon />}
            onClick={() => setLiveOnly((prev) => !prev)}
          >
            오늘 이슈·뉴스 맞춤만
          </Button>
        )}
        <Button
          size="small"
          variant={randomMode ? "contained" : "outlined"}
          startIcon={<ShuffleRoundedIcon />}
          onClick={() => {
            setRandomMode(true);
            setRandomSeed((s) => s + 1);
          }}
        >
          랜덤 5개 추천
        </Button>
        {randomMode && (
          <Button size="small" variant="text" onClick={() => setRandomMode(false)}>
            전체 보기
          </Button>
        )}
      </Stack>

      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
        <Chip
          label="전체"
          size="small"
          clickable
          color={category === "ALL" ? "primary" : "default"}
          variant={category === "ALL" ? "filled" : "outlined"}
          onClick={() => setCategory("ALL")}
        />
        {(poolData.categories || []).map((cat) => (
          <Chip
            key={cat}
            label={cat}
            size="small"
            clickable
            color={category === cat ? "primary" : "default"}
            variant={category === cat ? "filled" : "outlined"}
            onClick={() => setCategory(cat)}
          />
        ))}
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {poolData.ai_generating && !loading && (
        <Alert severity="info" icon={<CircularProgress size={16} />} sx={{ mb: 2 }}>
          오늘 이슈·날씨 맞춤 AI 추천 문구를 생성 중입니다. 기본 추천 문구를 먼저 복사해 사용하실 수 있으며 완료 시 자동 반영됩니다.
        </Alert>
      )}

      {loading ? (
        <Box sx={{ py: 6, display: "grid", placeItems: "center" }}>
          <CircularProgress size={28} />
        </Box>
      ) : displayedItems.length === 0 ? (
        <Paper elevation={0} sx={{ p: 4, textAlign: "center", borderRadius: "14px", border: "1px solid #E6EAEE" }}>
          <Typography color="text.secondary">조건에 맞는 추천 문구가 없습니다.</Typography>
        </Paper>
      ) : (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" },
            gap: 1.5,
          }}
        >
          {displayedItems.map((item) => {
            const isCopied = copiedId === item.id;
            return (
              <Paper
                key={item.id}
                elevation={0}
                sx={{
                  p: 2,
                  borderRadius: "14px",
                  border: "1px solid #E6EAEE",
                  bgcolor: "#FFFFFF",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 1.25,
                }}
              >
                <Box>
                  <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 0.9 }}>
                    <Chip
                      label={item.category}
                      size="small"
                      sx={{ bgcolor: "#ECFDF5", color: "#006E43", fontWeight: 700, height: 22 }}
                    />
                    <Chip
                      label={item.target}
                      size="small"
                      variant="outlined"
                      sx={{ height: 22, color: "#4E5968", borderColor: "#E2E8F0" }}
                    />
                    {item.source === "ai_live" && (
                      <Chip
                        label="오늘 이슈 맞춤"
                        size="small"
                        sx={{ height: 22, bgcolor: "#F3EEFF", color: "#6B38FB", fontWeight: 700 }}
                      />
                    )}
                    {item.source === "ai" && (
                      <Chip
                        label="AI 추가"
                        size="small"
                        sx={{ height: 22, bgcolor: "#EEF2FF", color: "#4338CA", fontWeight: 700 }}
                      />
                    )}
                  </Stack>
                  {item.basis && (
                    <Typography sx={{ fontSize: 11.5, color: "#64748B", fontWeight: 600, mb: 0.45 }}>
                      추천 기준 · {item.basis}
                    </Typography>
                  )}
                  <Typography sx={{ fontWeight: 800, fontSize: 14.5, color: "#121314", mb: 0.75 }}>
                    {item.title}
                  </Typography>
                  <Box
                    sx={{
                      p: 1.35,
                      borderRadius: "10px",
                      bgcolor: "#F8FAFC",
                      border: "1px solid #EEF2F6",
                      fontSize: 13.5,
                      lineHeight: 1.65,
                      color: "#1E293B",
                      whiteSpace: "pre-wrap",
                    }}
                  >
                    {item.body}
                  </Box>
                </Box>
                <Stack direction="row" spacing={1} justifyContent="flex-end" flexWrap="wrap" useFlexGap>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={isCopied ? <CheckRoundedIcon /> : <ContentCopyRoundedIcon />}
                    onClick={() => handleCopy(item)}
                  >
                    {isCopied ? "복사됨" : "문구 복사"}
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    color="primary"
                    startIcon={sendingTalkId === item.id ? <CircularProgress size={14} /> : <SendRoundedIcon />}
                    disabled={Boolean(sendingTalkId)}
                    onClick={() => handleSendToTalk(item)}
                  >
                    {sendingTalkId === item.id ? "전달 중…" : "보조개톡으로 보내기"}
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<AutoAwesomeOutlinedIcon />}
                    onClick={() => onCustomizeWithAi?.(item)}
                  >
                    AI로 맞춤 수정
                  </Button>
                </Stack>
              </Paper>
            );
          })}
        </Box>
      )}
    </Box>
  );
}
