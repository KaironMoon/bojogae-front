export const MAX_TALK_COMPOSE_CHARS = 5000;
export const MAX_TALK_COMPOSE_RECIPIENTS = 500;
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

export function isValidTalkLaunchUrl(url) {
  return typeof url === "string" && TALK_LAUNCH_URL_PATTERN.test(url);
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
