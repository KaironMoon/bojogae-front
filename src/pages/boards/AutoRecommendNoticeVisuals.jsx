/* eslint-disable react/prop-types */
import { Box, Chip, Paper, Stack, Typography } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import CloudUploadRoundedIcon from "@mui/icons-material/CloudUploadRounded";
import ContentCutRoundedIcon from "@mui/icons-material/ContentCutRounded";
import DescriptionRoundedIcon from "@mui/icons-material/DescriptionRounded";
import FolderOpenRoundedIcon from "@mui/icons-material/FolderOpenRounded";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import SummarizeOutlinedIcon from "@mui/icons-material/SummarizeOutlined";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import KkomakIcon from "@/pages/components/KkomakIcon";

const REDUCED_MOTION_SX = {
  "@media (prefers-reduced-motion: reduce)": {
    animation: "none !important",
    opacity: 1,
    transform: "none",
  },
};

const AUTO_RECOMMEND_DEMO_HIGHLIGHTS = {
  "auto-recommend-overview": "보고서 만들기 > AI 자동 추천 모드 → 파일 업로드 → 무료 AI 분석 → 보고서·고객 자동 매칭 → 파일 자동 배치",
  "auto-recommend-upload": "보고서 만들기 상단 > [AI 자동 추천 모드] · 파일 첨부 → [AI로 딱 맞는 보고서 추천받기]",
  "auto-recommend-results": "AI 분석 결과 > 추천 보고서 카드(일치도·미리보기) · 문서 속 내 고객 자동 매칭",
  "auto-recommend-hydrate": "선택 완료 > 입력 칸 파일 자동 배치 · 연결할 고객 자동 선택 · [추천 목록 · 파일 변경]",
};

function StepNumber({ num, color = "#03C75A" }) {
  return (
    <Box
      component="span"
      sx={{
        width: 20,
        height: 20,
        borderRadius: "50%",
        bgcolor: color,
        color: "#FFFFFF",
        fontSize: 11,
        fontWeight: 900,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {num}
    </Box>
  );
}

function CutoutFrame({ location, tag = "화면 예시", accent = "#03C75A", children }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        borderRadius: "14px",
        border: "1.5px dashed #94A3B8",
        bgcolor: "#FFFFFF",
        overflow: "hidden",
        minWidth: 0,
      }}
    >
      <Box
        sx={{
          px: { xs: 1.25, sm: 1.5 },
          py: 0.75,
          bgcolor: "#F8FAFC",
          borderBottom: "1px dashed #CBD5E1",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 0.75,
        }}
      >
        <Stack direction="row" alignItems="center" spacing={0.6} sx={{ minWidth: 0 }}>
          <ContentCutRoundedIcon sx={{ fontSize: 13.5, color: accent, flexShrink: 0 }} />
          <Typography
            variant="caption"
            sx={{ fontWeight: 850, color: "#0F172A", fontSize: 11, wordBreak: "keep-all" }}
          >
            {tag}
          </Typography>
        </Stack>
        {location && (
          <Chip
            size="small"
            label={location}
            sx={{
              height: 20,
              maxWidth: "100%",
              bgcolor: "#ECFDF5",
              color: "#006E43",
              border: "1px solid rgba(3, 199, 90, 0.28)",
              fontWeight: 800,
              fontSize: 10.5,
              "& .MuiChip-label": { px: 0.85, overflow: "hidden", textOverflow: "ellipsis" },
            }}
          />
        )}
      </Box>
      <Box sx={{ p: { xs: 1.25, sm: 1.5 }, minWidth: 0 }}>{children}</Box>
    </Paper>
  );
}

function AutoRecommendOverviewDiagram() {
  const steps = [
    {
      num: "1",
      title: "파일 먼저 올리기",
      desc: "제안서·보장분석표·증권 등 1~10개 첨부",
      where: "AI 자동 추천 모드",
      color: "#006E43",
      bg: "#ECFDF5",
      border: "rgba(3, 199, 90, 0.34)",
    },
    {
      num: "2",
      title: "AI 무료 자동 분석",
      desc: "문서 종류와 고객명을 빠르게 파악",
      where: "추천 분석 무료",
      color: "#2563EB",
      bg: "#EFF6FF",
      border: "rgba(37, 99, 235, 0.28)",
    },
    {
      num: "3",
      title: "보고서·고객 자동 추천",
      desc: "일치도 비교 & 내 고객 자동 매칭",
      where: "추천 카드 · 미리보기",
      color: "#6B38FB",
      bg: "#F5F3FF",
      border: "rgba(107, 56, 251, 0.28)",
    },
    {
      num: "4",
      title: "파일 자동 배치 · 생성",
      desc: "입력 칸·고객·제목 세팅 후 바로 생성",
      where: "이 보고서로 만들기",
      color: "#B45309",
      bg: "#FEFCE8",
      border: "rgba(234, 179, 8, 0.45)",
    },
  ];

  return (
    <CutoutFrame location="보고서 만들기 > AI 자동 추천 모드" tag="AI 자동 추천 모드 전체 흐름 & 시뮬레이션">
      <Stack spacing={1.2}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" },
            gap: 0.9,
          }}
        >
          {steps.map((step) => (
            <Paper
              key={step.num}
              variant="outlined"
              sx={{
                p: 1.05,
                borderRadius: "11px",
                bgcolor: step.bg,
                borderColor: step.border,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 0.5,
                minWidth: 0,
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Stack direction="row" alignItems="center" spacing={0.55} sx={{ mb: 0.4 }}>
                  <StepNumber num={step.num} color={step.color} />
                  <Typography
                    variant="caption"
                    sx={{ fontWeight: 900, color: "#0F172A", fontSize: 12, wordBreak: "keep-all" }}
                  >
                    {step.title}
                  </Typography>
                </Stack>
                <Typography
                  variant="caption"
                  sx={{ display: "block", color: "#334155", fontWeight: 700, fontSize: 11, lineHeight: 1.45, wordBreak: "keep-all" }}
                >
                  {step.desc}
                </Typography>
              </Box>
              <Box
                sx={{
                  px: 0.7,
                  py: 0.3,
                  borderRadius: "6px",
                  bgcolor: "rgba(255,255,255,0.88)",
                  border: "1px solid rgba(15, 23, 42, 0.08)",
                  fontSize: 10,
                  fontWeight: 800,
                  color: step.color,
                  wordBreak: "keep-all",
                }}
              >
                {step.where}
              </Box>
            </Paper>
          ))}
        </Box>

        {/* Animated Live Simulation Strip */}
        <Box
          sx={{
            p: { xs: 1, sm: 1.15 },
            borderRadius: "12px",
            bgcolor: "#F8FAFC",
            border: "1px solid #CBD5E1",
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "1.05fr auto 1.15fr" },
            gap: 1,
            alignItems: "center",
            "@keyframes arUploadPulse": {
              "0%, 100%": { borderColor: "#CBD5E1", boxShadow: "none" },
              "15%, 42%": { borderColor: "#03C75A", boxShadow: "0 0 0 3px rgba(3, 199, 90, 0.14)" },
            },
            "@keyframes arSparklePulse": {
              "0%, 18%": { opacity: 0.55, transform: "scale(0.96)" },
              "36%, 68%": { opacity: 1, transform: "scale(1.05)" },
              "86%, 100%": { opacity: 0.55, transform: "scale(0.96)" },
            },
            "@keyframes arResultReveal": {
              "0%, 30%": { opacity: 0.42, transform: "translateY(4px)" },
              "48%, 92%": { opacity: 1, transform: "translateY(0)" },
              "100%": { opacity: 0.42, transform: "translateY(4px)" },
            },
          }}
        >
          <Paper
            variant="outlined"
            sx={{
              p: 1,
              borderRadius: "11px",
              bgcolor: "#FFFFFF",
              minWidth: 0,
              animation: "arUploadPulse 4.8s ease-in-out infinite",
              ...REDUCED_MOTION_SX,
            }}
          >
            <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={0.5} sx={{ mb: 0.65 }}>
              <Stack direction="row" alignItems="center" spacing={0.5} sx={{ minWidth: 0 }}>
                <InsertDriveFileOutlinedIcon sx={{ fontSize: 14, color: "#006E43", flexShrink: 0 }} />
                <Typography variant="caption" fontWeight={900} color="#0F172A" sx={{ wordBreak: "keep-all" }}>
                  첨부한 파일 2개
                </Typography>
              </Stack>
              <Chip
                size="small"
                label="추천 분석 무료"
                sx={{ height: 18, fontSize: 9.5, fontWeight: 900, bgcolor: "#ECFDF5", color: "#006E43", border: "1px solid #A7F3D0" }}
              />
            </Stack>
            <Stack spacing={0.5}>
              {[
                { badge: "PDF", name: "홍길동_보장분석표.pdf" },
                { badge: "PDF", name: "삼성화재_가입제안서.pdf" },
              ].map((file) => (
                <Box
                  key={file.name}
                  sx={{
                    px: 0.85,
                    py: 0.5,
                    borderRadius: "8px",
                    bgcolor: "#F1F5F9",
                    display: "flex",
                    alignItems: "center",
                    gap: 0.6,
                    minWidth: 0,
                  }}
                >
                  <Chip
                    size="small"
                    label={file.badge}
                    sx={{ height: 17, fontSize: 9.5, fontWeight: 900, bgcolor: "#FFFFFF", border: "1px solid #CBD5E1", flexShrink: 0 }}
                  />
                  <Typography
                    variant="caption"
                    sx={{ fontSize: 10.5, fontWeight: 750, color: "#1E293B", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                  >
                    {file.name}
                  </Typography>
                </Box>
              ))}
            </Stack>
          </Paper>

          <Stack
            alignItems="center"
            spacing={0.4}
            sx={{
              justifySelf: "center",
              animation: "arSparklePulse 4.8s ease-in-out infinite",
              ...REDUCED_MOTION_SX,
            }}
          >
            <Box
              sx={{
                px: 1,
                py: 0.45,
                borderRadius: 99,
                bgcolor: "#F5F3FF",
                color: "#5B21B6",
                border: "1px solid rgba(107, 56, 251, 0.28)",
                display: "inline-flex",
                alignItems: "center",
                gap: 0.35,
                fontSize: 10.5,
                fontWeight: 900,
                whiteSpace: "nowrap",
              }}
            >
              <AutoAwesomeRoundedIcon sx={{ fontSize: 13 }} />
              AI 분석 · 약 2초
            </Box>
            <ArrowForwardRoundedIcon
              sx={{ fontSize: 18, color: "#03C75A", transform: { xs: "rotate(90deg)", sm: "none" } }}
            />
          </Stack>

          <Paper
            variant="outlined"
            sx={{
              p: 1,
              borderRadius: "11px",
              bgcolor: "#ECFDF5",
              borderWidth: 1.5,
              borderColor: "#10B981",
              minWidth: 0,
              animation: "arResultReveal 4.8s ease-in-out infinite",
              ...REDUCED_MOTION_SX,
            }}
          >
            <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.45} sx={{ mb: 0.55 }}>
              <Chip size="small" label="딱 맞아요" color="success" sx={{ height: 19, fontSize: 10, fontWeight: 900 }} />
              <Chip size="small" label="일치도 96%" variant="outlined" sx={{ height: 19, fontSize: 10, fontWeight: 800, bgcolor: "#FFFFFF" }} />
              <Chip
                size="small"
                icon={<KkomakIcon size={12} />}
                label="생성 시 차감"
                variant="outlined"
                color="warning"
                sx={{ height: 19, fontSize: 9.5, fontWeight: 800, bgcolor: "#FFFFFF" }}
              />
            </Stack>
            <Typography variant="caption" sx={{ display: "block", fontSize: 12.5, fontWeight: 900, color: "#064E3B", mb: 0.55, wordBreak: "keep-all" }}>
              리모델링 종합 비교 보고서
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={0.45} sx={{ mb: 0.55 }}>
              <Chip
                size="small"
                icon={<PersonOutlineRoundedIcon sx={{ fontSize: "13px !important", color: "#006E43 !important" }} />}
                label="홍길동 (78 서울) · 자동 매칭됨"
                sx={{
                  height: 20,
                  maxWidth: "100%",
                  fontSize: 10,
                  fontWeight: 850,
                  bgcolor: "#DCFCE7",
                  color: "#064E3B",
                  border: "1px solid rgba(3, 199, 90, 0.35)",
                  "& .MuiChip-label": { overflow: "hidden", textOverflow: "ellipsis" },
                }}
              />
            </Stack>
            <Box
              sx={{
                px: 0.75,
                py: 0.4,
                borderRadius: "7px",
                bgcolor: "#FFFFFF",
                border: "1px solid rgba(16, 185, 129, 0.35)",
                display: "flex",
                alignItems: "center",
                gap: 0.4,
                minWidth: 0,
              }}
            >
              <CheckCircleOutlineRoundedIcon sx={{ fontSize: 13, color: "#006E43", flexShrink: 0 }} />
              <Typography variant="caption" sx={{ fontSize: 10, fontWeight: 750, color: "#334155", wordBreak: "keep-all" }}>
                기존 보장분석표 · 신규 제안서 자동 배치
              </Typography>
            </Box>
          </Paper>
        </Box>
      </Stack>
    </CutoutFrame>
  );
}

function AutoRecommendUploadCutout() {
  return (
    <CutoutFrame location="보고서 만들기 상단 > AI 자동 추천 모드" tag="1단계 · 모드 전환 & 파일 먼저 올리기 화면">
      <Stack
        spacing={1.05}
        sx={{
          "@keyframes arCtaGlow": {
            "0%, 100%": { boxShadow: "0 2px 8px rgba(3, 199, 90, 0.22)" },
            "40%, 70%": { boxShadow: "0 0 0 4px rgba(3, 199, 90, 0.22)" },
          },
        }}
      >
        {/* Mode Switcher Replica */}
        <Paper
          variant="outlined"
          sx={{
            p: 0.7,
            borderRadius: "12px",
            bgcolor: "#FFFFFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 0.75,
          }}
        >
          <Stack direction="row" spacing={0.6} flexWrap="wrap" alignItems="center">
            <Box
              sx={{
                px: 1.25,
                py: 0.55,
                borderRadius: "9px",
                bgcolor: "#03C75A",
                color: "#FFFFFF",
                fontSize: 11.5,
                fontWeight: 900,
                display: "inline-flex",
                alignItems: "center",
                gap: 0.45,
                whiteSpace: "nowrap",
              }}
            >
              <AutoAwesomeRoundedIcon sx={{ fontSize: 14 }} />
              AI 자동 추천 모드
            </Box>
            <Box
              sx={{
                px: 1.1,
                py: 0.55,
                borderRadius: "9px",
                bgcolor: "#F8FAFC",
                border: "1px solid #E2E8F0",
                color: "#64748B",
                fontSize: 11,
                fontWeight: 700,
                display: "inline-flex",
                alignItems: "center",
                gap: 0.4,
                whiteSpace: "nowrap",
              }}
            >
              <TuneRoundedIcon sx={{ fontSize: 13 }} />
              기존 수동 선택 모드
            </Box>
          </Stack>
          <Typography variant="caption" sx={{ color: "#64748B", fontWeight: 700, fontSize: 10.5, wordBreak: "keep-all" }}>
            파일만 올리면 AI가 어울리는 보고서와 입력 화면을 자동으로 준비해요
          </Typography>
        </Paper>

        {/* STEP 1 Card Replica */}
        <Paper variant="outlined" sx={{ p: { xs: 1.1, sm: 1.35 }, borderRadius: "13px", bgcolor: "#FFFFFF", borderColor: "#CBD5E1" }}>
          <Stack direction="row" spacing={0.65} alignItems="center" flexWrap="wrap" sx={{ mb: 0.45 }}>
            <Chip
              label="STEP 1"
              size="small"
              sx={{ bgcolor: "#D1FAE5", color: "#00452B", fontWeight: 900, height: 20, fontSize: 10 }}
            />
            <Typography variant="caption" fontWeight={900} sx={{ fontSize: 12.5, color: "#0F172A", wordBreak: "keep-all" }}>
              분석할 파일만 먼저 올려주세요
            </Typography>
          </Stack>
          <Typography variant="caption" sx={{ display: "block", color: "#475569", fontSize: 10.8, lineHeight: 1.45, mb: 0.9, wordBreak: "keep-all" }}>
            제안서·보장분석표·보험증권·진료기록 등을 1개 이상 올리면 AI가 내용을 빠르게 살펴보고 딱 맞는 보고서를 준비해 드립니다. (추천 분석 무료)
          </Typography>

          {/* Dropzone Replica */}
          <Box
            sx={{
              p: { xs: 1.25, sm: 1.5 },
              borderRadius: "12px",
              border: "2px dashed #03C75A",
              bgcolor: "rgba(22, 163, 74, 0.05)",
              textAlign: "center",
              mb: 0.85,
            }}
          >
            <CloudUploadRoundedIcon sx={{ fontSize: 28, color: "#006E43", mb: 0.25 }} />
            <Typography variant="caption" sx={{ display: "block", fontWeight: 900, fontSize: 12, color: "#0F172A", wordBreak: "keep-all" }}>
              2개 파일이 준비되었어요 (추가 클릭 또는 드래그)
            </Typography>
            <Stack direction="row" justifyContent="center" flexWrap="wrap" gap={0.45} sx={{ my: 0.6 }}>
              {["PDF", "이미지", "HTML", "엑셀"].map((fmt) => (
                <Chip
                  key={fmt}
                  size="small"
                  label={fmt}
                  sx={{ height: 18, fontSize: 9.5, fontWeight: 850, bgcolor: "#FFFFFF", border: "1px solid #CBD5E1" }}
                />
              ))}
            </Stack>
            <Typography variant="caption" sx={{ display: "block", color: "#64748B", fontSize: 10, wordBreak: "keep-all" }}>
              최대 10개 · 파일당 100MB · 암호 걸린 PDF 바로 입력 지원
            </Typography>
          </Box>

          {/* Sample Uploaded Files */}
          <Stack spacing={0.5} sx={{ mb: 0.9 }}>
            {[
              { name: "홍길동_보장분석표.pdf", size: "1.4 MB" },
              { name: "삼성화재_가입제안서.pdf", size: "820 KB" },
            ].map((file) => (
              <Box
                key={file.name}
                sx={{
                  px: 0.95,
                  py: 0.55,
                  borderRadius: "8px",
                  bgcolor: "#F1F5F9",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 0.75,
                  minWidth: 0,
                }}
              >
                <Stack direction="row" alignItems="center" spacing={0.6} sx={{ minWidth: 0 }}>
                  <Chip size="small" label="PDF" sx={{ height: 17, fontSize: 9.5, fontWeight: 900, bgcolor: "#FFFFFF", flexShrink: 0 }} />
                  <Typography variant="caption" sx={{ fontSize: 11, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {file.name}
                  </Typography>
                </Stack>
                <Typography variant="caption" sx={{ fontSize: 10, color: "#64748B", flexShrink: 0 }}>
                  {file.size}
                </Typography>
              </Box>
            ))}
          </Stack>

          {/* Action Buttons Replica */}
          <Stack direction={{ xs: "column", sm: "row" }} spacing={0.75}>
            <Box
              sx={{
                flex: 1,
                minHeight: 38,
                px: 1.5,
                py: 0.75,
                borderRadius: "10px",
                bgcolor: "#03C75A",
                color: "#FFFFFF",
                fontSize: 12,
                fontWeight: 900,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexWrap: "wrap",
                gap: 0.5,
                animation: "arCtaGlow 4s ease-in-out infinite",
                ...REDUCED_MOTION_SX,
              }}
            >
              <AutoAwesomeRoundedIcon sx={{ fontSize: 15 }} />
              <span>AI로 딱 맞는 보고서 추천받기</span>
              <Box
                component="span"
                sx={{
                  px: 0.55,
                  py: 0.1,
                  borderRadius: "5px",
                  bgcolor: "#006E43",
                  color: "#ECFDF5",
                  fontSize: 9.5,
                  fontWeight: 900,
                }}
              >
                추천 분석 무료
              </Box>
            </Box>
            <Box
              sx={{
                minHeight: 38,
                px: 1.5,
                py: 0.75,
                borderRadius: "10px",
                border: "1px solid #CBD5E1",
                bgcolor: "#FFFFFF",
                color: "#334155",
                fontSize: 11.5,
                fontWeight: 800,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 0.4,
                whiteSpace: "nowrap",
              }}
            >
              <TuneRoundedIcon sx={{ fontSize: 14 }} />
              직접 선택
            </Box>
          </Stack>
        </Paper>
      </Stack>
    </CutoutFrame>
  );
}

function AutoRecommendResultsCutout() {
  return (
    <CutoutFrame location="분석 결과 > 추천 카드 · 고객 자동 매칭" tag="2단계 · AI 추천 보고서 & 내 고객 자동 매칭 화면" accent="#2563EB">
      <Stack spacing={1}>
        {/* Result Summary Header */}
        <Paper variant="outlined" sx={{ p: 1, borderRadius: "11px", bgcolor: "#F8FAFC", borderColor: "#CBD5E1" }}>
          <Stack direction="row" spacing={0.6} alignItems="center" flexWrap="wrap" sx={{ mb: 0.55 }}>
            <AutoAwesomeRoundedIcon sx={{ color: "#006E43", fontSize: 17 }} />
            <Typography variant="caption" fontWeight={900} sx={{ fontSize: 12, color: "#0F172A", wordBreak: "keep-all" }}>
              어울리는 보고서 2건을 추천해요
            </Typography>
            <Chip size="small" label="분석 2.4초" variant="outlined" sx={{ height: 19, fontSize: 10, fontWeight: 750, bgcolor: "#FFFFFF" }} />
          </Stack>
          <Stack direction="row" flexWrap="wrap" gap={0.45}>
            {["#가입제안서", "#기존보장분석표", "#리모델링 비교"].map((tag) => (
              <Chip
                key={tag}
                size="small"
                label={tag}
                sx={{ height: 19, fontSize: 10, fontWeight: 800, bgcolor: "#ECFDF5", color: "#006E43", border: "1px solid #A7F3D0" }}
              />
            ))}
          </Stack>
        </Paper>

        {/* CRM Auto-Match Box */}
        <Paper
          variant="outlined"
          sx={{
            p: 1,
            borderRadius: "11px",
            bgcolor: "#F0FDF4",
            borderColor: "rgba(3, 199, 90, 0.38)",
          }}
        >
          <Stack direction="row" spacing={0.55} alignItems="center" flexWrap="wrap" sx={{ mb: 0.65 }}>
            <PersonOutlineRoundedIcon sx={{ fontSize: 16, color: "#006E43" }} />
            <Typography variant="caption" fontWeight={900} sx={{ fontSize: 11.5, color: "#064E3B", wordBreak: "keep-all" }}>
              문서 속 내 고객 자동 매칭
            </Typography>
            <Typography variant="caption" sx={{ fontSize: 10, color: "#047857", fontWeight: 700, wordBreak: "keep-all" }}>
              동명이인·복수 후보가 있으면 직접 선택 가능
            </Typography>
          </Stack>
          <Box
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 0.65,
              px: 1,
              py: 0.6,
              borderRadius: "10px",
              bgcolor: "#DCFCE7",
              border: "2px solid #03C75A",
              color: "#064E3B",
              maxWidth: "100%",
              minWidth: 0,
            }}
          >
            <CheckCircleOutlineRoundedIcon sx={{ fontSize: 15, color: "#006E43", flexShrink: 0 }} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="caption" sx={{ display: "block", fontWeight: 900, fontSize: 11.5, lineHeight: 1.25, wordBreak: "keep-all" }}>
                홍길동 (홍길동 78 서울) · 연결 예정
              </Typography>
              <Typography variant="caption" sx={{ display: "block", fontSize: 10, color: "#065F46", fontWeight: 700, wordBreak: "keep-all" }}>
                1978-05-12 · 이름·생년월일 일치
              </Typography>
            </Box>
          </Box>
        </Paper>

        {/* 2-column Recommendation Cards */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" },
            gap: 0.9,
          }}
        >
          {/* Card 1: Primary */}
          <Paper
            variant="outlined"
            sx={{
              p: 1.15,
              borderRadius: "13px",
              borderWidth: 2,
              borderColor: "#10B981",
              bgcolor: "#ECFDF5",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 0.8,
              minWidth: 0,
            }}
          >
            <Stack spacing={0.65}>
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={0.5} flexWrap="wrap">
                <Stack direction="row" flexWrap="wrap" gap={0.45}>
                  <Chip size="small" label="딱 맞아요" color="success" sx={{ height: 19, fontSize: 10, fontWeight: 900 }} />
                  <Chip size="small" label="일치도 96%" variant="outlined" sx={{ height: 19, fontSize: 10, fontWeight: 800, bgcolor: "#FFFFFF" }} />
                </Stack>
                <Stack direction="row" spacing={0.4} flexWrap="wrap">
                  <Chip
                    size="small"
                    icon={<VisibilityOutlinedIcon sx={{ fontSize: "12px !important" }} />}
                    label="결과 미리보기"
                    variant="outlined"
                    sx={{ height: 19, fontSize: 9.5, fontWeight: 750, bgcolor: "#FFFFFF" }}
                  />
                  <Chip
                    size="small"
                    icon={<SummarizeOutlinedIcon sx={{ fontSize: "12px !important", color: "#15803D !important" }} />}
                    label="간소화 미리보기"
                    variant="outlined"
                    sx={{ height: 19, fontSize: 9.5, fontWeight: 750, bgcolor: "#FFFFFF", borderColor: "rgba(22, 163, 74, 0.4)", color: "#15803D" }}
                  />
                </Stack>
              </Stack>
              <Typography variant="caption" sx={{ fontSize: 12.5, fontWeight: 900, color: "#0F172A", wordBreak: "keep-all" }}>
                리모델링 종합 비교 보고서
              </Typography>
              <Box sx={{ p: 0.75, borderRadius: "8px", bgcolor: "#FFFFFF", border: "1px solid #D1FAE5" }}>
                <Typography variant="caption" sx={{ display: "block", fontSize: 9.8, fontWeight: 850, color: "#64748B", mb: 0.35 }}>
                  선택 시 자동 배치되는 파일
                </Typography>
                <Stack spacing={0.25}>
                  <Typography variant="caption" sx={{ fontSize: 10, fontWeight: 700, color: "#1E293B", wordBreak: "keep-all" }}>
                    <CheckCircleOutlineRoundedIcon sx={{ fontSize: 12, verticalAlign: "-2px", mr: 0.35, color: "#16A34A" }} />
                    <b>기존 보장분석표</b>: 홍길동_보장분석표.pdf
                  </Typography>
                  <Typography variant="caption" sx={{ fontSize: 10, fontWeight: 700, color: "#1E293B", wordBreak: "keep-all" }}>
                    <CheckCircleOutlineRoundedIcon sx={{ fontSize: 12, verticalAlign: "-2px", mr: 0.35, color: "#16A34A" }} />
                    <b>신규 제안서</b>: 삼성화재_가입제안서.pdf
                  </Typography>
                </Stack>
              </Box>
            </Stack>
            <Box
              sx={{
                py: 0.55,
                px: 1,
                borderRadius: "8px",
                bgcolor: "#03C75A",
                color: "#FFFFFF",
                fontSize: 11,
                fontWeight: 900,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 0.4,
              }}
            >
              <span>이 보고서로 만들기</span>
              <ArrowForwardRoundedIcon sx={{ fontSize: 14 }} />
            </Box>
          </Paper>

          {/* Card 2: Secondary */}
          <Paper
            variant="outlined"
            sx={{
              p: 1.15,
              borderRadius: "13px",
              borderColor: "#CBD5E1",
              bgcolor: "#FFFFFF",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 0.8,
              minWidth: 0,
            }}
          >
            <Stack spacing={0.65}>
              <Stack direction="row" flexWrap="wrap" gap={0.45}>
                <Chip size="small" label="추천" color="primary" sx={{ height: 19, fontSize: 10, fontWeight: 900 }} />
                <Chip size="small" label="일치도 84%" variant="outlined" sx={{ height: 19, fontSize: 10, fontWeight: 800, bgcolor: "#FFFFFF" }} />
              </Stack>
              <Typography variant="caption" sx={{ fontSize: 12.5, fontWeight: 900, color: "#0F172A", wordBreak: "keep-all" }}>
                단일 가입제안서 요약 보고서
              </Typography>
              <Stack direction="row" flexWrap="wrap" gap={0.4}>
                {["신규 제안서 핵심 요약", "간소화 옵션 지원"].map((tag) => (
                  <Chip key={tag} size="small" label={tag} variant="outlined" sx={{ height: 19, fontSize: 10, fontWeight: 700, bgcolor: "#F8FAFC" }} />
                ))}
              </Stack>
              <Typography variant="caption" sx={{ fontSize: 10.2, color: "#64748B", lineHeight: 1.45, wordBreak: "keep-all" }}>
                기존 보험 비교 없이 신규 제안서 핵심 담보만 깔끔하게 요약해 전달하고 싶을 때 적합합니다.
              </Typography>
            </Stack>
            <Box
              sx={{
                py: 0.55,
                px: 1,
                borderRadius: "8px",
                border: "1px solid #03C75A",
                color: "#006E43",
                bgcolor: "#FFFFFF",
                fontSize: 11,
                fontWeight: 900,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 0.4,
              }}
            >
              <span>이 보고서로 만들기</span>
              <ArrowForwardRoundedIcon sx={{ fontSize: 14 }} />
            </Box>
          </Paper>
        </Box>

        {/* Bottom Optional Comparison Strip */}
        <Box
          sx={{
            px: 1,
            py: 0.65,
            borderRadius: "10px",
            border: "1px dashed #CBD5E1",
            bgcolor: "#F8FAFC",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 0.5,
          }}
        >
          <Typography variant="caption" sx={{ fontSize: 10.5, fontWeight: 800, color: "#475569", wordBreak: "keep-all" }}>
            혹시 기존 보험과 비교하시나요? (하위 보조 옵션)
          </Typography>
          <Chip size="small" label="필요 시 보조 추천으로 함께 안내" variant="outlined" sx={{ height: 19, fontSize: 9.5, fontWeight: 750, bgcolor: "#FFFFFF" }} />
        </Box>
      </Stack>
    </CutoutFrame>
  );
}

function AutoRecommendHydrateCutout() {
  return (
    <CutoutFrame location="보고서 만들기 > 입력 화면 자동 세팅" tag="3단계 · 입력 화면 자동 배치 & 고객 연결 완료" accent="#6B38FB">
      <Stack spacing={0.9}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1fr auto 1.15fr" },
            gap: 1,
            alignItems: "center",
          }}
        >
          {/* Left: Banner + Linked Customer */}
          <Stack spacing={0.8} sx={{ minWidth: 0 }}>
            <Paper
              variant="outlined"
              sx={{
                p: 0.95,
                borderRadius: "11px",
                bgcolor: "#ECFDF5",
                borderColor: "#86EFAC",
              }}
            >
              <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={0.5} sx={{ mb: 0.45 }}>
                <Chip
                  size="small"
                  icon={<AutoAwesomeRoundedIcon sx={{ fontSize: "12px !important", color: "#006E43 !important" }} />}
                  label="AI 추천 선택됨 · 일치도 96%"
                  sx={{ height: 20, fontSize: 9.8, fontWeight: 900, bgcolor: "#FFFFFF", color: "#006E43", border: "1px solid #6EE7B7" }}
                />
                <Chip
                  size="small"
                  label="추천 목록 · 파일 변경"
                  variant="outlined"
                  sx={{ height: 20, fontSize: 9.5, fontWeight: 800, bgcolor: "#FFFFFF", color: "#006E43", borderColor: "#6EE7B7" }}
                />
              </Stack>
              <Typography variant="caption" sx={{ display: "block", fontSize: 11.5, fontWeight: 900, color: "#064E3B", wordBreak: "keep-all" }}>
                리모델링 종합 비교 보고서
              </Typography>
            </Paper>

            <Paper
              variant="outlined"
              sx={{
                p: 0.95,
                borderRadius: "11px",
                bgcolor: "#F0FDF4",
                borderColor: "rgba(3, 199, 90, 0.38)",
              }}
            >
              <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.45} sx={{ mb: 0.5 }}>
                <PersonOutlineRoundedIcon sx={{ fontSize: 14, color: "#006E43" }} />
                <Typography variant="caption" fontWeight={900} sx={{ fontSize: 11, color: "#0F172A" }}>
                  연결할 고객
                </Typography>
                <Chip
                  size="small"
                  icon={<AutoAwesomeRoundedIcon sx={{ fontSize: "11px !important", color: "#006E43 !important" }} />}
                  label="문서 자동 매칭"
                  sx={{ height: 18, fontSize: 9.5, fontWeight: 850, bgcolor: "#DCFCE7", color: "#006E43", border: "1px solid rgba(3, 199, 90, 0.35)" }}
                />
              </Stack>
              <Box
                sx={{
                  px: 0.85,
                  py: 0.5,
                  borderRadius: "8px",
                  bgcolor: "#FFFFFF",
                  border: "1.5px solid #03C75A",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 0.5,
                }}
              >
                <Typography variant="caption" sx={{ fontSize: 11.5, fontWeight: 850, color: "#0F172A" }}>
                  홍길동 (78 서울)
                </Typography>
                <Box
                  sx={{
                    px: 0.7,
                    py: 0.25,
                    borderRadius: "6px",
                    border: "1px solid rgba(3, 199, 90, 0.45)",
                    color: "#006E43",
                    fontSize: 9.8,
                    fontWeight: 800,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 0.3,
                  }}
                >
                  <FolderOpenRoundedIcon sx={{ fontSize: 12 }} />
                  고객 문서함
                </Box>
              </Box>
            </Paper>
          </Stack>

          {/* Center Arrow */}
          <Stack alignItems="center" spacing={0.35} sx={{ justifySelf: "center" }}>
            <ArrowForwardRoundedIcon
              sx={{ fontSize: 19, color: "#6B38FB", transform: { xs: "rotate(90deg)", md: "none" } }}
            />
            <Chip
              size="small"
              label="자동 배치 완료"
              sx={{ height: 19, fontSize: 9.5, fontWeight: 850, bgcolor: "#F5F3FF", color: "#5B21B6" }}
            />
          </Stack>

          {/* Right: Hydrated Inputs */}
          <Paper
            variant="outlined"
            sx={{
              p: 1.05,
              borderRadius: "12px",
              bgcolor: "#FFFFFF",
              borderColor: "rgba(107, 56, 251, 0.35)",
              minWidth: 0,
            }}
          >
            <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={0.5} sx={{ mb: 0.65 }}>
              <Stack direction="row" alignItems="center" spacing={0.45}>
                <DescriptionRoundedIcon sx={{ fontSize: 14, color: "#6B38FB" }} />
                <Typography variant="caption" fontWeight={900} sx={{ fontSize: 11.5, color: "#5B21B6" }}>
                  입력 화면 자동 세팅 완료
                </Typography>
              </Stack>
              <Chip size="small" label="간소화 · 상세 옵션 자동 권장" sx={{ height: 18, fontSize: 9.2, fontWeight: 800, bgcolor: "#F5F3FF", color: "#5B21B6" }} />
            </Stack>

            <Stack spacing={0.5} sx={{ mb: 0.75 }}>
              <Box sx={{ px: 0.8, py: 0.45, borderRadius: "7px", bgcolor: "#F5F3FF", display: "flex", alignItems: "center", gap: 0.45, minWidth: 0 }}>
                <CheckCircleRoundedIcon sx={{ fontSize: 13.5, color: "#03C75A", flexShrink: 0 }} />
                <Typography variant="caption" sx={{ fontSize: 10.5, fontWeight: 750, color: "#1E293B", wordBreak: "keep-all" }}>
                  <b>기존 보장분석표</b>: 홍길동_보장분석표.pdf
                </Typography>
              </Box>
              <Box sx={{ px: 0.8, py: 0.45, borderRadius: "7px", bgcolor: "#F5F3FF", display: "flex", alignItems: "center", gap: 0.45, minWidth: 0 }}>
                <CheckCircleRoundedIcon sx={{ fontSize: 13.5, color: "#03C75A", flexShrink: 0 }} />
                <Typography variant="caption" sx={{ fontSize: 10.5, fontWeight: 750, color: "#1E293B", wordBreak: "keep-all" }}>
                  <b>신규 제안서</b>: 삼성화재_가입제안서.pdf
                </Typography>
              </Box>
              <Box sx={{ px: 0.8, py: 0.4, borderRadius: "7px", bgcolor: "#F8FAFC", border: "1px solid #E2E8F0", minWidth: 0 }}>
                <Typography variant="caption" sx={{ fontSize: 10, color: "#475569", fontWeight: 700, wordBreak: "keep-all" }}>
                  보고서 제목 자동 입력: <b style={{ color: "#0F172A" }}>홍길동_보장분석표</b>
                </Typography>
              </Box>
            </Stack>

            <Box
              sx={{
                py: 0.6,
                px: 1,
                borderRadius: "8px",
                bgcolor: "#03C75A",
                color: "#FFFFFF",
                fontSize: 11.5,
                fontWeight: 900,
                textAlign: "center",
              }}
            >
              보고서 생성하기
            </Box>
          </Paper>
        </Box>

        <Typography variant="caption" sx={{ display: "block", fontSize: 10.2, color: "#475569", fontWeight: 700, textAlign: "center", wordBreak: "keep-all" }}>
          상단의 <b>[기존 수동 선택 모드]</b> 버튼으로 언제든 전환할 수 있으며, 마지막에 선택한 모드는 자동으로 기억됩니다.
        </Typography>
      </Stack>
    </CutoutFrame>
  );
}

export default function AutoRecommendNoticeVisual({ demoKey, highlight }) {
  const resolvedHighlight = highlight || AUTO_RECOMMEND_DEMO_HIGHLIGHTS[demoKey];
  return (
    <Box sx={{ my: 0.5, minWidth: 0 }}>
      {demoKey === "auto-recommend-overview" && <AutoRecommendOverviewDiagram />}
      {demoKey === "auto-recommend-upload" && <AutoRecommendUploadCutout />}
      {demoKey === "auto-recommend-results" && <AutoRecommendResultsCutout />}
      {demoKey === "auto-recommend-hydrate" && <AutoRecommendHydrateCutout />}
      {!AUTO_RECOMMEND_DEMO_HIGHLIGHTS[demoKey] && resolvedHighlight && (
        <Typography variant="caption" color="text.secondary">{resolvedHighlight}</Typography>
      )}
    </Box>
  );
}
