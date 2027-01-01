/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import AttachFileRoundedIcon from "@mui/icons-material/AttachFileRounded";
import CameraAltRoundedIcon from "@mui/icons-material/CameraAltRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import InsertDriveFileRoundedIcon from "@mui/icons-material/InsertDriveFileRounded";
import MoreVertRoundedIcon from "@mui/icons-material/MoreVertRounded";
import PhotoLibraryRoundedIcon from "@mui/icons-material/PhotoLibraryRounded";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Typography,
} from "@mui/material";
import { portalAssetUrl, portalError } from "@/services/customer-portal-service";
import {
  formatChatBytes,
  formatChatDateHeading,
  formatChatTime,
  getChatDateKey,
  getChatFileBadgeMeta,
  getChatMinuteKey,
} from "@/utils/portal-chat-utils";
import "./portal-chat.css";

const MAX_PENDING_FILES = 10;
const MAX_SINGLE_FILE_BYTES = 20 * 1024 * 1024;
const CHAT_POLL_INTERVAL_MS = 3500;

function withDownloadParam(url) {
  if (!url) return "";
  return url.includes("?") ? `${url}&download=1` : `${url}?download=1`;
}

export default function PortalChatView({
  mode = "customer", // "customer" | "agent"
  roomKey = "",
  peerName = "담당 설계사",
  peerSublabel = "편하게 메시지·사진·파일을 보내보세요",
  peerAvatarUrl = "",
  themeColor = "#1565c0",
  headerActions = null,
  onBack = null,
  fetchMessages,
  sendMessage,
  editMessage = null,
  deleteMessage = null,
  onActivity = null,
  quickReplies = [],
  prefillDraft = "",
  onPrefillConsumed = null,
  height = "calc(100dvh - 155px)",
  minHeight = "440px",
  edgeToEdge = false,
}) {
  const myRole = mode === "agent" ? "AGENT" : "CUSTOMER";

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");

  const [draftText, setDraftText] = useState("");
  const [pendingFiles, setPendingFiles] = useState([]); // { id, file, isImage, previewUrl }
  const [sending, setSending] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [hasNewBelow, setHasNewBelow] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [menuMsg, setMenuMsg] = useState(null);
  const [editingMsg, setEditingMsg] = useState(null);
  const [deletingMsg, setDeletingMsg] = useState(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const bodyRef = useRef(null);
  const textareaRef = useRef(null);
  const photoInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const pendingUrlsRef = useRef([]);
  const lastIdRef = useRef(0);
  const syncCursorRef = useRef("");
  const longPressTimerRef = useRef(null);
  const mountedRef = useRef(true);
  const onActivityRef = useRef(onActivity);

  useEffect(() => {
    onActivityRef.current = onActivity;
  }, [onActivity]);

  useEffect(() => {
    if (!prefillDraft) return;
    setDraftText(String(prefillDraft));
    textareaRef.current?.focus();
    onPrefillConsumed?.();
  }, [prefillDraft, onPrefillConsumed]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
      pendingUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      pendingUrlsRef.current = [];
    };
  }, []);

  const isNearBottom = useCallback(() => {
    const el = bodyRef.current;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 90;
  }, []);

  const scrollToBottom = useCallback((smooth = false) => {
    const el = bodyRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? "smooth" : "auto",
    });
    setHasNewBelow(false);
  }, []);

  const applyReadCursor = useCallback((list, lastReadByOtherId) => {
    if (!lastReadByOtherId) return list;
    let changed = false;
    const next = list.map((m) => {
      if (m.sender_role === myRole && !m.is_read && m.id <= lastReadByOtherId) {
        changed = true;
        return { ...m, is_read: true };
      }
      return m;
    });
    return changed ? next : list;
  }, [myRole]);

  // Initial load on roomKey change
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setMessages([]);
    setHasMore(false);
    setHasNewBelow(false);
    setEditingMsg(null);
    setDeletingMsg(null);
    setMenuAnchor(null);
    setMenuMsg(null);
    lastIdRef.current = 0;
    syncCursorRef.current = "";

    fetchMessages({ limit: 80, markRead: true })
      .then((res) => {
        if (!active) return;
        const items = Array.isArray(res?.items) ? res.items : [];
        const synced = applyReadCursor(items, Number(res?.last_read_by_other_id || 0));
        setMessages(synced);
        setHasMore(Boolean(res?.has_more));
        lastIdRef.current = synced.length ? synced[synced.length - 1].id : 0;
        if (res?.sync_cursor) syncCursorRef.current = res.sync_cursor;
        onActivityRef.current?.({ type: "loaded", count: synced.length });
        window.requestAnimationFrame(() => scrollToBottom(false));
      })
      .catch((err) => {
        if (active) setError(portalError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [roomKey, fetchMessages, applyReadCursor, scrollToBottom]);

  // Incremental live polling
  const pollIncremental = useCallback(async () => {
    if (document.visibilityState === "hidden") return;
    try {
      const afterId = lastIdRef.current;
      const res = await fetchMessages({
        afterId: afterId > 0 ? afterId : undefined,
        updatedSince: syncCursorRef.current || undefined,
        limit: 80,
        markRead: true,
      });
      if (!mountedRef.current) return;
      const incoming = Array.isArray(res?.items) ? res.items : [];
      const readCursor = Number(res?.last_read_by_other_id || 0);
      if (res?.sync_cursor) syncCursorRef.current = res.sync_cursor;
      const near = isNearBottom();

      setMessages((prev) => {
        let next = applyReadCursor(prev, readCursor);
        if (incoming.length > 0) {
          const incomingById = new Map(incoming.map((m) => [m.id, m]));
          let updatedAny = false;
          next = next.map((m) => {
            if (!incomingById.has(m.id)) return m;
            updatedAny = true;
            return incomingById.get(m.id);
          });
          const existingIds = new Set(next.map((m) => m.id));
          const fresh = incoming.filter((m) => !existingIds.has(m.id));
          if (fresh.length > 0) {
            next = applyReadCursor([...next, ...fresh], readCursor);
            lastIdRef.current = Math.max(lastIdRef.current, next[next.length - 1].id);
            if (near) {
              window.requestAnimationFrame(() => scrollToBottom(true));
            } else {
              setHasNewBelow(true);
            }
            onActivityRef.current?.({ type: "received", count: fresh.length });
          } else if (updatedAny) {
            next = applyReadCursor(next, readCursor);
            onActivityRef.current?.({ type: "edited" });
          }
        }
        return next;
      });
    } catch {
      // Quiet retry on next poll tick
    }
  }, [fetchMessages, applyReadCursor, isNearBottom, scrollToBottom]);

  useEffect(() => {
    if (loading) return undefined;
    const timer = window.setInterval(pollIncremental, CHAT_POLL_INTERVAL_MS);
    const onVis = () => {
      if (document.visibilityState === "visible") {
        pollIncremental();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [loading, pollIncremental]);

  const handleLoadOlder = async () => {
    if (loadingOlder || !hasMore || messages.length === 0) return;
    const firstId = messages[0].id;
    const el = bodyRef.current;
    const prevScrollHeight = el ? el.scrollHeight : 0;
    setLoadingOlder(true);
    try {
      const res = await fetchMessages({ beforeId: firstId, limit: 60, markRead: false });
      const older = Array.isArray(res?.items) ? res.items : [];
      setHasMore(Boolean(res?.has_more));
      if (older.length > 0) {
        setMessages((prev) => {
          const existingIds = new Set(prev.map((m) => m.id));
          const unique = older.filter((m) => !existingIds.has(m.id));
          return [...unique, ...prev];
        });
        window.requestAnimationFrame(() => {
          if (el) {
            el.scrollTop = el.scrollHeight - prevScrollHeight;
          }
        });
      }
    } catch (err) {
      setError(portalError(err));
    } finally {
      setLoadingOlder(false);
    }
  };

  const addFiles = useCallback((fileList) => {
    const incoming = Array.from(fileList || []).filter(Boolean);
    if (!incoming.length) return;
    setError("");

    const oversized = incoming.find((f) => f.size > MAX_SINGLE_FILE_BYTES);
    if (oversized) {
      setError(`'${oversized.name}' 파일이 20MB를 초과합니다.`);
      return;
    }

    setPendingFiles((prev) => {
      const remaining = Math.max(0, MAX_PENDING_FILES - prev.length);
      if (remaining === 0) {
        setError(`한 번에 최대 ${MAX_PENDING_FILES}개까지 첨부할 수 있습니다.`);
        return prev;
      }
      const added = incoming.slice(0, remaining).map((file) => {
        const isImage = (file.type || "").startsWith("image/");
        const previewUrl = isImage ? URL.createObjectURL(file) : "";
        if (previewUrl) pendingUrlsRef.current.push(previewUrl);
        return {
          id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
          file,
          isImage,
          previewUrl,
        };
      });
      return [...prev, ...added];
    });
    setTrayOpen(false);
  }, []);

  const removePendingFile = (id) => {
    setPendingFiles((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
        pendingUrlsRef.current = pendingUrlsRef.current.filter((u) => u !== target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
  };

  const clearPendingFiles = () => {
    pendingUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    pendingUrlsRef.current = [];
    setPendingFiles([]);
  };

  const isEditing = Boolean(editingMsg);
  const canSend = isEditing
    ? !sending && (draftText.trim().length > 0 || (editingMsg?.attachments?.length || 0) > 0)
    : !sending && (draftText.trim().length > 0 || pendingFiles.length > 0);

  const cancelEdit = () => {
    setEditingMsg(null);
    setDraftText("");
    if (textareaRef.current) textareaRef.current.style.height = "36px";
  };

  const openMsgMenu = (event, msg) => {
    event.stopPropagation();
    setMenuAnchor(event.currentTarget);
    setMenuMsg(msg);
  };

  const closeMsgMenu = () => {
    setMenuAnchor(null);
    setMenuMsg(null);
  };

  const startEdit = (msg) => {
    closeMsgMenu();
    if (!msg || msg.is_deleted) return;
    clearPendingFiles();
    setTrayOpen(false);
    setEditingMsg(msg);
    setDraftText(msg.body || "");
    window.requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.style.height = "36px";
        textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 112)}px`;
      }
    });
  };

  const startDelete = (msg) => {
    closeMsgMenu();
    if (!msg || msg.is_deleted) return;
    setDeletingMsg(msg);
  };

  const confirmDelete = async () => {
    if (!deletingMsg || !deleteMessage || deletingBusy) return;
    setDeletingBusy(true);
    setError("");
    try {
      const deleted = await deleteMessage(deletingMsg.id);
      if (deleted?.updated_at && (!syncCursorRef.current || deleted.updated_at > syncCursorRef.current)) {
        syncCursorRef.current = deleted.updated_at;
      }
      setMessages((prev) => prev.map((m) => (m.id === deleted.id ? deleted : m)));
      if (editingMsg?.id === deleted.id) cancelEdit();
      setDeletingMsg(null);
      onActivityRef.current?.({ type: "deleted", message: deleted });
    } catch (err) {
      setError(portalError(err));
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleSend = async (overrideText = null) => {
    if (overrideText === null && editingMsg && editMessage) {
      const nextBody = draftText.trim();
      if (sending || (!nextBody && (editingMsg.attachments?.length || 0) === 0)) return;
      setSending(true);
      setError("");
      try {
        const updated = await editMessage(editingMsg.id, nextBody);
        if (updated?.updated_at && (!syncCursorRef.current || updated.updated_at > syncCursorRef.current)) {
          syncCursorRef.current = updated.updated_at;
        }
        setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        cancelEdit();
        onActivityRef.current?.({ type: "edited", message: updated });
      } catch (err) {
        setError(portalError(err));
      } finally {
        setSending(false);
      }
      return;
    }

    const textToSend = (overrideText !== null ? overrideText : draftText).trim();
    const filesToSend = overrideText !== null ? [] : pendingFiles.map((item) => item.file);
    if (sending || (!textToSend && filesToSend.length === 0)) return;

    setSending(true);
    setError("");
    try {
      const created = await sendMessage({ body: textToSend, files: filesToSend });
      if (overrideText === null) {
        setDraftText("");
        clearPendingFiles();
        if (textareaRef.current) {
          textareaRef.current.style.height = "36px";
        }
      }
      if (created?.updated_at && (!syncCursorRef.current || created.updated_at > syncCursorRef.current)) {
        syncCursorRef.current = created.updated_at;
      }
      setMessages((prev) => {
        if (prev.some((m) => m.id === created.id)) return prev;
        const next = [...prev, created];
        lastIdRef.current = Math.max(lastIdRef.current, created.id);
        return next;
      });
      onActivityRef.current?.({ type: "sent", message: created });
      window.requestAnimationFrame(() => scrollToBottom(true));
    } catch (err) {
      setError(portalError(err));
    } finally {
      setSending(false);
    }
  };

  const handleTextareaChange = (e) => {
    setDraftText(e.target.value);
    const el = e.target;
    el.style.height = "36px";
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  };

  const handleKeyDown = (e) => {
    if (e.nativeEvent?.isComposing || e.keyCode === 229) return;
    if (e.key === "Escape" && editingMsg) {
      e.preventDefault();
      cancelEdit();
      return;
    }
    const isTouchDevice = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)")?.matches;
    if (e.key === "Enter" && !e.shiftKey && !isTouchDevice) {
      e.preventDefault();
      if (canSend) handleSend();
    }
  };

  const handlePaste = (e) => {
    const items = Array.from(e.clipboardData?.items || []);
    const pastedFiles = items
      .filter((item) => item.kind === "file")
      .map((item) => item.getAsFile())
      .filter(Boolean);
    if (pastedFiles.length > 0) {
      e.preventDefault();
      addFiles(pastedFiles);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer?.files?.length) {
      addFiles(e.dataTransfer.files);
    }
  };

  const timeline = useMemo(() => {
    const rows = [];
    for (let i = 0; i < messages.length; i += 1) {
      const msg = messages[i];
      const prev = messages[i - 1];
      const next = messages[i + 1];

      const curDate = getChatDateKey(msg.created_at);
      const prevDate = prev ? getChatDateKey(prev.created_at) : "";
      if (curDate && curDate !== prevDate) {
        rows.push({ kind: "date", key: `date-${curDate}-${msg.id}`, label: formatChatDateHeading(msg.created_at) });
      }

      const curMin = getChatMinuteKey(msg.created_at);
      const prevSameGroup = Boolean(prev && prev.sender_role === msg.sender_role && getChatMinuteKey(prev.created_at) === curMin);
      const nextSameGroup = Boolean(
        next &&
          next.sender_role === msg.sender_role &&
          getChatMinuteKey(next.created_at) === curMin &&
          next.is_read === msg.is_read,
      );
      rows.push({
        kind: "msg",
        key: `msg-${msg.id}`,
        msg,
        isGroupStart: !prevSameGroup,
        showTime: !nextSameGroup,
      });
    }
    return rows;
  }, [messages]);

  return (
    <Box
      className={`bj-chat-root${edgeToEdge ? " mobile-edge" : ""}`}
      sx={{ height, minHeight }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Header */}
      <div className="bj-chat-header">
        <div className="bj-chat-header-peer">
          {onBack && (
            <IconButton size="small" onClick={onBack} aria-label="목록으로 돌아가기" sx={{ mr: -0.5, p: 0.5 }}>
              <ArrowBackRoundedIcon fontSize="small" />
            </IconButton>
          )}
          <div className="bj-chat-avatar-wrap">
            <Avatar
              src={peerAvatarUrl || undefined}
              alt={peerName}
              sx={{
                width: { xs: 34, sm: 38 },
                height: { xs: 34, sm: 38 },
                bgcolor: themeColor,
                fontWeight: 900,
                fontSize: 14,
              }}
            >
              {(peerName || "상").slice(0, 1)}
            </Avatar>
            <span className="bj-chat-online-dot" aria-hidden="true" />
          </div>
          <Box sx={{ minWidth: 0, flex: 1, overflow: "hidden" }}>
            <Typography variant="subtitle2" fontWeight={900} noWrap sx={{ color: "#0f172a", lineHeight: 1.2 }}>
              {peerName}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ fontSize: 11 }}>
              {peerSublabel}
            </Typography>
          </Box>
        </div>
        {headerActions && <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexShrink: 0 }}>{headerActions}</Stack>}
      </div>

      {error && (
        <Alert severity="warning" onClose={() => setError("")} sx={{ borderRadius: 0, py: 0.25 }}>
          <Typography variant="caption" fontWeight={700}>{error}</Typography>
        </Alert>
      )}

      {/* Messages Canvas */}
      <div
        className="bj-chat-body"
        ref={bodyRef}
        onScroll={() => {
          if (hasNewBelow && isNearBottom()) setHasNewBelow(false);
        }}
      >
        {hasMore && (
          <Box sx={{ textAlign: "center", mb: 1 }}>
            <Button
              size="small"
              variant="contained"
              disabled={loadingOlder}
              onClick={handleLoadOlder}
              sx={{
                borderRadius: 99,
                bgcolor: "rgba(255,255,255,0.85)",
                color: "#334155",
                fontWeight: 700,
                fontSize: 12,
                boxShadow: "none",
                "&:hover": { bgcolor: "#ffffff", boxShadow: "none" },
              }}
            >
              {loadingOlder ? "불러오는 중..." : "이전 대화 더 보기"}
            </Button>
          </Box>
        )}

        {loading ? (
          <Box sx={{ m: "auto", textAlign: "center" }}>
            <CircularProgress size={26} sx={{ color: "#ffffff" }} />
          </Box>
        ) : timeline.length === 0 ? (
          <div className="bj-chat-empty">
            <div className="bj-chat-empty-card">
              <Avatar
                src={peerAvatarUrl || undefined}
                alt={peerName}
                sx={{ width: 52, height: 52, mx: "auto", mb: 1, bgcolor: themeColor, fontWeight: 900 }}
              >
                {(peerName || "상").slice(0, 1)}
              </Avatar>
              <Typography variant="subtitle2" fontWeight={900} sx={{ color: "#0f172a" }}>
                {mode === "customer"
                  ? `${peerName}님과 1:1 대화방이에요`
                  : `${peerName}님과의 1:1 대화방`}
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5, lineHeight: 1.5 }}>
                {mode === "customer"
                  ? "카톡처럼 편하게 물어보시고, 병원 영수증 사진이나 증권 PDF 파일도 바로 보내실 수 있어요."
                  : "고객님께 카톡처럼 편하게 메시지, 사진, 제안서·안내 파일을 바로 전송해 보세요."}
              </Typography>
              {quickReplies.length > 0 && (
                <div className="bj-chat-quick-chips">
                  {quickReplies.map((q) => (
                    <button
                      key={q}
                      type="button"
                      className="bj-chat-quick-chip"
                      disabled={sending}
                      onClick={() => handleSend(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          timeline.map((entry) => {
            if (entry.kind === "date") {
              return (
                <div key={entry.key} className="bj-chat-date-divider">
                  <span className="bj-chat-date-pill">{entry.label}</span>
                </div>
              );
            }
            const { msg, isGroupStart, showTime } = entry;
            const isMine = msg.sender_role === myRole;
            const images = (msg.attachments || []).filter((a) => a.kind === "IMAGE");
            const files = (msg.attachments || []).filter((a) => a.kind !== "IMAGE");

            return (
              <div
                key={entry.key}
                className={`bj-chat-row ${isMine ? "mine" : "theirs"} ${isGroupStart ? "group-start" : ""}`}
              >
                {!isMine && (
                  <div className="bj-chat-row-avatar-col">
                    {isGroupStart && (
                      <Avatar
                        src={peerAvatarUrl || undefined}
                        alt={peerName}
                        sx={{ width: { xs: 32, sm: 36 }, height: { xs: 32, sm: 36 }, bgcolor: themeColor, fontWeight: 900, fontSize: 13 }}
                      >
                        {(peerName || "상").slice(0, 1)}
                      </Avatar>
                    )}
                  </div>
                )}

                <div className="bj-chat-row-content">
                  {!isMine && isGroupStart && <div className="bj-chat-sender-name">{peerName}</div>}

                  <div className="bj-chat-bubble-line">
                    <div
                      className="bj-chat-media-stack"
                      onTouchStart={
                        isMine && !msg.is_deleted && (editMessage || deleteMessage)
                          ? (e) => {
                              const anchorEl = e.currentTarget;
                              if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
                              longPressTimerRef.current = window.setTimeout(() => {
                                setMenuAnchor(anchorEl);
                                setMenuMsg(msg);
                              }, 500);
                            }
                          : undefined
                      }
                      onTouchEnd={() => {
                        if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
                      }}
                      onTouchMove={() => {
                        if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
                      }}
                    >
                      {msg.is_deleted ? (
                        <div className="bj-chat-bubble deleted">삭제된 메시지입니다.</div>
                      ) : (
                        <>
                          {images.length > 0 && (
                            <div className={`bj-chat-image-grid ${images.length === 1 ? "single" : "multi"}`}>
                              {images.map((img) => {
                                const fullUrl = portalAssetUrl(img.url);
                                return (
                                  <button
                                    key={img.id}
                                    type="button"
                                    className="bj-chat-image-btn"
                                    onClick={() => setLightboxImage({ url: fullUrl, filename: img.filename })}
                                  >
                                    <img src={fullUrl} alt={img.filename} loading="lazy" />
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {files.map((f) => {
                            const badge = getChatFileBadgeMeta(f.filename);
                            const fullUrl = portalAssetUrl(f.url);
                            return (
                              <a
                                key={f.id}
                                href={withDownloadParam(fullUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                download={f.filename}
                                className="bj-chat-file-card"
                              >
                                <div className="bj-chat-file-badge" style={{ backgroundColor: badge.bg }}>
                                  {badge.label}
                                </div>
                                <div className="bj-chat-file-info">
                                  <div className="bj-chat-file-name">{f.filename}</div>
                                  <div className="bj-chat-file-size">{formatChatBytes(f.size_bytes)} · 저장</div>
                                </div>
                                <DownloadRoundedIcon sx={{ fontSize: 18, color: "#64748b", flexShrink: 0 }} />
                              </a>
                            );
                          })}

                          {msg.body && (
                            <div className={`bj-chat-bubble ${isMine ? "mine" : "theirs"}`}>
                              {msg.body}
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    <div className="bj-chat-meta">
                      {isMine && !msg.is_deleted && (editMessage || deleteMessage) && (
                        <button
                          type="button"
                          className="bj-chat-more-btn"
                          aria-label="메시지 수정·삭제 메뉴"
                          onClick={(e) => openMsgMenu(e, msg)}
                        >
                          <MoreVertRoundedIcon sx={{ fontSize: 15 }} />
                        </button>
                      )}
                      {isMine && !msg.is_deleted && !msg.is_read && <span className="bj-chat-unread-one">1</span>}
                      {!msg.is_deleted && msg.is_edited && <span className="bj-chat-edited">수정됨</span>}
                      {showTime && <span className="bj-chat-time">{formatChatTime(msg.created_at)}</span>}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {hasNewBelow && (
        <div className="bj-chat-new-pill-wrap">
          <button type="button" className="bj-chat-new-pill" onClick={() => scrollToBottom(true)}>
            새 메시지가 도착했어요 ↓
          </button>
        </div>
      )}

      {/* Composer */}
      <div className="bj-chat-composer-wrap">
        {editingMsg && (
          <div className="bj-chat-edit-banner">
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="caption" fontWeight={900} display="block" sx={{ lineHeight: 1.2 }}>
                메시지 수정 중
              </Typography>
              <Typography variant="caption" noWrap display="block" sx={{ opacity: 0.85, fontSize: 11 }}>
                {editingMsg.body || "첨부 파일 문구 수정"}
              </Typography>
            </Box>
            <IconButton size="small" onClick={cancelEdit} aria-label="수정 취소" sx={{ color: "#854d0e" }}>
              <CloseRoundedIcon fontSize="small" />
            </IconButton>
          </div>
        )}

        {!editingMsg && pendingFiles.length > 0 && (
          <div className="bj-chat-pending-strip">
            {pendingFiles.map((item) => (
              <div key={item.id} className={`bj-chat-pending-item ${item.isImage ? "img" : "file"}`}>
                {item.isImage ? (
                  <img src={item.previewUrl} alt={item.file.name} />
                ) : (
                  <>
                    <InsertDriveFileRoundedIcon sx={{ fontSize: 22, color: "#2563eb", flexShrink: 0 }} />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="caption" fontWeight={700} noWrap display="block" sx={{ maxWidth: 115 }}>
                        {item.file.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10 }}>
                        {formatChatBytes(item.file.size)}
                      </Typography>
                    </Box>
                  </>
                )}
                <button
                  type="button"
                  className="bj-chat-pending-remove"
                  aria-label={`${item.file.name} 제거`}
                  onClick={() => removePendingFile(item.id)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="bj-chat-input-bar">
          {!editingMsg && (
            <button
              type="button"
              className={`bj-chat-plus-btn ${trayOpen ? "open" : ""}`}
              aria-label="사진·파일 첨부 메뉴"
              onClick={() => setTrayOpen((v) => !v)}
            >
              <AddRoundedIcon fontSize="small" />
            </button>
          )}

          <textarea
            ref={textareaRef}
            className="bj-chat-textarea"
            rows={1}
            value={draftText}
            onChange={handleTextareaChange}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder={editingMsg ? "수정할 내용을 입력하세요" : "메시지 입력 (사진·파일 첨부 가능)"}
            disabled={sending}
          />

          <button
            type="button"
            className={`bj-chat-send-btn ${canSend ? "active" : ""}`}
            disabled={!canSend}
            aria-label={editingMsg ? "수정 저장" : "메시지 보내기"}
            onClick={() => handleSend()}
          >
            {sending ? (
              <CircularProgress size={16} color="inherit" />
            ) : editingMsg ? (
              <CheckRoundedIcon sx={{ fontSize: 19 }} />
            ) : (
              <SendRoundedIcon sx={{ fontSize: 18 }} />
            )}
          </button>
        </div>

        {trayOpen && (
          <div className="bj-chat-tray">
            <button type="button" className="bj-chat-tray-btn" onClick={() => photoInputRef.current?.click()}>
              <div className="bj-chat-tray-circle" style={{ background: "#22c55e" }}>
                <PhotoLibraryRoundedIcon />
              </div>
              <span>사진 앨범</span>
            </button>
            <button type="button" className="bj-chat-tray-btn" onClick={() => cameraInputRef.current?.click()}>
              <div className="bj-chat-tray-circle" style={{ background: "#f59e0b" }}>
                <CameraAltRoundedIcon />
              </div>
              <span>사진 촬영</span>
            </button>
            <button type="button" className="bj-chat-tray-btn" onClick={() => fileInputRef.current?.click()}>
              <div className="bj-chat-tray-circle" style={{ background: "#3b82f6" }}>
                <AttachFileRoundedIcon />
              </div>
              <span>파일 전송</span>
            </button>
          </div>
        )}

        {/* Hidden file inputs */}
        <input
          ref={photoInputRef}
          hidden
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={cameraInputRef}
          hidden
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={fileInputRef}
          hidden
          type="file"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.hwp,.hwpx,.txt,.csv,.zip,image/*"
          multiple
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {/* Drag & Drop overlay */}
      {isDragging && (
        <div className="bj-chat-drop-overlay">
          <div className="bj-chat-drop-box">
            <PhotoLibraryRoundedIcon sx={{ fontSize: 38, color: "#eab308", mb: 0.75 }} />
            <Typography variant="subtitle1" fontWeight={900}>
              여기에 놓으면 바로 첨부돼요!
            </Typography>
            <Typography variant="caption" color="text.secondary">
              사진·PDF·문서 파일 최대 {MAX_PENDING_FILES}개 (파일당 20MB)
            </Typography>
          </div>
        </div>
      )}

      {/* Fullscreen Image Lightbox */}
      <Dialog
        open={Boolean(lightboxImage)}
        onClose={() => setLightboxImage(null)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { bgcolor: "#0f172a", color: "#fff", borderRadius: 3 } }}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ px: 2, py: 1 }}>
          <Typography variant="caption" noWrap sx={{ color: "#e2e8f0", fontWeight: 700, flex: 1 }}>
            {lightboxImage?.filename}
          </Typography>
          <Stack direction="row" spacing={0.5}>
            {lightboxImage?.url && (
              <IconButton
                size="small"
                component="a"
                href={withDownloadParam(lightboxImage.url)}
                download={lightboxImage.filename}
                target="_blank"
                rel="noopener noreferrer"
                sx={{ color: "#fff" }}
                aria-label="원본 저장"
              >
                <DownloadRoundedIcon fontSize="small" />
              </IconButton>
            )}
            <IconButton size="small" onClick={() => setLightboxImage(null)} sx={{ color: "#fff" }} aria-label="닫기">
              <CloseRoundedIcon fontSize="small" />
            </IconButton>
          </Stack>
        </Stack>
        <DialogContent sx={{ p: 1, display: "grid", placeItems: "center", bgcolor: "#020617" }}>
          {lightboxImage?.url && (
            <img
              src={lightboxImage.url}
              alt={lightboxImage.filename}
              style={{ maxWidth: "100%", maxHeight: "76vh", objectFit: "contain", borderRadius: 8 }}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Message Action Menu */}
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor && menuMsg)}
        onClose={closeMsgMenu}
      >
        {editMessage && (
          <MenuItem onClick={() => startEdit(menuMsg)}>
            <ListItemIcon>
              <EditRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>내용 수정</ListItemText>
          </MenuItem>
        )}
        {deleteMessage && (
          <MenuItem onClick={() => startDelete(menuMsg)} sx={{ color: "error.main" }}>
            <ListItemIcon>
              <DeleteOutlineRoundedIcon fontSize="small" color="error" />
            </ListItemIcon>
            <ListItemText>메시지 삭제</ListItemText>
          </MenuItem>
        )}
      </Menu>

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deletingMsg)} onClose={() => !deletingBusy && setDeletingMsg(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={900}>메시지를 삭제할까요?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55 }}>
            삭제하면 상대방 대화창에서도 &lsquo;삭제된 메시지입니다.&rsquo;로 표시되며, 첨부된 사진·파일도 즉시 삭제됩니다.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeletingMsg(null)} disabled={deletingBusy}>
            취소
          </Button>
          <Button variant="contained" color="error" onClick={confirmDelete} disabled={deletingBusy}>
            {deletingBusy ? "삭제 중..." : "삭제"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
