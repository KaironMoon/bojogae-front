/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useState } from "react";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import ShuffleRoundedIcon from "@mui/icons-material/ShuffleRounded";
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

export default function KakaoSuggestionsPanel({ isAdmin = false, onCustomizeWithAi, onNotify }) {
  const [period, setPeriod] = useState("daily");
  const [category, setCategory] = useState("ALL");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [poolData, setPoolData] = useState({
    categories: [],
    items: [],
    total_pool_size: 50,
    cached: false,
    cache_key: "",
  });
  const [copiedId, setCopiedId] = useState("");
  const [randomSeed, setRandomSeed] = useState(0);
  const [randomMode, setRandomMode] = useState(false);

  const loadPool = useCallback(async (targetPeriod, targetCategory, targetQuery) => {
    setLoading(true);
    setError("");
    try {
      const data = await assistantApi.listKakaoSuggestions({
        period: targetPeriod,
        category: targetCategory,
        q: targetQuery,
      });
      setPoolData(data);
    } catch (err) {
      setError(extractAssistantError(err, "카톡 추천 문구를 불러오지 못했습니다."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPool(period, category, query);
  }, [period, category, query, loadPool]);

  const displayedItems = useMemo(() => {
    const items = poolData.items || [];
    if (!randomMode || items.length <= 5) return items;
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = (i * 17 + randomSeed * 13 + 7) % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, 5);
  }, [poolData.items, randomMode, randomSeed]);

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

  return (
    <Box sx={{ p: { xs: 1.5, md: 2.5 }, overflowY: "auto", flex: 1 }}>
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
              오늘의 안부 · 이번 주 카톡 문자 추천 (캐시 100종 풀)
            </Typography>
            <Typography sx={{ fontSize: 13, color: "#006E43", mt: 0.3 }}>
              날짜/주차별로 캐시된 100개(데일리 50 + 위클리 50) 실전 문구 중 골라 바로 복사하거나 AI로 고객 맞춤 수정하세요.
            </Typography>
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
              }}
              sx={{ bgcolor: "#FFFFFF", borderRadius: "10px" }}
            >
              <ToggleButton value="daily" sx={{ px: 1.75, fontWeight: 700 }}>
                오늘의 안부 (50)
              </ToggleButton>
              <ToggleButton value="weekly" sx={{ px: 1.75, fontWeight: 700 }}>
                이번 주 카톡 (50)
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
      </Paper>

      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} alignItems={{ sm: "center" }} sx={{ mb: 1.5 }}>
        <TextField
          size="small"
          placeholder="상황, 대상, 키워드 검색 (예: 실손, 비오는날, 부모님, 생일)"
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
                    {item.source === "ai" && (
                      <Chip
                        label="AI 신규"
                        size="small"
                        sx={{ height: 22, bgcolor: "#F3EEFF", color: "#6B38FB", fontWeight: 700 }}
                      />
                    )}
                  </Stack>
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
                <Stack direction="row" spacing={1} justifyContent="flex-end">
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
