import api from "@/services/api-caller";
import { talkReleaseError, talkReleaseFiles } from "./talk-releases-config";

const publicPath = "/api/v1/talk/releases";
const adminPath = "/api/v1/admin/talk/releases";

export { talkReleaseFiles, talkReleaseError };

export async function listTalkReleases({ admin = false, signal } = {}) {
  const response = await api.get(admin ? adminPath : publicPath, {}, { signal });
  return response.data;
}

export function talkDownloadUrl(id, kind = "installer") {
  return `${api.baseUrl.replace(/\/$/, "")}${publicPath}/${id}/${kind}`;
}

export async function saveTalkRelease(draft, id) {
  const fields = { notes: draft.notes, is_public: draft.is_public };
  if (id) return (await api.patch(`${adminPath}/${id}`, fields)).data;
  const form = new FormData();
  form.set("version", draft.version.trim());
  form.set("notes", fields.notes);
  form.set("is_public", String(fields.is_public));
  for (const { kind } of talkReleaseFiles) form.set(kind, draft[kind]);
  return (await api.post(adminPath, form, { timeout: 180000 })).data;
}

const dateFormat = new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeZone: "Asia/Seoul" });

export function formatTalkReleaseDate(date) {
  return dateFormat.format(new Date(date));
}

export function formatTalkFileSize(bytes) {
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MiB`
    : `${Math.ceil(bytes / 1024)} KiB`;
}
