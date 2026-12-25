import AttachFileRoundedIcon from "@mui/icons-material/AttachFileRounded";
import CampaignRoundedIcon from "@mui/icons-material/CampaignRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import PushPinOutlinedIcon from "@mui/icons-material/PushPinOutlined";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import { Box, Button, Chip, CircularProgress, Divider, IconButton, InputAdornment, Paper, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { categoryLabel } from "@/services/board-config";
import { listBoardPosts } from "@/services/board-service";
import { openKnowledgeDrawer } from "@/services/knowledge-drawer";
import { seoulTodayString } from "@/services/proposal-popup-notice-service";

const STORAGE_KEY_PREFIX = "bojogae_proposals_latest_news_dismissed_date:";
const BOARD_BADGES = {
  notices: { label: "공지", bgcolor: "rgba(37, 99, 235, 0.12)", color: "#1D4ED8" },
  "industry-news": { label: "소식", bgcolor: "rgba(217, 119, 6, 0.14)", color: "#B45309" },
};

function dismissedStorageKey(userId) {
  return `${STORAGE_KEY_PREFIX}${userId ?? "anon"}`;
}

function formatShortDate(value) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  const yyyy = parsed.getFullYear();
  const mm = String(parsed.getMonth() + 1).padStart(2, "0");
  const dd = String(parsed.getDate()).padStart(2, "0");
  return `${yyyy}.${mm}.${dd}`;
}

export default function ProposalLatestNewsWidget({ userId, hidden = false }) { // eslint-disable-line react/prop-types
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("news");
  const [knowledgeItems, setKnowledgeItems] = useState([]);
  const [knowledgeLoaded, setKnowledgeLoaded] = useState(false);
  const [knowledgeLoading, setKnowledgeLoading] = useState(false);
  const [knowledgeQuery, setKnowledgeQuery] = useState("");

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      listBoardPosts("notices", { page: 1 }),
      listBoardPosts("industry-news", { page: 1 }),
    ]).then(([noticesRes, newsRes]) => {
      if (!active) return;
      const merged = [];
      if (noticesRes.status === "fulfilled") {
        for (const post of noticesRes.value?.items || []) {
          merged.push({ ...post, board_type: "notices" });
        }
      }
      if (newsRes.status === "fulfilled") {
        for (const post of newsRes.value?.items || []) {
          merged.push({ ...post, board_type: "industry-news" });
        }
      }
      merged.sort((a, b) => {
        if (Boolean(a.is_pinned) !== Boolean(b.is_pinned)) {
          return a.is_pinned ? -1 : 1;
        }
        return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
      });
      setItems(merged.slice(0, 6));
      setLoaded(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!loaded || items.length === 0) return undefined;
    try {
      if (localStorage.getItem(dismissedStorageKey(userId)) === seoulTodayString()) {
        return undefined;
      }
    } catch {
      // Ignore storage access errors and still allow the daily slide preview.
    }
    const timerId = setTimeout(() => {
      setOpen(true);
    }, 350);
    return () => clearTimeout(timerId);
  }, [items.length, loaded, userId]);

  useEffect(() => {
    if (activeTab !== "knowledge" || knowledgeLoaded || knowledgeLoading) return undefined;
    let active = true;
    setKnowledgeLoading(true);
    listBoardPosts("insurance-knowledge", { page: 1 })
      .then((res) => {
        if (!active) return;
        setKnowledgeItems(Array.isArray(res?.items) ? res.items : []);
        setKnowledgeLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setKnowledgeLoaded(true);
      })
      .finally(() => {
        if (active) setKnowledgeLoading(false);
      });
    return () => { active = false; };
  }, [activeTab, knowledgeLoaded, knowledgeLoading]);

  const filteredKnowledge = useMemo(() => {
    const q = knowledgeQuery.trim().toLowerCase();
    if (!q) return knowledgeItems;
    return knowledgeItems.filter((item) => {
      const hay = `${item.title || ""} ${item.summary || ""} ${categoryLabel("insurance-knowledge", item.category)}`.toLowerCase();
      return hay.includes(q);
    });
  }, [knowledgeItems, knowledgeQuery]);

  const handleHide = () => {
    try {
      localStorage.setItem(dismissedStorageKey(userId), seoulTodayString());
    } catch {
      // Ignore storage access errors.
    }
    setOpen(false);
  };

  if (hidden || (loaded && items.length === 0)) {
    return null;
  }

  return (
    <>
      {!open && (
        <Button
          variant="contained"
          aria-label="최신 소식 및 상담자료 열기"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          sx={{
            position: "fixed",
            right: 0,
            top: { xs: 84, md: 102 },
            zIndex: (theme) => theme.zIndex.drawer - 1,
            writingMode: "vertical-rl",
            minWidth: 40,
            px: 1,
            py: 1.75,
            borderRadius: "12px 0 0 12px",
            letterSpacing: 2,
            background: "linear-gradient(180deg, #1e293b 0%, #334155 100%)",
            color: "#f8fafc",
            boxShadow: "0 8px 24px rgba(15, 23, 42, 0.22)",
            opacity: 1,
            transition: "transform 180ms ease",
            "&:hover": {
              background: "linear-gradient(180deg, #0f172a 0%, #1e293b 100%)",
            },
          }}
        >
          소식·자료
        </Button>
      )}

      <Box
        role="region"
        aria-label="최신 소식"
        aria-hidden={!open}
        sx={{
          position: "fixed",
          right: 0,
          top: { xs: 78, md: 96 },
          zIndex: (theme) => theme.zIndex.drawer + 1,
          width: { xs: "min(480px, 92vw)", sm: 510 },
          pointerEvents: open ? "auto" : "none",
          transform: open ? "translateX(0)" : "translateX(calc(100% + 16px))",
          opacity: open ? 1 : 0,
          transition: "transform 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease",
        }}
      >
        <Paper
          elevation={0}
          sx={{
            bgcolor: "#FFFFFF",
            borderRadius: "14px 0 0 14px",
            border: "1px solid rgba(15, 23, 42, 0.14)",
            borderRight: "none",
            boxShadow: "0 12px 32px rgba(15, 23, 42, 0.14)",
            overflow: "hidden",
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{ px: 1.5, py: 1, bgcolor: "#F8FAFC", gap: 1 }}
          >
            <Stack direction="row" alignItems="center" spacing={0.5}>
              <Button
                type="button"
                size="small"
                onClick={() => setActiveTab("news")}
                startIcon={<CampaignRoundedIcon sx={{ fontSize: "15px !important" }} />}
                sx={{
                  borderRadius: 99,
                  px: 1.15,
                  py: 0.3,
                  minHeight: 28,
                  fontSize: "0.75rem",
                  fontWeight: 850,
                  bgcolor: activeTab === "news" ? "#1e293b" : "transparent",
                  color: activeTab === "news" ? "#ffffff" : "#475569",
                  "&:hover": { bgcolor: activeTab === "news" ? "#0f172a" : "#e2e8f0" },
                }}
              >
                최신 소식
              </Button>
              <Button
                type="button"
                size="small"
                onClick={() => setActiveTab("knowledge")}
                startIcon={<MenuBookRoundedIcon sx={{ fontSize: "15px !important" }} />}
                sx={{
                  borderRadius: 99,
                  px: 1.15,
                  py: 0.3,
                  minHeight: 28,
                  fontSize: "0.75rem",
                  fontWeight: 850,
                  bgcolor: activeTab === "knowledge" ? "#6B38FB" : "#F5F3FF",
                  color: activeTab === "knowledge" ? "#ffffff" : "#5B21B6",
                  border: activeTab === "knowledge" ? "1px solid #6B38FB" : "1px solid #DDD6FE",
                  "&:hover": { bgcolor: activeTab === "knowledge" ? "#5b21b6" : "#EDE9FE" },
                }}
              >
                상담자료 {knowledgeItems.length > 0 ? knowledgeItems.length : 21}
              </Button>
            </Stack>
            <Stack direction="row" alignItems="center" spacing={0.5}>
              <Button
                component={Link}
                to={activeTab === "knowledge" ? "/boards/insurance-knowledge" : "/boards/notices"}
                size="small"
                sx={{ minWidth: "auto", px: 0.75, fontSize: "0.75rem", fontWeight: 700 }}
              >
                전체보기
              </Button>
              <Tooltip title="오늘 하루 숨기기">
                <Button
                  size="small"
                  color="inherit"
                  onClick={handleHide}
                  endIcon={<ChevronRightRoundedIcon sx={{ fontSize: 16 }} />}
                  sx={{ minWidth: "auto", px: 0.75, fontSize: "0.75rem", fontWeight: 700, color: "text.secondary" }}
                >
                  숨기기
                </Button>
              </Tooltip>
            </Stack>
          </Stack>

          <Divider />

          {activeTab === "news" ? (
            <Stack divider={<Divider flexItem />} sx={{ maxHeight: 310, overflowY: "auto" }}>
              {items.map((item) => {
                const badge = BOARD_BADGES[item.board_type] || BOARD_BADGES.notices;
                return (
                  <Box
                    key={`${item.board_type}-${item.id}`}
                    component={Link}
                    to={`/boards/${item.board_type}/${item.id}`}
                    sx={{
                      display: "block",
                      px: 1.75,
                      py: 1,
                      textDecoration: "none",
                      color: "inherit",
                      "&:hover": { bgcolor: "rgba(37, 99, 235, 0.06)" },
                    }}
                  >
                    <Stack direction="row" alignItems="center" spacing={0.6} sx={{ mb: 0.35 }}>
                      <Chip
                        size="small"
                        label={badge.label}
                        sx={{
                          height: 18,
                          fontSize: "0.66rem",
                          fontWeight: 800,
                          bgcolor: badge.bgcolor,
                          color: badge.color,
                          "& .MuiChip-label": { px: 0.75 },
                        }}
                      />
                      {item.is_pinned && (
                        <PushPinOutlinedIcon sx={{ fontSize: 13, color: "primary.main" }} />
                      )}
                      <Typography variant="caption" color="text.secondary" noWrap sx={{ flex: 1, minWidth: 0 }}>
                        {categoryLabel(item.board_type, item.category)}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0, fontSize: "0.68rem" }}>
                        {formatShortDate(item.created_at)}
                      </Typography>
                    </Stack>
                    <Typography variant="body2" fontWeight={700} noWrap sx={{ fontSize: "0.81rem" }}>
                      {item.title}
                    </Typography>
                  </Box>
                );
              })}
            </Stack>
          ) : (
            <Box>
              <Box sx={{ px: 1.5, py: 1, bgcolor: "#faf8ff", borderBottom: "1px solid #ede9fe" }}>
                <TextField
                  size="small"
                  fullWidth
                  value={knowledgeQuery}
                  onChange={(event) => setKnowledgeQuery(event.target.value)}
                  placeholder="실손, 암, 연금, 종신, 달러, 화재, 법인..."
                  inputProps={{ "aria-label": "상담자료 빠른 검색", maxLength: 80 }}
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: "10px", bgcolor: "#ffffff", fontSize: 12.5 } }}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchRoundedIcon sx={{ fontSize: 16, color: "#6B38FB" }} />
                      </InputAdornment>
                    ),
                    endAdornment: knowledgeQuery ? (
                      <InputAdornment position="end">
                        <IconButton size="small" aria-label="검색어 지우기" onClick={() => setKnowledgeQuery("")}>
                          <CloseRoundedIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                      </InputAdornment>
                    ) : null,
                  }}
                />
              </Box>
              {knowledgeLoading ? (
                <Box sx={{ py: 4, display: "grid", placeItems: "center" }}>
                  <CircularProgress size={22} sx={{ color: "#6B38FB" }} />
                </Box>
              ) : filteredKnowledge.length === 0 ? (
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", textAlign: "center", py: 3 }}>
                  일치하는 상담자료가 없습니다.
                </Typography>
              ) : (
                <Stack divider={<Divider flexItem />} sx={{ maxHeight: 270, overflowY: "auto" }}>
                  {filteredKnowledge.map((item) => (
                    <Box
                      key={item.id}
                      component="button"
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        openKnowledgeDrawer({ postId: item.id });
                      }}
                      sx={{
                        width: "100%",
                        textAlign: "left",
                        border: "none",
                        bgcolor: "transparent",
                        cursor: "pointer",
                        display: "block",
                        px: 1.75,
                        py: 0.95,
                        color: "inherit",
                        "&:hover": { bgcolor: "#f5f3ff" },
                      }}
                    >
                      <Stack direction="row" alignItems="center" spacing={0.6} sx={{ mb: 0.25 }}>
                        <Chip
                          size="small"
                          label={categoryLabel("insurance-knowledge", item.category)}
                          sx={{
                            height: 18,
                            fontSize: "0.66rem",
                            fontWeight: 800,
                            bgcolor: "#f5f3ff",
                            color: "#5b21b6",
                            "& .MuiChip-label": { px: 0.75 },
                          }}
                        />
                        {item.attachment_count > 0 && (
                          <Stack direction="row" alignItems="center" spacing={0.2} sx={{ color: "#6b38fb", fontSize: "0.66rem", fontWeight: 700 }}>
                            <AttachFileRoundedIcon sx={{ fontSize: 12 }} />
                            <span>PDF</span>
                          </Stack>
                        )}
                        <Typography variant="caption" color="text.secondary" sx={{ ml: "auto", fontSize: "0.67rem" }}>
                          {formatShortDate(item.created_at)}
                        </Typography>
                      </Stack>
                      <Typography variant="body2" fontWeight={700} noWrap sx={{ fontSize: "0.81rem", color: "#121314" }}>
                        {item.title}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              )}
            </Box>
          )}
        </Paper>
      </Box>
    </>
  );
}
