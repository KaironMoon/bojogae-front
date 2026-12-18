/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import SyncRoundedIcon from "@mui/icons-material/SyncRounded";
import ZoomInRoundedIcon from "@mui/icons-material/ZoomInRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import UploadFileRoundedIcon from "@mui/icons-material/UploadFileRounded";
import RestartAltRoundedIcon from "@mui/icons-material/RestartAltRounded";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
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
import { useAuth } from "@/auth/AuthContext";
import { crmPost } from "@/services/crm-service";
import {
  DEFAULT_PLANHGA_GIFT_MESSAGE,
  DEFAULT_PLANHGA_GIFT_TITLE,
  downloadPlanHgaGiftBlob,
  getCustomerPlanHgaGifts,
  getPlanHgaGiftImageUrl,
  planhgaError,
  syncPlanHgaGifts,
  uploadPlanHgaGiftAsset,
} from "@/services/planhga-service";
import {
  MAX_TALK_COMPOSE_CHARS,
  createTalkComposeHandoff,
  isMobileShareEnvironment,
  launchBojogaeTalk,
  shareMessageOnMobile,
  talkComposeError,
} from "@/services/talk-compose";
import { isBojogaeApp, shareFilesOnApp } from "@/services/app-share-service";
import { maskResidentNumbers } from "./CrmPrivacyControls";

const MAX_SELECTABLE_GIFTS = 10;

function formatSyncTimestamp(iso) {
  if (!iso) return "동기화 이력 없음";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "동기화 이력 없음";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(dt);
}

export default function PlanHgaGiftTalkDialog({
  open,
  customer,
  onClose,
  onSent,
  onOpenSetup,
  onConsultationLogged,
}) {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const isMobileShare = isBojogaeApp() || isMobileShareEnvironment();
  const uploadInputRef = useRef(null);
  const fileCacheRef = useRef(new Map());
  const fileInflightRef = useRef(new Map());

  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [showAllCatalog, setShowAllCatalog] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [giftData, setGiftData] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [messageText, setMessageText] = useState(DEFAULT_PLANHGA_GIFT_MESSAGE);
  const [logConsultation, setLogConsultation] = useState(false);
  const [previewAsset, setPreviewAsset] = useState(null);

  const campaignItems = useMemo(
    () => (Array.isArray(giftData?.items) ? giftData.items : []),
    [giftData],
  );
  const allCatalogItems = useMemo(
    () => (Array.isArray(giftData?.all_items) ? giftData.all_items : campaignItems),
    [giftData, campaignItems],
  );
  const campaignGifts = useMemo(
    () => (Array.isArray(giftData?.campaign_gifts) ? giftData.campaign_gifts : []),
    [giftData],
  );
  const lookupStatus = giftData?.campaign_lookup_status || "";

  const visibleItems = useMemo(() => {
    if (showAllCatalog) {
      const matchedIds = new Set(campaignItems.map((it) => it.id));
      const rest = allCatalogItems.filter((it) => !matchedIds.has(it.id));
      return [...campaignItems, ...rest];
    }
    return campaignItems;
  }, [showAllCatalog, campaignItems, allCatalogItems]);

  const applyInitialSelection = useCallback((matchedItems) => {
    if (!Array.isArray(matchedItems) || matchedItems.length === 0) {
      setSelectedIds([]);
      return;
    }
    setSelectedIds(matchedItems.slice(0, MAX_SELECTABLE_GIFTS).map((it) => it.id));
  }, []);

  const loadGifts = useCallback(
    async ({ refresh = false } = {}) => {
      if (!customer?.id) return;
      setLoading(true);
      setError("");
      try {
        const data = await getCustomerPlanHgaGifts(customer.id, { refresh });
        setGiftData(data);
        if (data?.default_message && messageText === DEFAULT_PLANHGA_GIFT_MESSAGE) {
          setMessageText(data.default_message);
        }
        applyInitialSelection(data?.items || []);
      } catch (err) {
        setError(planhgaError(err));
      } finally {
        setLoading(false);
      }
    },
    [customer?.id, applyInitialSelection], // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    if (!open || !customer) return;
    setNotice("");
    setError("");
    setShowAllCatalog(false);
    setSelectedIds([]);
    setMessageText(DEFAULT_PLANHGA_GIFT_MESSAGE);
    loadGifts({ refresh: false });
  }, [open, customer?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSync = async () => {
    if (syncing) return;
    setSyncing(true);
    setError("");
    setNotice("");
    try {
      const res = await syncPlanHgaGifts();
      const s = res?.sync;
      if (s?.status === "SKIPPED_NO_SESSION") {
        setError("활성화된 PlanHGA 세션이 없어 동기화하지 못했습니다. PlanHGA 로그인 후 다시 시도해 주세요.");
      } else if (s?.added_count || s?.updated_count || s?.deactivated_count) {
        setNotice(
          `최신화 완료: 추가 ${s.added_count || 0}건, 수정 ${s.updated_count || 0}건, 비활성화 ${s.deactivated_count || 0}건`,
        );
      } else {
        setNotice("PlanHGA 사은품 게시판이 이미 최신 상태입니다.");
      }
      fileCacheRef.current.clear();
      await loadGifts({ refresh: true });
    } catch (err) {
      setError(planhgaError(err));
    } finally {
      setSyncing(false);
    }
  };

  const handleManualUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || uploading) return;
    setUploading(true);
    setError("");
    setNotice("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const uploaded = await uploadPlanHgaGiftAsset(fd);
      await loadGifts({ refresh: false });
      if (uploaded?.id) {
        setShowAllCatalog(true);
        setSelectedIds((prev) =>
          prev.includes(uploaded.id) ? prev : [...prev, uploaded.id].slice(0, MAX_SELECTABLE_GIFTS),
        );
      }
      setNotice(`'${uploaded?.display_label || file.name}' 사은품 이미지를 추가했습니다.`);
    } catch (err) {
      setError(planhgaError(err));
    } finally {
      setUploading(false);
    }
  };

  const toggleAsset = (assetId) => {
    setError("");
    setSelectedIds((prev) => {
      if (prev.includes(assetId)) {
        return prev.filter((id) => id !== assetId);
      }
      if (prev.length >= MAX_SELECTABLE_GIFTS) {
        setError(`한 번에 최대 ${MAX_SELECTABLE_GIFTS}장의 사은품 사진만 선택할 수 있습니다.`);
        return prev;
      }
      return [...prev, assetId];
    });
  };

  const selectedAssets = useMemo(() => {
    const byId = new Map(allCatalogItems.map((it) => [it.id, it]));
    for (const it of campaignItems) {
      byId.set(it.id, it);
    }
    return selectedIds.map((id) => byId.get(id)).filter(Boolean);
  }, [allCatalogItems, campaignItems, selectedIds]);

  const loadGiftFile = useCallback((asset) => {
    const cached = fileCacheRef.current.get(asset.id);
    if (cached) return cached;
    const inflight = fileInflightRef.current.get(asset.id);
    if (inflight) return inflight;
    const promise = downloadPlanHgaGiftBlob(asset.id)
      .then((blob) => {
        const file = new File([blob], asset.filename || `gift_${asset.id}.jpg`, {
          type: asset.content_type || blob.type || "image/jpeg",
        });
        fileCacheRef.current.set(asset.id, file);
        return file;
      })
      .finally(() => {
        fileInflightRef.current.delete(asset.id);
      });
    fileInflightRef.current.set(asset.id, promise);
    return promise;
  }, []);

  useEffect(() => {
    if (!open || !isMobileShare || selectedAssets.length === 0) return;
    selectedAssets.forEach((asset) => {
      if (!fileCacheRef.current.has(asset.id)) {
        Promise.resolve(loadGiftFile(asset)).catch(() => {});
      }
    });
  }, [open, isMobileShare, selectedAssets, loadGiftFile]);

  const trimmedText = useMemo(
    () => maskResidentNumbers(String(messageText || "").replace(/\s+$/g, "")),
    [messageText],
  );
  const overLimit = trimmedText.length > MAX_TALK_COMPOSE_CHARS;

  const maybeRecordConsultation = () => {
    if (!logConsultation || !customer?.id || !trimmedText.trim()) return;
    const summaryLabels = selectedAssets.map((a) => a.display_label || a.filename).join(", ");
    const content = summaryLabels
      ? `[사은품 안내 발송: ${summaryLabels}]\n${trimmedText}`
      : trimmedText;
    crmPost(`/customers/${customer.id}/consultations`, {
      occurred_at: new Date().toISOString(),
      method: "MESSAGE",
      result: "CONNECTED",
      content,
      contract_id: null,
    })
      .then(() => {
        onConsultationLogged?.();
      })
      .catch(() => {
        /* best effort */
      });
  };

  const handleSend = async () => {
    if (sending || !customer) return;
    if (selectedAssets.length === 0) {
      setError("첨부할 사은품 사진을 1장 이상 선택해 주세요.");
      return;
    }
    if (!trimmedText.trim()) {
      setError("전송할 사은품 안내 문구를 입력해 주세요.");
      return;
    }
    if (overLimit) {
      setError(`안내 문구는 최대 ${MAX_TALK_COMPOSE_CHARS.toLocaleString()}자까지 전달할 수 있습니다.`);
      return;
    }

    setSending(true);
    setError("");
    setNotice("");
    try {
      if (isMobileShare) {
        const cachedFiles = selectedAssets.map((a) => fileCacheRef.current.get(a.id));
        const allCached = cachedFiles.every(Boolean);
        const files = allCached
          ? cachedFiles
          : await Promise.all(selectedAssets.map((a) => loadGiftFile(a)));

        if (isBojogaeApp()) {
          try {
            const appResult = await shareFilesOnApp({
              files,
              text: trimmedText,
              title: giftData?.default_title || DEFAULT_PLANHGA_GIFT_TITLE,
              target: "kakaotalk",
            });
            if (appResult?.status === "cancelled") {
              return;
            }
            maybeRecordConsultation();
            const msg = `${customer.name}님 사은품 사진 ${selectedAssets.length}장을 카카오톡으로 전달했습니다. 대화방에서 문구와 사진을 확인해 주세요.`;
            onSent?.(msg);
            onClose?.();
            return;
          } catch (error) {
            setError(error.message || "카카오톡을 열지 못했습니다.");
            return;
          }
        } else {
          const sharePayload = { files, text: trimmedText };
          if (
            typeof navigator?.share === "function" &&
            (typeof navigator.canShare !== "function" || navigator.canShare(sharePayload))
          ) {
            try {
              await navigator.share(sharePayload);
              maybeRecordConsultation();
              const msg = `${customer.name}님 사은품 안내 문구와 사진 ${selectedAssets.length}장을 공유했습니다.`;
              onSent?.(msg);
              onClose?.();
              return;
            } catch (shareErr) {
              if (shareErr?.name === "AbortError") {
                return;
              }
            }
          }

          if (
            typeof navigator?.share === "function" &&
            typeof navigator?.canShare === "function" &&
            navigator.canShare({ files })
          ) {
            try {
              await navigator.share({ files });
              await navigator.clipboard?.writeText?.(trimmedText).catch(() => {});
              maybeRecordConsultation();
              const msg = `${customer.name}님 사은품 사진 ${selectedAssets.length}장을 공유했고 안내 문구를 복사했습니다.`;
              onSent?.(msg);
              onClose?.();
              return;
            } catch (shareErr) {
              if (shareErr?.name === "AbortError") {
                return;
              }
            }
          }
        }

        // Mobile WebView fallback: download image(s) + copy/share text
        for (const file of files) {
          const objUrl = URL.createObjectURL(file);
          const link = document.createElement("a");
          link.href = objUrl;
          link.download = file.name;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(objUrl), 3000);
        }
        const textShare = await shareMessageOnMobile({
          text: trimmedText,
          recipientName: customer.name || "",
        });
        if (textShare.status === "cancelled") {
          return;
        }
        maybeRecordConsultation();
        const fallbackMsg = `${customer.name}님 사은품 사진 ${selectedAssets.length}장을 기기에 저장했고 문구를 ${
          textShare.status === "copied" ? "복사" : "공유"
        }했습니다. 카카오톡에서 사진과 함께 발송해 주세요.`;
        onSent?.(fallbackMsg);
        onClose?.();
        return;
      }

      const attachmentIds = selectedAssets.map((a) => a.attachment_id).filter(Boolean);
      const handoff = await createTalkComposeHandoff({
        text: trimmedText,
        title: giftData?.default_title || DEFAULT_PLANHGA_GIFT_TITLE,
        customerIds: [customer.id],
        attachmentIds,
        replaceDraft: true,
      });
      launchBojogaeTalk(handoff.launch_url);
      maybeRecordConsultation();
      const aliasNote = customer.alias
        ? ""
        : " (카톡대화명이 미등록 상태라 보조개톡에서 수신자를 확인해 주세요.)";
      const msg = `${customer.name}님 사은품 안내 문구와 사진 ${selectedAssets.length}장을 보조개톡으로 전달했습니다.${aliasNote}`;
      onSent?.(msg);
      onClose?.();
    } catch (err) {
      setError(err?.response?.status ? talkComposeError(err) : planhgaError(err));
    } finally {
      setSending(false);
    }
  };

  if (!open || !customer) return null;

  const matchedCampaignIds = new Set(campaignItems.map((it) => it.id));
  const canOpenAuthFromError =
    typeof onOpenSetup === "function" &&
    (lookupStatus === "NEEDS_AUTH" ||
      error.includes("세션") ||
      error.includes("PlanHGA 로그인") ||
      error.includes("아이디와 비밀번호"));

  return (
    <>
      <Dialog
        open={open}
        onClose={sending ? undefined : onClose}
        fullWidth
        maxWidth="md"
        aria-labelledby="planhga-gift-talk-title"
        slotProps={{ paper: { sx: { borderRadius: 3, overflow: "hidden" } } }}
      >
        <DialogTitle
          id="planhga-gift-talk-title"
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
                width: 34,
                height: 34,
                borderRadius: "10px",
                bgcolor: "#FEE500",
                color: "#191919",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <TalkMessageCircleIcon size={20} color="#191919" />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle1" fontWeight={900} noWrap>
                사은품톡 미리보기 · {customer.name}
                {customer.alias ? ` (${customer.alias})` : ""}
              </Typography>
              <Typography variant="caption" sx={{ color: "#94A3B8", display: "block" }}>
                방송/유입처에 맞는 사은품 사진을 선택하고 문구를 확인한 뒤 보조개톡으로 바로 입력합니다.
              </Typography>
            </Box>
          </Stack>
          <IconButton
            aria-label="닫기"
            onClick={onClose}
            disabled={sending}
            sx={{ color: "#94A3B8", "&:hover": { color: "#FFFFFF" } }}
          >
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ p: 2.5, bgcolor: "#F8FAFC" }}>
          <Stack spacing={2}>
            {/* Customer & Channel Context */}
            <Box
              sx={{
                p: 1.5,
                borderRadius: 2,
                bgcolor: "#FFFFFF",
                border: "1px solid #E2E8F0",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 1,
              }}
            >
              <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
                <Chip
                  size="small"
                  label={customer.source ? `유입처 · ${customer.source}` : "유입처 미등록"}
                  color={customer.source ? "success" : "default"}
                  variant={customer.source ? "filled" : "outlined"}
                  sx={{ fontWeight: 800 }}
                />
                {giftData?.campaign_nm && (
                  <Chip
                    size="small"
                    label={`캠페인 · ${giftData.campaign_nm}`}
                    color="primary"
                    variant="outlined"
                    sx={{ fontWeight: 800 }}
                  />
                )}
                {giftData?.registered_gift_nm && (
                  <Chip
                    size="small"
                    label={`등록 사은품 · ${giftData.registered_gift_nm}`}
                    color="secondary"
                    variant="outlined"
                    sx={{ fontWeight: 800 }}
                  />
                )}
                {!customer.alias && (
                  <Chip
                    size="small"
                    label="카톡대화명 미등록"
                    color="warning"
                    variant="outlined"
                    sx={{ fontWeight: 700 }}
                  />
                )}
              </Stack>

              <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  최근 동기화: {formatSyncTimestamp(giftData?.last_synced_at)}
                </Typography>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={syncing ? <CircularProgress size={14} /> : <SyncRoundedIcon fontSize="small" />}
                  disabled={syncing || loading}
                  onClick={handleSync}
                  sx={{ fontWeight: 800, borderRadius: 2 }}
                >
                  {syncing ? "불러오는 중…" : "게시판 최신화"}
                </Button>
                {isAdmin && (
                  <>
                    <input
                      ref={uploadInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/bmp,image/gif"
                      hidden
                      onChange={handleManualUpload}
                    />
                    <Button
                      size="small"
                      variant="outlined"
                      color="secondary"
                      startIcon={uploading ? <CircularProgress size={14} /> : <UploadFileRoundedIcon fontSize="small" />}
                      disabled={uploading}
                      onClick={() => uploadInputRef.current?.click()}
                      sx={{ fontWeight: 800, borderRadius: 2 }}
                    >
                      사진 수동 추가
                    </Button>
                  </>
                )}
              </Stack>
            </Box>

            {customer.do_not_contact && (
              <Alert severity="warning" sx={{ fontWeight: 700 }}>
                {customer.name}님은 &apos;연락 중단 요청&apos; 고객입니다. 발송 전 수신 동의 여부를 꼭 확인해 주세요.
              </Alert>
            )}

            {error && (
              <Alert
                severity="error"
                action={
                  canOpenAuthFromError ? (
                    <Button color="inherit" size="small" onClick={onOpenSetup} sx={{ fontWeight: 800 }}>
                      PlanHGA 연결
                    </Button>
                  ) : undefined
                }
              >
                {error}
              </Alert>
            )}

            {notice && <Alert severity="success">{notice}</Alert>}

            {/* Board Post Title & Photo Selector */}
            <Box
              sx={{
                p: 2,
                borderRadius: 2,
                bgcolor: "#FFFFFF",
                border: "1px solid #E2E8F0",
              }}
            >
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                flexWrap="wrap"
                gap={1}
                sx={{ mb: 1.5 }}
              >
                <Box>
                  <Typography variant="subtitle2" fontWeight={900}>
                    1. 사은품 사진 선택 ({selectedAssets.length}/{MAX_SELECTABLE_GIFTS}장 선택됨)
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {giftData?.post_title || "사은품-라이브 방송 사은품 안내"}
                    {lookupStatus === "MATCHED"
                      ? ` · PlanHGA 방송 사은품 목록에 해당하는 사진 ${campaignItems.length}장을 자동으로 선택했습니다.`
                      : ""}
                  </Typography>
                </Box>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={loading || syncing}
                    onClick={() => loadGifts({ refresh: true })}
                    sx={{ fontWeight: 700 }}
                  >
                    캠페인 다시 조회
                  </Button>
                  {selectedIds.length > 0 && (
                    <Button size="small" onClick={() => setSelectedIds([])} sx={{ fontWeight: 700 }}>
                      선택 비우기
                    </Button>
                  )}
                </Stack>
              </Stack>

              {campaignGifts.length > 0 && (
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
                  <Typography variant="caption" fontWeight={800} color="text.secondary" sx={{ alignSelf: "center", mr: 0.5 }}>
                    방송 제공 사은품:
                  </Typography>
                  {campaignGifts.map((cg) => {
                    const hasMatch = Boolean(cg.matched_asset_id);
                    return (
                      <Chip
                        key={`${cg.value}-${cg.text}`}
                        size="small"
                        label={hasMatch ? cg.text : `${cg.text} (사진 없음)`}
                        color={hasMatch ? "success" : "warning"}
                        variant={hasMatch ? "filled" : "outlined"}
                        sx={{ fontWeight: 700 }}
                      />
                    );
                  })}
                </Stack>
              )}

              {loading ? (
                <Stack alignItems="center" justifyContent="center" py={5} spacing={1.5}>
                  <CircularProgress size={28} />
                  <Typography variant="body2" color="text.secondary" fontWeight={700}>
                    고객의 PlanHGA 방송 사은품 목록을 조회하는 중입니다…
                  </Typography>
                </Stack>
              ) : visibleItems.length === 0 ? (
                <Box
                  sx={{
                    py: 3.5,
                    px: 2,
                    textAlign: "center",
                    border: "1px dashed #CBD5E1",
                    borderRadius: 2,
                    bgcolor: "#F8FAFC",
                  }}
                >
                  {lookupStatus === "NEEDS_AUTH" ? (
                    <>
                      <Typography variant="body2" fontWeight={800} color="text.primary" gutterBottom>
                        고객의 방송 사은품 목록을 불러오려면 PlanHGA 연결이 필요합니다.
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                        PlanHGA 로그인 세션을 연결하면 분배DB의 사은품 목록에 맞는 사진만 자동으로 골라줍니다.
                      </Typography>
                      {typeof onOpenSetup === "function" && (
                        <Button
                          size="small"
                          variant="contained"
                          onClick={onOpenSetup}
                          sx={{ bgcolor: "#03C75A", fontWeight: 800, "&:hover": { bgcolor: "#00A84B" } }}
                        >
                          PlanHGA 연결하기
                        </Button>
                      )}
                    </>
                  ) : lookupStatus === "NO_MATCHED_IMAGES" ? (
                    <>
                      <Typography variant="body2" fontWeight={800} color="text.primary" gutterBottom>
                        방송에서 제공하는 사은품에 해당하는 이미지가 게시판에 없습니다.
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                        {campaignGifts.map((cg) => cg.text).join(", ") || "제공 사은품"} 항목은 이미지 없이 안내되거나 게시판에 사진이 등록되지 않았습니다.
                      </Typography>
                    </>
                  ) : allCatalogItems.length === 0 ? (
                    <>
                      <Typography variant="body2" fontWeight={800} color="text.primary" gutterBottom>
                        아직 서버에 저장된 사은품 이미지가 없습니다.
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                        상단의 [게시판 최신화]를 눌러 PlanH 사은품 게시글의 사진을 가져오세요.
                      </Typography>
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={syncing ? <CircularProgress size={14} color="inherit" /> : <SyncRoundedIcon />}
                        disabled={syncing}
                        onClick={handleSync}
                        sx={{ bgcolor: "#03C75A", fontWeight: 800, "&:hover": { bgcolor: "#00A84B" } }}
                      >
                        지금 사은품 사진 가져오기
                      </Button>
                    </>
                  ) : (
                    <>
                      <Typography variant="body2" fontWeight={800} color="text.primary" gutterBottom>
                        이 고객의 PlanHGA 분배DB 캠페인 사은품 목록을 찾지 못했습니다.
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                        최근 120일 이내 분배DB에 등록되지 않았거나 캠페인 사은품 정보가 없는 고객입니다.
                      </Typography>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => loadGifts({ refresh: true })}
                        sx={{ fontWeight: 800 }}
                      >
                        PlanHGA에서 다시 조회
                      </Button>
                    </>
                  )}
                </Box>
              ) : (
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: {
                      xs: "repeat(2, minmax(0, 1fr))",
                      sm: "repeat(3, minmax(0, 1fr))",
                      md: "repeat(4, minmax(0, 1fr))",
                    },
                    gap: 1.5,
                    maxHeight: 330,
                    overflowY: "auto",
                    pr: 0.5,
                  }}
                >
                  {visibleItems.map((asset) => {
                    const orderIdx = selectedIds.indexOf(asset.id);
                    const isSelected = orderIdx !== -1;
                    const isCampaignGift = matchedCampaignIds.has(asset.id);
                    const imgUrl = getPlanHgaGiftImageUrl(asset.id);
                    return (
                      <Box
                        key={asset.id}
                        role="button"
                        tabIndex={0}
                        aria-pressed={isSelected}
                        onClick={() => toggleAsset(asset.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            toggleAsset(asset.id);
                          }
                        }}
                        sx={{
                          position: "relative",
                          borderRadius: 2,
                          overflow: "hidden",
                          cursor: "pointer",
                          border: isSelected ? "2px solid #03C75A" : "1px solid #CBD5E1",
                          bgcolor: isSelected ? "#ECFDF5" : "#FFFFFF",
                          boxShadow: isSelected ? "0 4px 12px rgba(3, 199, 90, 0.22)" : "none",
                          transition: "border-color 0.14s, box-shadow 0.14s",
                          display: "flex",
                          flexDirection: "column",
                        }}
                      >
                        <Box sx={{ position: "relative", width: "100%", pt: "82%", bgcolor: "#F1F5F9" }}>
                          <Box
                            component="img"
                            src={imgUrl}
                            alt={asset.display_label || asset.filename}
                            loading="lazy"
                            sx={{
                              position: "absolute",
                              inset: 0,
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                            }}
                          />
                          {isCampaignGift && (
                            <Chip
                              size="small"
                              label="방송 사은품"
                              sx={{
                                position: "absolute",
                                top: 6,
                                left: 6,
                                height: 20,
                                fontSize: 10.5,
                                fontWeight: 900,
                                bgcolor: "#6B38FB",
                                color: "#FFFFFF",
                              }}
                            />
                          )}
                          {isSelected && (
                            <Box
                              sx={{
                                position: "absolute",
                                top: 6,
                                right: 6,
                                px: 0.75,
                                py: 0.25,
                                borderRadius: 999,
                                bgcolor: "#03C75A",
                                color: "#FFFFFF",
                                fontSize: 11,
                                fontWeight: 900,
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 0.35,
                              }}
                            >
                              <CheckCircleRoundedIcon sx={{ fontSize: 13 }} />
                              {orderIdx + 1}
                            </Box>
                          )}
                          <IconButton
                            size="small"
                            aria-label={`${asset.display_label || asset.filename} 크게 보기`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewAsset(asset);
                            }}
                            sx={{
                              position: "absolute",
                              bottom: 6,
                              right: 6,
                              bgcolor: "rgba(18, 19, 20, 0.68)",
                              color: "#FFFFFF",
                              "&:hover": { bgcolor: "rgba(18, 19, 20, 0.9)" },
                            }}
                          >
                            <ZoomInRoundedIcon fontSize="small" />
                          </IconButton>
                        </Box>
                        <Box sx={{ p: 1, minWidth: 0 }}>
                          <Typography
                            variant="caption"
                            fontWeight={800}
                            sx={{
                              display: "-webkit-box",
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: "vertical",
                              overflow: "hidden",
                              lineHeight: 1.3,
                              color: "#0F172A",
                            }}
                            title={asset.display_label || asset.filename}
                          >
                            {asset.display_label || asset.filename}
                          </Typography>
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              )}

              {!loading && allCatalogItems.length > campaignItems.length && (
                <Box sx={{ mt: 1.5, display: "flex", justifyContent: "flex-end" }}>
                  <Button
                    size="small"
                    color="inherit"
                    onClick={() => setShowAllCatalog((prev) => !prev)}
                    sx={{ fontWeight: 700, color: "#475569" }}
                  >
                    {showAllCatalog
                      ? "이 고객 방송 사은품만 보기"
                      : `전체 사은품 목록에서 직접 선택 (${allCatalogItems.length}장)`}
                  </Button>
                </Box>
              )}
            </Box>

            {/* Message Editor */}
            <Box
              sx={{
                p: 2,
                borderRadius: 2,
                bgcolor: "#FFFFFF",
                border: "1px solid #E2E8F0",
              }}
            >
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                flexWrap="wrap"
                gap={1}
                sx={{ mb: 1 }}
              >
                <Typography variant="subtitle2" fontWeight={900}>
                  2. 발송 문구 확인 · 수정
                </Typography>
                <Button
                  size="small"
                  startIcon={<RestartAltRoundedIcon fontSize="small" />}
                  onClick={() =>
                    setMessageText(giftData?.default_message || DEFAULT_PLANHGA_GIFT_MESSAGE)
                  }
                  sx={{ fontWeight: 700 }}
                >
                  기본 문구 복원
                </Button>
              </Stack>
              <TextField
                fullWidth
                multiline
                minRows={3}
                maxRows={6}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                error={overLimit}
                helperText={`${trimmedText.length.toLocaleString()} / ${MAX_TALK_COMPOSE_CHARS.toLocaleString()}자`}
                inputProps={{ "aria-label": "사은품 안내 문구" }}
              />
              {!customer.archived && (
                <FormControlLabel
                  sx={{ mt: 0.5 }}
                  control={
                    <Checkbox
                      size="small"
                      checked={logConsultation}
                      onChange={(e) => setLogConsultation(e.target.checked)}
                    />
                  }
                  label={
                    <Typography variant="caption" fontWeight={700} color="text.secondary">
                      전달 시 고객 상담 이력에도 함께 기록
                    </Typography>
                  }
                />
              )}
            </Box>
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2, bgcolor: "#FFFFFF", borderTop: "1px solid #E2E8F0", gap: 1 }}>
          <Button onClick={onClose} disabled={sending} sx={{ fontWeight: 800 }}>
            취소
          </Button>
          <BojogaeTalkButton
            disabled={sending || loading || selectedAssets.length === 0 || !trimmedText.trim() || overLimit}
            onClick={handleSend}
          >
            {sending
              ? "전달 중…"
              : isMobileShare
                ? `카톡으로 공유 (사진 ${selectedAssets.length}장)`
                : `보조개톡으로 자동 입력 (사진 ${selectedAssets.length}장)`}
          </BojogaeTalkButton>
        </DialogActions>
      </Dialog>

      {/* Lightbox Image Preview */}
      <Dialog
        open={Boolean(previewAsset)}
        onClose={() => setPreviewAsset(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", py: 1.5 }}>
          <Typography variant="subtitle2" fontWeight={900} noWrap>
            {previewAsset?.display_label || previewAsset?.filename}
          </Typography>
          <IconButton size="small" onClick={() => setPreviewAsset(null)} aria-label="미리보기 닫기">
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ textAlign: "center", bgcolor: "#0F172A", p: 2 }}>
          {previewAsset && (
            <Box
              component="img"
              src={getPlanHgaGiftImageUrl(previewAsset.id)}
              alt={previewAsset.display_label || previewAsset.filename}
              sx={{ maxWidth: "100%", maxHeight: "75vh", objectFit: "contain", borderRadius: 1 }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
