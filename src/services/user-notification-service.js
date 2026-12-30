import apiCaller from "@/services/api-caller";

export const USER_NOTIFICATIONS_CHANGED_EVENT = "bojogae:user-notifications-changed";

export function emitUserNotificationsChanged(unreadCount) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(USER_NOTIFICATIONS_CHANGED_EVENT, {
      detail: typeof unreadCount === "number" ? { unreadCount } : {},
    }),
  );
}

export async function listUserNotifications({ limit = 30, offset = 0, unreadOnly = false } = {}) {
  const { data } = await apiCaller.get("/api/v1/user-notifications", {
    limit,
    offset,
    unread_only: unreadOnly,
  });
  return data;
}

export async function getActiveUserNotificationPopups(limit = 10) {
  const { data } = await apiCaller.get("/api/v1/user-notifications/popups", { limit });
  return data;
}

export async function getUnreadUserNotificationCount() {
  const { data } = await apiCaller.get("/api/v1/user-notifications/unread-count");
  return typeof data?.unread_count === "number" ? data.unread_count : 0;
}

export async function markUserNotificationRead(notificationId) {
  const { data } = await apiCaller.post(`/api/v1/user-notifications/${encodeURIComponent(notificationId)}/read`);
  if (typeof data?.unread_count === "number") {
    emitUserNotificationsChanged(data.unread_count);
  } else {
    emitUserNotificationsChanged();
  }
  return data;
}

export async function markAllUserNotificationsRead() {
  const { data } = await apiCaller.post("/api/v1/user-notifications/read-all");
  emitUserNotificationsChanged(0);
  return data;
}

export async function dismissUserNotificationPopups(ids, { markRead = true } = {}) {
  const cleanIds = Array.isArray(ids) ? ids.filter((id) => Number(id) > 0) : [];
  if (cleanIds.length === 0) return { dismissed: 0 };
  const { data } = await apiCaller.post("/api/v1/user-notifications/dismiss-popup", {
    ids: cleanIds,
    mark_read: markRead,
  });
  if (typeof data?.unread_count === "number") {
    emitUserNotificationsChanged(data.unread_count);
  } else {
    emitUserNotificationsChanged();
  }
  return data;
}
