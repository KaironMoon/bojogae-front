/* eslint-disable react/prop-types */
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import SmsOutlinedIcon from "@mui/icons-material/SmsOutlined";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import BojogaeTalkButton, { TalkMessageCircleIcon } from "@/components/BojogaeTalkButton";
import { allTemplateOptions } from "@/services/kakao-template-service";
import { crmGet, crmPost } from "@/services/crm-service";
import {
  MAX_TALK_COMPOSE_CHARS,
  createTalkComposeHandoff,
  launchBojogaeTalk,
  talkComposeError,
} from "@/services/talk-compose";
import { formatPhone } from "./crm-utils";
import {
  SensitiveInfoNotice,
  hasFullResidentNumber,
  maskResidentNumbers,
} from "./CrmPrivacyControls";
import {
  applyTemplateWithCustomer,
  buildSmsHref,
  composeFinalTalkText,
} from "./crm-talk-drafts";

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

function CrmTalkComposeDialogBody({
  onClose,
  heading,
  recipients,
  initialDraft,
  contractId,
  onSent,
  onConsultationLogged,
}) {
  const [enrichedCustomer, setEnrichedCustomer] = useState(null);
  const [snippets, setSnippets] = useState([]);
  const [signatures, setSignatures] = useState([]);
  const [selectedSnippetId, setSelectedSnippetId] = useState("");
  const [selectedSignatureId, setSelectedSignatureId] = useState("");
  const [title, setTitle] = useState(() => initialDraft?.title || "");
  const [body, setBody] = useState(() => initialDraft?.text || "");
  const [logConsultation, setLogConsultation] = useState(false);
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [aliasCopied, setAliasCopied] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const singleBaseRecipient = recipients.length === 1 ? recipients[0] : null;
  const singleCustomerId = singleBaseRecipient?.customerId || null;
  const needsEnrichment = Boolean(
    singleCustomerId &&
      (!singleBaseRecipient.alias ||
        !singleBaseRecipient.phone ||
        singleBaseRecipient.doNotContact == null),
  );

  useEffect(() => {
    if (!needsEnrichment || !singleCustomerId) return undefined;
    let active = true;
    crmGet(`/customers/${singleCustomerId}`)
      .then((data) => {
        if (active && data) setEnrichedCustomer(data);
      })
      .catch(() => {
        /* Enrichment is best-effort. */
      });
    return () => {
      active = false;
    };
  }, [needsEnrichment, singleCustomerId]);

  useEffect(() => {
    const ctl = new AbortController();
    Promise.all([
      allTemplateOptions("snippets", ctl.signal),
      allTemplateOptions("signatures", ctl.signal),
    ])
      .then(([snippetList, signatureList]) => {
        if (!ctl.signal.aborted) {
          setSnippets(Array.isArray(snippetList) ? snippetList : []);
          setSignatures(Array.isArray(signatureList) ? signatureList : []);
        }
      })
      .catch(() => {
        /* Saved templates are optional. */
      });
    return () => ctl.abort();
  }, []);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    if (!aliasCopied) return undefined;
    const timer = setTimeout(() => setAliasCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [aliasCopied]);

  const resolvedRecipients = useMemo(() => {
    if (recipients.length === 1 && enrichedCustomer) {
      const r = recipients[0];
      return [
        {
          ...r,
          name: enrichedCustomer.name || r.name,
          alias: r.alias || enrichedCustomer.alias || "",
          phone: r.phone || enrichedCustomer.phone || "",
          archived: r.archived ?? Boolean(enrichedCustomer.archived),
          doNotContact:
            r.doNotContact ?? Boolean(enrichedCustomer.do_not_contact),
        },
      ];
    }
    return recipients;
  }, [recipients, enrichedCustomer]);

  const primaryRecipient = resolvedRecipients[0] || null;
  const multiRecipient = resolvedRecipients.length > 1;
  const hasDoNotContact = resolvedRecipients.some((r) => r?.doNotContact === true);
  const canLogConsultation = Boolean(
    resolvedRecipients.length === 1 &&
      primaryRecipient?.customerId &&
      !primaryRecipient?.archived,
  );

  const selectedSignature = useMemo(
    () => signatures.find((s) => String(s.id) === String(selectedSignatureId)) || null,
    [signatures, selectedSignatureId],
  );

  const finalText = useMemo(
    () => composeFinalTalkText(body, selectedSignature?.body || ""),
    [body, selectedSignature],
  );
  const maskedFinalText = useMemo(
    () => maskResidentNumbers(finalText),
    [finalText],
  );

  const smsHref = useMemo(() => {
    if (resolvedRecipients.length !== 1 || !primaryRecipient?.phone) return "";
    return buildSmsHref(primaryRecipient.phone, maskedFinalText);
  }, [resolvedRecipients.length, primaryRecipient?.phone, maskedFinalText]);

  const presets = Array.isArray(initialDraft?.presets) ? initialDraft.presets : [];
  const overLimit = finalText.length > MAX_TALK_COMPOSE_CHARS;

  const maybeRecordConsultation = () => {
    if (!canLogConsultation || !logConsultation || !maskedFinalText.trim()) return;
    crmPost(`/customers/${primaryRecipient.customerId}/consultations`, {
      occurred_at: new Date().toISOString(),
      method: "MESSAGE",
      result: "CONNECTED",
      content: maskedFinalText,
      contract_id: contractId || null,
    })
      .then(() => {
        onConsultationLogged?.();
      })
      .catch(() => {
        /* Consultation logging after send is best-effort. */
      });
  };

  const handleSnippetChange = (nextId) => {
    setSelectedSnippetId(nextId);
    const snippet = snippets.find((s) => String(s.id) === String(nextId));
    if (!snippet) return;
    setBody(
      applyTemplateWithCustomer(snippet.body, {
        customerName: primaryRecipient?.name || "",
        multiRecipient,
      }),
    );
    if (snippet.title) setTitle(snippet.title);
    setFeedback(null);
  };

  const handlePresetClick = (preset) => {
    setBody(preset.text || "");
    if (preset.title) setTitle(preset.title);
    setSelectedSnippetId("");
    setFeedback(null);
  };

  const handleCopy = async () => {
    if (!maskedFinalText.trim()) return;
    if (maskedFinalText !== finalText) {
      setBody((prev) => maskResidentNumbers(prev));
    }
    try {
      await copyClipboardText(maskedFinalText);
      setCopied(true);
      setFeedback({ severity: "success", message: "문구를 클립보드에 복사했습니다." });
    } catch {
      setFeedback({
        severity: "error",
        message: "클립보드 복사에 실패했습니다. 텍스트를 직접 선택해 복사해 주세요.",
      });
    }
  };

  const handleCopyAlias = async () => {
    if (!primaryRecipient?.alias) return;
    try {
      await copyClipboardText(primaryRecipient.alias);
      setAliasCopied(true);
    } catch {
      setFeedback({ severity: "error", message: "카톡대화명을 복사하지 못했습니다." });
    }
  };

  const handleSendToTalk = async () => {
    if (sending || !maskedFinalText.trim() || overLimit) return;
    if (maskedFinalText !== finalText) {
      setBody((prev) => maskResidentNumbers(prev));
    }
    setSending(true);
    setFeedback(null);
    try {
      const handoff = await createTalkComposeHandoff({
        text: maskedFinalText,
        title: title || heading,
      });
      launchBojogaeTalk(handoff.launch_url);
      maybeRecordConsultation();
      onSent?.();
      setFeedback({
        severity: "success",
        message:
          "보조개톡으로 문구를 전달했습니다. 앱이 열리지 않으면 설치형 보조개톡을 먼저 설치해 주세요.",
      });
    } catch (err) {
      setFeedback({
        severity: "error",
        message: talkComposeError(err),
      });
    } finally {
      setSending(false);
    }
  };

  const handleSmsClick = () => {
    if (!smsHref) return;
    maybeRecordConsultation();
    setFeedback({
      severity: "info",
      message: "기기 기본 문자 앱으로 발송 화면을 엽니다.",
    });
  };

  return (
    <>
      <DialogTitle
        id="crm-talk-compose-title"
        sx={{
          bgcolor: "#121314",
          color: "#FFFFFF",
          px: 3,
          py: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1.25} sx={{ minWidth: 0 }}>
          <Box
            sx={{
              width: 32,
              height: 32,
              borderRadius: "10px",
              bgcolor: "#FFFBEB",
              color: "#B45309",
              border: "1px solid #FCD34D",
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            <TalkMessageCircleIcon size={16} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: 900, fontSize: 15.5, color: "#FFFFFF" }} noWrap>
              {heading}
            </Typography>
            <Typography sx={{ fontSize: 11.5, color: "#94A3B8" }} noWrap>
              보조개톡(PC 설치형) 전달 · 모바일 문자(SMS) · 문구 복사를 한곳에서 처리합니다.
            </Typography>
          </Box>
        </Stack>
        <IconButton
          aria-label="닫기"
          size="small"
          disabled={sending}
          onClick={onClose}
          sx={{ color: "#94A3B8", "&:hover": { color: "#FFFFFF" } }}
        >
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ bgcolor: "#F8FAFC", p: { xs: 2, sm: 2.5 }, display: "flex", flexDirection: "column", gap: 1.75 }}>
        {/* Recipients summary */}
        <Box
          sx={{
            p: 1.5,
            borderRadius: "12px",
            bgcolor: "#FFFFFF",
            border: "1px solid #E2E8F0",
          }}
        >
          <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} sx={{ mb: resolvedRecipients.length ? 0.9 : 0 }}>
            <Typography sx={{ fontSize: 12, fontWeight: 800, color: "#334155" }}>
              발송 대상 {resolvedRecipients.length ? `(${resolvedRecipients.length}명)` : ""}
            </Typography>
            {resolvedRecipients.length === 1 && primaryRecipient?.alias && (
              <Chip
                size="small"
                clickable
                icon={aliasCopied ? <CheckRoundedIcon sx={{ fontSize: 13 }} /> : <ContentCopyRoundedIcon sx={{ fontSize: 13 }} />}
                label={aliasCopied ? `대화명 복사됨: ${primaryRecipient.alias}` : `카톡대화명 복사: ${primaryRecipient.alias}`}
                onClick={handleCopyAlias}
                sx={{
                  height: 24,
                  fontSize: 11,
                  fontWeight: 800,
                  bgcolor: "#FFFBEB",
                  color: "#B45309",
                  border: "1px solid #FCD34D",
                }}
              />
            )}
          </Stack>
          {resolvedRecipients.length > 0 ? (
            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
              {resolvedRecipients.slice(0, 8).map((r, idx) => (
                <Chip
                  key={`${r.customerId || r.name}-${idx}`}
                  size="small"
                  label={[
                    r.name || "고객",
                    r.alias ? `(${r.alias})` : "",
                    r.phone ? `· ${formatPhone(r.phone)}` : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  sx={{
                    height: 24,
                    fontSize: 11.5,
                    fontWeight: 700,
                    bgcolor: "#F1F5F9",
                    color: "#1E293B",
                  }}
                />
              ))}
              {resolvedRecipients.length > 8 && (
                <Chip
                  size="small"
                  label={`외 ${resolvedRecipients.length - 8}명`}
                  sx={{ height: 24, fontSize: 11.5, fontWeight: 700, bgcolor: "#ECFDF5", color: "#006E43" }}
                />
              )}
            </Stack>
          ) : (
            <Typography sx={{ fontSize: 12, color: "#64748B" }}>
              연결된 고객 정보가 없습니다. 문구를 작성해 보조개톡에서 대상을 직접 선택해 발송할 수 있습니다.
            </Typography>
          )}
          {multiRecipient && (
            <Typography sx={{ mt: 0.9, fontSize: 11.5, fontWeight: 600, color: "#006E43" }}>
              여러 고객 대상 발송 시 <code style={{ fontWeight: 800 }}>[[[이름]]]</code> 태그는 보조개톡에서 각 고객 실명으로 자동 치환됩니다.
            </Typography>
          )}
        </Box>

        {hasDoNotContact && (
          <Alert severity="warning">
            연락 중단 요청 고객이 포함되어 있습니다. 발송 전 수신 동의 여부를 다시 확인해 주세요.
          </Alert>
        )}

        {/* Quick presets & saved templates */}
        <Box
          sx={{
            p: 1.5,
            borderRadius: "12px",
            bgcolor: "#FFFFFF",
            border: "1px solid #E2E8F0",
            display: "flex",
            flexDirection: "column",
            gap: 1.25,
          }}
        >
          {presets.length > 0 && (
            <Box>
              <Typography sx={{ fontSize: 11.5, fontWeight: 800, color: "#475569", mb: 0.75 }}>
                상황별 추천 문구
              </Typography>
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                {presets.map((preset) => (
                  <Chip
                    key={preset.id}
                    size="small"
                    clickable
                    label={preset.label}
                    onClick={() => handlePresetClick(preset)}
                    sx={{
                      height: 26,
                      fontSize: 11.5,
                      fontWeight: 700,
                      bgcolor: "#F8FAFC",
                      border: "1px solid #CBD5E1",
                      "&:hover": { bgcolor: "#ECFDF5", borderColor: "#03C75A", color: "#006E43" },
                    }}
                  />
                ))}
              </Stack>
            </Box>
          )}

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
              gap: 1.25,
            }}
          >
            <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span style={{ fontSize: 11.5, fontWeight: 800, color: "#475569" }}>
                내 카톡 상용구 불러오기
              </span>
              <select
                aria-label="내 카톡 상용구 불러오기"
                value={selectedSnippetId}
                onChange={(e) => handleSnippetChange(e.target.value)}
                style={{
                  padding: "8px 10px",
                  borderRadius: "10px",
                  border: "1px solid #CBD5E1",
                  background: "#FFFFFF",
                  fontSize: "12.5px",
                  fontWeight: 700,
                  color: "#121314",
                }}
              >
                <option value="">
                  {snippets.length ? "상용구 선택 (선택 시 본문 교체)" : "등록된 상용구 없음"}
                </option>
                {snippets.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span style={{ fontSize: 11.5, fontWeight: 800, color: "#475569" }}>
                내 카톡 서명 추가
              </span>
              <select
                aria-label="내 카톡 서명 추가"
                value={selectedSignatureId}
                onChange={(e) => setSelectedSignatureId(e.target.value)}
                style={{
                  padding: "8px 10px",
                  borderRadius: "10px",
                  border: "1px solid #CBD5E1",
                  background: "#FFFFFF",
                  fontSize: "12.5px",
                  fontWeight: 700,
                  color: "#121314",
                }}
              >
                <option value="">
                  {signatures.length ? "서명 미첨부" : "등록된 서명 없음"}
                </option>
                {signatures.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
          </Box>
        </Box>

        {/* Message editor */}
        <Box
          sx={{
            p: 1.5,
            borderRadius: "12px",
            bgcolor: "#FFFFFF",
            border: "1px solid #E2E8F0",
            display: "flex",
            flexDirection: "column",
            gap: 1,
          }}
        >
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography sx={{ fontSize: 12, fontWeight: 800, color: "#334155" }}>
              발송 메시지 내용
            </Typography>
            <Typography
              sx={{
                fontSize: 11.5,
                fontWeight: 700,
                color: overLimit ? "#E11D48" : "#64748B",
              }}
            >
              {finalText.length.toLocaleString()} / {MAX_TALK_COMPOSE_CHARS.toLocaleString()}자
            </Typography>
          </Stack>
          <TextField
            multiline
            minRows={6}
            maxRows={12}
            fullWidth
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="고객에게 보낼 카톡·문자 내용을 입력하거나 상용구를 선택해 주세요."
            inputProps={{ "aria-label": "발송 메시지 내용" }}
            sx={{
              "& .MuiOutlinedInput-root": {
                borderRadius: "10px",
                bgcolor: "#F8FAFC",
                fontSize: 13.5,
                lineHeight: 1.65,
              },
            }}
          />

          {selectedSignature && (
            <Box
              sx={{
                p: 1.25,
                borderRadius: "10px",
                bgcolor: "#F8FAFC",
                border: "1px dashed #CBD5E1",
              }}
            >
              <Typography sx={{ fontSize: 11, fontWeight: 800, color: "#006E43", mb: 0.4 }}>
                첨부될 서명 미리보기 · {selectedSignature.title}
              </Typography>
              <Typography sx={{ fontSize: 12, color: "#334155", whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
                {selectedSignature.body}
              </Typography>
            </Box>
          )}

          <SensitiveInfoNotice
            compact
            hasRrnWarning={hasFullResidentNumber(finalText)}
            onMaskRrn={() => setBody((prev) => maskResidentNumbers(prev))}
          />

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
                <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: "#334155" }}>
                  발송 내용을 상담 이력(메시지)으로 함께 기록
                </Typography>
              }
            />
          )}
        </Box>

        <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
          <Typography sx={{ fontSize: 11.5, color: "#64748B", fontWeight: 600 }}>
            PC에 설치된 보조개톡 작성창으로 문구가 전달되며, 모바일에서는 문자 앱 연결을 지원합니다.
          </Typography>
          <Button
            component={Link}
            to="/talk/download"
            size="small"
            variant="text"
            sx={{ minWidth: 0, p: 0, fontSize: 12, fontWeight: 800, color: "#075A3E", textDecoration: "underline" }}
          >
            설치형 보조개톡 다운로드
          </Button>
        </Stack>

        {feedback && (
          <Alert severity={feedback.severity} onClose={() => setFeedback(null)}>
            {feedback.message}
          </Alert>
        )}
      </DialogContent>

      <DialogActions
        sx={{
          px: 2.5,
          py: 1.5,
          bgcolor: "#FFFFFF",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1,
        }}
      >
        <Button onClick={onClose} disabled={sending} color="inherit" sx={{ fontWeight: 700 }}>
          닫기
        </Button>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button
            size="small"
            variant="outlined"
            startIcon={copied ? <CheckRoundedIcon /> : <ContentCopyRoundedIcon />}
            disabled={!maskedFinalText.trim()}
            onClick={handleCopy}
          >
            {copied ? "복사됨" : "문구 복사"}
          </Button>
          {smsHref ? (
            <Button
              size="small"
              variant="outlined"
              component="a"
              href={smsHref}
              startIcon={<SmsOutlinedIcon />}
              disabled={!maskedFinalText.trim()}
              onClick={handleSmsClick}
            >
              문자 보내기
            </Button>
          ) : (
            <Button
              size="small"
              variant="outlined"
              startIcon={<SmsOutlinedIcon />}
              disabled
              title={
                multiRecipient
                  ? "문자는 1명씩 선택 시 연락처로 발송할 수 있습니다."
                  : "등록된 연락처가 없어 문자 앱을 열 수 없습니다."
              }
            >
              문자 보내기
            </Button>
          )}
          <BojogaeTalkButton
            size="small"
            loading={sending}
            disabled={!maskedFinalText.trim() || overLimit}
            onClick={handleSendToTalk}
          >
            {sending ? "전달 중…" : "보조개톡으로 보내기"}
          </BojogaeTalkButton>
        </Stack>
      </DialogActions>
    </>
  );
}

export default function CrmTalkComposeDialog({
  open = false,
  onClose,
  heading = "보조개톡 · 문자 보내기",
  recipients = [],
  initialDraft,
  contractId = null,
  onSent,
  onConsultationLogged,
}) {
  return (
    <Dialog
      open={Boolean(open)}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="crm-talk-compose-title"
      slotProps={{ paper: { sx: { borderRadius: "18px", overflow: "hidden" } } }}
    >
      {open && (
        <CrmTalkComposeDialogBody
          onClose={onClose}
          heading={heading}
          recipients={recipients}
          initialDraft={initialDraft}
          contractId={contractId}
          onSent={onSent}
          onConsultationLogged={onConsultationLogged}
        />
      )}
    </Dialog>
  );
}
