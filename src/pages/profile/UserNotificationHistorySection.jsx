import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Box, Button, Chip, CircularProgress, Stack, Typography } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import DoneAllRoundedIcon from "@mui/icons-material/DoneAllRounded";
import NotificationsNoneRoundedIcon from "@mui/icons-material/NotificationsNoneRounded";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";

import {
  USER_NOTIFICATIONS_CHANGED_EVENT,
  dismissUserNotificationPopups,
  emitUserNotificationsChanged,
  listUserNotifications,
  markAllUserNotificationsRead,
  markUserNotificationRead,
} from "@/services/user-notification-service";

function formatKstDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Seoul",
  }).format(date);
}

function categoryMeta(category) {
  if (category === "REPORT_REMEDIATION") {
    return { label: "보고서 보정 · 환불", bgcolor: "#ECFDF5", color: "#006E43", border: "#A7F3D0" };
  }
  if (category === "REPORT_EDIT_GUIDE") {
    return { label: "EDIT 모드 안내", bgcolor: "#EFF6FF", color: "#1D4ED8", border: "#BFDBFE" };
  }
  if (category === "INSURER_REG_REMEDIATION") {
    return { label: "고객등록 오류 개선", bgcolor: "#EFF6FF", color: "#1D4ED8", border: "#BFDBFE" };
  }
  return { label: "안내", bgcolor: "#F1F5F9", color: "#334155", border: "#CBD5E1" };
}

function retryStatusMeta(detail) {
  if (detail?.retry_status === "already_completed") {
    return { label: "재신청 완료됨", bgcolor: "#ECFDF5", color: "#006E43", border: "#A7F3D0" };
  }
  if (detail?.retry_status === "retry_recommended") {
    return { label: "재신청 가능", bgcolor: "#EFF6FF", color: "#1D4ED8", border: "#BFDBFE" };
  }
  return null;
}

function refundSummary(detail) {
  const pts = Number(detail?.refunded_points || 0);
  const status = detail?.refund_status;
  if ((status === "refunded" || status === "already_refunded") && pts > 0) {
    return `${pts}꼬막 환불 완료`;
  }
  return "";
}

// eslint-disable-next-line react/prop-types
export default function UserNotificationHistorySection({ preview = false, initialNotificationId = null, onViewAll, onUnreadChange }) {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState(initialNotificationId ? Number(initialNotificationId) : null);
  const handledInitialRef = useRef(null);
  const pageSize = preview ? 5 : 20;

  const syncUnread = useCallback(
    (count) => {
      setUnreadCount(count);
      onUnreadChange?.(count);
    },
    [onUnreadChange],
  );

  const loadList = useCallback(
    async ({ offset = 0, append = false, nextUnreadOnly = unreadOnly } = {}) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError("");
      try {
        const res = await listUserNotifications({
          limit: pageSize,
          offset,
          unreadOnly: preview ? false : nextUnreadOnly,
        });
        const nextItems = Array.isArray(res?.items) ? res.items : [];
        setItems((prev) => (append ? [...prev, ...nextItems] : nextItems));
        setTotal(Number(res?.total || 0));
        const nextUnread = Number(res?.unread_count || 0);
        syncUnread(nextUnread);
        emitUserNotificationsChanged(nextUnread);
      } catch {
        setError("알림 내역을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [pageSize, preview, syncUnread, unreadOnly],
  );

  useEffect(() => {
    loadList({ offset: 0, append: false, nextUnreadOnly: unreadOnly });
  }, [loadList, unreadOnly]);

  useEffect(() => {
    const onChanged = (event) => {
      const next = event?.detail?.unreadCount;
      if (typeof next === "number") {
        setUnreadCount(next);
        onUnreadChange?.(next);
      }
    };
    window.addEventListener(USER_NOTIFICATIONS_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(USER_NOTIFICATIONS_CHANGED_EVENT, onChanged);
  }, [onUnreadChange]);

  useEffect(() => {
    const targetId = initialNotificationId ? Number(initialNotificationId) : null;
    if (!targetId || loading || handledInitialRef.current === targetId) return;
    const match = items.find((item) => item.id === targetId);
    if (!match) return;
    handledInitialRef.current = targetId;
    setExpandedId(targetId);
    if (!match.is_read) {
      markUserNotificationRead(targetId)
        .then((res) => {
          setItems((prev) =>
            prev.map((item) => (item.id === targetId ? { ...item, is_read: true, read_at: res?.item?.read_at || new Date().toISOString() } : item)),
          );
          if (typeof res?.unread_count === "number") syncUnread(res.unread_count);
        })
        .catch(() => {});
    }
    requestAnimationFrame(() => {
      const el = document.getElementById(`user-notif-item-${targetId}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, [initialNotificationId, items, loading, syncUnread]);

  const handleToggle = async (item) => {
    const willExpand = expandedId !== item.id;
    setExpandedId(willExpand ? item.id : null);
    if (willExpand && !item.is_read) {
      setBusyId(item.id);
      try {
        const res = await markUserNotificationRead(item.id);
        setItems((prev) =>
          prev.map((row) => (row.id === item.id ? { ...row, is_read: true, read_at: res?.item?.read_at || new Date().toISOString() } : row)),
        );
        if (typeof res?.unread_count === "number") syncUnread(res.unread_count);
      } catch {
        // ignore read sync error
      } finally {
        setBusyId(null);
      }
    }
  };

  const handleMarkAllRead = async () => {
    if (bulkBusy || unreadCount === 0) return;
    setBulkBusy(true);
    setError("");
    try {
      await markAllUserNotificationsRead();
      const nowIso = new Date().toISOString();
      setItems((prev) =>
        unreadOnly ? [] : prev.map((row) => ({ ...row, is_read: true, read_at: row.read_at || nowIso })),
      );
      if (unreadOnly) setTotal(0);
      syncUnread(0);
    } catch {
      setError("모두 읽음 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBulkBusy(false);
    }
  };

  const handleDismissPopup = async (item) => {
    setBusyId(item.id);
    try {
      const res = await dismissUserNotificationPopups([item.id], { markRead: true });
      const nowIso = new Date().toISOString();
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? {
                ...row,
                is_read: true,
                read_at: row.read_at || nowIso,
                popup_dismissed_at: row.popup_dismissed_at || nowIso,
              }
            : row,
        ),
      );
      if (typeof res?.unread_count === "number") syncUnread(res.unread_count);
    } catch {
      setError("팝업 숨김 상태를 저장하지 못했습니다.");
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenAction = async (item) => {
    if (!item.action_url) return;
    if (!item.is_read) {
      try {
        const res = await markUserNotificationRead(item.id);
        setItems((prev) =>
          prev.map((row) => (row.id === item.id ? { ...row, is_read: true, read_at: res?.item?.read_at || new Date().toISOString() } : row)),
        );
        if (typeof res?.unread_count === "number") syncUnread(res.unread_count);
      } catch {
        // continue navigation
      }
    }
    if (item.action_url.startsWith("/")) {
      navigate(item.action_url);
    }
  };

  return (
    <section className="ns-card p-6 bg-white space-y-4" id="user-notification-history">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#f4f6f8]">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
            <NotificationsNoneRoundedIcon sx={{ fontSize: 20 }} />
          </span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-black text-[#121314]">알림 내역</h2>
              {unreadCount > 0 ? (
                <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-black">
                  안 읽음 {unreadCount}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-[#f4f6f8] text-[#4e5968] text-[11px] font-extrabold">
                  모두 확인됨
                </span>
              )}
            </div>
            <p className="text-xs font-semibold text-[#8b95a1]">
              보고서·고객등록 오류 개선, 꼬막 환불, 팝업 안내 등 내 계정으로 발송된 알림 로그입니다.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!preview && (
            <div className="flex items-center p-0.5 rounded-xl bg-[#f4f6f8] border border-[#e6eaee]">
              <button
                type="button"
                onClick={() => setUnreadOnly(false)}
                className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-colors ${!unreadOnly ? "bg-white text-[#121314] shadow-xs" : "text-[#4e5968]"}`}
              >
                전체
              </button>
              <button
                type="button"
                onClick={() => setUnreadOnly(true)}
                className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-colors ${unreadOnly ? "bg-white text-[#121314] shadow-xs" : "text-[#4e5968]"}`}
              >
                안 읽음
              </button>
            </div>
          )}
          <Button
            type="button"
            size="small"
            variant="outlined"
            startIcon={<DoneAllRoundedIcon sx={{ fontSize: 16 }} />}
            disabled={bulkBusy || unreadCount === 0}
            onClick={handleMarkAllRead}
            sx={{ fontWeight: 800, borderRadius: "10px" }}
          >
            모두 읽음
          </Button>
          {preview && onViewAll && (
            <Button
              type="button"
              size="small"
              variant="text"
              endIcon={<ArrowForwardRoundedIcon sx={{ fontSize: 16 }} />}
              onClick={onViewAll}
              sx={{ fontWeight: 800, color: "#008A52" }}
            >
              전체 보기
            </Button>
          )}
        </div>
      </div>

      {error && <Alert severity="error">{error}</Alert>}

      {loading ? (
        <Box sx={{ py: 5, display: "grid", placeItems: "center" }}>
          <CircularProgress size={26} />
        </Box>
      ) : items.length === 0 ? (
        <Box
          sx={{
            py: 5,
            px: 2,
            borderRadius: "14px",
            bgcolor: "#F8FAFC",
            border: "1px dashed #CBD5E1",
            textAlign: "center",
          }}
        >
          <Typography variant="body2" sx={{ color: "#475569", fontWeight: 700 }}>
            {unreadOnly ? "확인하지 않은 알림이 없습니다." : "아직 도착한 알림 내역이 없습니다."}
          </Typography>
        </Box>
      ) : (
        <Stack spacing={1.5}>
          {items.map((item) => {
            const meta = categoryMeta(item.category);
            const isEditGuide = item.category === "REPORT_EDIT_GUIDE";
            const detail = item.detail || {};
            const issueBullets = Array.isArray(detail.issue_bullets) ? detail.issue_bullets : [];
            const fixBullets = Array.isArray(detail.fix_bullets) ? detail.fix_bullets : [];
            const refundLabel = refundSummary(detail);
            const insurerName = typeof detail?.insurer_name === "string" ? detail.insurer_name.trim() : "";
            const retryMeta = retryStatusMeta(detail);
            const statusNote = typeof detail?.status_note === "string" ? detail.status_note.trim() : "";
            const isExpanded = expandedId === item.id;
            const isHighlighted = initialNotificationId && Number(initialNotificationId) === item.id;
            const canDismissPopup = item.show_popup && !item.popup_dismissed_at;

            return (
              <Box
                key={item.id}
                id={`user-notif-item-${item.id}`}
                sx={{
                  borderRadius: "14px",
                  border: "1px solid",
                  borderColor: isHighlighted ? "#03C75A" : item.is_read ? "#E6EAEE" : "#A7F3D0",
                  bgcolor: item.is_read ? "#FFFFFF" : "#F0FDF4",
                  overflow: "hidden",
                  transition: "border-color 150ms ease, background-color 150ms ease",
                }}
              >
                <Box
                  component="button"
                  type="button"
                  onClick={() => handleToggle(item)}
                  aria-expanded={isExpanded}
                  sx={{
                    width: "100%",
                    textAlign: "left",
                    px: 2,
                    py: 1.6,
                    bgcolor: "transparent",
                    border: 0,
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: 0.75,
                  }}
                >
                  <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap>
                    <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                      {!item.is_read && (
                        <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "#EF4444", flexShrink: 0 }} />
                      )}
                      <Chip
                        size="small"
                        label={meta.label}
                        sx={{
                          height: 22,
                          bgcolor: meta.bgcolor,
                          color: meta.color,
                          border: `1px solid ${meta.border}`,
                          fontWeight: 800,
                          fontSize: 11,
                        }}
                      />
                      {refundLabel && (
                        <Chip
                          size="small"
                          label={`🐚 ${refundLabel}`}
                          sx={{
                            height: 22,
                            bgcolor: "#FFFBEB",
                            color: "#92400E",
                            border: "1px solid #FDE68A",
                            fontWeight: 800,
                            fontSize: 11,
                          }}
                        />
                      )}
                      {insurerName && (
                        <Chip
                          size="small"
                          label={insurerName}
                          sx={{
                            height: 22,
                            bgcolor: "#EFF6FF",
                            color: "#1D4ED8",
                            border: "1px solid #BFDBFE",
                            fontWeight: 800,
                            fontSize: 11,
                          }}
                        />
                      )}
                      {retryMeta && (
                        <Chip
                          size="small"
                          label={retryMeta.label}
                          sx={{
                            height: 22,
                            bgcolor: retryMeta.bgcolor,
                            color: retryMeta.color,
                            border: `1px solid ${retryMeta.border}`,
                            fontWeight: 800,
                            fontSize: 11,
                          }}
                        />
                      )}
                      {item.popup_dismissed_at && (
                        <Chip
                          size="small"
                          label="팝업 숨김됨"
                          sx={{ height: 22, bgcolor: "#F1F5F9", color: "#64748B", fontWeight: 700, fontSize: 10.5 }}
                        />
                      )}
                    </Stack>
                    <Typography variant="caption" sx={{ color: "#64748B", fontWeight: 700 }}>
                      {formatKstDateTime(item.created_at)}
                    </Typography>
                  </Stack>

                  <Typography variant="subtitle2" sx={{ color: "#0F172A", fontWeight: item.is_read ? 750 : 900 }}>
                    {item.title}
                  </Typography>
                  {item.summary && (
                    <Typography variant="body2" sx={{ color: "#475569", fontSize: 13, lineHeight: 1.5 }}>
                      {item.summary}
                    </Typography>
                  )}
                </Box>

                {isExpanded && (
                  <Box sx={{ px: 2, pb: 2, pt: 0.5, borderTop: "1px solid #E2E8F0", bgcolor: "#FFFFFF" }}>
                    <Stack spacing={1.5} sx={{ mt: 1.25 }}>
                      {statusNote && (
                        <Box
                          sx={{
                            px: 1.5,
                            py: 1,
                            borderRadius: "10px",
                            bgcolor: isEditGuide ? "#EFF6FF" : "#F0FDF4",
                            border: isEditGuide ? "1px solid #BFDBFE" : "1px solid #BBF7D0",
                          }}
                        >
                          <Typography
                            variant="body2"
                            sx={{
                              color: isEditGuide ? "#1E40AF" : "#166534",
                              fontSize: 13,
                              fontWeight: 700,
                              lineHeight: 1.5,
                            }}
                          >
                            {statusNote}
                          </Typography>
                        </Box>
                      )}
                      {issueBullets.length > 0 && (
                        <Box>
                          <Typography
                            variant="caption"
                            sx={{
                              fontWeight: 850,
                              color: isEditGuide ? "#B45309" : "#B91C1C",
                              display: "block",
                              mb: 0.5,
                            }}
                          >
                            {isEditGuide ? "여백 조정이 필요한 부분" : "발견된 오류"}
                          </Typography>
                          <Stack component="ul" spacing={0.4} sx={{ m: 0, pl: 2.25, color: "#334155" }}>
                            {issueBullets.map((line, i) => (
                              <Typography component="li" variant="body2" key={i} sx={{ fontSize: 13, lineHeight: 1.5 }}>
                                {line}
                              </Typography>
                            ))}
                          </Stack>
                        </Box>
                      )}

                      {fixBullets.length > 0 && (
                        <Box>
                          <Typography
                            variant="caption"
                            sx={{
                              fontWeight: 850,
                              color: isEditGuide ? "#1D4ED8" : "#006E43",
                              display: "block",
                              mb: 0.5,
                            }}
                          >
                            {isEditGuide ? "EDIT 모드 조정 방법" : "수정된 내용"}
                          </Typography>
                          <Stack component="ul" spacing={0.4} sx={{ m: 0, pl: 2.25, color: "#334155" }}>
                            {fixBullets.map((line, i) => (
                              <Typography component="li" variant="body2" key={i} sx={{ fontSize: 13, lineHeight: 1.5 }}>
                                {line}
                              </Typography>
                            ))}
                          </Stack>
                        </Box>
                      )}

                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ pt: 0.5 }}>
                        {item.action_url && (
                          <Button
                            type="button"
                            size="small"
                            variant="contained"
                            onClick={() => handleOpenAction(item)}
                            sx={{
                              bgcolor: "#03C75A",
                              color: "#FFFFFF",
                              fontWeight: 850,
                              boxShadow: "none",
                              "&:hover": { bgcolor: "#00A84B", boxShadow: "none" },
                            }}
                          >
                            {item.action_label ||
                              (isEditGuide
                                ? "보고서 열어 조정하기"
                                : item.category === "INSURER_REG_REMEDIATION"
                                  ? "고객등록 현황 바로 보기"
                                  : "수정된 보고서 바로 보기")}
                          </Button>
                        )}
                        {canDismissPopup && (
                          <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            color="inherit"
                            disabled={busyId === item.id}
                            startIcon={<VisibilityOffOutlinedIcon fontSize="small" />}
                            onClick={() => handleDismissPopup(item)}
                            sx={{ fontWeight: 700, color: "#475569" }}
                          >
                            팝업 다시 보지 않기
                          </Button>
                        )}
                      </Stack>
                    </Stack>
                  </Box>
                )}
              </Box>
            );
          })}
        </Stack>
      )}

      {!preview && !loading && items.length < total && (
        <Box sx={{ textAlign: "center", pt: 1 }}>
          <Button
            type="button"
            variant="outlined"
            color="inherit"
            disabled={loadingMore}
            onClick={() => loadList({ offset: items.length, append: true })}
            sx={{ fontWeight: 800, borderRadius: "10px" }}
          >
            {loadingMore ? "불러오는 중..." : `더 보기 (${items.length} / ${total})`}
          </Button>
        </Box>
      )}

      {preview && total > items.length && onViewAll && (
        <Box sx={{ textAlign: "center", pt: 0.5 }}>
          <Button type="button" variant="outlined" size="small" onClick={onViewAll} sx={{ fontWeight: 800, borderRadius: "10px" }}>
            알림 내역 전체 보기 ({total}건) →
          </Button>
        </Box>
      )}
    </section>
  );
}
