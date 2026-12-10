import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ChatBubbleOutlineRoundedIcon from "@mui/icons-material/ChatBubbleOutlineRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import ShareOutlinedIcon from "@mui/icons-material/ShareOutlined";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import TableChartOutlinedIcon from "@mui/icons-material/TableChartOutlined";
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
  Divider,
  Drawer,
  IconButton,
  InputAdornment,
  Paper,
  Snackbar,
  Stack,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";

import { useAuth } from "@/auth/AuthContext";
import { ASSISTANT_DISCLAIMER, assistantApi, extractAssistantError } from "@/services/assistant-service";
import {
  MAX_TALK_COMPOSE_CHARS,
  createTalkComposeHandoff,
  isMobileShareEnvironment,
  launchBojogaeTalk,
  normalizeTalkComposeText,
  shareMessageOnMobile,
  talkComposeError,
} from "@/services/talk-compose";
import BojogaeTalkButton from "@/components/BojogaeTalkButton";
import AssistantMarkdown from "./AssistantMarkdown";
import KakaoSuggestionsPanel from "./KakaoSuggestionsPanel";
import "./assistant.css";

const MAX_MESSAGE_CHARS = 3000;

const STARTER_CARDS = [
  {
    title: "내 고객 · 계약 · 일정 검색",
    desc: "보조개에 등록된 내 고객, 계약, 할 일, 제안서를 바로 찾아 요약합니다.",
    prompt: "이번 주 예정된 할 일·방문 일정과 관련 고객을 알려줘.",
  },
  {
    title: "내 제안서 · 상용구 찾기",
    desc: "생성한 보고서·제안서 이력과 저장된 카톡 상용구/서명을 검색합니다.",
    prompt: "내가 최근에 만든 제안서 5건과 저장한 카톡 상용구를 정리해줘.",
  },
  {
    title: "보험 지식 · 청구 서류 Q&A",
    desc: "실손 세대별 차이, 3대 진단비, 청구 서류·면책 기준을 쉽게 설명합니다.",
    prompt: "4세대 실손보험과 3세대 실손보험의 자기부담금 및 비급여 차이를 고객에게 설명하기 쉽게 표로 정리해줘.",
  },
  {
    title: "보험사 전산 · 고객센터 조회",
    desc: "보험사별 고객센터, 전산 링크, 팩스/청구 안내를 즉시 확인합니다.",
    prompt: "한화생명과 삼성화재 고객센터 전화번호와 청구 링크 알려줘.",
  },
];

const QUICK_CHIPS = [
  { label: "주간문자 10세트", text: "이번 주 월요일 고객에게 보낼 주간문자 10세트 만들어줘." },
  { label: "내 고객 찾기", text: "내 고객 중에서 " },
  { label: "내 제안서 찾기", text: "내 제안서 중에서 " },
  { label: "내 계약 찾기", text: "내 계약 중에서 " },
  { label: "오늘 할 일", text: "오늘 해야 할 방문·전화 일정을 정리해줘." },
  { label: "카톡 문구 다듬기", text: "아래 카톡 문구를 30대 직장인 고객에게 자연스럽고 정중하게 다듬어줘:\n" },
];

function formatShortTime(isoStr) {
  if (!isoStr) return "";
  try {
    const dt = new Date(isoStr);
    return dt.toLocaleString("ko-KR", {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export default function AssistantPage() {
  const theme = useTheme();
  const { user } = useAuth();
  const isCompact = useMediaQuery(theme.breakpoints.down("md"));
  const isMobileShare = isMobileShareEnvironment();
  const navigate = useNavigate();

  const [mode, setMode] = useState("chat");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [quota, setQuota] = useState({
    minute_used: 0,
    minute_limit: 10,
    daily_used: 0,
    daily_limit: 100,
    daily_remaining: 100,
  });
  const [conversations, setConversations] = useState([]);
  const [convSearch, setConvSearch] = useState("");
  const [activeConvId, setActiveConvId] = useState(null);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);

  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingConv, setLoadingConv] = useState(false);
  const [sending, setSending] = useState(false);
  const [exportingKey, setExportingKey] = useState("");
  const [schemaError, setSchemaError] = useState("");

  const [draft, setDraft] = useState("");
  const [copiedMsgId, setCopiedMsgId] = useState(null);
  const [sendingTalkMsgId, setSendingTalkMsgId] = useState(null);
  const [renameDialog, setRenameDialog] = useState({ open: false, conv: null, title: "" });
  const [toast, setToast] = useState({ open: false, severity: "info", message: "" });

  const messagesEndRef = useRef(null);
  const pendingScrollDownRef = useRef(false);
  const inputRef = useRef(null);

  const notify = useCallback((severity, message) => {
    setToast({ open: true, severity, message });
  }, []);

  const selectConversation = useCallback(async (convId) => {
    if (!convId) {
      setActiveConvId(null);
      setActiveConv(null);
      setMessages([]);
      return;
    }
    setActiveConvId(convId);
    setLoadingConv(true);
    try {
      const data = await assistantApi.getConversation(convId);
      setActiveConv(data.conversation);
      setMessages(data.messages || []);
      if (data.quota) setQuota(data.quota);
    } catch (err) {
      notify("error", extractAssistantError(err, "대화를 불러오지 못했습니다."));
    } finally {
      setLoadingConv(false);
    }
  }, [notify]);

  const loadInitial = useCallback(async () => {
    setLoadingInit(true);
    setSchemaError("");
    try {
      const [cfg, listRes] = await Promise.all([
        assistantApi.getConfig(),
        assistantApi.listConversations(50),
      ]);
      if (listRes.quota) setQuota(listRes.quota);
      else if (cfg.quota) setQuota(cfg.quota);
      const items = listRes.items || [];
      setConversations(items);
      if (items.length > 0) {
        await selectConversation(items[0].id);
      }
    } catch (err) {
      const msg = extractAssistantError(err, "어시스턴트 정보를 불러오지 못했습니다.");
      if (err?.response?.status === 503) {
        setSchemaError(msg);
      } else {
        notify("error", msg);
      }
    } finally {
      setLoadingInit(false);
    }
  }, [notify, selectConversation]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    if (mode !== "chat" || !pendingScrollDownRef.current) return;
    const endEl = messagesEndRef.current;
    if (endEl) {
      const rect = endEl.getBoundingClientRect();
      const targetBottom = window.innerHeight - 160;
      if (rect.bottom > targetBottom + 20) {
        window.scrollBy({ top: rect.bottom - targetBottom, behavior: "smooth" });
      }
    }
    if (!sending) {
      pendingScrollDownRef.current = false;
    }
  }, [messages, sending, mode]);

  const handleNewConversation = async ({ focusInput = true } = {}) => {
    try {
      const res = await assistantApi.createConversation();
      const created = res.conversation;
      setConversations((prev) => [created, ...prev]);
      setActiveConvId(created.id);
      setActiveConv(created);
      setMessages([]);
      setMode("chat");
      setSidebarOpen(false);
      if (focusInput) {
        setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 60);
      }
      return created;
    } catch (err) {
      notify("error", extractAssistantError(err, "새 대화를 만들지 못했습니다."));
      return null;
    }
  };

  const handleSend = async (overrideText = null) => {
    const text = String(overrideText ?? draft).trim();
    if (!text || sending) return;
    if (text.length > MAX_MESSAGE_CHARS) {
      notify("warning", `질문은 최대 ${MAX_MESSAGE_CHARS.toLocaleString()}자까지 입력할 수 있습니다.`);
      return;
    }

    let targetConvId = activeConvId;
    if (!targetConvId) {
      const created = await handleNewConversation({ focusInput: false });
      if (!created) return;
      targetConvId = created.id;
    }

    const optimisticUserMsg = {
      id: `temp-${Date.now()}`,
      conversation_id: targetConvId,
      role: "user",
      content: text,
      metadata: {},
      created_at: new Date().toISOString(),
    };

    if (overrideText === null) setDraft("");
    pendingScrollDownRef.current = true;
    setMessages((prev) => [...prev, optimisticUserMsg]);
    setSending(true);
    setMode("chat");

    try {
      const res = await assistantApi.sendMessage(targetConvId, text);
      pendingScrollDownRef.current = true;
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUserMsg.id),
        res.user_message,
        res.assistant_message,
      ]);
      setActiveConv(res.conversation);
      setConversations((prev) => {
        const rest = prev.filter((c) => c.id !== res.conversation.id);
        return [res.conversation, ...rest];
      });
      if (res.quota) setQuota(res.quota);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUserMsg.id));
      if (overrideText === null) setDraft(text);
      notify("error", extractAssistantError(err, "답변 생성 중 오류가 발생했습니다."));
    } finally {
      setSending(false);
    }
  };

  const handleCopyText = async (msgId, text, label = "내용") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(msgId);
      notify("success", `${label}을(를) 클립보드에 복사했습니다.`);
      setTimeout(() => setCopiedMsgId((prev) => (prev === msgId ? null : prev)), 1800);
    } catch {
      notify("error", "클립보드 복사에 실패했습니다.");
    }
  };

  const handleSendMessageToTalk = async (msgId, text) => {
    if (sendingTalkMsgId) return;
    const normalized = normalizeTalkComposeText(text);
    if (!normalized.trim()) {
      notify("error", "보낼 문구 내용이 비어 있습니다.");
      return;
    }
    if (!isMobileShare && normalized.length > MAX_TALK_COMPOSE_CHARS) {
      notify("error", `보조개톡에는 최대 ${MAX_TALK_COMPOSE_CHARS.toLocaleString()}자까지 전달할 수 있습니다.`);
      return;
    }
    setSendingTalkMsgId(msgId);
    try {
      if (isMobileShare) {
        const result = await shareMessageOnMobile({ text: normalized });
        if (result.status === "cancelled") {
          return;
        }
        if (result.status === "copied") {
          notify(
            "info",
            "현재 브라우저에서 바로 공유를 지원하지 않아 문구를 클립보드에 복사했습니다. 카카오톡에 붙여넣어 발송해 주세요.",
          );
          return;
        }
        notify("success", "공유 창을 열었습니다. 카카오톡에서 대화방을 선택해 발송해 주세요.");
        return;
      }
      const handoff = await createTalkComposeHandoff({ text: normalized, title: "보조개 AI 답변" });
      launchBojogaeTalk(handoff.launch_url);
      notify("success", "보조개톡으로 문구를 전달했습니다. 앱이 열리지 않으면 설치형 보조개톡을 먼저 설치해 주세요.");
    } catch (err) {
      notify("error", talkComposeError(err));
    } finally {
      setSendingTalkMsgId(null);
    }
  };

  const handleExport = async (format, messageId = null) => {
    if (!activeConvId) return;
    const key = `${format}:${messageId || "all"}`;
    setExportingKey(key);
    try {
      await assistantApi.downloadExport(
        activeConvId,
        format,
        messageId,
        activeConv?.title || "보조개_AI_대화",
      );
      notify("success", `${format.toUpperCase()} 파일을 다운로드했습니다.`);
    } catch (err) {
      notify("error", extractAssistantError(err, "파일 다운로드 중 오류가 발생했습니다."));
    } finally {
      setExportingKey("");
    }
  };

  const handleRenameSubmit = async () => {
    if (!renameDialog.conv) return;
    const nextTitle = renameDialog.title.trim();
    if (!nextTitle) return;
    try {
      const res = await assistantApi.renameConversation(renameDialog.conv.id, nextTitle);
      setConversations((prev) => prev.map((c) => (c.id === res.conversation.id ? res.conversation : c)));
      if (activeConv?.id === res.conversation.id) {
        setActiveConv(res.conversation);
      }
      setRenameDialog({ open: false, conv: null, title: "" });
      notify("success", "대화 제목을 변경했습니다.");
    } catch (err) {
      notify("error", extractAssistantError(err, "제목 변경에 실패했습니다."));
    }
  };

  const handleDeleteConv = async (conv) => {
    if (!window.confirm(`"${conv.title}" 대화를 삭제할까요?`)) return;
    try {
      await assistantApi.deleteConversation(conv.id);
      const remaining = conversations.filter((c) => c.id !== conv.id);
      setConversations(remaining);
      if (activeConvId === conv.id) {
        if (remaining.length > 0) {
          await selectConversation(remaining[0].id);
        } else {
          setActiveConvId(null);
          setActiveConv(null);
          setMessages([]);
        }
      }
      notify("success", "대화를 삭제했습니다.");
    } catch (err) {
      notify("error", extractAssistantError(err, "대화 삭제에 실패했습니다."));
    }
  };

  const handleCustomizeKakao = (item) => {
    setMode("chat");
    setDraft(
      `아래 추천 카톡 문구를 내 고객 상황에 맞게 자연스럽게 수정해줘.\n\n[원본 제목: ${item.title}]\n${item.body}\n\n[요청사항: 예) 30대 직장인 고객 / 존댓말 유지 / 너무 길지 않게]`,
    );
    setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 80);
  };

  const filteredConversations = useMemo(() => {
    const q = convSearch.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => String(c.title || "").toLowerCase().includes(q));
  }, [conversations, convSearch]);

  const renderSidebar = (inDrawer = false) => (
    <Box className={`assistant-sidebar ${inDrawer ? "is-drawer" : ""}`}>
      <Box sx={{ p: 1.5, borderBottom: "1px solid #EEF2F6" }}>
        <Button
          fullWidth
          variant="contained"
          startIcon={<AddRoundedIcon />}
          onClick={() => handleNewConversation()}
          sx={{ py: 1, fontWeight: 800 }}
        >
          새 대화 시작
        </Button>
        <TextField
          size="small"
          fullWidth
          placeholder="대화 제목 검색"
          value={convSearch}
          onChange={(e) => setConvSearch(e.target.value)}
          sx={{ mt: 1.25 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRoundedIcon sx={{ fontSize: 17, color: "#64748B" }} />
              </InputAdornment>
            ),
          }}
        />
      </Box>

      <Box sx={{ flex: 1, overflowY: "auto", p: 1 }}>
        <Typography sx={{ px: 1, py: 0.6, fontSize: 11.5, fontWeight: 700, color: "#64748B" }}>
          내 저장된 대화 ({filteredConversations.length})
        </Typography>
        {filteredConversations.length === 0 ? (
          <Typography sx={{ px: 1.5, py: 3, fontSize: 13, color: "#94A3B8", textAlign: "center" }}>
            저장된 대화가 없습니다.
          </Typography>
        ) : (
          <Stack spacing={0.5}>
            {filteredConversations.map((conv) => {
              const active = conv.id === activeConvId;
              return (
                <Box
                  key={conv.id}
                  className={`assistant-conv-item ${active ? "is-active" : ""}`}
                  onClick={() => {
                    selectConversation(conv.id);
                    setMode("chat");
                    setSidebarOpen(false);
                  }}
                >
                  <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={0.5}>
                    <Stack direction="row" alignItems="center" spacing={0.9} sx={{ minWidth: 0, flex: 1 }}>
                      <ForumOutlinedIcon sx={{ fontSize: 16, color: active ? "#006E43" : "#64748B", flexShrink: 0 }} />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography
                          noWrap
                          sx={{
                            fontSize: 13.3,
                            fontWeight: active ? 700 : 600,
                            color: active ? "#075A3E" : "#1E293B",
                          }}
                        >
                          {conv.title}
                        </Typography>
                        <Typography sx={{ fontSize: 11, color: "#64748B" }}>
                          메시지 {conv.message_count || 0} · {formatShortTime(conv.last_message_at)}
                        </Typography>
                      </Box>
                    </Stack>
                    <Stack direction="row" className="assistant-conv-actions" onClick={(e) => e.stopPropagation()}>
                      <Tooltip title="제목 변경">
                        <IconButton
                          size="small"
                          onClick={() => setRenameDialog({ open: true, conv, title: conv.title })}
                        >
                          <EditOutlinedIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="삭제">
                        <IconButton size="small" color="error" onClick={() => handleDeleteConv(conv)}>
                          <DeleteOutlineRoundedIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </Stack>
                </Box>
              );
            })}
          </Stack>
        )}
      </Box>

      <Divider />
      <Box sx={{ p: 1.5, bgcolor: "#F8FAFC" }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.4 }}>
          <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: "#4E5968" }}>이용 한도</Typography>
          <Chip
            size="small"
            label="보조개 AI"
            sx={{ height: 20, fontSize: 10.5, fontWeight: 700, bgcolor: "#ECFDF5", color: "#006E43" }}
          />
        </Stack>
        <Typography sx={{ fontSize: 12, color: "#334155" }}>
          분당 {quota.minute_used}/{quota.minute_limit}회 · 오늘 {quota.daily_used}/{quota.daily_limit}회
        </Typography>
      </Box>
    </Box>
  );

  return (
    <Box className="assistant-shell">
      {!isCompact ? (
        renderSidebar(false)
      ) : (
        <Drawer anchor="left" open={sidebarOpen} onClose={() => setSidebarOpen(false)}>
          {renderSidebar(true)}
        </Drawer>
      )}

      <Box className="assistant-main">
        {/* Top bar */}
        <Box
          sx={{
            px: { xs: 1.5, md: 2.5 },
            py: 1.25,
            bgcolor: "#FFFFFF",
            borderBottom: "1px solid #E6EAEE",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
            flexWrap: "wrap",
          }}
        >
          <Stack direction="row" alignItems="center" spacing={1.25} sx={{ minWidth: 0 }}>
            {isCompact && (
              <IconButton size="small" onClick={() => setSidebarOpen(true)} aria-label="대화 목록 열기">
                <HistoryRoundedIcon />
              </IconButton>
            )}
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: "10px",
                bgcolor: "#ECFDF5",
                color: "#006E43",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <SmartToyOutlinedIcon fontSize="small" />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" alignItems="center" spacing={0.8}>
                <Typography sx={{ fontWeight: 800, fontSize: 16, color: "#121314" }}>
                  보조개 AI
                </Typography>
                <Chip
                  size="small"
                  label="BETA"
                  sx={{ height: 20, fontSize: 10.5, fontWeight: 800, bgcolor: "#F3EEFF", color: "#6B38FB" }}
                />
              </Stack>
              <Typography sx={{ fontSize: 12, color: "#4E5968" }}>
                보험 실무 Q&A · 내 고객/제안서/계약/일정/보험사 검색 · 데일리·위클리 카톡 제안
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <Button
              size="small"
              variant={mode === "chat" ? "contained" : "outlined"}
              startIcon={<ForumOutlinedIcon />}
              onClick={() => setMode("chat")}
            >
              AI 채팅
            </Button>
            <Button
              size="small"
              variant={mode === "kakao" ? "contained" : "outlined"}
              startIcon={<ChatBubbleOutlineRoundedIcon />}
              onClick={() => setMode("kakao")}
            >
              오늘의 안부 · 위클리 카톡
            </Button>
            {mode === "chat" && messages.length > 0 && (
              <Stack direction="row" spacing={0.5} sx={{ ml: { md: 1 } }}>
                <Tooltip title="전체 대화 PDF 다운로드">
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={exportingKey === "pdf:all" ? <CircularProgress size={13} /> : <PictureAsPdfOutlinedIcon />}
                    onClick={() => handleExport("pdf")}
                    disabled={Boolean(exportingKey)}
                  >
                    PDF
                  </Button>
                </Tooltip>
                <Tooltip title="전체 대화 Word(.docx) 다운로드">
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={exportingKey === "docx:all" ? <CircularProgress size={13} /> : <DescriptionOutlinedIcon />}
                    onClick={() => handleExport("docx")}
                    disabled={Boolean(exportingKey)}
                  >
                    Word
                  </Button>
                </Tooltip>
                <Tooltip title="전체 대화 Excel(.xlsx) 다운로드">
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={exportingKey === "xlsx:all" ? <CircularProgress size={13} /> : <TableChartOutlinedIcon />}
                    onClick={() => handleExport("xlsx")}
                    disabled={Boolean(exportingKey)}
                  >
                    Excel
                  </Button>
                </Tooltip>
              </Stack>
            )}
          </Stack>
        </Box>

        {schemaError ? (
          <Box sx={{ p: 3 }}>
            <Alert severity="warning">{schemaError}</Alert>
          </Box>
        ) : mode === "kakao" ? (
          <KakaoSuggestionsPanel
            isAdmin={user?.role === "ADMIN"}
            onCustomizeWithAi={handleCustomizeKakao}
            onNotify={notify}
          />
        ) : (
          <>
            <Box className="assistant-messages">
              {loadingInit || loadingConv ? (
                <Box sx={{ py: 8, display: "grid", placeItems: "center" }}>
                  <CircularProgress size={30} />
                </Box>
              ) : messages.length === 0 ? (
                <Box sx={{ width: "100%", py: { xs: 1.5, md: 2.5 } }}>
                  <Paper
                    elevation={0}
                    sx={{
                      p: { xs: 2.25, md: 3 },
                      borderRadius: "18px",
                      border: "1px solid #D1FAE5",
                      bgcolor: "#FFFFFF",
                      mb: 2.5,
                    }}
                  >
                    <Typography sx={{ fontWeight: 800, fontSize: 19, color: "#075A3E", mb: 0.75 }}>
                      무엇을 도와드릴까요?
                    </Typography>
                    <Typography sx={{ fontSize: 14, color: "#4E5968", lineHeight: 1.6 }}>
                      보험 지식 질문부터 <strong>내 고객·내 제안서·내 계약·할 일·카톡 상용구·보험사 고객센터·보조개 FAQ</strong> 검색까지 한 번에 물어보세요.
                      모든 질문·답변은 복사하거나 PDF·Word·Excel로 저장할 수 있습니다.
                    </Typography>
                  </Paper>

                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", xl: "repeat(4, minmax(0, 1fr))" },
                      gap: 1.5,
                    }}
                  >
                    {STARTER_CARDS.map((card) => (
                      <Paper
                        key={card.title}
                        elevation={0}
                        onClick={() => handleSend(card.prompt)}
                        sx={{
                          p: 2,
                          borderRadius: "14px",
                          border: "1px solid #E6EAEE",
                          bgcolor: "#FFFFFF",
                          cursor: "pointer",
                          transition: "border-color 0.15s ease, transform 0.15s ease",
                          "&:hover": {
                            borderColor: "#03C75A",
                            transform: "translateY(-1px)",
                          },
                        }}
                      >
                        <Typography sx={{ fontWeight: 800, fontSize: 14.5, color: "#121314", mb: 0.5 }}>
                          {card.title}
                        </Typography>
                        <Typography sx={{ fontSize: 12.8, color: "#4E5968", mb: 1 }}>{card.desc}</Typography>
                        <Typography sx={{ fontSize: 12.5, color: "#006E43", fontWeight: 600 }}>
                          “{card.prompt}”
                        </Typography>
                      </Paper>
                    ))}
                  </Box>
                </Box>
              ) : (
                <Stack spacing={2.25} sx={{ width: "100%" }}>
                  {messages.map((msg) => {
                    const isUser = msg.role === "user";
                    const copied = copiedMsgId === msg.id;
                    const meta = msg.metadata || {};
                    const toolLabels = meta.tool_labels || [];
                    const refs = meta.references || [];
                    const isPersisted = typeof msg.id === "number";

                    if (isUser) {
                      return (
                        <Box key={msg.id} sx={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                          <Box className="assistant-bubble-user">
                            <Typography sx={{ fontSize: 14.3, lineHeight: 1.65, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                              {msg.content}
                            </Typography>
                          </Box>
                          <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5, px: 0.5 }}>
                            <Typography sx={{ fontSize: 11, color: "#64748B" }}>
                              {formatShortTime(msg.created_at)}
                            </Typography>
                            <Button
                              size="small"
                              variant="text"
                              startIcon={copied ? <CheckRoundedIcon sx={{ fontSize: 14 }} /> : <ContentCopyRoundedIcon sx={{ fontSize: 14 }} />}
                              onClick={() => handleCopyText(msg.id, msg.content, "질문")}
                              sx={{ minWidth: 0, py: 0.2, px: 0.8, fontSize: 11.5, color: "#4E5968" }}
                            >
                              {copied ? "복사됨" : "질문 복사"}
                            </Button>
                          </Stack>
                        </Box>
                      );
                    }

                    return (
                      <Box key={msg.id} sx={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "stretch" }}>
                        <Box className="assistant-bubble-ai">
                          {toolLabels.length > 0 && (
                            <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap sx={{ mb: 1.1 }}>
                              {toolLabels.map((label) => (
                                <Chip
                                  key={label}
                                  size="small"
                                  label={`조회: ${label}`}
                                  sx={{ height: 21, fontSize: 11, fontWeight: 700, bgcolor: "#ECFDF5", color: "#006E43" }}
                                />
                              ))}
                            </Stack>
                          )}

                          <AssistantMarkdown content={msg.content} />

                          {refs.length > 0 && (
                            <Box sx={{ mt: 1.5, pt: 1.25, borderTop: "1px dashed #E2E8F0" }}>
                              <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: "#4E5968", mb: 0.75 }}>
                                바로가기 · 참고 자료
                              </Typography>
                              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                                {refs.map((ref, idx) => (
                                  <Chip
                                    key={`${ref.url}-${idx}`}
                                    size="small"
                                    clickable
                                    icon={<OpenInNewRoundedIcon sx={{ fontSize: "13px !important" }} />}
                                    label={ref.subtitle ? `${ref.title} · ${ref.subtitle}` : ref.title}
                                    onClick={() => {
                                      if (ref.url && ref.url.startsWith("/")) {
                                        navigate(ref.url);
                                      }
                                    }}
                                    variant="outlined"
                                    sx={{
                                      maxWidth: 320,
                                      borderColor: "#CBD5E1",
                                      bgcolor: "#F8FAFC",
                                      "& .MuiChip-label": { fontSize: 12 },
                                    }}
                                  />
                                ))}
                              </Stack>
                            </Box>
                          )}

                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                            flexWrap="wrap"
                            useFlexGap
                            sx={{ mt: 1.25, pt: 1, borderTop: "1px solid #F1F5F9", gap: 0.75 }}
                          >
                            <Typography sx={{ fontSize: 11, color: "#94A3B8" }}>
                              {formatShortTime(msg.created_at)}
                              {meta?.usage?.total_tokens ? ` · ${meta.usage.total_tokens.toLocaleString()} tok` : ""}
                            </Typography>
                            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                              <Button
                                size="small"
                                variant="text"
                                startIcon={copied ? <CheckRoundedIcon sx={{ fontSize: 14 }} /> : <ContentCopyRoundedIcon sx={{ fontSize: 14 }} />}
                                onClick={() => handleCopyText(msg.id, msg.content, "답변")}
                                sx={{ minWidth: 0, py: 0.25, px: 0.9, fontSize: 12, color: "#334155" }}
                              >
                                {copied ? "복사됨" : "답변 복사"}
                              </Button>
                              <BojogaeTalkButton
                                size="small"
                                compact
                                icon={isMobileShare ? <ShareOutlinedIcon sx={{ fontSize: 14 }} /> : null}
                                loading={sendingTalkMsgId === msg.id}
                                disabled={Boolean(sendingTalkMsgId)}
                                onClick={() => handleSendMessageToTalk(msg.id, msg.content)}
                              >
                                {sendingTalkMsgId === msg.id
                                  ? isMobileShare
                                    ? "공유 중…"
                                    : "전달 중…"
                                  : isMobileShare
                                    ? "카톡 공유"
                                    : "보조개톡 보내기"}
                              </BojogaeTalkButton>
                              {isPersisted && (
                                <>
                                  <Button
                                    size="small"
                                    variant="text"
                                    startIcon={
                                      exportingKey === `pdf:${msg.id}` ? (
                                        <CircularProgress size={12} />
                                      ) : (
                                        <PictureAsPdfOutlinedIcon sx={{ fontSize: 14 }} />
                                      )
                                    }
                                    onClick={() => handleExport("pdf", msg.id)}
                                    disabled={Boolean(exportingKey)}
                                    sx={{ minWidth: 0, py: 0.25, px: 0.8, fontSize: 12, color: "#334155" }}
                                  >
                                    PDF
                                  </Button>
                                  <Button
                                    size="small"
                                    variant="text"
                                    startIcon={
                                      exportingKey === `docx:${msg.id}` ? (
                                        <CircularProgress size={12} />
                                      ) : (
                                        <DescriptionOutlinedIcon sx={{ fontSize: 14 }} />
                                      )
                                    }
                                    onClick={() => handleExport("docx", msg.id)}
                                    disabled={Boolean(exportingKey)}
                                    sx={{ minWidth: 0, py: 0.25, px: 0.8, fontSize: 12, color: "#334155" }}
                                  >
                                    Word
                                  </Button>
                                  <Button
                                    size="small"
                                    variant="text"
                                    startIcon={
                                      exportingKey === `xlsx:${msg.id}` ? (
                                        <CircularProgress size={12} />
                                      ) : (
                                        <TableChartOutlinedIcon sx={{ fontSize: 14 }} />
                                      )
                                    }
                                    onClick={() => handleExport("xlsx", msg.id)}
                                    disabled={Boolean(exportingKey)}
                                    sx={{ minWidth: 0, py: 0.25, px: 0.8, fontSize: 12, color: "#334155" }}
                                  >
                                    Excel
                                  </Button>
                                </>
                              )}
                            </Stack>
                          </Stack>
                        </Box>
                      </Box>
                    );
                  })}

                  {sending && (
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, px: 1 }}>
                      <CircularProgress size={18} />
                      <Typography sx={{ fontSize: 13.5, color: "#4E5968" }}>
                        보조개 AI가 내 데이터와 보험 지식을 확인해 답변을 작성하고 있습니다…
                      </Typography>
                    </Box>
                  )}
                  <Box ref={messagesEndRef} sx={{ height: 1 }} />
                </Stack>
              )}
            </Box>

            {/* Bottom composer */}
            <Box className="assistant-composer-wrap">
              <Box sx={{ width: "100%" }}>
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
                  {QUICK_CHIPS.map((chip) => (
                    <Chip
                      key={chip.label}
                      label={chip.label}
                      size="small"
                      clickable
                      onClick={() => {
                        setDraft((prev) => (prev ? `${prev}\n${chip.text}` : chip.text));
                        inputRef.current?.focus({ preventScroll: true });
                      }}
                      sx={{
                        bgcolor: "#F8FAFC",
                        border: "1px solid #E2E8F0",
                        fontSize: 12,
                        "&:hover": { bgcolor: "#ECFDF5", borderColor: "#A7F3D0" },
                      }}
                    />
                  ))}
                </Stack>

                <Stack direction="row" spacing={1} alignItems="flex-end">
                  <TextField
                    inputRef={inputRef}
                    fullWidth
                    multiline
                    minRows={2}
                    maxRows={6}
                    placeholder="보험 지식 질문, 내 고객·제안서·계약·일정 검색, 카톡 문구 작성을 입력해 주세요. (Enter 전송 · Shift+Enter 줄바꿈)"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value.slice(0, MAX_MESSAGE_CHARS))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    inputProps={{ readOnly: sending }}
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: "14px",
                        bgcolor: "#F8FAFC",
                      },
                    }}
                  />
                  <Button
                    variant="contained"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSend()}
                    disabled={sending || !draft.trim()}
                    sx={{ height: 54, px: 2.5, borderRadius: "14px", flexShrink: 0 }}
                    endIcon={sending ? <CircularProgress size={16} color="inherit" /> : <SendRoundedIcon />}
                  >
                    전송
                  </Button>
                </Stack>

                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  justifyContent="space-between"
                  alignItems={{ sm: "center" }}
                  spacing={0.5}
                  sx={{ mt: 0.75 }}
                >
                  <Typography sx={{ fontSize: 11.2, color: "#64748B" }}>{ASSISTANT_DISCLAIMER}</Typography>
                  <Typography
                    sx={{
                      fontSize: 11.5,
                      fontWeight: 600,
                      color: draft.length >= MAX_MESSAGE_CHARS ? "#F04452" : "#64748B",
                      flexShrink: 0,
                    }}
                  >
                    {draft.length.toLocaleString()} / {MAX_MESSAGE_CHARS.toLocaleString()}자
                  </Typography>
                </Stack>
              </Box>
            </Box>
          </>
        )}
      </Box>

      {/* Rename dialog */}
      <Dialog open={renameDialog.open} onClose={() => setRenameDialog({ open: false, conv: null, title: "" })} maxWidth="xs" fullWidth>
        <DialogTitle>대화 제목 변경</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            size="small"
            margin="dense"
            value={renameDialog.title}
            onChange={(e) => setRenameDialog((prev) => ({ ...prev, title: e.target.value.slice(0, 200) }))}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleRenameSubmit();
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRenameDialog({ open: false, conv: null, title: "" })}>취소</Button>
          <Button variant="contained" onClick={handleRenameSubmit} disabled={!renameDialog.title.trim()}>
            저장
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={2600}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert severity={toast.severity} onClose={() => setToast((prev) => ({ ...prev, open: false }))}>
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
