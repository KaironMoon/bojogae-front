/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import PlayCircleOutlineRoundedIcon from "@mui/icons-material/PlayCircleOutlineRounded";
import PublicOutlinedIcon from "@mui/icons-material/PublicOutlined";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import ShareOutlinedIcon from "@mui/icons-material/ShareOutlined";
import ShuffleRoundedIcon from "@mui/icons-material/ShuffleRounded";
import WbSunnyOutlinedIcon from "@mui/icons-material/WbSunnyOutlined";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  InputAdornment,
  MenuItem,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";

import MobileCollapsibleInfo from "@/components/MobileCollapsibleInfo";
import { assistantApi, extractAssistantError } from "@/services/assistant-service";
import {
  createTalkComposeHandoff,
  isMobileShareEnvironment,
  launchBojogaeTalk,
  shareMessageOnMobile,
  talkComposeError,
} from "@/services/talk-compose";
import BojogaeTalkButton from "@/components/BojogaeTalkButton";

const REGION_STORAGE_KEY = "bojogae_kakao_weather_region";
const DEFAULT_KR_REGIONS = [
  { code: "seoul", label: "서울", name: "서울특별시" },
  { code: "busan", label: "부산", name: "부산광역시" },
  { code: "daegu", label: "대구", name: "대구광역시" },
  { code: "incheon", label: "인천", name: "인천광역시" },
  { code: "gwangju", label: "광주", name: "광주광역시" },
  { code: "daejeon", label: "대전", name: "대전광역시" },
  { code: "ulsan", label: "울산", name: "울산광역시" },
  { code: "sejong", label: "세종", name: "세종특별자치시" },
  { code: "gyeonggi", label: "경기", name: "경기도" },
  { code: "gangwon", label: "강원", name: "강원특별자치도" },
  { code: "chungbuk", label: "충북", name: "충청북도" },
  { code: "chungnam", label: "충남", name: "충청남도" },
  { code: "jeonbuk", label: "전북", name: "전북특별자치도" },
  { code: "jeonnam", label: "전남", name: "전라남도" },
  { code: "gyeongbuk", label: "경북", name: "경상북도" },
  { code: "gyeongnam", label: "경남", name: "경상남도" },
  { code: "jeju", label: "제주", name: "제주특별자치도" },
];

function readStoredRegion() {
  try {
    const saved = window.localStorage.getItem(REGION_STORAGE_KEY) || "";
    return DEFAULT_KR_REGIONS.some((item) => item.code === saved) ? saved : "";
  } catch {
    return "";
  }
}

export default function KakaoSuggestionsPanel({ isAdmin = false, onCustomizeWithAi, onNotify }) {
  const navigate = useNavigate();
  const theme = useTheme();
  const isCompact = useMediaQuery(theme.breakpoints.down("md"));
  const isMobileShare = isMobileShareEnvironment();
  const [period, setPeriod] = useState("daily");
  const [category, setCategory] = useState("ALL");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedRegion, setSelectedRegion] = useState(readStoredRegion);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [poolData, setPoolData] = useState({
    categories: [],
    items: [],
    region: null,
    available_regions: [],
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
  const [showFallbackWhileGenerating, setShowFallbackWhileGenerating] = useState(false);
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [generatingYoutube, setGeneratingYoutube] = useState(false);
  const [customWeeklyData, setCustomWeeklyData] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const loadPool = useCallback(
    async (targetPeriod, targetCategory, targetQuery, targetRegion, { silent = false } = {}) => {
      if (!silent) {
        setLoading(true);
        setError("");
      }
      try {
        const data = await assistantApi.listKakaoSuggestions({
          period: targetPeriod,
          category: targetCategory,
          q: targetQuery,
          region: targetRegion,
        });
        setPoolData(data);
      } catch (err) {
        if (!silent) {
          setError(extractAssistantError(err, "카톡 추천 문구를 불러오지 못했습니다."));
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadPool(period, category, debouncedQuery, selectedRegion);
  }, [period, category, debouncedQuery, selectedRegion, loadPool]);

  useEffect(() => {
    if (!poolData.ai_generating) return undefined;
    let cancelled = false;
    let attempts = 0;
    const timer = setInterval(async () => {
      if (cancelled || attempts >= 25) {
        clearInterval(timer);
        return;
      }
      attempts += 1;
      try {
        const data = await assistantApi.listKakaoSuggestions({
          period,
          category,
          q: debouncedQuery,
          region: selectedRegion,
        });
        if (!cancelled) {
          setPoolData(data);
          if (!data.ai_generating) clearInterval(timer);
        }
      } catch {
        /* Keep curated pool visible even if background refresh fails. */
      }
    }, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [poolData.ai_generating, period, category, debouncedQuery, selectedRegion]);

  const handleRegionChange = (event) => {
    const nextRegion = event.target.value;
    setSelectedRegion(nextRegion);
    setCustomWeeklyData(null);
    setShowFallbackWhileGenerating(false);
    setCategory("ALL");
    try {
      if (nextRegion) {
        window.localStorage.setItem(REGION_STORAGE_KEY, nextRegion);
      } else {
        window.localStorage.removeItem(REGION_STORAGE_KEY);
      }
    } catch {
      /* Ignore storage quota or privacy-mode errors. */
    }
  };

  const activeData = customWeeklyData || poolData;

  const hasLiveItems = useMemo(
    () =>
      (activeData.live_item_count || 0) > 0 ||
      (activeData.items || []).some((i) => i.source === "ai_live" || i.source === "ai" || i.source === "youtube_custom"),
    [activeData.items, activeData.live_item_count]
  );

  const displayedItems = useMemo(() => {
    let items = activeData.items || [];
    if (!customWeeklyData && hasLiveItems) {
      items = items.filter((item) => item.source === "ai_live" || item.source === "ai" || item.source === "youtube_custom");
    } else if (liveOnly) {
      items = items.filter((item) => item.source === "ai_live" || item.source === "ai" || item.source === "youtube_custom");
    }
    if (customWeeklyData && category !== "ALL") {
      items = items.filter((item) => item.category === category);
    }
    if (customWeeklyData && debouncedQuery.trim()) {
      const needle = debouncedQuery.trim().toLowerCase();
      items = items.filter(
        (item) =>
          String(item.title || "").toLowerCase().includes(needle) ||
          String(item.body || "").toLowerCase().includes(needle) ||
          String(item.target || "").toLowerCase().includes(needle) ||
          String(item.basis || "").toLowerCase().includes(needle) ||
          (item.tags || []).some((t) => String(t).toLowerCase().includes(needle))
      );
    }
    if (!randomMode || items.length <= 5) return items;
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = (i * 17 + randomSeed * 13 + 7) % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, 5);
  }, [activeData.items, liveOnly, hasLiveItems, customWeeklyData, category, debouncedQuery, randomMode, randomSeed]);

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
      if (isMobileShare) {
        const result = await shareMessageOnMobile({ text: item.body });
        if (result.status === "cancelled") {
          return;
        }
        if (result.status === "copied") {
          onNotify?.(
            "info",
            "현재 브라우저에서 바로 공유를 지원하지 않아 문구를 클립보드에 복사했습니다. 카카오톡에 붙여넣어 발송해 주세요.",
          );
          return;
        }
        onNotify?.("success", "공유 창을 열었습니다. 카카오톡에서 대화방을 선택해 발송해 주세요.");
        return;
      }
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
      const targetCount = 10;
      const data = await assistantApi.refreshKakaoSuggestions(period, targetCount, selectedRegion);
      setPoolData(data);
      setCustomWeeklyData(null);
      setRandomMode(false);
      onNotify?.(
        "success",
        period === "weekly"
          ? `최신 건강 유튜브 기반 주간문자 ${data.added_count || targetCount}세트를 새로 생성했습니다.`
          : `최신 건강 유튜브 기반 오늘의 안부 ${data.added_count || targetCount}세트를 새로 생성했습니다.`
      );
    } catch (err) {
      onNotify?.("error", extractAssistantError(err, "AI 추천 문구 생성에 실패했습니다."));
    } finally {
      setRefreshing(false);
    }
  };

  const handleGenerateFromYoutube = async () => {
    const trimmed = youtubeUrl.trim();
    if (!trimmed) {
      onNotify?.("warning", "유튜브 영상 링크를 입력해 주세요.");
      return;
    }
    setGeneratingYoutube(true);
    setError("");
    try {
      const data = await assistantApi.generateWeeklyFromYoutube(trimmed, 10, period, selectedRegion);
      setCustomWeeklyData(data);
      setCategory("ALL");
      setRandomMode(false);
      setLiveOnly(false);
      onNotify?.(
        "success",
        period === "weekly"
          ? "입력하신 유튜브 영상으로 주간문자 10세트를 생성했습니다."
          : "입력하신 유튜브 영상으로 오늘의 안부 10세트를 생성했습니다."
      );
    } catch (err) {
      onNotify?.("error", extractAssistantError(err, "유튜브 링크로 문자 세트를 생성하지 못했습니다."));
    } finally {
      setGeneratingYoutube(false);
    }
  };

  const liveContext = activeData.context;
  const industryNews = liveContext?.industry_news || [];
  const koreaNews = liveContext?.korea_news || [];
  const weather = liveContext?.weather;
  const recommendedVideos = activeData.videos || [];
  const availableRegions = activeData.available_regions?.length
    ? activeData.available_regions
    : DEFAULT_KR_REGIONS;
  const activeRegion = liveContext?.region || activeData.region || null;
  const regionLabel = activeRegion?.label || weather?.region_label || "접속 지역";
  const autoRegionOptionLabel =
    !selectedRegion && activeRegion?.source === "ip"
      ? `접속 지역 자동 (${activeRegion.label}${activeRegion.detected_city ? ` · ${activeRegion.detected_city}` : ""})`
      : !selectedRegion && activeRegion?.source === "fallback"
        ? `접속 지역 자동 (${activeRegion.label} 기본)`
        : "접속 지역 자동";

  return (
    <Box
      sx={{
        p: { xs: 1.5, md: 2.5 },
        flex: 1,
        minWidth: 0,
        width: "100%",
        maxWidth: "100%",
        boxSizing: "border-box",
        overflowX: "clip",
      }}
    >
      {isCompact && (
        <Paper
          elevation={0}
          sx={{
            p: 1.25,
            mb: 1.1,
            borderRadius: "12px",
            border: "1px solid #D1FAE5",
            bgcolor: "#ECFDF5",
          }}
        >
          <Stack direction="row" spacing={0.85} alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap>
            <TextField
              select
              size="small"
              value={selectedRegion}
              onChange={handleRegionChange}
              aria-label="날씨 기준 지역"
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start" sx={{ mr: 0.2 }}>
                    <LocationOnOutlinedIcon sx={{ fontSize: 15, color: "#006E43" }} />
                  </InputAdornment>
                ),
              }}
              SelectProps={{ displayEmpty: true }}
              sx={{
                minWidth: 118,
                flex: "1 1 118px",
                bgcolor: "#FFFFFF",
                borderRadius: "10px",
                "& .MuiSelect-select": { fontSize: 12.5, fontWeight: 700, py: 0.6 },
              }}
            >
              <MenuItem value="">{autoRegionOptionLabel}</MenuItem>
              {availableRegions.map((item) => (
                <MenuItem key={item.code} value={item.code}>
                  {item.label}
                </MenuItem>
              ))}
            </TextField>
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
                setShowFallbackWhileGenerating(false);
                setCustomWeeklyData(null);
              }}
              sx={{ bgcolor: "#FFFFFF", borderRadius: "10px", flexShrink: 0 }}
            >
              <ToggleButton value="daily" sx={{ px: 1.15, py: 0.55, fontSize: 12, fontWeight: 700 }}>
                {`오늘${period === "daily" && activeData.total_pool_size ? ` (${activeData.total_pool_size})` : ""}`}
              </ToggleButton>
              <ToggleButton value="weekly" sx={{ px: 1.15, py: 0.55, fontSize: 12, fontWeight: 700 }}>
                {`주간${period === "weekly" && activeData.total_pool_size ? ` (${activeData.total_pool_size})` : ""}`}
              </ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        </Paper>
      )}

      <MobileCollapsibleInfo
        title="오늘의 추천 기준 · 날씨·뉴스"
        badge={weather ? regionLabel : liveContext?.season || undefined}
        defaultOpen={false}
        sx={{ mb: 1.1 }}
      >
      <Paper
        elevation={0}
        sx={{
          p: { xs: 1.5, md: 2 },
          mb: { xs: 0, md: 2 },
          borderRadius: "14px",
          border: "1px solid #D1FAE5",
          bgcolor: "#ECFDF5",
          minWidth: 0,
          maxWidth: "100%",
          overflow: "hidden",
        }}
      >
        <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" spacing={1.5} alignItems={{ md: "center" }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: 800, fontSize: 16, color: "#075A3E" }}>
              오늘의 안부 · 이번 주 카톡 문자 추천
            </Typography>
            <Typography sx={{ fontSize: 13, color: "#006E43", mt: 0.3 }}>
              {period === "weekly"
                ? `매주 월요일 고객 발송용 주간문자 10세트입니다. ${regionLabel} 이번 주 예보와 최근 건강 유튜브 10편 요약·링크가 매칭되며, 원하는 유튜브 링크로 바로 맞춤 생성할 수 있습니다.`
                : `오늘 날짜·실시간 ${regionLabel} 날씨·최신 뉴스와 최근 건강 유튜브 10편 요약·링크를 매칭한 오늘의 안부 10세트입니다. 원하는 유튜브 링크로도 바로 생성할 수 있습니다.`}
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
              <Typography sx={{ fontSize: 12, color: "#065F46", fontWeight: 600 }}>
                {isMobileShare
                  ? "모바일에서는 카톡 공유하기 버튼으로 기기 공유 창을 열어 카카오톡에 바로 문구를 전달할 수 있습니다. ([[[이름]]] 호칭은 공유 시 자동 제거)"
                  : "보조개톡(설치형)이 PC에 설치되어 있으면 메시지 작성창으로 바로 전달됩니다."}
              </Typography>
              {!isMobileShare && (
                <Button
                  component={Link}
                  to="/talk/download"
                  size="small"
                  variant="text"
                  sx={{ minWidth: 0, p: 0, fontSize: 12, fontWeight: 800, color: "#075A3E", textDecoration: "underline" }}
                >
                  설치형 다운로드
                </Button>
              )}
            </Stack>
          </Box>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
            <TextField
              select
              size="small"
              value={selectedRegion}
              onChange={handleRegionChange}
              aria-label="날씨 기준 지역"
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start" sx={{ mr: 0.25 }}>
                    <LocationOnOutlinedIcon sx={{ fontSize: 16, color: "#006E43" }} />
                  </InputAdornment>
                ),
              }}
              SelectProps={{ displayEmpty: true }}
              sx={{
                minWidth: 150,
                maxWidth: 240,
                bgcolor: "#FFFFFF",
                borderRadius: "10px",
                "& .MuiSelect-select": { fontSize: 13, fontWeight: 700, py: 0.75 },
              }}
            >
              <MenuItem value="">{autoRegionOptionLabel}</MenuItem>
              {availableRegions.map((item) => (
                <MenuItem key={item.code} value={item.code}>
                  {item.label}
                </MenuItem>
              ))}
            </TextField>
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
                setShowFallbackWhileGenerating(false);
                setCustomWeeklyData(null);
              }}
              sx={{ bgcolor: "#FFFFFF", borderRadius: "10px", maxWidth: "100%" }}
            >
              <ToggleButton value="daily" sx={{ px: { xs: 1.25, sm: 1.75 }, fontWeight: 700 }}>
                {`오늘의 안부${period === "daily" && activeData.total_pool_size ? ` (${activeData.total_pool_size})` : ""}`}
              </ToggleButton>
              <ToggleButton value="weekly" sx={{ px: { xs: 1.25, sm: 1.75 }, fontWeight: 700 }}>
                {`이번 주 카톡${period === "weekly" && activeData.total_pool_size ? ` (${activeData.total_pool_size})` : ""}`}
              </ToggleButton>
            </ToggleButtonGroup>
            {isAdmin && (
              <Button
                size="small"
                variant="outlined"
                startIcon={refreshing ? <CircularProgress size={14} /> : <RefreshRoundedIcon />}
                onClick={handleAiRefresh}
                data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={refreshing}
                sx={{ bgcolor: "#FFFFFF" }}
              >
                {period === "weekly" ? "주간문자 10세트 새로고침" : "오늘의 안부 10세트 새로고침"}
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
                sx={{ maxWidth: "100%", bgcolor: "#FFFFFF", color: "#065F46", fontWeight: 600, border: "1px solid #A7F3D0" }}
              />
              {weather && (
                <Chip
                  icon={<WbSunnyOutlinedIcon sx={{ fontSize: 15 }} />}
                  label={period === "weekly" ? weather.week_summary : weather.summary}
                  size="small"
                  sx={{ maxWidth: "100%", bgcolor: "#FFFFFF", color: "#0369A1", fontWeight: 600, border: "1px solid #BAE6FD" }}
                />
              )}
              <Chip
                label={period === "weekly" ? "이번 주 예보·시즌 외 문구 자동 제외" : "오늘 날씨·시즌 외 문구 자동 제외"}
                size="small"
                sx={{ maxWidth: "100%", bgcolor: "#D1FAE5", color: "#065F46", fontWeight: 600, fontSize: 11.5 }}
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
                      maxWidth: { xs: "100%", sm: 280 },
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
                      maxWidth: { xs: "100%", sm: 300 },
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
      </MobileCollapsibleInfo>

      <MobileCollapsibleInfo
        title={period === "weekly" ? "유튜브로 주간문자 만들기" : "유튜브로 오늘의 안부 만들기"}
        defaultOpen={false}
        sx={{ mb: 1.25 }}
      >
      <Paper
        elevation={0}
        sx={{
          p: { xs: 1.5, md: 1.75 },
          mb: { xs: 0, md: 1.75 },
          borderRadius: "14px",
          border: "1px solid #E2E8F0",
          bgcolor: "#FFFFFF",
          minWidth: 0,
          maxWidth: "100%",
          overflow: "hidden",
        }}
      >
        <Stack direction={{ xs: "column", md: "row" }} spacing={1.25} alignItems={{ md: "center" }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.5 }}>
              <PlayCircleOutlineRoundedIcon sx={{ fontSize: 18, color: "#006E43" }} />
              <Typography sx={{ fontWeight: 800, fontSize: 13.5, color: "#121314" }}>
                {period === "weekly" ? "유튜브 링크로 주간문자 10세트 만들기" : "유튜브 링크로 오늘의 안부 10세트 만들기"}
              </Typography>
            </Stack>
            <Typography sx={{ fontSize: 12, color: "#64748B", mb: 1 }}>
              고객에게 공유하고 싶은 건강 유튜브 링크를 붙여넣으면 영상 요약(100자 내외)과 10가지 테마 인사말이 반영된 10세트를 바로 생성합니다.
            </Typography>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
              <TextField data-guide-field="url"
                size="small"
                fullWidth
                placeholder="유튜브 링크 입력 (예: https://youtu.be/... 또는 https://www.youtube.com/watch?v=...)"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !generatingYoutube) {
                    e.preventDefault();
                    handleGenerateFromYoutube();
                  }
                }}
              />
              <Button
                variant="contained"
                size="small"
                data-disabled-reason="유튜브 주소를 입력해 주세요." data-focus-field="url"
                disabled={generatingYoutube || !youtubeUrl.trim()}
                startIcon={generatingYoutube ? <CircularProgress size={14} color="inherit" /> : <AutoAwesomeOutlinedIcon />}
                onClick={handleGenerateFromYoutube}
                sx={{ whiteSpace: "nowrap", px: 2, fontWeight: 700 }}
              >
                {generatingYoutube ? "생성 중…" : "10세트 생성"}
              </Button>
            </Stack>
          </Box>
        </Stack>
        {customWeeklyData && (
          <Alert
            severity="success"
            sx={{ mt: 1.25, py: 0.4, "& .MuiAlert-message": { minWidth: 0, overflowWrap: "anywhere" } }}
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => {
                  setCustomWeeklyData(null);
                  setCategory("ALL");
                }}
              >
                자동 추천으로 돌아가기
              </Button>
            }
          >
            직접 입력한 영상({customWeeklyData.video?.title || "유튜브 영상"} · {customWeeklyData.video?.channel || ""}) 기준으로 생성된 10세트를 보고 있습니다.
          </Alert>
        )}
      </Paper>
      </MobileCollapsibleInfo>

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

      <Box
        className={isCompact ? "assistant-chip-strip" : undefined}
        sx={{
          mb: 1.75,
          ...(!isCompact ? { display: "flex", flexWrap: "wrap", gap: 0.75 } : {}),
        }}
      >
        <Chip
          label="전체"
          size="small"
          clickable
          color={category === "ALL" ? "primary" : "default"}
          variant={category === "ALL" ? "filled" : "outlined"}
          onClick={() => setCategory("ALL")}
        />
        {(activeData.categories || []).map((cat) => (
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
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {activeData.ai_generating && !loading && (
        <Alert severity="info" icon={<CircularProgress size={16} />} sx={{ mb: 2 }}>
          {period === "weekly"
            ? "이번 주 건강 유튜브 영상 검색 및 주간문자 10세트를 생성 중입니다. 기본 추천 문구를 먼저 복사해 사용하실 수 있으며 완료 시 자동 반영됩니다."
            : "최신 건강 유튜브 영상 검색 및 오늘의 안부 10세트를 생성 중입니다. 기본 추천 문구를 먼저 복사해 사용하실 수 있으며 완료 시 자동 반영됩니다."}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ py: 6, display: "grid", placeItems: "center" }}>
          <CircularProgress size={28} />
        </Box>
      ) : activeData.ai_generating && !hasLiveItems && !showFallbackWhileGenerating ? (
        <Paper
          elevation={0}
          sx={{
            p: { xs: 3, sm: 4 },
            textAlign: "center",
            borderRadius: "14px",
            border: "1px solid #A7F3D0",
            bgcolor: "#F0FDF4",
          }}
        >
          <CircularProgress size={28} sx={{ mb: 1.5, color: "#006E43" }} />
          <Typography sx={{ fontWeight: 800, fontSize: 15, color: "#075A3E", mb: 0.6 }}>
            {period === "weekly"
              ? "이번 주 건강 유튜브 10편 요약·링크 기반 주간문자 10세트를 생성하고 있습니다…"
              : "오늘 날짜·지역 날씨와 최신 건강 유튜브 10편 요약·링크를 반영해 10세트를 생성하고 있습니다…"}
          </Typography>
          <Typography sx={{ fontSize: 12.8, color: "#065F46", mb: 1.75 }}>
            보통 15~25초 정도 소요되며 완료되는 대로 자동 표시됩니다.
          </Typography>
          <Button
            size="small"
            variant="outlined"
            onClick={() => setShowFallbackWhileGenerating(true)}
            sx={{ bgcolor: "#FFFFFF", borderColor: "#6EE7B7", color: "#006E43", fontWeight: 700 }}
          >
            기다리는 동안 기본 안부 문구 먼저 보기
          </Button>
        </Paper>
      ) : displayedItems.length === 0 ? (
        <Paper elevation={0} sx={{ p: 4, textAlign: "center", borderRadius: "14px", border: "1px solid #E6EAEE" }}>
          <Typography color="text.secondary">조건에 맞는 추천 문구가 없습니다.</Typography>
        </Paper>
      ) : (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" },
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
                  p: { xs: 1.5, sm: 2 },
                  borderRadius: "14px",
                  border: "1px solid #E6EAEE",
                  bgcolor: "#FFFFFF",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 1.25,
                  minWidth: 0,
                  maxWidth: "100%",
                  overflow: "hidden",
                }}
              >
                <Box sx={{ minWidth: 0 }}>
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
                    <Typography
                      sx={{
                        fontSize: 11.5,
                        color: "#64748B",
                        fontWeight: 600,
                        mb: 0.45,
                        overflowWrap: "anywhere",
                        wordBreak: "break-word",
                      }}
                    >
                      추천 기준 · {item.basis}
                    </Typography>
                  )}
                  <Typography
                    sx={{
                      fontWeight: 800,
                      fontSize: 14.5,
                      color: "#121314",
                      mb: 0.75,
                      overflowWrap: "anywhere",
                      wordBreak: "break-word",
                    }}
                  >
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
                      minWidth: 0,
                      maxWidth: "100%",
                      overflowWrap: "anywhere",
                      wordBreak: "break-word",
                    }}
                  >
                    {item.body}
                  </Box>
                  {item.video?.url && (
                    <Stack
                      direction="row"
                      spacing={0.75}
                      alignItems="center"
                      sx={{
                        mt: 0.9,
                        px: 1.1,
                        py: 0.7,
                        borderRadius: "8px",
                        bgcolor: "#F1F5F9",
                        border: "1px solid #E2E8F0",
                        minWidth: 0,
                        maxWidth: "100%",
                        overflow: "hidden",
                      }}
                    >
                      <PlayCircleOutlineRoundedIcon sx={{ fontSize: 16, color: "#DC2626", flexShrink: 0 }} />
                      <Typography
                        component="a"
                        href={item.video.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        noWrap
                        sx={{
                          flex: 1,
                          minWidth: 0,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          fontSize: 12,
                          fontWeight: 600,
                          color: "#0F172A",
                          textDecoration: "none",
                          "&:hover": { textDecoration: "underline" },
                        }}
                      >
                        {`#${item.video.index || 1} ${item.video.title}`}
                      </Typography>
                      {item.video.duration_text && (
                        <Chip
                          label={item.video.duration_text}
                          size="small"
                          sx={{ height: 20, fontSize: 11, bgcolor: "#FFFFFF", color: "#475569", flexShrink: 0 }}
                        />
                      )}
                      <OpenInNewRoundedIcon sx={{ fontSize: 13, color: "#64748B", flexShrink: 0 }} />
                    </Stack>
                  )}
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
                  <BojogaeTalkButton
                    size="small"
                    icon={isMobileShare ? <ShareOutlinedIcon sx={{ fontSize: 15 }} /> : null}
                    loading={sendingTalkId === item.id}
                    data-disabled-reason="발송 중입니다. 발송이 끝난 후 다시 시도해 주세요." disabled={Boolean(sendingTalkId)}
                    onClick={() => handleSendToTalk(item)}
                  >
                    {sendingTalkId === item.id
                      ? isMobileShare
                        ? "공유 중…"
                        : "전달 중…"
                      : isMobileShare
                        ? "카톡 공유하기"
                        : "보조개톡으로 보내기"}
                  </BojogaeTalkButton>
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

      {recommendedVideos.length > 0 && (
        <Paper
          elevation={0}
          sx={{
            mt: 2.5,
            p: { xs: 1.5, sm: 2 },
            borderRadius: "14px",
            border: "1px solid #E2E8F0",
            bgcolor: "#FFFFFF",
            minWidth: 0,
            maxWidth: "100%",
            overflow: "hidden",
          }}
        >
          <Stack direction="row" spacing={0.8} alignItems="center" sx={{ mb: 1.5 }}>
            <PlayCircleOutlineRoundedIcon sx={{ fontSize: 20, color: "#DC2626" }} />
            <Typography sx={{ fontWeight: 800, fontSize: 15, color: "#121314" }}>
              추천 건강 유튜브 영상 상세 정보 ({recommendedVideos.length}편)
            </Typography>
          </Stack>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" },
              gap: 1.25,
            }}
          >
            {recommendedVideos.map((video, idx) => (
              <Paper
                key={video.video_id || video.url || idx}
                elevation={0}
                sx={{
                  p: 1.25,
                  borderRadius: "12px",
                  border: "1px solid #E6EAEE",
                  bgcolor: "#F8FAFC",
                  display: "flex",
                  gap: 1.25,
                  alignItems: "flex-start",
                  minWidth: 0,
                  maxWidth: "100%",
                  overflow: "hidden",
                }}
              >
                {video.thumbnail_url && (
                  <Box
                    component="a"
                    href={video.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{ flexShrink: 0, display: "block" }}
                  >
                    <Box
                      component="img"
                      src={video.thumbnail_url}
                      alt={video.title}
                      loading="lazy"
                      sx={{
                        width: { xs: 88, sm: 112 },
                        height: { xs: 52, sm: 64 },
                        objectFit: "cover",
                        borderRadius: "8px",
                        border: "1px solid #CBD5E1",
                        display: "block",
                      }}
                    />
                  </Box>
                )}
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Stack direction="row" spacing={0.6} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 0.4 }}>
                    <Chip
                      label={`#${video.index || idx + 1}`}
                      size="small"
                      sx={{ height: 20, fontSize: 11, fontWeight: 800, bgcolor: "#ECFDF5", color: "#006E43" }}
                    />
                    {video.duration_text && (
                      <Chip
                        label={video.duration_text}
                        size="small"
                        variant="outlined"
                        sx={{ height: 20, fontSize: 11, bgcolor: "#FFFFFF" }}
                      />
                    )}
                    {video.published_at && (
                      <Typography sx={{ fontSize: 11.5, color: "#64748B" }}>{video.published_at}</Typography>
                    )}
                  </Stack>
                  <Typography
                    component="a"
                    href={video.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{
                      display: "block",
                      fontWeight: 700,
                      fontSize: 13.3,
                      color: "#0F172A",
                      textDecoration: "none",
                      lineHeight: 1.4,
                      overflowWrap: "anywhere",
                      wordBreak: "break-word",
                      "&:hover": { color: "#006E43", textDecoration: "underline" },
                    }}
                  >
                    {video.title}
                  </Typography>
                  <Typography sx={{ fontSize: 12, color: "#475569", mt: 0.3, overflowWrap: "anywhere", wordBreak: "break-word" }}>
                    {video.channel}
                    {video.subscriber_text ? ` · ${video.subscriber_text}` : ""}
                  </Typography>
                  {video.selection_reason && (
                    <Typography sx={{ fontSize: 12, color: "#065F46", mt: 0.4, overflowWrap: "anywhere", wordBreak: "break-word" }}>
                      선정 이유: {video.selection_reason}
                    </Typography>
                  )}
                  <Typography
                    component="a"
                    href={video.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    noWrap
                    sx={{
                      display: "block",
                      minWidth: 0,
                      maxWidth: "100%",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      fontSize: 11.5,
                      color: "#0369A1",
                      mt: 0.35,
                      textDecoration: "underline",
                    }}
                  >
                    {video.url}
                  </Typography>
                </Box>
              </Paper>
            ))}
          </Box>
        </Paper>
      )}
    </Box>
  );
}
