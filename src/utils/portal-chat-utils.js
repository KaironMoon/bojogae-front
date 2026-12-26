const KOREAN_WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

export function formatChatBytes(bytes) {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatChatTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const period = h < 12 ? "오전" : "오후";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${period} ${h12}:${m}`;
}

export function formatChatDateHeading(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${KOREAN_WEEKDAYS[d.getDay()]}요일`;
}

export function getChatDateKey(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function getChatMinuteKey(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()} ${d.getHours()}:${d.getMinutes()}`;
}

export function getChatFileBadgeMeta(filename = "") {
  const ext = String(filename).includes(".")
    ? String(filename).split(".").pop().toLowerCase()
    : "";
  if (ext === "pdf") return { label: "PDF", bg: "#ef4444" };
  if (ext === "xls" || ext === "xlsx" || ext === "csv") return { label: "XLS", bg: "#16a34a" };
  if (ext === "doc" || ext === "docx") return { label: "DOC", bg: "#2563eb" };
  if (ext === "hwp" || ext === "hwpx") return { label: "HWP", bg: "#0284c7" };
  if (ext === "ppt" || ext === "pptx") return { label: "PPT", bg: "#ea580c" };
  if (ext === "zip") return { label: "ZIP", bg: "#d97706" };
  if (ext === "txt") return { label: "TXT", bg: "#64748b" };
  return { label: (ext || "FILE").slice(0, 4).toUpperCase(), bg: "#475569" };
}
