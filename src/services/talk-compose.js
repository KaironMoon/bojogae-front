import api from "@/services/api-caller";
import {
  MAX_TALK_COMPOSE_CHARS,
  MAX_TALK_COMPOSE_RECIPIENTS,
  TALK_LAUNCH_URL_PATTERN,
  isMobileShareEnvironment,
  isValidTalkLaunchUrl,
  launchBojogaeTalk,
  normalizeTalkComposeText,
  normalizeTalkCustomerIds,
  prepareMobileShareText,
  shareMessageOnMobile,
  talkComposeError,
} from "./talk-compose-utils";

export {
  MAX_TALK_COMPOSE_CHARS,
  MAX_TALK_COMPOSE_RECIPIENTS,
  TALK_LAUNCH_URL_PATTERN,
  isMobileShareEnvironment,
  isValidTalkLaunchUrl,
  launchBojogaeTalk,
  normalizeTalkComposeText,
  normalizeTalkCustomerIds,
  prepareMobileShareText,
  shareMessageOnMobile,
  talkComposeError,
};

export async function createTalkComposeHandoff({
  text,
  title = "",
  customerIds = [],
  attachmentIds = [],
  replaceDraft = false,
}) {
  const normalized = normalizeTalkComposeText(text);
  if (!normalized.trim()) {
    throw new Error("empty_compose_text");
  }
  if (normalized.length > MAX_TALK_COMPOSE_CHARS) {
    throw new Error("compose_text_too_long");
  }
  const cleanTitle = String(title ?? "").trim().slice(0, 200);
  const normalizedCustomerIds = normalizeTalkCustomerIds(customerIds);
  const cleanAttachmentIds = Array.from(
    new Set(
      (Array.isArray(attachmentIds) ? attachmentIds : [])
        .map((id) => String(id ?? "").trim())
        .filter((id) => id.length > 0 && id.length <= 64),
    ),
  );
  const payload = {
    text: normalized,
    title: cleanTitle,
    ...(normalizedCustomerIds.length > 0 ? { customer_ids: normalizedCustomerIds } : {}),
    ...(cleanAttachmentIds.length > 0 ? { attachment_ids: cleanAttachmentIds } : {}),
    ...(replaceDraft ? { replace_draft: true } : {}),
  };
  const response = await api.post("/api/v1/talk/compose-handoffs", payload);
  return response.data;
}
