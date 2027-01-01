/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from "react";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import PhoneIphoneRoundedIcon from "@mui/icons-material/PhoneIphoneRounded";
import ShareOutlinedIcon from "@mui/icons-material/ShareOutlined";
import {
  Alert,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import BojogaeTalkButton from "@/components/BojogaeTalkButton";
import { crmGet, crmPost } from "@/services/crm-service";
import {
  crmPortalCreateLink,
  portalError,
} from "@/services/customer-portal-service";
import {
  MAX_TALK_COMPOSE_CHARS,
  createTalkComposeHandoff,
  isMobileShareEnvironment,
  launchBojogaeTalk,
  shareMessageOnMobile,
  talkComposeError,
} from "@/services/talk-compose";
import { buildPortalInviteDraft } from "@/utils/portal-pwa";
import { maskResidentNumbers } from "./CrmPrivacyControls";

async function copyClipboardText(value) {
  if (navigator?.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
}

function PortalCustomerInviteDialogBody({
  customer,
  initialLink = null,
  agentName = "",
  defaultPresetId = "default",
  proposalTitle = "",
  claimInsurerSummary = "",
  onClose,
  onSent,
  onConsultationLogged,
}) {
  const isMobileShare = isMobileShareEnvironment();
  const [link, setLink] = useState(initialLink?.token ? initialLink : null);
  const [enrichedCustomer, setEnrichedCustomer] = useState(null);
  const [loadingLink, setLoadingLink] = useState(!initialLink?.token);
  const [loadError, setLoadError] = useState("");
  const [activePresetId, setActivePresetId] = useState(defaultPresetId || "default");
  const [messageText, setMessageText] = useState("");
  const userEditedRef = useRef(false);
  const [logConsultation, setLogConsultation] = useState(false);
  const [sending, setSending] = useState(false);
  const [copiedKind, setCopiedKind] = useState("");
  const [feedback, setFeedback] = useState(null);

  const customerId = customer?.id;
  const needsEnrichment = Boolean(
    customerId &&
      (customer?.alias == null ||
        customer?.phone == null ||
        customer?.do_not_contact == null),
  );

  useEffect(() => {
    if (initialLink?.token || !customerId) return undefined;
    let active = true;
    crmPortalCreateLink(customerId)
      .then((res) => {
        if (active) setLink(res);
      })
      .catch((err) => {
        if (active) setLoadError(portalError(err));
      })
      .finally(() => {
        if (active) setLoadingLink(false);
      });
    return () => {
      active = false;
    };
  }, [customerId, initialLink?.token]);

  useEffect(() => {
    if (!needsEnrichment || !customerId) return undefined;
    let active = true;
    crmGet(`/customers/${customerId}`)
      .then((data) => {
        if (active && data) setEnrichedCustomer(data);
      })
      .catch(() => {
        /* Enrichment is best-effort. */
      });
    return () => {
      active = false;
    };
  }, [needsEnrichment, customerId]);

  useEffect(() => {
    if (!copiedKind) return undefined;
    const timer = window.setTimeout(() => setCopiedKind(""), 1800);
    return () => window.clearTimeout(timer);
  }, [copiedKind]);

  const resolvedCustomer = useMemo(() => {
    if (!enrichedCustomer) return customer;
    return {
      ...customer,
      name: enrichedCustomer.name || customer?.name,
      alias: customer?.alias ?? enrichedCustomer.alias ?? "",
      phone: customer?.phone ?? enrichedCustomer.phone ?? "",
      archived: customer?.archived ?? Boolean(enrichedCustomer.archived),
      do_not_contact:
        customer?.do_not_contact ?? Boolean(enrichedCustomer.do_not_contact),
    };
  }, [customer, enrichedCustomer]);

  const portalUrl = link?.token ? `${window.location.origin}/c/${link.token}` : "";

  const draft = useMemo(
    () =>
      buildPortalInviteDraft({
        customerName: resolvedCustomer?.name || "",
        portalUrl,
        agentName,
        proposalTitle,
        claimInsurerSummary,
      }),
    [resolvedCustomer?.name, portalUrl, agentName, proposalTitle, claimInsurerSummary],
  );

  const displayMessage =
    userEditedRef.current || !portalUrl
      ? messageText
      : draft.presets.find((p) => p.id === activePresetId)?.text || draft.text;

  const maskedFinalText = useMemo(
    () => maskResidentNumbers(String(displayMessage ?? "").replace(/\s+$/g, "")),
    [displayMessage],
  );

  const overLimit = displayMessage.length > MAX_TALK_COMPOSE_CHARS;
  const canLogConsultation = Boolean(customerId && !resolvedCustomer?.archived);

  const handlePresetClick = (preset) => {
    userEditedRef.current = false;
    setActivePresetId(preset.id);
    setMessageText(preset.text);
    setFeedback(null);
  };

  const handleCopy = async (kind, text) => {
    if (!text) return;
    try {
      await copyClipboardText(text);
      setCopiedKind(kind);
      setFeedback({
        severity: "success",
        message:
          kind === "link"
            ? "초대 링크를 클립보드에 복사했습니다."
            : "발송 문구를 클립보드에 복사했습니다.",
      });
    } catch {
      setFeedback({
        severity: "error",
        message: "클립보드 복사에 실패했습니다. 직접 선택해 복사해 주세요.",
      });
    }
  };

  const maybeRecordConsultation = (contentText) => {
    const cleanContent = String(contentText ?? "").trim();
    if (!canLogConsultation || !logConsultation || !cleanContent) return;
    crmPost(`/customers/${customerId}/consultations`, {
      occurred_at: new Date().toISOString(),
      method: "MESSAGE",
      result: "CONNECTED",
      content: cleanContent,
      contract_id: null,
    })
      .then(() => {
        onConsultationLogged?.();
      })
      .catch(() => {
        /* Consultation logging after send is best-effort. */
      });
  };

  const handleSendToTalk = async () => {
    if (sending || !portalUrl || !maskedFinalText.trim() || overLimit) return;
    if (resolvedCustomer?.do_not_contact) {
      const proceed = window.confirm(
        isMobileShare
          ? `${resolvedCustomer?.name || "고객"}님은 '연락 중단 요청' 고객입니다. 그래도 카카오톡으로 1:1상담 링크를 공유할까요?`
          : `${resolvedCustomer?.name || "고객"}님은 '연락 중단 요청' 고객입니다. 그래도 보조개톡으로 1:1상담 링크를 준비할까요?`,
      );
      if (!proceed) return;
    }
    setSending(true);
    setFeedback(null);
    try {
      if (isMobileShare) {
        const result = await shareMessageOnMobile({
          text: maskedFinalText,
          recipientName: resolvedCustomer?.name || "",
        });
        if (result.status === "cancelled") {
          return;
        }
        maybeRecordConsultation(result.text);
        const msg =
          result.status === "copied"
            ? "현재 브라우저에서 바로 공유를 지원하지 않아 초대 문구를 복사했습니다. 카카오톡에 붙여넣어 발송해 주세요."
            : `${resolvedCustomer?.name || "고객"}님 1:1상담 초대 문구 공유 창을 열었습니다. 카카오톡 대화방을 선택해 발송해 주세요.`;
        setFeedback({ severity: result.status === "copied" ? "info" : "success", message: msg });
        onSent?.(msg);
        return;
      }
      const handoff = await createTalkComposeHandoff({
        text: maskedFinalText,
        title: draft.title,
        customerIds: customerId ? [customerId] : [],
      });
      launchBojogaeTalk(handoff.launch_url);
      maybeRecordConsultation(maskedFinalText);
      const aliasHint = resolvedCustomer?.alias
        ? ""
        : " (카톡대화명이 미등록 상태라 보조개톡에서 수신자를 확인해 주세요.)";
      const msg = `${resolvedCustomer?.name || "고객"}님 1:1상담 초대 문구와 발송 대상을 보조개톡으로 전달했습니다.${aliasHint}`;
      setFeedback({ severity: "success", message: msg });
      onSent?.(msg);
    } catch (err) {
      setFeedback({
        severity: "error",
        message: talkComposeError(err),
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <DialogTitle sx={{ fontWeight: 800 }}>
        {String(defaultPresetId || "").startsWith("wallet_")
          ? `${resolvedCustomer?.name || "고객"}님 전용 보험 지갑 보내기`
          : `${resolvedCustomer?.name || "고객"}님 전용 1:1상담 링크`}
      </DialogTitle>
      <DialogContent dividers>
        {loadError && (
          <Alert severity="warning" sx={{ mb: 1.5 }}>
            {loadError}
          </Alert>
        )}
        {loadingLink && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            1:1상담 링크를 준비하는 중...
          </Typography>
        )}
        {resolvedCustomer?.do_not_contact && (
          <Alert severity="warning" sx={{ mb: 1.5 }}>
            연락 중단 요청 고객입니다. 발송 전 수신 동의 여부를 확인해 주세요.
          </Alert>
        )}
        {link && (
          <Stack spacing={{ xs: 1.1, sm: 1.5 }}>
            <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap>
              <Chip
                size="small"
                variant="outlined"
                label={`방문 ${link.visit_count || 0}회`}
              />
              <Chip
                size="small"
                color={link.pwa_installed_at ? "success" : "default"}
                label={link.pwa_installed_at ? "홈화면 앱 설치됨" : "앱 미설치"}
              />
              {link.last_verified_at && (
                <Chip
                  size="small"
                  color="info"
                  variant="outlined"
                  label="본인확인 완료"
                />
              )}
              {resolvedCustomer?.alias && (
                <Chip
                  size="small"
                  color="secondary"
                  variant="outlined"
                  label={`카톡대화명: ${resolvedCustomer.alias}`}
                />
              )}
            </Stack>

            <TextField
              size="small"
              fullWidth
              label="초대 링크 (카톡·문자로 전송)"
              value={portalUrl}
              slotProps={{
                input: {
                  readOnly: true,
                  endAdornment: (
                    <InputAdornment position="end">
                      <Tooltip title="링크 복사">
                        <IconButton
                          size="small"
                          edge="end"
                          aria-label="초대 링크 복사"
                          onClick={() => handleCopy("link", portalUrl)}
                        >
                          <ContentCopyRoundedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="새 탭 열기">
                        <IconButton
                          size="small"
                          edge="end"
                          component="a"
                          href={portalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="초대 링크 새 탭 열기"
                        >
                          <OpenInNewRoundedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </InputAdornment>
                  ),
                },
              }}
            />

            <Stack spacing={0.75}>
              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="caption" fontWeight={700} color="text.secondary">
                  문구 선택:
                </Typography>
                {draft.presets.map((preset) => (
                  <Chip
                    key={preset.id}
                    size="small"
                    clickable
                    color={activePresetId === preset.id && !userEditedRef.current ? "primary" : "default"}
                    variant={activePresetId === preset.id && !userEditedRef.current ? "filled" : "outlined"}
                    label={preset.label}
                    onClick={() => handlePresetClick(preset)}
                  />
                ))}
              </Stack>

              <TextField
                fullWidth
                multiline
                minRows={4}
                size="small"
                label="보조개톡 발송 문구"
                value={displayMessage}
                onChange={(e) => {
                  userEditedRef.current = true;
                  setMessageText(e.target.value);
                  setFeedback(null);
                }}
                error={overLimit}
                helperText={
                  overLimit
                    ? `최대 ${MAX_TALK_COMPOSE_CHARS.toLocaleString()}자까지 전송할 수 있습니다. (${displayMessage.length.toLocaleString()}자)`
                    : `${displayMessage.length.toLocaleString()} / ${MAX_TALK_COMPOSE_CHARS.toLocaleString()}자`
                }
              />

              {!resolvedCustomer?.alias && (
                <Typography variant="caption" color="text.secondary">
                  카톡대화명이 미등록 상태입니다. 보조개톡에서 수신자를 한 번 확인해 주세요.
                </Typography>
              )}

              {canLogConsultation && (
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={logConsultation}
                      onChange={(e) => setLogConsultation(e.target.checked)}
                    />
                  }
                  label={
                    <Typography variant="caption" color="text.secondary">
                      발송 시 상담 이력 자동 기록
                    </Typography>
                  }
                />
              )}
            </Stack>

            <Typography variant="caption" color="text.secondary">
              고객이 링크를 누르면 자동으로 홈 화면 설치 안내가 뜨며, 휴대폰 뒷자리 4자리(또는 생년월일 6자리)로 간편 확인 후 제안서·청구·보장지갑을 이용합니다.
            </Typography>
          </Stack>
        )}
        {feedback && (
          <Alert severity={feedback.severity} sx={{ mt: 1.5 }}>
            {feedback.message}
          </Alert>
        )}
      </DialogContent>
      <DialogActions
        sx={{
          flexWrap: "wrap",
          gap: 0.75,
          px: { xs: 1.5, sm: 2.5 },
          py: { xs: 1, sm: 1.5 },
          justifyContent: "flex-end",
        }}
      >
        <Button size="small" onClick={onClose}>닫기</Button>
        {portalUrl && (
          <>
            <Button
              size="small"
              variant="outlined"
              onClick={() => handleCopy("message", maskedFinalText)}
            >
              {copiedKind === "message" ? "문구 복사됨!" : "문구 복사"}
            </Button>
            <BojogaeTalkButton
              compact
              loading={sending}
              disabled={!maskedFinalText.trim() || overLimit}
              icon={isMobileShare ? <ShareOutlinedIcon sx={{ fontSize: 16 }} /> : undefined}
              onClick={handleSendToTalk}
            >
              {isMobileShare ? "카카오톡으로 공유" : "보조개톡으로 보내기"}
            </BojogaeTalkButton>
          </>
        )}
      </DialogActions>
    </>
  );
}

export function PortalCustomerInviteDialog({
  open,
  customer,
  initialLink = null,
  agentName = "",
  defaultPresetId = "default",
  proposalTitle = "",
  claimInsurerSummary = "",
  onClose,
  onSent,
  onConsultationLogged,
}) {
  const isOpen = Boolean(open && customer?.id);
  const bodyKey = `${customer?.id || "none"}:${initialLink?.token || "auto"}:${defaultPresetId || "default"}`;
  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      sx={{ zIndex: (theme) => theme.zIndex.modal + 20 }}
    >
      {isOpen && (
        <PortalCustomerInviteDialogBody
          key={bodyKey}
          customer={customer}
          initialLink={initialLink}
          agentName={agentName}
          defaultPresetId={defaultPresetId}
          proposalTitle={proposalTitle}
          claimInsurerSummary={claimInsurerSummary}
          onClose={onClose}
          onSent={onSent}
          onConsultationLogged={onConsultationLogged}
        />
      )}
    </Dialog>
  );
}

export default function PortalCustomerInviteButton({
  customer,
  disabled = false,
  agentName = "",
  onSent,
  onConsultationLogged,
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        size="small"
        variant="outlined"
        startIcon={<PhoneIphoneRoundedIcon fontSize="small" />}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        1:1상담
      </Button>
      <PortalCustomerInviteDialog
        open={open}
        customer={customer}
        agentName={agentName}
        onClose={() => setOpen(false)}
        onSent={onSent}
        onConsultationLogged={onConsultationLogged}
      />
    </>
  );
}
