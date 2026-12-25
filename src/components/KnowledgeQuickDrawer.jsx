/* eslint-disable react/prop-types */
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import AttachFileRoundedIcon from "@mui/icons-material/AttachFileRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Drawer,
  IconButton,
  InputAdornment,
  Skeleton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import BoardContent from "@/pages/boards/BoardContent";
import "@/pages/boards/boards.css";
import {
  categoryLabel,
  categoryTone,
  formatBoardDate,
  formatFileSize,
} from "@/services/board-config";
import {
  boardAttachmentUrl,
  boardError,
  getPublicBoardPost,
  listBoardPosts,
} from "@/services/board-service";
import {
  KNOWLEDGE_DRAWER_EVENT,
  KNOWLEDGE_TOPICS,
} from "@/services/knowledge-drawer";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";
const LIST_CACHE_TTL_MS = 5 * 60 * 1000;

let cachedList = null;
let cachedAt = 0;
const postCache = new Map();

function matchesTopic(item, topicKey) {
  const topic = KNOWLEDGE_TOPICS.find((entry) => entry.key === topicKey);
  if (!topic || !topic.pattern) return true;
  return topic.pattern.test(`${item.title || ""} ${item.summary || ""}`);
}

function DrawerThumb({ src, alt }) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;
  return (
    <Box
      sx={{
        width: 84,
        height: 64,
        borderRadius: "10px",
        overflow: "hidden",
        flexShrink: 0,
        border: "1px solid #e2e8f0",
        bgcolor: "#f5f3ff",
        display: "grid",
        placeItems: "center",
      }}
    >
      <img
        src={showImage ? `${API_BASE_URL}${src}` : "/bojogae-icon.png"}
        alt={alt || ""}
        loading="lazy"
        onError={showImage ? () => setFailed(true) : undefined}
        style={
          showImage
            ? { width: "100%", height: "100%", objectFit: "cover", display: "block" }
            : { width: "42%", height: "auto", objectFit: "contain", opacity: 0.9 }
        }
      />
    </Box>
  );
}

export default function KnowledgeQuickDrawer() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(() => cachedList || []);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState("");
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("ALL");

  const [activePostId, setActivePostId] = useState(null);
  const [activePost, setActivePost] = useState(null);
  const [postLoading, setPostLoading] = useState(false);
  const [postError, setPostError] = useState("");
  const [copied, setCopied] = useState(false);

  const loadList = useCallback(async (force = false) => {
    if (!force && cachedList && Date.now() - cachedAt < LIST_CACHE_TTL_MS) {
      setItems(cachedList);
      return;
    }
    setListLoading(true);
    setListError("");
    try {
      const first = await listBoardPosts("insurance-knowledge", { page: 1 });
      const collected = [...(first?.items || [])];
      const totalPages = Number(first?.total_pages || 1);
      if (totalPages > 1) {
        for (let p = 2; p <= totalPages; p += 1) {
          const next = await listBoardPosts("insurance-knowledge", { page: p });
          if (Array.isArray(next?.items)) collected.push(...next.items);
        }
      }
      cachedList = collected;
      cachedAt = Date.now();
      setItems(collected);
    } catch (err) {
      setListError(boardError(err));
    } finally {
      setListLoading(false);
    }
  }, []);

  const loadPost = useCallback(async (postId) => {
    if (!postId) {
      setActivePost(null);
      return;
    }
    if (postCache.has(postId)) {
      setActivePost(postCache.get(postId));
      setPostError("");
      setPostLoading(false);
      return;
    }
    setPostLoading(true);
    setPostError("");
    setActivePost(null);
    try {
      const data = await getPublicBoardPost(postId);
      postCache.set(postId, data);
      setActivePost(data);
    } catch (err) {
      setPostError(boardError(err));
    } finally {
      setPostLoading(false);
    }
  }, []);

  useEffect(() => {
    function handleOpenEvent(event) {
      const detail = event?.detail || {};
      setQuery(typeof detail.q === "string" ? detail.q : "");
      setTopic(detail.topic || "ALL");
      setActivePostId(detail.postId ?? null);
      setCopied(false);
      setOpen(true);
    }

    function handleKeyDown(event) {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if ((event.key || "").toLowerCase() !== "k") return;
      const target = event.target;
      const tag = target?.tagName?.toUpperCase();
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      setOpen((prev) => !prev);
    }

    window.addEventListener(KNOWLEDGE_DRAWER_EVENT, handleOpenEvent);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener(KNOWLEDGE_DRAWER_EVENT, handleOpenEvent);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    loadList(false);
  }, [open, loadList]);

  useEffect(() => {
    if (!open || !activePostId) return;
    loadPost(activePostId);
  }, [open, activePostId, loadPost]);

  const topicCounts = useMemo(() => {
    const counts = {};
    for (const entry of KNOWLEDGE_TOPICS) {
      counts[entry.key] = entry.pattern
        ? items.filter((item) => matchesTopic(item, entry.key)).length
        : items.length;
    }
    return counts;
  }, [items]);

  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return items.filter((item) => {
      if (!matchesTopic(item, topic)) return false;
      if (!normalized) return true;
      const haystack = `${item.title || ""} ${item.summary || ""} ${categoryLabel("insurance-knowledge", item.category)}`.toLowerCase();
      return haystack.includes(normalized);
    });
  }, [items, query, topic]);

  const pdfFiles = useMemo(() => {
    if (!activePost?.files?.length) return [];
    const pdfs = activePost.files.filter((f) => /\.pdf$/i.test(f.original_filename || ""));
    return pdfs.length > 0 ? pdfs : [activePost.files[0]];
  }, [activePost]);

  async function handleCopyShareLink() {
    if (!activePost) return;
    const isRestricted = activePost.target_audience && activePost.target_audience !== "ALL";
    const link = isRestricted
      ? `${window.location.origin}/boards/insurance-knowledge/${activePost.id}`
      : `${window.location.origin}/board/posts/${activePost.id}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setPostError(`링크를 자동 복사하지 못했습니다. 직접 복사해 주세요: ${link}`);
    }
  }

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={() => setOpen(false)}
      ModalProps={{ keepMounted: false }}
      slotProps={{
        paper: {
          sx: {
            width: { xs: "100vw", sm: 480, md: 600 },
            maxWidth: "100vw",
            display: "flex",
            flexDirection: "column",
            bgcolor: "#ffffff",
          },
        },
      }}
    >
      {/* Sticky Drawer Header */}
      <Box
        sx={{
          position: "sticky",
          top: 0,
          zIndex: 5,
          px: 2,
          py: 1.5,
          bgcolor: "#faf8ff",
          borderBottom: "1px solid #e9d5ff",
        }}
      >
        {activePostId === null ? (
          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
              <Box
                sx={{
                  width: 34,
                  height: 34,
                  borderRadius: "10px",
                  display: "grid",
                  placeItems: "center",
                  bgcolor: "#6B38FB",
                  color: "#ffffff",
                  flexShrink: 0,
                }}
              >
                <MenuBookRoundedIcon sx={{ fontSize: 19 }} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="subtitle1" fontWeight={900} color="#121314" noWrap sx={{ lineHeight: 1.25 }}>
                  현장 상담자료 · 보험 지식{items.length > 0 ? ` (${items.length}종)` : ""}
                </Typography>
                <Typography variant="caption" color="#5b21b6" fontWeight={700} noWrap sx={{ display: "block" }}>
                  현재 화면을 벗어나지 않고 바로 열람 · PDF · 고객 공유 (Alt+K)
                </Typography>
              </Box>
            </Stack>
            <Stack direction="row" alignItems="center" spacing={0.5} sx={{ flexShrink: 0 }}>
              <Button
                component={Link}
                to="/boards/insurance-knowledge"
                onClick={() => setOpen(false)}
                size="small"
                sx={{
                  fontSize: 12,
                  fontWeight: 800,
                  color: "#5b21b6",
                  whiteSpace: "nowrap",
                  px: 1,
                }}
              >
                전체 자료실 →
              </Button>
              <IconButton size="small" aria-label="상담자료 창 닫기" onClick={() => setOpen(false)}>
                <CloseRoundedIcon fontSize="small" />
              </IconButton>
            </Stack>
          </Stack>
        ) : (
          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
            <Stack direction="row" alignItems="center" spacing={0.75} sx={{ minWidth: 0, flex: 1 }}>
              <Button
                size="small"
                onClick={() => {
                  setActivePostId(null);
                  setCopied(false);
                  setPostError("");
                }}
                startIcon={<ArrowBackRoundedIcon sx={{ fontSize: 16 }} />}
                sx={{
                  flexShrink: 0,
                  fontWeight: 850,
                  color: "#5b21b6",
                  px: 1,
                  minWidth: "auto",
                  whiteSpace: "nowrap",
                }}
              >
                목록
              </Button>
              <Typography variant="subtitle2" fontWeight={850} color="#121314" noWrap sx={{ minWidth: 0 }}>
                {activePost?.title || "불러오는 중…"}
              </Typography>
            </Stack>
            <Stack direction="row" alignItems="center" spacing={0.5} sx={{ flexShrink: 0 }}>
              <Tooltip title="자료실 상세 페이지로 열기">
                <IconButton
                  component={Link}
                  to={`/boards/insurance-knowledge/${activePostId}`}
                  onClick={() => setOpen(false)}
                  size="small"
                  aria-label="새 창 열기"
                  sx={{ color: "#5b21b6" }}
                >
                  <OpenInNewRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <IconButton size="small" aria-label="상담자료 창 닫기" onClick={() => setOpen(false)}>
                <CloseRoundedIcon fontSize="small" />
              </IconButton>
            </Stack>
          </Stack>
        )}
      </Box>

      {/* Body */}
      {activePostId === null ? (
        <Box sx={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
          <Box sx={{ px: 2, pt: 1.5, pb: 1.25, borderBottom: "1px solid #f1f5f9", bgcolor: "#ffffff" }}>
            <TextField
              size="small"
              fullWidth
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="실손, 항암, 연금, 종신, 달러, 장해, 수술, 화재, 승강기, 약국, 법인..."
              inputProps={{ "aria-label": "보험 지식 검색어", maxLength: 100 }}
              sx={{
                "& .MuiOutlinedInput-root": {
                  borderRadius: "12px",
                  bgcolor: "#f8fafc",
                },
              }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRoundedIcon fontSize="small" sx={{ color: "#6b38fb" }} />
                  </InputAdornment>
                ),
                endAdornment: query ? (
                  <InputAdornment position="end">
                    <IconButton size="small" aria-label="검색어 지우기" onClick={() => setQuery("")}>
                      <CloseRoundedIcon fontSize="small" />
                    </IconButton>
                  </InputAdornment>
                ) : null,
              }}
            />

            <Box
              role="group"
              aria-label="상담 주제 필터"
              sx={{
                display: "flex",
                flexWrap: "wrap",
                gap: 0.75,
                mt: 1.25,
              }}
            >
              {KNOWLEDGE_TOPICS.map((entry) => {
                const selected = topic === entry.key;
                const count = topicCounts[entry.key] ?? 0;
                return (
                  <Chip
                    key={entry.key}
                    clickable
                    size="small"
                    label={`${entry.label}${items.length > 0 ? ` (${count})` : ""}`}
                    onClick={() => setTopic(entry.key)}
                    sx={{
                      fontWeight: 800,
                      fontSize: 11.5,
                      borderRadius: "999px",
                      bgcolor: selected ? "#5b21b6" : "#f8fafc",
                      color: selected ? "#ffffff" : "#475569",
                      border: "1px solid",
                      borderColor: selected ? "#5b21b6" : "#e2e8f0",
                      "&:hover": {
                        bgcolor: selected ? "#4c1d95" : "#f5f3ff",
                        borderColor: selected ? "#4c1d95" : "#c4b5fd",
                      },
                    }}
                  />
                );
              })}
            </Box>
          </Box>

          <Box sx={{ flex: 1, overflowY: "auto", px: 2, py: 1.5, bgcolor: "#fafbfc" }}>
            {listError && (
              <Alert
                severity="error"
                sx={{ mb: 1.5 }}
                action={
                  <Button color="inherit" size="small" onClick={() => loadList(true)}>
                    다시 시도
                  </Button>
                }
              >
                {listError}
              </Alert>
            )}

            {listLoading && items.length === 0 ? (
              <Stack spacing={1.25}>
                {[0, 1, 2, 3, 4].map((idx) => (
                  <Box
                    key={idx}
                    sx={{
                      display: "flex",
                      gap: 1.5,
                      p: 1.25,
                      borderRadius: "14px",
                      bgcolor: "#ffffff",
                      border: "1px solid #e6eaee",
                    }}
                  >
                    <Skeleton variant="rounded" width={84} height={64} sx={{ borderRadius: "10px", flexShrink: 0 }} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Skeleton variant="text" width="38%" height={18} />
                      <Skeleton variant="text" width="90%" height={22} />
                      <Skeleton variant="text" width="70%" height={18} />
                    </Box>
                  </Box>
                ))}
              </Stack>
            ) : filteredItems.length === 0 ? (
              <Box
                sx={{
                  py: 6,
                  px: 2,
                  textAlign: "center",
                  borderRadius: "16px",
                  border: "1px dashed #cbd5e1",
                  bgcolor: "#ffffff",
                }}
              >
                <Typography fontWeight={800} fontSize={14.5} color="#121314">
                  조건에 맞는 상담자료가 없습니다.
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                  다른 주제를 선택하거나 검색어를 지워보세요.
                </Typography>
                {(query || topic !== "ALL") && (
                  <Button
                    size="small"
                    variant="outlined"
                    sx={{ mt: 1.5 }}
                    onClick={() => {
                      setQuery("");
                      setTopic("ALL");
                    }}
                  >
                    필터 초기화
                  </Button>
                )}
              </Box>
            ) : (
              <Stack spacing={1.1}>
                {filteredItems.map((item) => {
                  const tone = categoryTone("insurance-knowledge", item.category);
                  const dateLabel = formatBoardDate(item.created_at);
                  return (
                    <Box
                      key={item.id}
                      component="button"
                      type="button"
                      onClick={() => {
                        setActivePostId(item.id);
                        setCopied(false);
                      }}
                      sx={{
                        width: "100%",
                        textAlign: "left",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 1.5,
                        p: 1.25,
                        borderRadius: "14px",
                        bgcolor: "#ffffff",
                        border: "1px solid #e6eaee",
                        transition: "border-color 140ms ease, box-shadow 140ms ease, transform 140ms ease",
                        "&:hover": {
                          borderColor: "#a78bfa",
                          boxShadow: "0 8px 20px -10px rgba(107, 56, 251, 0.25)",
                          transform: "translateY(-1px)",
                        },
                      }}
                    >
                      <DrawerThumb src={item.thumbnail_url} alt={item.title} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.6} sx={{ mb: 0.45 }}>
                          <span className={`board-badge board-badge--${tone}`} style={{ fontSize: 10.5, padding: "2px 7px" }}>
                            {categoryLabel("insurance-knowledge", item.category)}
                          </span>
                          {item.attachment_count > 0 && (
                            <span className="board-attach-chip" style={{ background: "#f5f3ff", color: "#5b21b6", fontSize: 10.5 }}>
                              <AttachFileRoundedIcon sx={{ fontSize: 11.5 }} />
                              PDF {item.attachment_count}
                            </span>
                          )}
                          {dateLabel && (
                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10.5, ml: "auto" }}>
                              {dateLabel}
                            </Typography>
                          )}
                        </Stack>
                        <Typography
                          sx={{
                            fontSize: 13.75,
                            fontWeight: 850,
                            color: "#121314",
                            lineHeight: 1.35,
                            display: "-webkit-box",
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: "vertical",
                            overflow: "hidden",
                          }}
                        >
                          {item.title}
                        </Typography>
                        {item.summary && (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{
                              mt: 0.35,
                              lineHeight: 1.45,
                              display: "-webkit-box",
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: "vertical",
                              overflow: "hidden",
                            }}
                          >
                            {item.summary}
                          </Typography>
                        )}
                      </Box>
                    </Box>
                  );
                })}
              </Stack>
            )}
          </Box>
        </Box>
      ) : (
        <Box sx={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
          {/* Sticky Action Bar above A4 images */}
          {activePost && (
            <Box
              sx={{
                position: "sticky",
                top: 0,
                zIndex: 4,
                px: 2,
                py: 1.1,
                bgcolor: "#ffffff",
                borderBottom: "1px solid #e9d5ff",
                boxShadow: "0 2px 10px rgba(15, 23, 42, 0.04)",
              }}
            >
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
                {pdfFiles.map((file) => (
                  <Button
                    key={file.id}
                    component="a"
                    href={boardAttachmentUrl(activePost.id, file.id)}
                    variant="contained"
                    size="small"
                    startIcon={<DownloadRoundedIcon sx={{ fontSize: 16 }} />}
                    sx={{
                      bgcolor: "#6B38FB",
                      color: "#ffffff",
                      fontWeight: 850,
                      borderRadius: "10px",
                      fontSize: 12,
                      px: 1.4,
                      "&:hover": { bgcolor: "#5b21b6" },
                    }}
                  >
                    A4 PDF 다운로드
                    {file.size_bytes != null ? ` (${formatFileSize(file.size_bytes)})` : ""}
                  </Button>
                ))}
                <Button
                  size="small"
                  variant="outlined"
                  onClick={handleCopyShareLink}
                  startIcon={
                    copied ? (
                      <CheckRoundedIcon sx={{ fontSize: 16 }} />
                    ) : (
                      <ContentCopyRoundedIcon sx={{ fontSize: 15 }} />
                    )
                  }
                  sx={{
                    borderRadius: "10px",
                    fontWeight: 800,
                    fontSize: 12,
                    borderColor: copied ? "#059669" : "#c4b5fd",
                    color: copied ? "#059669" : "#5b21b6",
                    bgcolor: copied ? "#ecfdf5" : "#faf8ff",
                    "&:hover": {
                      borderColor: "#6B38FB",
                      bgcolor: "#f5f3ff",
                    },
                  }}
                >
                  {copied ? "복사됨!" : "고객 공유 링크 복사"}
                </Button>
              </Stack>
            </Box>
          )}

          <Box sx={{ flex: 1, overflowY: "auto", px: { xs: 1.5, sm: 2.25 }, py: 2, bgcolor: "#ffffff" }}>
            {postError && <Alert severity="error" sx={{ mb: 2 }}>{postError}</Alert>}
            {postLoading && (
              <Box sx={{ py: 8, display: "grid", placeItems: "center" }}>
                <Stack alignItems="center" spacing={1.25}>
                  <CircularProgress size={28} sx={{ color: "#6B38FB" }} />
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    상담자료를 불러오는 중…
                  </Typography>
                </Stack>
              </Box>
            )}
            {activePost && !postLoading && (
              <Box>
                <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.75} sx={{ mb: 1 }}>
                  <span className={`board-badge board-badge--${categoryTone("insurance-knowledge", activePost.category)}`}>
                    {categoryLabel("insurance-knowledge", activePost.category)}
                  </span>
                  <Typography variant="caption" color="text.secondary" fontWeight={650}>
                    {formatBoardDate(activePost.created_at)}
                  </Typography>
                </Stack>
                <Typography variant="h6" fontWeight={900} color="#121314" sx={{ lineHeight: 1.35, mb: 1.5, letterSpacing: "-0.02em" }}>
                  {activePost.title}
                </Typography>
                <Divider sx={{ mb: 2 }} />
                <BoardContent post={activePost} />
              </Box>
            )}
          </Box>
        </Box>
      )}
    </Drawer>
  );
}
