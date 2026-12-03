import api from "@/services/api-caller";
import {
  MAX_TALK_COMPOSE_CHARS,
  TALK_LAUNCH_URL_PATTERN,
  isValidTalkLaunchUrl,
  launchBojogaeTalk,
  talkComposeError,
} from "./talk-compose-utils";

export {
  MAX_TALK_COMPOSE_CHARS,
  TALK_LAUNCH_URL_PATTERN,
  isValidTalkLaunchUrl,
  launchBojogaeTalk,
  talkComposeError,
};

export async function createTalkComposeHandoff({ text, title = "" }) {
  const normalized = String(text ?? "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (!normalized.trim()) {
    throw new Error("empty_compose_text");
  }
  if (normalized.length > MAX_TALK_COMPOSE_CHARS) {
    throw new Error("compose_text_too_long");
  }
  const cleanTitle = String(title ?? "").trim().slice(0, 200);
  const response = await api.post("/api/v1/talk/compose-handoffs", {
    text: normalized,
    title: cleanTitle,
  });
  return response.data;
}
