/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ChatRoundedIcon from "@mui/icons-material/ChatRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import PersonAddAlt1RoundedIcon from "@mui/icons-material/PersonAddAlt1Rounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import {
  Alert,
  Avatar,
  Badge,
  Box,
  Button,
  Chip,
  CircularProgress,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import PortalChatView from "@/pages/portal/PortalChatView";
import { formatChatTime } from "@/utils/portal-chat-utils";
import {
  crmPortalDeleteChatMessage,
  crmPortalListChatMessages,
  crmPortalListChatThreads,
  crmPortalSendChatMessage,
  crmPortalUpdateChatMessage,
  portalError,
} from "@/services/customer-portal-service";

const AGENT_QUICK_REPLIES = [
  "안녕하세요! 궁금하신 점 편하게 말씀해 주세요 😊",
  "보내주신 사진·서류 잘 확인했습니다. 바로 처리 도와드릴게요!",
  "청구 접수 진행 중입니다. 완료되면 바로 안내드릴게요.",
];

function formatThreadTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) return formatChatTime(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export default function CrmPortalChatPanel({
  initialCustomerId = null,
  themeColor = "#1565c0",
  onSelectCustomerId = null,
  onStartNewChat = null,
  onInviteCustomer = null,
  onThreadsUpdated = null,
}) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));

  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState(
    initialCustomerId ? Number(initialCustomerId) : null,
  );
  const [ephemeralCustomer, setEphemeralCustomer] = useState(null);
  const onThreadsUpdatedRef = useRef(onThreadsUpdated);

  useEffect(() => {
    onThreadsUpdatedRef.current = onThreadsUpdated;
  }, [onThreadsUpdated]);

  useEffect(() => {
    if (initialCustomerId) {
      setSelectedCustomerId(Number(initialCustomerId));
    }
  }, [initialCustomerId]);

  const loadThreads = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const res = await crmPortalListChatThreads();
      const items = Array.isArray(res?.items) ? res.items : [];
      setThreads(items);
      setError("");
      onThreadsUpdatedRef.current?.(items);
      setSelectedCustomerId((prev) => {
        if (prev) return prev;
        if (!isMobile && items.length > 0) return items[0].customer_id;
        return prev;
      });
    } catch (err) {
      if (!silent) setError(portalError(err));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [isMobile]);

  useEffect(() => {
    loadThreads();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadThreads({ silent: true });
      }
    }, 8000);
    return () => window.clearInterval(timer);
  }, [loadThreads]);

  const mergedThreads = useMemo(() => {
    if (!ephemeralCustomer) return threads;
    if (threads.some((t) => t.customer_id === ephemeralCustomer.customer_id)) {
      return threads;
    }
    return [ephemeralCustomer, ...threads];
  }, [threads, ephemeralCustomer]);

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return mergedThreads;
    return mergedThreads.filter(
      (t) =>
        (t.customer_name || "").toLowerCase().includes(q) ||
        (t.customer_phone || "").includes(q) ||
        (t.last_message_preview || "").toLowerCase().includes(q),
    );
  }, [mergedThreads, search]);

  const activeThread = useMemo(
    () => mergedThreads.find((t) => t.customer_id === selectedCustomerId) || null,
    [mergedThreads, selectedCustomerId],
  );

  const handleSelectThread = (customerId) => {
    setSelectedCustomerId(customerId);
    onSelectCustomerId?.(customerId);
    setThreads((prev) =>
      prev.map((t) => (t.customer_id === customerId ? { ...t, unread_count: 0 } : t)),
    );
  };

  const fetchMessages = useCallback(
    async ({ afterId, beforeId, updatedSince, limit, markRead } = {}) => {
      if (!selectedCustomerId) return { items: [], has_more: false, last_read_by_other_id: 0, sync_cursor: null };
      const params = { limit: limit || 80, mark_read: markRead !== false };
      if (afterId) params.after_id = afterId;
      if (beforeId) params.before_id = beforeId;
      if (updatedSince) params.updated_since = updatedSince;
      return crmPortalListChatMessages(selectedCustomerId, params);
    },
    [selectedCustomerId],
  );

  const sendMessage = useCallback(
    async ({ body, files }) => {
      if (!selectedCustomerId) throw new Error("고객을 먼저 선택해 주세요.");
      return crmPortalSendChatMessage(selectedCustomerId, { body, files });
    },
    [selectedCustomerId],
  );

  const editMessage = useCallback(
    async (messageId, body) => {
      if (!selectedCustomerId) throw new Error("고객을 먼저 선택해 주세요.");
      return crmPortalUpdateChatMessage(selectedCustomerId, messageId, body);
    },
    [selectedCustomerId],
  );

  const deleteMessage = useCallback(
    async (messageId) => {
      if (!selectedCustomerId) throw new Error("고객을 먼저 선택해 주세요.");
      return crmPortalDeleteChatMessage(selectedCustomerId, messageId);
    },
    [selectedCustomerId],
  );

  const handleActivity = useCallback(
    (evt) => {
      if (
        evt?.type === "sent" ||
        evt?.type === "received" ||
        evt?.type === "edited" ||
        evt?.type === "deleted"
      ) {
        loadThreads({ silent: true });
      }
    },
    [loadThreads],
  );

  const showList = !isMobile || !selectedCustomerId;
  const showChat = !isMobile || Boolean(selectedCustomerId);

  const chatHeaderActions = activeThread ? (
    <>
      {onInviteCustomer && (
        <Button
          size="small"
          variant="outlined"
          onClick={() =>
            onInviteCustomer({
              id: activeThread.customer_id,
              name: activeThread.customer_name,
              phone: activeThread.customer_phone,
            })
          }
          sx={{
            borderRadius: 1.75,
            fontWeight: 700,
            fontSize: { xs: 11, md: 12 },
            px: { xs: 0.9, md: 1.25 },
            py: { xs: 0.35, md: 0.5 },
            minWidth: 0,
            whiteSpace: "nowrap",
          }}
        >
          {isMobile ? "초대" : "포털 초대"}
        </Button>
      )}
      <Button
        size="small"
        variant="text"
        component={Link}
        to={`/crm/customers/${activeThread.customer_id}`}
        endIcon={!isMobile ? <OpenInNewRoundedIcon sx={{ fontSize: 14 }} /> : undefined}
        sx={{
          fontWeight: 700,
          fontSize: { xs: 11, md: 12 },
          px: { xs: 0.75, md: 1 },
          py: { xs: 0.35, md: 0.5 },
          minWidth: 0,
          whiteSpace: "nowrap",
        }}
      >
        {isMobile ? "상세" : "고객 상세"}
      </Button>
    </>
  ) : null;

  const chatSublabel = activeThread
    ? isMobile
      ? activeThread.push_enabled
        ? "푸시 알림 ON · 사진·파일 가능"
        : activeThread.link_token
          ? "포털 연결됨 · 사진·파일 가능"
          : "포털 초대 후 고객 답장 가능"
      : activeThread.push_enabled
        ? "푸시 알림 ON · 메시지 전송 시 고객 휴대폰으로 바로 알려드려요"
        : activeThread.link_token
          ? "고객 포털 연결됨 · 사진·파일 전송 가능"
          : "포털 링크 초대 후 고객도 바로 답장할 수 있어요"
    : "";

  // On mobile when a chat room is open, fill the exact viewport between top AppBar and bottom nav edge-to-edge.
  if (isMobile && activeThread) {
    return (
      <Box
        sx={{
          position: "fixed",
          top: "57px",
          left: 0,
          right: 0,
          bottom: "calc(60px + env(safe-area-inset-bottom, 0px))",
          zIndex: (t) => t.zIndex.appBar - 1,
          bgcolor: "#bacee0",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <PortalChatView
          mode="agent"
          roomKey={`agent-${activeThread.customer_id}`}
          peerName={activeThread.customer_name}
          peerSublabel={chatSublabel}
          themeColor={themeColor}
          onBack={() => setSelectedCustomerId(null)}
          fetchMessages={fetchMessages}
          sendMessage={sendMessage}
          editMessage={editMessage}
          deleteMessage={deleteMessage}
          onActivity={handleActivity}
          quickReplies={AGENT_QUICK_REPLIES}
          height="100%"
          minHeight="0px"
          edgeToEdge
          headerActions={chatHeaderActions}
        />
      </Box>
    );
  }

  return (
    <Box sx={{ mx: { xs: -1.5, md: 0 } }}>
      {error && <Alert severity="warning" sx={{ mb: 1.5, mx: { xs: 1.5, md: 0 } }}>{error}</Alert>}

      <Paper
        variant="outlined"
        sx={{
          borderRadius: { xs: 0, md: 3 },
          borderLeft: { xs: 0, md: undefined },
          borderRight: { xs: 0, md: undefined },
          overflow: "hidden",
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "310px minmax(0, 1fr)" },
          minHeight: { xs: 480, md: 640 },
          bgcolor: "#ffffff",
        }}
      >
        {/* Left: Conversation List */}
        {showList && (
          <Box
            sx={{
              borderRight: { md: "1px solid #e2e8f0" },
              display: "flex",
              flexDirection: "column",
              bgcolor: "#f8fafc",
              minHeight: 0,
            }}
          >
            <Box sx={{ p: 1.5, borderBottom: "1px solid #e2e8f0", bgcolor: "#fff" }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                <Typography variant="subtitle2" fontWeight={900}>
                  고객 1:1 대화 목록
                </Typography>
                {onStartNewChat && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<PersonAddAlt1RoundedIcon fontSize="small" />}
                    onClick={() =>
                      onStartNewChat((customer, link) => {
                        if (!customer?.id) return;
                        const entry = {
                          customer_id: Number(customer.id),
                          customer_name: customer.name || `고객 #${customer.id}`,
                          customer_phone: customer.phone || "",
                          link_id: link?.id || null,
                          link_token: link?.token || "",
                          pwa_installed: Boolean(link?.pwa_installed_at),
                          push_enabled: Boolean(link?.push_enabled),
                          unread_count: 0,
                          last_message_id: null,
                          last_message_preview: "",
                          last_message_sender: null,
                          last_message_at: null,
                        };
                        setEphemeralCustomer(entry);
                        handleSelectThread(entry.customer_id);
                        loadThreads({ silent: true });
                      })
                    }
                    sx={{ borderRadius: 2, fontWeight: 700 }}
                  >
                    새 대화
                  </Button>
                )}
              </Stack>
              <TextField
                size="small"
                fullWidth
                placeholder="고객 이름·내용 검색"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRoundedIcon fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                }}
              />
            </Box>

            <Box sx={{ flex: 1, overflowY: "auto", maxHeight: { xs: 500, md: 560 } }}>
              {loading && mergedThreads.length === 0 ? (
                <Box sx={{ py: 6, textAlign: "center" }}>
                  <CircularProgress size={24} />
                </Box>
              ) : filteredThreads.length === 0 ? (
                <Box sx={{ p: 3, textAlign: "center" }}>
                  <ChatRoundedIcon sx={{ fontSize: 36, color: "#cbd5e1", mb: 1 }} />
                  <Typography variant="body2" fontWeight={700} color="text.secondary">
                    대화할 고객이 없습니다
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                    고객 포털 링크를 발급하거나 상단 &lsquo;새 대화&rsquo;로 대화를 시작해 보세요.
                  </Typography>
                </Box>
              ) : (
                filteredThreads.map((t) => {
                  const selected = t.customer_id === selectedCustomerId;
                  return (
                    <Box
                      key={t.customer_id}
                      onClick={() => handleSelectThread(t.customer_id)}
                      sx={{
                        px: 1.5,
                        py: 1.25,
                        cursor: "pointer",
                        borderBottom: "1px solid #eef2f7",
                        bgcolor: selected ? "#eff6ff" : "#ffffff",
                        borderLeft: selected ? `3px solid ${themeColor}` : "3px solid transparent",
                        "&:hover": { bgcolor: selected ? "#eff6ff" : "#f8fafc" },
                      }}
                    >
                      <Stack direction="row" spacing={1.25} alignItems="center">
                        <Badge
                          badgeContent={t.unread_count || 0}
                          color="error"
                          max={99}
                          overlap="circular"
                        >
                          <Avatar
                            sx={{
                              width: 40,
                              height: 40,
                              bgcolor: selected ? themeColor : "#64748b",
                              fontWeight: 800,
                              fontSize: 15,
                            }}
                          >
                            {(t.customer_name || "고").slice(0, 1)}
                          </Avatar>
                        </Badge>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={0.5}>
                            <Typography variant="subtitle2" fontWeight={800} noWrap>
                              {t.customer_name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: 11, flexShrink: 0 }}>
                              {formatThreadTime(t.last_message_at)}
                            </Typography>
                          </Stack>
                          <Typography
                            variant="caption"
                            color={t.unread_count > 0 ? "text.primary" : "text.secondary"}
                            fontWeight={t.unread_count > 0 ? 700 : 400}
                            noWrap
                            display="block"
                            sx={{ mt: 0.2 }}
                          >
                            {t.last_message_preview
                              ? `${t.last_message_sender === "AGENT" ? "나: " : ""}${t.last_message_preview}`
                              : "아직 대화 내역이 없어요 · 눌러서 시작"}
                          </Typography>
                          <Stack direction="row" spacing={0.5} mt={0.4}>
                            {t.push_enabled && (
                              <Chip
                                size="small"
                                label="푸시 ON"
                                color="success"
                                variant="outlined"
                                sx={{ height: 17, fontSize: 10, fontWeight: 700 }}
                              />
                            )}
                            {t.pwa_installed && (
                              <Chip
                                size="small"
                                label="앱 설치"
                                color="primary"
                                variant="outlined"
                                sx={{ height: 17, fontSize: 10, fontWeight: 700 }}
                              />
                            )}
                            {!t.link_token && (
                              <Chip
                                size="small"
                                label="포털 미초대"
                                variant="outlined"
                                sx={{ height: 17, fontSize: 10 }}
                              />
                            )}
                          </Stack>
                        </Box>
                      </Stack>
                    </Box>
                  );
                })
              )}
            </Box>
          </Box>
        )}

        {/* Right: Active Chat Room */}
        {showChat && (
          <Box sx={{ p: { xs: 0, md: 1.5 }, minWidth: 0, width: "100%", bgcolor: "#f1f5f9", display: "flex", flexDirection: "column" }}>
            {activeThread ? (
              <PortalChatView
                mode="agent"
                roomKey={`agent-${activeThread.customer_id}`}
                peerName={activeThread.customer_name}
                peerSublabel={chatSublabel}
                themeColor={themeColor}
                onBack={isMobile ? () => setSelectedCustomerId(null) : null}
                fetchMessages={fetchMessages}
                sendMessage={sendMessage}
                editMessage={editMessage}
                deleteMessage={deleteMessage}
                onActivity={handleActivity}
                quickReplies={AGENT_QUICK_REPLIES}
                height="610px"
                minHeight="480px"
                headerActions={chatHeaderActions}
              />
            ) : (
              <Box sx={{ m: "auto", textAlign: "center", p: 4 }}>
                <ChatRoundedIcon sx={{ fontSize: 48, color: "#94a3b8", mb: 1 }} />
                <Typography variant="subtitle1" fontWeight={800} color="text.primary">
                  왼쪽에서 대화할 고객을 선택해 주세요
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  카톡처럼 편하게 1:1 메시지, 사진, 보험 서류 파일을 주고받을 수 있습니다.
                </Typography>
              </Box>
            )}
          </Box>
        )}
      </Paper>
    </Box>
  );
}
