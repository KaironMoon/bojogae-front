/* eslint-disable react/prop-types */
import { Box, Chip, Paper, Stack, Typography } from "@mui/material";
import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import ContentCutRoundedIcon from "@mui/icons-material/ContentCutRounded";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import PreviewRoundedIcon from "@mui/icons-material/PreviewRounded";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import SyncRoundedIcon from "@mui/icons-material/SyncRounded";

const REDUCED_MOTION_SX = {
  "@media (prefers-reduced-motion: reduce)": {
    animation: "none !important",
    opacity: 1,
    transform: "none",
  },
};

const GOOGLE_CALENDAR_DEMO_HIGHLIGHTS = {
  "google-calendar-overview": "좌측 메뉴 > 캘린더(달력) → Google 계정 연결 → 달력·내고객 [약속] 등록 ↔ 구글 캘린더 양방향 자동 동기화",
  "google-calendar-settings": "캘린더(달력) > 구글 연동 설정 · 미리보기 · 이력 · 동기화 방향/충돌 정책 · 내 고객 [약속] 연동",
};

function StepNumber({ num, color = "#2563EB" }) {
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

function CutoutFrame({ location, tag = "화면 예시", accent = "#2563EB", children }) {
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
              bgcolor: "#EFF6FF",
              color: "#1D4ED8",
              border: "1px solid rgba(37, 99, 235, 0.28)",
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

function GoogleCalendarOverviewDiagram() {
  const steps = [
    {
      num: "1",
      title: "구글 계정 연결",
      desc: "연락처와 별도 Gmail 계정도 연결 가능",
      where: "캘린더(달력) > 연동 설정",
      color: "#2563EB",
      bg: "#EFF6FF",
      border: "rgba(37, 99, 235, 0.28)",
    },
    {
      num: "2",
      title: "달력·약속 등록",
      desc: "달력 클릭·드래그 이동 & 내고객 [약속] 등록",
      where: "달력 보기 · 내고객 [약속]",
      color: "#006E43",
      bg: "#ECFDF5",
      border: "rgba(3, 199, 90, 0.34)",
    },
    {
      num: "3",
      title: "양방향 자동 동기화",
      desc: "보조개 ↔ 구글 캘린더 일정·장소 반영",
      where: "자동 반영 ON · 양방향",
      color: "#6B38FB",
      bg: "#F5F3FF",
      border: "rgba(107, 56, 251, 0.28)",
    },
    {
      num: "4",
      title: "미리보기·고객 연결",
      desc: "반영 전 비교 & 구글 일정에 내 고객 연결",
      where: "변경 사항 미리보기 · 연동 일정",
      color: "#B45309",
      bg: "#FEFCE8",
      border: "rgba(234, 179, 8, 0.45)",
    },
  ];

  return (
    <CutoutFrame location="좌측 메뉴 > 캘린더(달력)" tag="구글 캘린더 양방향 연동 전체 흐름 & 시뮬레이션" accent="#2563EB">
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

        {/* Animated Bidirectional Sync Simulation Strip */}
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
            "@keyframes gcalSourcePulse": {
              "0%, 100%": { borderColor: "#CBD5E1", boxShadow: "none" },
              "15%, 42%": { borderColor: "#03C75A", boxShadow: "0 0 0 3px rgba(3, 199, 90, 0.14)" },
            },
            "@keyframes gcalSyncSpin": {
              "0%, 100%": { transform: "rotate(0deg)" },
              "45%, 55%": { transform: "rotate(180deg)" },
            },
            "@keyframes gcalSyncGlow": {
              "0%, 18%": { opacity: 0.65, transform: "scale(0.96)" },
              "36%, 68%": { opacity: 1, transform: "scale(1.04)" },
              "86%, 100%": { opacity: 0.65, transform: "scale(0.96)" },
            },
            "@keyframes gcalTargetReveal": {
              "0%, 28%": { opacity: 0.5, transform: "translateY(3px)" },
              "46%, 92%": { opacity: 1, transform: "translateY(0)" },
              "100%": { opacity: 0.5, transform: "translateY(3px)" },
            },
          }}
        >
          {/* Left: Bojogae Calendar / Appointment */}
          <Paper
            variant="outlined"
            sx={{
              p: 1,
              borderRadius: "11px",
              bgcolor: "#FFFFFF",
              minWidth: 0,
              animation: "gcalSourcePulse 4.8s ease-in-out infinite",
              ...REDUCED_MOTION_SX,
            }}
          >
            <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={0.5} sx={{ mb: 0.65 }}>
              <Stack direction="row" alignItems="center" spacing={0.5} sx={{ minWidth: 0 }}>
                <CalendarMonthRoundedIcon sx={{ fontSize: 15, color: "#006E43", flexShrink: 0 }} />
                <Typography variant="caption" fontWeight={900} color="#0F172A" sx={{ wordBreak: "keep-all" }}>
                  보조개 캘린더 · [약속]
                </Typography>
              </Stack>
              <Chip
                size="small"
                label="자동 반영 ON"
                sx={{ height: 18, fontSize: 9.5, fontWeight: 900, bgcolor: "#ECFDF5", color: "#006E43", border: "1px solid #A7F3D0" }}
              />
            </Stack>

            <Box
              sx={{
                p: 0.8,
                borderRadius: "9px",
                bgcolor: "#F5F3FF",
                borderLeft: "4px solid #8E24AA",
                minWidth: 0,
              }}
            >
              <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.4} sx={{ mb: 0.35 }}>
                <Chip
                  size="small"
                  label="방문상담"
                  sx={{ height: 17, fontSize: 9.5, fontWeight: 900, bgcolor: "#8E24AA", color: "#FFFFFF" }}
                />
                <Typography variant="caption" sx={{ fontSize: 11.5, fontWeight: 900, color: "#0F172A", wordBreak: "keep-all" }}>
                  홍길동님 방문 상담
                </Typography>
              </Stack>
              <Stack direction="row" alignItems="center" spacing={0.4} sx={{ mb: 0.2 }}>
                <AccessTimeRoundedIcon sx={{ fontSize: 12, color: "#64748B", flexShrink: 0 }} />
                <Typography variant="caption" sx={{ fontSize: 10.2, fontWeight: 700, color: "#475569" }}>
                  14:00 – 15:00
                </Typography>
              </Stack>
              <Stack direction="row" alignItems="center" spacing={0.4} sx={{ minWidth: 0 }}>
                <LocationOnOutlinedIcon sx={{ fontSize: 12, color: "#64748B", flexShrink: 0 }} />
                <Typography
                  variant="caption"
                  sx={{ fontSize: 10.2, fontWeight: 700, color: "#475569", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                >
                  서울 강남구 테헤란로…
                </Typography>
              </Stack>
            </Box>
          </Paper>

          {/* Center: Bidirectional Sync Badge */}
          <Stack
            alignItems="center"
            spacing={0.4}
            sx={{
              justifySelf: "center",
              animation: "gcalSyncGlow 4.8s ease-in-out infinite",
              ...REDUCED_MOTION_SX,
            }}
          >
            <Box
              sx={{
                px: 1,
                py: 0.45,
                borderRadius: 99,
                bgcolor: "#EFF6FF",
                color: "#1D4ED8",
                border: "1px solid rgba(37, 99, 235, 0.28)",
                display: "inline-flex",
                alignItems: "center",
                gap: 0.35,
                fontSize: 10.5,
                fontWeight: 900,
                whiteSpace: "nowrap",
              }}
            >
              <SyncRoundedIcon
                sx={{
                  fontSize: 14,
                  animation: "gcalSyncSpin 4.8s ease-in-out infinite",
                  ...REDUCED_MOTION_SX,
                }}
              />
              양방향 동기화
            </Box>
            <Stack
              direction={{ xs: "row", sm: "column" }}
              alignItems="center"
              spacing={0.1}
              sx={{ color: "#2563EB" }}
            >
              <ArrowForwardRoundedIcon
                sx={{ fontSize: 16, transform: { xs: "rotate(90deg)", sm: "none" } }}
              />
              <ArrowForwardRoundedIcon
                sx={{ fontSize: 16, transform: { xs: "rotate(-90deg)", sm: "rotate(180deg)" } }}
              />
            </Stack>
          </Stack>

          {/* Right: Google Calendar */}
          <Paper
            variant="outlined"
            sx={{
              p: 1,
              borderRadius: "11px",
              bgcolor: "#EFF6FF",
              borderWidth: 1.5,
              borderColor: "#3B82F6",
              minWidth: 0,
              animation: "gcalTargetReveal 4.8s ease-in-out infinite",
              ...REDUCED_MOTION_SX,
            }}
          >
            <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={0.5} sx={{ mb: 0.6 }}>
              <Typography variant="caption" fontWeight={900} color="#1E3A8A" sx={{ wordBreak: "keep-all" }}>
                내 휴대폰 · PC Google Calendar
              </Typography>
              <Chip
                size="small"
                icon={<CheckCircleRoundedIcon sx={{ fontSize: "12px !important", color: "#006E43 !important" }} />}
                label="연동됨"
                sx={{ height: 18, fontSize: 9.5, fontWeight: 900, bgcolor: "#ECFDF5", color: "#006E43" }}
              />
            </Stack>
            <Stack spacing={0.5}>
              <Box
                sx={{
                  px: 0.85,
                  py: 0.55,
                  borderRadius: "8px",
                  bgcolor: "#FFFFFF",
                  border: "1px solid #BFDBFE",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 0.4,
                }}
              >
                <Typography variant="caption" sx={{ fontSize: 11, fontWeight: 850, color: "#0F172A", wordBreak: "keep-all" }}>
                  홍길동님 방문 상담 (14:00)
                </Typography>
                <Chip
                  size="small"
                  label="보조개 연동됨 ✓"
                  sx={{ height: 17, fontSize: 9.2, fontWeight: 850, bgcolor: "#ECFDF5", color: "#006E43" }}
                />
              </Box>
              <Box
                sx={{
                  px: 0.85,
                  py: 0.55,
                  borderRadius: "8px",
                  bgcolor: "#FFFFFF",
                  border: "1px dashed #60A5FA",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 0.4,
                }}
              >
                <Typography variant="caption" sx={{ fontSize: 11, fontWeight: 850, color: "#0F172A", wordBreak: "keep-all" }}>
                  팀 주간 미팅
                </Typography>
                <Chip
                  size="small"
                  label="구글 → 보조개 가져오기"
                  sx={{ height: 17, fontSize: 9.2, fontWeight: 850, bgcolor: "#DBEAFE", color: "#1D4ED8" }}
                />
              </Box>
            </Stack>
          </Paper>
        </Box>
      </Stack>
    </CutoutFrame>
  );
}

function GoogleCalendarSettingsCutout() {
  return (
    <CutoutFrame
      location="캘린더(달력) > 구글 연동 설정 · 미리보기 · 이력"
      tag="캘린더(달력) 탭 구성 · 양방향 정책 & 약속 연동 화면"
      accent="#03C75A"
    >
      <Stack spacing={1}>
        {/* Top Tab Bar Replica */}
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
          <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap alignItems="center">
            <Box
              sx={{
                px: 1,
                py: 0.5,
                borderRadius: "8px",
                bgcolor: "#F8FAFC",
                border: "1px solid #E2E8F0",
                color: "#475569",
                fontSize: 10.8,
                fontWeight: 750,
                display: "inline-flex",
                alignItems: "center",
                gap: 0.4,
              }}
            >
              <CalendarMonthRoundedIcon sx={{ fontSize: 13.5 }} />
              달력 보기 (일정 등록·수정·삭제)
            </Box>
            <Box
              sx={{
                px: 1,
                py: 0.5,
                borderRadius: "8px",
                bgcolor: "#EFF6FF",
                border: "1.5px solid #2563EB",
                color: "#1D4ED8",
                fontSize: 10.8,
                fontWeight: 900,
                display: "inline-flex",
                alignItems: "center",
                gap: 0.4,
              }}
            >
              <SettingsRoundedIcon sx={{ fontSize: 13.5 }} />
              구글 연동 설정 · 미리보기 · 이력
            </Box>
          </Stack>
          <Box
            sx={{
              px: 1.15,
              py: 0.5,
              borderRadius: "9px",
              bgcolor: "#03C75A",
              color: "#FFFFFF",
              fontSize: 11,
              fontWeight: 900,
              display: "inline-flex",
              alignItems: "center",
              gap: 0.4,
              whiteSpace: "nowrap",
            }}
          >
            <SyncRoundedIcon sx={{ fontSize: 14 }} />
            지금 양방향 동기화
          </Box>
        </Paper>

        {/* Responsive 2-column Grid */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" },
            gap: 0.95,
          }}
        >
          {/* Left Card: Sync Policy & Preview */}
          <Paper
            variant="outlined"
            sx={{
              p: 1.1,
              borderRadius: "12px",
              bgcolor: "#F8FAFC",
              borderColor: "#CBD5E1",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 0.75,
              minWidth: 0,
            }}
          >
            <Stack spacing={0.7}>
              <Typography variant="caption" fontWeight={900} sx={{ fontSize: 12, color: "#0F172A", wordBreak: "keep-all" }}>
                양방향 동기화 정책 & 미리보기
              </Typography>

              <Box
                sx={{
                  px: 0.85,
                  py: 0.5,
                  borderRadius: "8px",
                  bgcolor: "#ECFDF5",
                  border: "1px solid #A7F3D0",
                  display: "flex",
                  alignItems: "center",
                  gap: 0.45,
                }}
              >
                <CheckCircleRoundedIcon sx={{ fontSize: 14, color: "#006E43", flexShrink: 0 }} />
                <Typography variant="caption" sx={{ fontSize: 10.2, fontWeight: 800, color: "#065F46", wordBreak: "keep-all" }}>
                  보조개 할 일 등록·수정·완료 시 구글 캘린더 자동 반영 ON
                </Typography>
              </Box>

              <Box>
                <Typography variant="caption" sx={{ display: "block", fontSize: 10, fontWeight: 800, color: "#64748B", mb: 0.35 }}>
                  동기화 방향
                </Typography>
                <Stack direction="row" flexWrap="wrap" gap={0.45}>
                  {["양방향 (권장)", "보조개 → 구글만", "구글 → 보조개만"].map((opt, idx) => (
                    <Chip
                      key={opt}
                      size="small"
                      label={opt}
                      sx={{
                        height: 21,
                        fontSize: 10,
                        fontWeight: idx === 0 ? 900 : 700,
                        bgcolor: idx === 0 ? "#2563EB" : "#FFFFFF",
                        color: idx === 0 ? "#FFFFFF" : "#475569",
                        border: idx === 0 ? "1px solid #2563EB" : "1px solid #CBD5E1",
                      }}
                    />
                  ))}
                </Stack>
              </Box>

              <Box>
                <Typography variant="caption" sx={{ display: "block", fontSize: 10, fontWeight: 800, color: "#64748B", mb: 0.35 }}>
                  양쪽 동시 수정 시 충돌 처리
                </Typography>
                <Stack direction="row" flexWrap="wrap" gap={0.45}>
                  {["최신 수정 우선", "보조개 우선", "구글 캘린더 우선"].map((opt, idx) => (
                    <Chip
                      key={opt}
                      size="small"
                      label={opt}
                      sx={{
                        height: 21,
                        fontSize: 10,
                        fontWeight: idx === 0 ? 900 : 700,
                        bgcolor: idx === 0 ? "#0F172A" : "#FFFFFF",
                        color: idx === 0 ? "#FFFFFF" : "#475569",
                        border: idx === 0 ? "1px solid #0F172A" : "1px solid #CBD5E1",
                      }}
                    />
                  ))}
                </Stack>
              </Box>

              <Box
                sx={{
                  px: 0.85,
                  py: 0.45,
                  borderRadius: "8px",
                  bgcolor: "#FFFFFF",
                  border: "1px solid #E2E8F0",
                }}
              >
                <Typography variant="caption" sx={{ fontSize: 10, fontWeight: 750, color: "#475569", wordBreak: "keep-all" }}>
                  과거 30일 ~ 향후 180일 · 기본 1시간 · 완료 일정 <b>[완료]</b> 표시
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" flexWrap="wrap" gap={0.6}>
              <Box
                sx={{
                  flex: "1 1 120px",
                  py: 0.5,
                  px: 0.85,
                  borderRadius: "8px",
                  bgcolor: "#FFFFFF",
                  border: "1px solid #2563EB",
                  color: "#1D4ED8",
                  fontSize: 10.5,
                  fontWeight: 850,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 0.35,
                  whiteSpace: "nowrap",
                }}
              >
                <PreviewRoundedIcon sx={{ fontSize: 13.5 }} />
                변경 사항 미리보기
              </Box>
              <Box
                sx={{
                  flex: "1 1 120px",
                  py: 0.5,
                  px: 0.85,
                  borderRadius: "8px",
                  bgcolor: "#03C75A",
                  color: "#FFFFFF",
                  fontSize: 10.5,
                  fontWeight: 900,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 0.35,
                  whiteSpace: "nowrap",
                }}
              >
                <SyncRoundedIcon sx={{ fontSize: 13.5 }} />
                지금 동기화 실행
              </Box>
            </Stack>
          </Paper>

          {/* Right Card: CRM Appointment Link & Google-pulled Customer Link */}
          <Paper
            variant="outlined"
            sx={{
              p: 1.1,
              borderRadius: "12px",
              bgcolor: "#FFFFFF",
              borderColor: "rgba(3, 199, 90, 0.35)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 0.75,
              minWidth: 0,
            }}
          >
            <Stack spacing={0.7}>
              <Typography variant="caption" fontWeight={900} sx={{ fontSize: 12, color: "#0F172A", wordBreak: "keep-all" }}>
                내 고객 [약속] 연동 & 구글 일정 고객 연결
              </Typography>

              {/* Appointment Bar Replica */}
              <Box
                sx={{
                  p: 0.85,
                  borderRadius: "10px",
                  bgcolor: "#F0FDF4",
                  border: "1px solid rgba(3, 199, 90, 0.35)",
                }}
              >
                <Chip
                  size="small"
                  label="고객관리 > 내 고객 > [약속]"
                  sx={{ height: 18, fontSize: 9.5, fontWeight: 850, bgcolor: "#FFFFFF", color: "#006E43", border: "1px solid #A7F3D0", mb: 0.45 }}
                />
                <Stack direction="row" spacing={0.45} alignItems="flex-start">
                  <CheckCircleOutlineRoundedIcon sx={{ fontSize: 14, color: "#006E43", mt: "1px", flexShrink: 0 }} />
                  <Typography variant="caption" sx={{ fontSize: 10.5, fontWeight: 800, color: "#064E3B", lineHeight: 1.45, wordBreak: "keep-all" }}>
                    캘린더 등록 후 구글 캘린더 동기화 완료 (기본 주소 자동 적용)
                  </Typography>
                </Stack>
              </Box>

              {/* Linked Events Replica */}
              <Box
                sx={{
                  p: 0.85,
                  borderRadius: "10px",
                  bgcolor: "#F8FAFC",
                  border: "1px solid #CBD5E1",
                }}
              >
                <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={0.4} sx={{ mb: 0.45 }}>
                  <Chip
                    size="small"
                    label="연동된 일정 탭"
                    sx={{ height: 18, fontSize: 9.5, fontWeight: 850, bgcolor: "#EFF6FF", color: "#1D4ED8" }}
                  />
                  <Chip
                    size="small"
                    label="구글에서 가져옴"
                    variant="outlined"
                    sx={{ height: 18, fontSize: 9.5, fontWeight: 750, bgcolor: "#FFFFFF" }}
                  />
                </Stack>
                <Typography variant="caption" sx={{ display: "block", fontSize: 11.2, fontWeight: 900, color: "#0F172A", mb: 0.4, wordBreak: "keep-all" }}>
                  강남 카페 보장분석 미팅
                </Typography>
                <Box
                  sx={{
                    px: 0.75,
                    py: 0.4,
                    borderRadius: "7px",
                    bgcolor: "#FFFFFF",
                    border: "1px solid rgba(3, 199, 90, 0.45)",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 0.4,
                    maxWidth: "100%",
                  }}
                >
                  <PersonOutlineRoundedIcon sx={{ fontSize: 13.5, color: "#006E43", flexShrink: 0 }} />
                  <Typography variant="caption" sx={{ fontSize: 10.2, fontWeight: 850, color: "#064E3B", wordBreak: "keep-all" }}>
                    고객 연결: 홍길동 (78 서울)
                  </Typography>
                </Box>
              </Box>
            </Stack>

            <Typography
              variant="caption"
              sx={{
                display: "block",
                px: 0.75,
                py: 0.45,
                borderRadius: "8px",
                bgcolor: "#F8FAFC",
                border: "1px dashed #CBD5E1",
                fontSize: 10,
                color: "#475569",
                fontWeight: 700,
                lineHeight: 1.45,
                wordBreak: "keep-all",
              }}
            >
              <b>[연결 해제]</b> 시 보조개에 저장된 구글 인증 토큰만 삭제되며, 기존 구글 캘린더 일정은 그대로 유지됩니다.
            </Typography>
          </Paper>
        </Box>
      </Stack>
    </CutoutFrame>
  );
}

export default function GoogleCalendarNoticeVisual({ demoKey, highlight }) {
  const resolvedHighlight = highlight || GOOGLE_CALENDAR_DEMO_HIGHLIGHTS[demoKey];
  return (
    <Box sx={{ my: 0.5, minWidth: 0 }}>
      {demoKey === "google-calendar-overview" && <GoogleCalendarOverviewDiagram />}
      {demoKey === "google-calendar-settings" && <GoogleCalendarSettingsCutout />}
      {!GOOGLE_CALENDAR_DEMO_HIGHLIGHTS[demoKey] && resolvedHighlight && (
        <Typography variant="caption" color="text.secondary">{resolvedHighlight}</Typography>
      )}
    </Box>
  );
}
