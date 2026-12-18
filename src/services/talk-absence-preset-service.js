import api from "@/services/api-caller";

const BASE = "/api/v1/talk/absence-preset";

export async function getAbsencePreset() {
  return (await api.get(BASE)).data;
}

export async function saveAbsencePreset(payload) {
  return (await api.put(BASE, payload)).data;
}

export async function uploadAbsenceAttachment(file, label = "") {
  const form = new FormData();
  form.append("file", file);
  form.append("label", String(label || "").trim());
  return (await api.post(`${BASE}/attachments`, form)).data;
}

export async function deleteAbsenceAttachment(attachmentId) {
  return (await api.delete(`${BASE}/attachments/${encodeURIComponent(attachmentId)}`)).data;
}

async function fetchAbsenceBlob(attachmentId) {
  const res = await api.axiosInstance.get(
    `${api.baseUrl}${BASE}/attachments/${encodeURIComponent(attachmentId)}`,
    { responseType: "blob" },
  );
  return res.data;
}

export async function fetchAbsenceAttachmentBlobUrl(attachmentId) {
  return URL.createObjectURL(await fetchAbsenceBlob(attachmentId));
}

export async function fetchAbsenceFile(attachment) {
  const blob = await fetchAbsenceBlob(attachment.id);
  return new File([blob], attachment.filename || `absence_${attachment.id}`, {
    type: attachment.content_type || blob.type,
  });
}

export function renderAbsenceMessage(template, customerName = "", fallback = "고객") {
  const raw = String(template ?? "");
  const cleanName = String(customerName ?? "").trim();
  if (cleanName) {
    return raw.replace(/\[\[\[이름\]\]\]/g, cleanName);
  }
  const normalizedFallback = String(fallback ?? "").trim() || "고객";
  return raw
    .replace(/\[\[\[이름\]\]\][ \t]+(?=님)/g, "[[[이름]]]")
    .replace(/\[\[\[이름\]\]\]/g, normalizedFallback);
}
