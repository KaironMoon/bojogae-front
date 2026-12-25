/* eslint-disable react/prop-types */
import { Fragment, useEffect, useMemo, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import ZoomInRoundedIcon from "@mui/icons-material/ZoomInRounded";
import ImageZoomDialog from "@/components/ImageZoomDialog";
import { isAndroidAppStoreUrl } from "@/constants/android-app";
import { isAndroidWebView } from "@/utils/android-webview";
import ProposalFeatureDemoVisual from "./ProposalFeatureDemoVisual";

const DEMO_HIGHLIGHTS = {
  "customer-ai-fill": "내고객 > 고객 추가 > AI 자동 채우기",
  "customer-docs-box": "보고서 만들기 > 연결할 고객 선택 > 고객 문서함",
  "auto-contract-apply": "보고서 리스트 > 청약 버튼 > 내 계약 자동 입력",
  "report-subtitle": "보고서 만들기 · 내 고객 > 문서(생성 문서)",
  "planh-workflow-overview": "PlanH 분배 DB → 내고객 → 상담 이력 PlanH 반영 → 휴대폰 연락처 → 제안서·계약 → 카톡 발송",
  "planh-step1-connect": "고객관리 > 내 고객 > [PlanHGA 연동] · 내 정보 > 정보수정·결제",
  "planh-step2-import": "고객관리 > 내 고객 > [PlanH 고객 불러오기]",
  "planh-step3-consultation-sync": "내고객 > 고객 이름 클릭(상세 슬라이드) > 상담 일지 추가 > PlanHGA 자동 반영",
  "planh-step3-google-contacts": "고객관리 > 내 고객 > [구글 연락처]",
  "planh-step4-proposal-contract": "보고서 만들기 > 연결할 고객 · 보고서 리스트 [청약] > 내 계약",
  "planh-step5-kakao-send": "카톡 상용구/서명 관리 · 보조개톡 앱",
  "planh-gift-talk-overview": "내 고객 > [사은품톡] → 방송 사은품 사진 자동 선택 → 문구 확인 → PC 보조개톡 사진·문구 자동 첨부",
  "planh-gift-talk-entry": "고객관리 > 내 고객 목록 · 고객 상세 슬라이드 · 전체 고객 상세 > [사은품톡]",
  "planh-gift-talk-select": "사은품톡 미리보기 > 1. 사은품 사진 선택 · [게시판 최신화] · [전체 사은품 목록에서 직접 선택]",
  "planh-gift-talk-handoff": "2. 발송 문구 확인 · 상담 이력 동시 기록 → [보조개톡으로 자동 입력] → 카톡 사진·문구 발송",
  "auto-recommend-overview": "보고서 만들기 > AI 자동 추천 모드 → 파일 업로드 → 무료 AI 분석 → 보고서·고객 자동 매칭 → 파일 자동 배치",
  "auto-recommend-upload": "보고서 만들기 상단 > [AI 자동 추천 모드] · 파일 첨부 → [AI로 딱 맞는 보고서 추천받기]",
  "auto-recommend-results": "AI 분석 결과 > 추천 보고서 카드(일치도·미리보기) · 문서 속 내 고객 자동 매칭",
  "auto-recommend-hydrate": "선택 완료 > 입력 칸 파일 자동 배치 · 연결할 고객 자동 선택 · [추천 목록 · 파일 변경]",
  "android-app-overview": "Google Play 설치 → 로그인·알림 허용 → 고객등록·OTP·보고서·팩스 완료 알림",
  "android-app-notifications": "내 정보 > 알림 설정에서 원하는 알림을 켜고 끌 수 있습니다",
  "google-calendar-overview": "좌측 메뉴 > 캘린더(달력) → Google 계정 연결 → 달력·내고객 [약속] 등록 ↔ 구글 캘린더 양방향 자동 동기화",
  "google-calendar-settings": "캘린더(달력) > 구글 연동 설정 · 미리보기 · 이력 · 동기화 방향/충돌 정책 · 내 고객 [약속] 연동",
};

const CATEGORY_META = {
  UPDATE: { label: "업데이트 노트", bgcolor: "#ECFDF5", color: "#006E43", border: "rgba(3, 199, 90, 0.28)" },
  FEATURE: { label: "새 기능", bgcolor: "#EFF6FF", color: "#1D4ED8", border: "rgba(37, 99, 235, 0.25)" },
  BUGFIX: { label: "버그 수정", bgcolor: "#FEF2F2", color: "#B91C1C", border: "rgba(220, 38, 38, 0.24)" },
  NOTICE: { label: "주요 공지", bgcolor: "#FEF3C7", color: "#92400E", border: "rgba(217, 119, 6, 0.28)" },
};

function formatDateLabel(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

function renderInlineMarkdown(text, onNavigate) {
  const parts = String(text || "").split(/(\[[^[\]]+\]\([^()\s]+\)|\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    const linkMatch = part.match(/^\[([^[\]]+)\]\(([^()\s]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      const linkSx = {
        display: "inline-flex",
        alignItems: "center",
        gap: 0.4,
        px: 0.85,
        py: 0.2,
        borderRadius: "8px",
        bgcolor: "#ECFDF5",
        color: "#006E43",
        border: "1px solid rgba(3, 199, 90, 0.32)",
        fontWeight: 850,
        textDecoration: "none",
        "&:hover": { bgcolor: "#D1FAE5" },
      };
      if (href.startsWith("/")) {
        return (
          <Box
            component={RouterLink}
            key={idx}
            to={href}
            onClick={() => onNavigate?.()}
            sx={linkSx}
          >
            {label}
          </Box>
        );
      }
      if (/^https?:\/\//i.test(href)) {
        return (
          <Box
            component="a"
            key={idx}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            sx={linkSx}
          >
            {label}
          </Box>
        );
      }
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <Box component="strong" key={idx} sx={{ fontWeight: 850, color: "#0F172A" }}>
          {part.slice(2, -2)}
        </Box>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <Box
          component="code"
          key={idx}
          sx={{
            px: 0.65,
            py: 0.15,
            mx: 0.15,
            borderRadius: "6px",
            bgcolor: "#F1F5F9",
            color: "#006E43",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: "0.88em",
            fontWeight: 700,
          }}
        >
          {part.slice(1, -1)}
        </Box>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";
const SAFE_BOARD_IMAGE_PATH = /^\/api\/v1\/board-images\/[a-f0-9]{32}$/;

function collectMarkdownImages(content) {
  const result = [];
  const lines = String(content || "").replace(/\r\n/g, "\n").split("\n");
  for (const rawLine of lines) {
    const imageMatch = rawLine.trim().match(/^!\[([^\]]*)\]\(([^()\s]+)\)$/);
    if (imageMatch && SAFE_BOARD_IMAGE_PATH.test(imageMatch[2])) {
      result.push({
        src: `${API_BASE_URL}${imageMatch[2]}`,
        alt: imageMatch[1] || "안내 이미지",
      });
    }
  }
  return result;
}

function BlogArticleBody({ content, onNavigate, onImageClick }) {
  const lines = String(content || "").replace(/\r\n/g, "\n").split("\n");
  let imageCounter = -1;
  return (
    <Stack spacing={1.25}>
      {lines.map((rawLine, index) => {
        const line = rawLine.trim();
        if (!line) return <Box key={index} sx={{ height: 4 }} />;
        const imageMatch = line.match(/^!\[([^\]]*)\]\(([^()\s]+)\)$/);
        if (imageMatch && SAFE_BOARD_IMAGE_PATH.test(imageMatch[2])) {
          imageCounter += 1;
          const imgIdx = imageCounter;
          return (
            <Box
              key={index}
              sx={{
                my: 1,
                display: "flex",
                justifyContent: "center",
              }}
            >
              <Box
                role="button"
                tabIndex={0}
                aria-label="이미지 크게 보기"
                onClick={() => onImageClick?.(imgIdx)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onImageClick?.(imgIdx);
                  }
                }}
                sx={{
                  position: "relative",
                  maxWidth: { xs: "100%", sm: 520 },
                  width: "100%",
                  cursor: "zoom-in",
                  borderRadius: "14px",
                  overflow: "hidden",
                }}
              >
                <Box
                  component="img"
                  src={`${API_BASE_URL}${imageMatch[2]}`}
                  alt={imageMatch[1] || "안내 이미지"}
                  loading="lazy"
                  sx={{
                    width: "100%",
                    height: "auto",
                    borderRadius: "14px",
                    border: "1px solid #E2E8F0",
                    boxShadow: "0 4px 16px rgba(15, 23, 42, 0.06)",
                    display: "block",
                  }}
                />
                <Box
                  component="span"
                  sx={{
                    position: "absolute",
                    right: 10,
                    bottom: 10,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 0.4,
                    px: 1,
                    py: 0.35,
                    borderRadius: 99,
                    bgcolor: "rgba(15, 23, 42, 0.72)",
                    color: "#FFFFFF",
                    fontSize: 11,
                    fontWeight: 800,
                    backdropFilter: "blur(4px)",
                  }}
                >
                  <ZoomInRoundedIcon sx={{ fontSize: 13 }} />
                  <span>확대</span>
                </Box>
              </Box>
            </Box>
          );
        }
        const demoMatch = line.match(/^\[demo:([a-z0-9-]+)(?:\|([^\]]+))?\]$/i);
        if (demoMatch) {
          const demoKey = demoMatch[1];
          const highlight = demoMatch[2] || DEMO_HIGHLIGHTS[demoKey];
          return (
            <Box key={index} sx={{ my: 0.75 }}>
              <ProposalFeatureDemoVisual demoKey={demoKey} highlight={highlight} onNavigate={onNavigate} />
            </Box>
          );
        }
        if (line.startsWith("### ")) {
          return (
            <Typography
              key={index}
              variant="subtitle1"
              sx={{ fontWeight: 850, color: "#0F172A", pt: 0.75 }}
            >
              {renderInlineMarkdown(line.slice(4), onNavigate)}
            </Typography>
          );
        }
        if (line.startsWith("## ") || line.startsWith("# ")) {
          const text = line.replace(/^#{1,2}\s+/, "");
          return (
            <Typography
              key={index}
              variant="h6"
              sx={{
                fontWeight: 900,
                fontSize: { xs: 16, sm: 17.5 },
                color: "#0F172A",
                pt: index === 0 ? 0 : 1,
                borderLeft: "4px solid #03C75A",
                pl: 1.25,
                lineHeight: 1.4,
              }}
            >
              {renderInlineMarkdown(text, onNavigate)}
            </Typography>
          );
        }
        if (line.startsWith("- ") || line.startsWith("• ")) {
          return (
            <Stack key={index} direction="row" spacing={1} alignItems="flex-start" sx={{ pl: 0.75 }}>
              <Box
                component="span"
                sx={{
                  mt: "8px",
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  bgcolor: "#03C75A",
                  flexShrink: 0,
                }}
              />
              <Typography variant="body2" sx={{ color: "#334155", lineHeight: 1.75, wordBreak: "keep-all" }}>
                {renderInlineMarkdown(line.slice(2), onNavigate)}
              </Typography>
            </Stack>
          );
        }
        return (
          <Typography key={index} variant="body2" sx={{ color: "#334155", lineHeight: 1.8, wordBreak: "keep-all" }}>
            {renderInlineMarkdown(line, onNavigate)}
          </Typography>
        );
      })}
    </Stack>
  );
}

export default function ProposalPopupNoticeDialog({
  open,
  notices = [],
  previewMode = false,
  onClose,
  onHideToday,
}) {
  const [selectedId, setSelectedId] = useState(notices[0]?.id ?? null);
  const [zoomIndex, setZoomIndex] = useState(null);

  useEffect(() => {
    if (!open || !notices.length) return;
    setSelectedId((prev) => (notices.some((n) => n.id === prev) ? prev : notices[0].id));
    setZoomIndex(null);
  }, [open, notices]);

  const active = notices.find((item) => item.id === selectedId) || notices[0] || null;
  const noticeImages = useMemo(
    () => (active ? collectMarkdownImages(active.content) : []),
    [active],
  );

  if (!open || !notices.length || !active) return null;

  const meta = CATEGORY_META[active.category] || CATEGORY_META.UPDATE;
  const dateLabel = formatDateLabel(active.starts_at || active.created_at);
  const detailUrl = typeof active.detail_url === "string" ? active.detail_url.trim() : "";
  const isAndroidLink = isAndroidAppStoreUrl(detailUrl);
  const resolvedDetailUrl = isAndroidLink && isAndroidWebView ? "/profile" : detailUrl;
  const detailLabel = isAndroidLink
    ? (isAndroidWebView ? "앱 알림 설정하기" : "Android 앱 다운로드")
    : "자세히 보기";
  const isInternalDetail = resolvedDetailUrl.startsWith("/") && !resolvedDetailUrl.startsWith("//");
  const isExternalDetail = /^https?:\/\//i.test(resolvedDetailUrl);
  const hasDetailLink = isInternalDetail || isExternalDetail;

  return (
    <>
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="md"
      aria-labelledby="proposal-popup-notice-title"
      PaperProps={{
        sx: {
          m: { xs: 1.5, sm: 4 },
          width: { xs: "calc(100% - 24px)", sm: "100%" },
          maxHeight: { xs: "calc(100dvh - 24px)", sm: "calc(100% - 64px)" },
          borderRadius: { xs: "18px", sm: "22px" },
          overflow: "hidden",
          border: "1px solid rgba(15, 23, 42, 0.08)",
        },
      }}
    >
      <DialogTitle
        sx={{
          bgcolor: "#FFFFFF",
          px: { xs: 2, sm: 3.5 },
          pt: { xs: 2, sm: 2.75 },
          pb: { xs: 1.5, sm: 2 },
          borderBottom: "1px solid #EEF2F6",
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 1.5,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
            <Chip
              size="small"
              icon={<ArticleOutlinedIcon sx={{ fontSize: "14px !important", color: `${meta.color} !important` }} />}
              label={meta.label}
              sx={{
                height: 24,
                bgcolor: meta.bgcolor,
                color: meta.color,
                border: `1px solid ${meta.border}`,
                fontWeight: 850,
                fontSize: 11.5,
              }}
            />
            {active.target_audience === "HYUNDAI_HOMESHOPPING" && (
              <Chip
                size="small"
                label="현대홈쇼핑 전용"
                sx={{
                  height: 24,
                  bgcolor: "#EEF2FF",
                  color: "#3730A3",
                  border: "1px solid rgba(79, 70, 229, 0.28)",
                  fontWeight: 850,
                  fontSize: 11.5,
                }}
              />
            )}
            {dateLabel && (
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                {dateLabel}
              </Typography>
            )}
            {previewMode && (
              <Chip size="small" label="관리자 미리보기" color="warning" variant="outlined" sx={{ height: 22, fontSize: 11, fontWeight: 800 }} />
            )}
          </Stack>
          <Typography
            id="proposal-popup-notice-title"
            variant="h5"
            sx={{
              fontWeight: 900,
              fontSize: { xs: 18, sm: 23 },
              color: "#0F172A",
              lineHeight: 1.35,
              letterSpacing: "-0.02em",
              wordBreak: "keep-all",
            }}
          >
            {active.title}
          </Typography>
        </Box>
        <IconButton aria-label="공지 닫기" onClick={onClose} size="small" sx={{ flexShrink: 0, mt: -0.5 }}>
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ bgcolor: "#F8FAFC", px: { xs: 1.5, sm: 3.5 }, py: { xs: 1.75, sm: 2.75 } }}>
        {notices.length > 1 && (
          <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mb: 2 }}>
            {notices.map((entry, idx) => {
              const selected = entry.id === active.id;
              return (
                <Chip
                  key={entry.id}
                  clickable
                  size="small"
                  label={`${idx + 1}. ${entry.title}`}
                  onClick={() => setSelectedId(entry.id)}
                  sx={{
                    maxWidth: 260,
                    fontWeight: 800,
                    bgcolor: selected ? "#121314" : "#fff",
                    color: selected ? "#fff" : "text.primary",
                    border: "1px solid",
                    borderColor: selected ? "#121314" : "divider",
                    "&:hover": { bgcolor: selected ? "#27272A" : "#F1F5F9" },
                  }}
                />
              );
            })}
          </Stack>
        )}

        <Paper
          variant="outlined"
          sx={{
            p: { xs: 1.75, sm: 3 },
            borderRadius: "18px",
            bgcolor: "#FFFFFF",
            borderColor: "rgba(15, 23, 42, 0.08)",
            boxShadow: "0 2px 10px rgba(15, 23, 42, 0.03)",
          }}
        >
          {active.summary && (
            <>
              <Paper
                variant="outlined"
                sx={{
                  px: 2,
                  py: 1.5,
                  mb: 2.25,
                  borderRadius: "12px",
                  bgcolor: "#F0FDF4",
                  borderColor: "rgba(3, 199, 90, 0.28)",
                }}
              >
                <Typography variant="body2" sx={{ color: "#065F46", fontWeight: 750, lineHeight: 1.65 }}>
                  {active.summary}
                </Typography>
              </Paper>
              <Divider sx={{ mb: 2.25 }} />
            </>
          )}

          <BlogArticleBody content={active.content} onNavigate={onClose} onImageClick={(idx) => setZoomIndex(idx)} />
        </Paper>
      </DialogContent>

      <DialogActions
        sx={{
          px: { xs: 2, sm: 3.5 },
          py: { xs: 1.5, sm: 1.75 },
          bgcolor: "#FFFFFF",
          borderTop: "1px solid #EEF2F6",
          display: "flex",
          flexDirection: { xs: "column-reverse", sm: "row" },
          alignItems: { xs: "stretch", sm: "center" },
          justifyContent: "space-between",
          gap: 1,
          flexWrap: "wrap",
        }}
      >
        {!previewMode ? (
          <Button
            size="small"
            color="inherit"
            startIcon={<VisibilityOffOutlinedIcon fontSize="small" />}
            onClick={() => onHideToday?.(notices.map((n) => n.id))}
            sx={{
              color: "text.secondary",
              fontWeight: 750,
              borderRadius: "10px",
              width: { xs: "100%", sm: "auto" },
              justifyContent: "center",
            }}
          >
            오늘 더 이상 보지 않기
          </Button>
        ) : (
          <Typography variant="caption" color="text.secondary" fontWeight={700}>
            실제 사용자 화면에서는 좌측 하단에 &lsquo;오늘 더 이상 보지 않기&rsquo; 버튼이 표시됩니다.
          </Typography>
        )}
        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
          flexWrap="wrap"
          justifyContent="flex-end"
          sx={{ width: { xs: "100%", sm: "auto" } }}
        >
          {hasDetailLink && (
            <Button
              variant="contained"
              endIcon={<ArrowForwardRoundedIcon />}
              component={isInternalDetail ? RouterLink : "a"}
              to={isInternalDetail ? resolvedDetailUrl : undefined}
              href={!isInternalDetail ? resolvedDetailUrl : undefined}
              target={!isInternalDetail ? "_blank" : undefined}
              rel={!isInternalDetail ? "noopener noreferrer" : undefined}
              onClick={onClose}
              sx={{
                borderRadius: "10px",
                fontWeight: 850,
                px: 2.5,
                flex: { xs: "1 1 0", sm: "0 0 auto" },
                bgcolor: "#03C75A",
                "&:hover": { bgcolor: "#00A84B" },
              }}
            >
              {detailLabel}
            </Button>
          )}
          <Button
            variant={hasDetailLink ? "outlined" : "contained"}
            onClick={onClose}
            autoFocus={!hasDetailLink}
            sx={hasDetailLink ? {
              borderRadius: "10px",
              fontWeight: 800,
              px: 2.25,
              flex: { xs: "0 0 auto", sm: "0 0 auto" },
            } : {
              borderRadius: "10px",
              fontWeight: 850,
              px: 3,
              width: { xs: "100%", sm: "auto" },
              bgcolor: "#03C75A",
              "&:hover": { bgcolor: "#00A84B" },
            }}
          >
            닫기
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
    <ImageZoomDialog
      open={zoomIndex !== null}
      images={noticeImages}
      initialIndex={zoomIndex ?? 0}
      onClose={() => setZoomIndex(null)}
    />
    </>
  );
}
