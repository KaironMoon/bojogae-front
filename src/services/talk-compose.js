import api from "@/services/api-caller";
import {
  MAX_TALK_COMPOSE_CHARS,
  MAX_TALK_COMPOSE_RECIPIENTS,
  TALK_LAUNCH_URL_PATTERN,
  isValidTalkLaunchUrl,
  launchBojogaeTalk,
  normalizeTalkCustomerIds,
  talkComposeError,
} from "./talk-compose-utils";

export {
  MAX_TALK_COMPOSE_CHARS,
  MAX_TALK_COMPOSE_RECIPIENTS,
  TALK_LAUNCH_URL_PATTERN,
  isValidTalkLaunchUrl,
  launchBojogaeTalk,
  normalizeTalkCustomerIds,
  talkComposeError,
};

export async function createTalkComposeHandoff({ text, title = "", customerIds = [] }) {
  const normalized = String(text ?? "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (!normalized.trim()) {
    throw new Error("empty_compose_text");
  }
  if (normalized.length > MAX_TALK_COMPOSE_CHARS) {
    throw new Error("compose_text_too_long");
  }
  const cleanTitle = String(title ?? "").trim().slice(0, 200);
  const normalizedCustomerIds = normalizeTalkCustomerIds(customerIds);
  const payload = {
    text: normalized,
    title: cleanTitle,
    ...(normalizedCustomerIds.length > 0 ? { customer_ids: normalizedCustomerIds } : {}),
  };
  const response = await api.post("/api/v1/talk/compose-handoffs", payload);
  return response.data;
}
