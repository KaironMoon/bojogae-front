export const MAX_TALK_COMPOSE_CHARS = 5000;
export const MAX_TALK_COMPOSE_RECIPIENTS = 500;
export const MAX_TALK_COMPOSE_FRIEND_NAMES = 100;
export const TALK_LAUNCH_URL_PATTERN = /^bojogaetalk:\/\/compose\?code=[A-Za-z0-9_-]{64}$/;

export function normalizeTalkCustomerIds(customerIds) {
  if (!Array.isArray(customerIds) || customerIds.length === 0) {
    return [];
  }
  const unique = [];
  const seen = new Set();
  for (const raw of customerIds) {
    if (typeof raw === "boolean" || raw === null || raw === undefined || raw === "") {
      continue;
    }
    const num = Number(raw);
    if (!Number.isSafeInteger(num) || num <= 0 || seen.has(num)) {
      continue;
    }
    seen.add(num);
    unique.push(num);
    if (unique.length >= MAX_TALK_COMPOSE_RECIPIENTS) {
      break;
    }
  }
  return unique;
}

function hasControlChar(value) {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 32 || code === 127) {
      return true;
    }
  }
  return false;
}

export function normalizeTalkFriendNames(friendNames) {
  if (!Array.isArray(friendNames) || friendNames.length === 0) {
    return [];
  }
  const unique = [];
  const seen = new Set();
  for (const raw of friendNames) {
    if (typeof raw !== "string") {
      continue;
    }
    const cleaned = raw.trim();
    if (!cleaned || cleaned.length > 100 || hasControlChar(cleaned)) {
      continue;
    }
    if (seen.has(cleaned)) {
      continue;
    }
    seen.add(cleaned);
    unique.push(cleaned);
    if (unique.length >= MAX_TALK_COMPOSE_FRIEND_NAMES) {
      break;
    }
  }
  return unique;
}

export function isValidTalkLaunchUrl(url) {
  return typeof url === "string" && TALK_LAUNCH_URL_PATTERN.test(url);
}

export function normalizeTalkComposeText(text) {
  return String(text ?? "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

export function isMobileShareEnvironment(nav = globalThis.navigator) {
  if (!nav || typeof nav !== "object") {
    return false;
  }
  if (nav.userAgentData && typeof nav.userAgentData.mobile === "boolean") {
    return nav.userAgentData.mobile;
  }
  const ua = typeof nav.userAgent === "string" ? nav.userAgent : "";
  if (/Android|iPhone|iPad|iPod|Mobile|IEMobile|Opera Mini/i.test(ua)) {
    return true;
  }
  if (nav.platform === "MacIntel" && Number(nav.maxTouchPoints || 0) > 1) {
    return true;
  }
  return false;
}

async function copyTextToClipboard(text, nav, doc) {
  if (typeof nav?.clipboard?.writeText === "function") {
    try {
      await nav.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to execCommand when clipboard API is blocked.
    }
  }
  if (
    doc &&
    typeof doc.createElement === "function" &&
    doc.body &&
    typeof doc.body.appendChild === "function" &&
    typeof doc.execCommand === "function"
  ) {
    const textarea = doc.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute?.("readonly", "");
    if (textarea.style) {
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      textarea.style.left = "-9999px";
    }
    doc.body.appendChild(textarea);
    try {
      textarea.select?.();
      textarea.setSelectionRange?.(0, text.length);
      return Boolean(doc.execCommand("copy"));
    } catch {
      return false;
    } finally {
      if (typeof textarea.remove === "function") {
        textarea.remove();
      } else {
        doc.body.removeChild?.(textarea);
      }
    }
  }
  return false;
}

export function prepareMobileShareText(text, { recipientName = "" } = {}) {
  const normalized = normalizeTalkComposeText(text);
  const cleanName = String(recipientName ?? "").trim();
  if (cleanName) {
    return normalized.replace(/\[\[\[\s*이름\s*\]\]\]/g, cleanName);
  }
  return normalized
    .replace(
      /\[\[\[\s*이름\s*\]\]\][ \t]*(?=고객[ \t]*님(?:께서|께도|께는|께만|께|에게도|에게는|에게만|에게|한테도|한테는|한테만|한테|의|과|와|을|를|은|는|이|가|도|만|랑|이랑)(?:[\s,.!?~·:;)\]"'”’]|$))/g,
      "",
    )
    .replace(
      /\[\[\[\s*이름\s*\]\]\][ \t]*님(?=(?:께서|께도|께는|께만|께|에게도|에게는|에게만|에게|한테도|한테는|한테만|한테|의|과|와|을|를|은|는|이|가|도|만|랑|이랑)(?:[\s,.!?~·:;)\]"'”’]|$))/g,
      "고객님",
    )
    .replace(
      /[ \t]*,[ \t]*\[\[\[\s*이름\s*\]\]\](?:[ \t]*고객)?[ \t]*님(?=$|[\s,.!?~·:;)\]"'”’])/g,
      "",
    )
    .replace(
      /[ \t]+\[\[\[\s*이름\s*\]\]\](?:[ \t]*고객)?[ \t]*님(?=$|[\s,.!?~·:;)\]"'”’])/g,
      "",
    )
    .replace(
      /(^|\n)[ \t]*\[\[\[\s*이름\s*\]\]\](?:[ \t]*고객)?[ \t]*님(?:[ \t]*[,!~·:]+[ \t]*|[ \t]+|$)/g,
      "$1",
    )
    .replace(/\[\[\[\s*이름\s*\]\]\]/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\n+/, "")
    .replace(/[ \t]+$/, "");
}

export async function shareMessageOnMobile({
  text,
  recipientName = "",
  nav = globalThis.navigator,
  doc = globalThis.document,
} = {}) {
  const prepared = prepareMobileShareText(text, { recipientName });
  if (!prepared.trim()) {
    throw new Error("empty_compose_text");
  }
  const payload = { text: prepared };
  if (typeof nav?.share === "function") {
    let canUseShare = true;
    if (typeof nav.canShare === "function") {
      try {
        canUseShare = nav.canShare(payload);
      } catch {
        canUseShare = true;
      }
    }
    if (canUseShare) {
      try {
        await nav.share(payload);
        return { status: "shared", text: prepared };
      } catch (err) {
        if (err?.name === "AbortError") {
          return { status: "cancelled", text: prepared };
        }
        // Fall back to clipboard copy on NotAllowedError, DataError, or restricted WebView.
      }
    }
  }
  const copied = await copyTextToClipboard(prepared, nav, doc);
  if (copied) {
    return { status: "copied", text: prepared };
  }
  throw new Error("mobile_share_unsupported");
}

export function launchBojogaeTalk(launchUrl) {
  if (!isValidTalkLaunchUrl(launchUrl)) {
    throw new Error("invalid_talk_launch_url");
  }
  const link = document.createElement("a");
  link.href = launchUrl;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function talkComposeError(error, fallback = "보조개톡으로 문구를 전달하지 못했습니다.") {
  if (error?.message === "invalid_talk_launch_url") {
    return "보조개톡 실행 주소를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.";
  }
  if (error?.message === "compose_text_too_long") {
    return `보조개톡에는 최대 ${MAX_TALK_COMPOSE_CHARS.toLocaleString()}자까지 전달할 수 있습니다.`;
  }
  if (error?.message === "empty_compose_text") {
    return "보낼 문구 내용이 비어 있습니다.";
  }
  if (error?.message === "mobile_share_unsupported") {
    return "현재 브라우저에서는 공유하기와 클립보드 복사를 지원하지 않습니다. 문구를 직접 복사해 카카오톡에 붙여넣어 주세요.";
  }
  switch (error?.response?.status) {
    case 401:
      return "로그인 세션이 만료되었습니다. 다시 로그인해 주세요.";
    case 403:
      return "현재 계정 상태에서는 보조개톡 전달을 사용할 수 없습니다.";
    case 422:
      return "보조개톡에는 1~5,000자 이내의 문구만 전달할 수 있습니다.";
    case 503:
      return "보조개톡 전달 서버가 일시적으로 불안정합니다. 잠시 후 다시 시도해 주세요.";
    default:
      return error?.response?.data?.detail || fallback;
  }
}
