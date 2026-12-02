/* eslint-disable react/prop-types */
import { Box, Chip, Paper, Stack, Typography } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import ChatBubbleOutlineRoundedIcon from "@mui/icons-material/ChatBubbleOutlineRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import ContactsOutlinedIcon from "@mui/icons-material/ContactsOutlined";
import ContentCutRoundedIcon from "@mui/icons-material/ContentCutRounded";
import DescriptionRoundedIcon from "@mui/icons-material/DescriptionRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import PhoneAndroidRoundedIcon from "@mui/icons-material/PhoneAndroidRounded";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";
import SyncRoundedIcon from "@mui/icons-material/SyncRounded";

const PLANH_DEMO_HIGHLIGHTS = {
  "planh-workflow-overview": "PlanH 분배 DB → 내고객 → 상담 이력 PlanH 반영 → 휴대폰 연락처 → 제안서·계약 → 카톡 발송",
  "planh-step1-connect": "고객관리 > 내 고객 > [PlanHGA 연동] · 내 정보 > 정보수정·결제",
  "planh-step2-import": "고객관리 > 내 고객 > [PlanH 고객 불러오기]",
  "planh-step3-consultation-sync": "내고객 > 고객 이름 클릭(상세 슬라이드) > 상담 일지 추가 > PlanHGA 자동 반영",
  "planh-step3-google-contacts": "고객관리 > 내 고객 > [구글 연락처]",
  "planh-step4-proposal-contract": "보고서 만들기 > 연결할 고객 · 보고서 리스트 [청약] > 내 계약",
  "planh-step5-kakao-send": "카톡 상용구/서명 관리 · 보조개톡 앱",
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

function CutoutFrame({ location, tag = "화면 잘라내기", accent = "#03C75A", children }) {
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

function SpotlightButton({ icon, label, badge, tone = "emerald", active = true }) {
  const palette = {
    emerald: {
      bg: active ? "#ECFDF5" : "#F8FAFC",
      border: active ? "#03C75A" : "#CBD5E1",
      color: active ? "#006E43" : "#64748B",
      shadow: active ? "0 0 0 3px rgba(3, 199, 90, 0.18)" : "none",
    },
    blue: {
      bg: active ? "#EFF6FF" : "#F8FAFC",
      border: active ? "#2563EB" : "#CBD5E1",
      color: active ? "#1D4ED8" : "#64748B",
      shadow: active ? "0 0 0 3px rgba(37, 99, 235, 0.16)" : "none",
    },
    violet: {
      bg: active ? "#F5F3FF" : "#F8FAFC",
      border: active ? "#6B38FB" : "#CBD5E1",
      color: active ? "#5B21B6" : "#64748B",
      shadow: active ? "0 0 0 3px rgba(107, 56, 251, 0.16)" : "none",
    },
    muted: {
      bg: "#F8FAFC",
      border: "#E2E8F0",
      color: "#94A3B8",
      shadow: "none",
    },
  }[tone];

  return (
    <Box
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 0.5,
        px: 1,
        py: 0.55,
        borderRadius: "9px",
        bgcolor: palette.bg,
        border: `${active ? 1.5 : 1}px solid ${palette.border}`,
        color: palette.color,
        boxShadow: palette.shadow,
        fontSize: 11,
        fontWeight: active ? 850 : 700,
        whiteSpace: "nowrap",
        maxWidth: "100%",
      }}
    >
      {icon}
      <span>{label}</span>
      {badge && (
        <Box
          component="span"
          sx={{
            px: 0.55,
            py: 0.1,
            borderRadius: "5px",
            bgcolor: active ? palette.color : "#E2E8F0",
            color: active ? "#FFFFFF" : "#475569",
            fontSize: 9.5,
            fontWeight: 900,
          }}
        >
          {badge}
        </Box>
      )}
    </Box>
  );
}

function SidebarCutout({ items }) {
  return (
    <Box
      sx={{
        p: 1,
        borderRadius: "10px",
        bgcolor: "#F8FAFC",
        border: "1px solid #E2E8F0",
        minWidth: 0,
      }}
    >
      <Typography
        variant="caption"
        sx={{ display: "block", fontSize: 10, fontWeight: 850, color: "#64748B", mb: 0.6 }}
      >
        좌측 메뉴 위치
      </Typography>
      <Stack spacing={0.45}>
        {items.map((item) => (
          <Box
            key={item.label}
            sx={{
              px: 0.85,
              py: 0.45,
              borderRadius: "7px",
              bgcolor: item.active ? "#ECFDF5" : "transparent",
              border: item.active ? "1px solid rgba(3, 199, 90, 0.45)" : "1px solid transparent",
              color: item.active ? "#006E43" : item.sub ? "#475569" : "#94A3B8",
              fontSize: 11,
              fontWeight: item.active ? 850 : 650,
              pl: item.sub ? 1.6 : 0.85,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 0.5,
            }}
          >
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {item.sub ? `└ ${item.label}` : item.label}
            </span>
            {item.active && (
              <Box
                component="span"
                sx={{
                  px: 0.5,
                  py: 0.05,
                  borderRadius: "4px",
                  bgcolor: "#03C75A",
                  color: "#FFFFFF",
                  fontSize: 9,
                  fontWeight: 900,
                  flexShrink: 0,
                }}
              >
                클릭
              </Box>
            )}
          </Box>
        ))}
      </Stack>
    </Box>
  );
}

function WorkflowOverviewDiagram() {
  const steps = [
    {
      num: "1",
      title: "PlanH 분배 DB",
      desc: "분배 고객 자동 조회",
      where: "내 고객 > PlanH 고객 불러오기",
      color: "#2563EB",
      bg: "#EFF6FF",
      border: "rgba(37, 99, 235, 0.28)",
    },
    {
      num: "2",
      title: "보조개 내고객",
      desc: "카톡 대화명·메모 일괄 등록",
      where: "선택 고객 일괄 등록",
      color: "#03C75A",
      bg: "#ECFDF5",
      border: "rgba(3, 199, 90, 0.34)",
    },
    {
      num: "3",
      title: "상담 이력 PlanH 반영",
      desc: "고객 슬라이드 입력 시 자동 동기화",
      where: "고객 이름 클릭 > 상담 일지 추가",
      color: "#0F766E",
      bg: "#F0FDFA",
      border: "rgba(15, 118, 110, 0.28)",
    },
    {
      num: "4",
      title: "휴대폰 연락처",
      desc: "구글 연락처 연동 시 자동 저장",
      where: "내 고객 > 구글 연락처",
      color: "#0284C7",
      bg: "#F0F9FF",
      border: "rgba(2, 132, 199, 0.28)",
    },
    {
      num: "5",
      title: "제안서 · 계약",
      desc: "고객 연결 & 내 계약 자동 입력",
      where: "보고서 만들기 > 청약",
      color: "#6B38FB",
      bg: "#F5F3FF",
      border: "rgba(107, 56, 251, 0.28)",
    },
    {
      num: "6",
      title: "카카오톡 자동 발송",
      desc: "보조개톡 맞춤 안내 전송",
      where: "카톡 상용구 · 보조개톡",
      color: "#B45309",
      bg: "#FEFCE8",
      border: "rgba(234, 179, 8, 0.45)",
    },
  ];

  return (
    <CutoutFrame location="전체 연동 흐름 한눈에 보기" tag="PlanH 원스톱 자동화 도식">
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))" },
          gap: 1,
        }}
      >
        {steps.map((step) => (
          <Paper
            key={step.num}
            variant="outlined"
            sx={{
              p: 1.1,
              borderRadius: "11px",
              bgcolor: step.bg,
              borderColor: step.border,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 0.55,
              minWidth: 0,
            }}
          >
            <Box>
              <Stack direction="row" alignItems="center" spacing={0.6} sx={{ mb: 0.45 }}>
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
                bgcolor: "rgba(255,255,255,0.85)",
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
    </CutoutFrame>
  );
}

function Step1ConnectCutout() {
  return (
    <CutoutFrame location="고객관리 > 내 고객 우측 상단" tag="1단계 · PlanHGA 계정 연동 화면 잘라내기">
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "190px 1fr" },
          gap: 1.25,
          alignItems: "stretch",
        }}
      >
        <SidebarCutout
          items={[
            { label: "보고서 만들기" },
            { label: "고객관리" },
            { label: "내 고객", sub: true, active: true },
            { label: "내 계약", sub: true },
            { label: "내 정보 > 정보수정·결제" },
          ]}
        />
        <Stack spacing={1} sx={{ minWidth: 0 }}>
          <Box
            sx={{
              p: 1.1,
              borderRadius: "10px",
              bgcolor: "#F8FAFC",
              border: "1px solid #E2E8F0",
            }}
          >
            <Typography variant="caption" sx={{ display: "block", fontWeight: 850, color: "#0F172A", mb: 0.7 }}>
              내고객 상단 버튼 영역
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={0.75} alignItems="center">
              <SpotlightButton label="중복 대화명 정리" tone="muted" active={false} />
              <SpotlightButton icon={<ContactsOutlinedIcon sx={{ fontSize: 13 }} />} label="구글 연락처" tone="muted" active={false} />
              <SpotlightButton
                icon={<SyncRoundedIcon sx={{ fontSize: 13 }} />}
                label="PlanHGA 연동"
                badge="BETA"
                tone="emerald"
              />
              <SpotlightButton label="고객 등록" tone="muted" active={false} />
            </Stack>
          </Box>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "1fr auto 1fr" },
              gap: 0.9,
              alignItems: "center",
            }}
          >
            <Paper variant="outlined" sx={{ p: 1, borderRadius: "10px", bgcolor: "#FFFFFF" }}>
              <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mb: 0.4 }}>
                <StepNumber num="1" color="#03C75A" />
                <Typography variant="caption" fontWeight={850}>PlanHGA 아이디·비밀번호 저장</Typography>
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", fontSize: 11 }}>
                사번/아이디 입력 후 [저장 및 인증 시작]
              </Typography>
            </Paper>
            <ArrowForwardRoundedIcon
              sx={{ fontSize: 16, color: "#03C75A", justifySelf: "center", transform: { xs: "rotate(90deg)", sm: "none" } }}
            />
            <Paper variant="outlined" sx={{ p: 1, borderRadius: "10px", bgcolor: "#ECFDF5", borderColor: "rgba(3,199,90,0.35)" }}>
              <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mb: 0.4 }}>
                <StepNumber num="2" color="#006E43" />
                <Typography variant="caption" fontWeight={850} color="#006E43">카카오 알림톡 2차 인증</Typography>
              </Stack>
              <Typography variant="caption" sx={{ display: "block", fontSize: 11, color: "#065F46" }}>
                인증번호 6자리 입력 시 [PlanHGA · 연동됨] 전환
              </Typography>
            </Paper>
          </Box>
        </Stack>
      </Box>
    </CutoutFrame>
  );
}

function Step2ImportCutout() {
  return (
    <CutoutFrame location="고객관리 > 내 고객 > [PlanH 고객 불러오기]" tag="2단계 · 분배 DB 불러오기 화면 잘라내기" accent="#2563EB">
      <Stack spacing={1.1}>
        <Box
          sx={{
            p: 1,
            borderRadius: "10px",
            bgcolor: "#F8FAFC",
            border: "1px solid #E2E8F0",
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 0.75,
          }}
        >
          <SpotlightButton icon={<SyncRoundedIcon sx={{ fontSize: 13 }} />} label="PlanHGA · 연동됨" tone="muted" active={false} />
          <SpotlightButton
            icon={<DownloadRoundedIcon sx={{ fontSize: 13 }} />}
            label="PlanH 고객 불러오기"
            badge="BETA"
            tone="blue"
          />
          <SpotlightButton label="자료 가져오기" tone="muted" active={false} />
        </Box>

        <Paper variant="outlined" sx={{ p: 1.15, borderRadius: "11px", bgcolor: "#F8FAFC", borderColor: "#CBD5E1" }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={0.75} sx={{ mb: 0.9 }}>
            <Stack direction="row" alignItems="center" spacing={0.6} flexWrap="wrap">
              <StepNumber num="1" color="#2563EB" />
              <Typography variant="caption" fontWeight={850} color="#0F172A">조회 기간 선택</Typography>
              {["최근 2일", "최근 7일", "최근 30일"].map((lbl, i) => (
                <Chip
                  key={lbl}
                  size="small"
                  label={lbl}
                  sx={{
                    height: 20,
                    fontSize: 10,
                    fontWeight: 800,
                    bgcolor: i === 0 ? "#2563EB" : "#FFFFFF",
                    color: i === 0 ? "#FFFFFF" : "#475569",
                    border: "1px solid #CBD5E1",
                  }}
                />
              ))}
            </Stack>
            <Chip
              size="small"
              label="대화명 규칙: {이름} {유입처} {출생2자리} {지역}"
              sx={{ height: 20, fontSize: 10, fontWeight: 750, bgcolor: "#ECFDF5", color: "#006E43" }}
            />
          </Stack>

          <Stack spacing={0.55}>
            {[
              { name: "홍길동", phone: "010-1234-5678", info: "홈쇼핑 · 78년 · 서울 강남", alias: "홍길동 홈쇼핑 78 서울" },
              { name: "김영희", phone: "010-9876-5432", info: "라이브 · 82년 · 경기 분당", alias: "김영희 라이브 82 분당" },
            ].map((row) => (
              <Box
                key={row.name}
                sx={{
                  px: 1,
                  py: 0.6,
                  borderRadius: "8px",
                  bgcolor: "#FFFFFF",
                  border: "1px solid #E2E8F0",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 0.75,
                }}
              >
                <Stack direction="row" alignItems="center" spacing={0.75}>
                  <CheckCircleRoundedIcon sx={{ fontSize: 15, color: "#03C75A" }} />
                  <Typography variant="caption" fontWeight={850}>{row.name}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: 11 }}>{row.phone}</Typography>
                </Stack>
                <Stack direction="row" alignItems="center" spacing={0.5} flexWrap="wrap">
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10.5 }}>{row.info}</Typography>
                  <Chip size="small" label={`카톡명: ${row.alias}`} sx={{ height: 19, fontSize: 10, fontWeight: 800, bgcolor: "#FEFCE8", color: "#854D0E" }} />
                </Stack>
              </Box>
            ))}
          </Stack>

          <Box sx={{ mt: 0.9, display: "flex", justifyContent: "flex-end" }}>
            <Box
              sx={{
                px: 1.25,
                py: 0.5,
                borderRadius: "8px",
                bgcolor: "#03C75A",
                color: "#FFFFFF",
                fontSize: 11,
                fontWeight: 850,
                display: "inline-flex",
                alignItems: "center",
                gap: 0.5,
              }}
            >
              <StepNumber num="2" color="#006E43" />
              <span>선택 고객 일괄 등록 (상담이력·카톡대화명 자동 저장)</span>
            </Box>
          </Box>
        </Paper>
      </Stack>
    </CutoutFrame>
  );
}

function Step3ConsultationSyncCutout() {
  return (
    <CutoutFrame
      location="내 고객 > 고객 이름 클릭(상세 슬라이드) > 상담 메모 및 최근 상담 이력"
      tag="3단계 · 고객 슬라이드 상담 입력 → PlanH 자동 반영 잘라내기"
      accent="#0F766E"
    >
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "0.85fr auto 1.25fr auto 1.15fr" },
          gap: 1,
          alignItems: "center",
        }}
      >
        <Paper variant="outlined" sx={{ p: 1.05, borderRadius: "11px", bgcolor: "#F8FAFC", minWidth: 0 }}>
          <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mb: 0.7 }}>
            <StepNumber num="1" color="#0F766E" />
            <Typography variant="caption" fontWeight={850} color="#0F172A">
              내고객 · 고객 이름 클릭
            </Typography>
          </Stack>
          <Box
            sx={{
              px: 1,
              py: 0.7,
              borderRadius: "9px",
              bgcolor: "#FFFFFF",
              border: "1.5px solid #03C75A",
              boxShadow: "0 0 0 3px rgba(3, 199, 90, 0.14)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 0.6,
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="caption" sx={{ display: "block", fontWeight: 900, color: "#006E43", fontSize: 12 }}>
                홍길동
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10.5 }}>
                010-1234-5678
              </Typography>
            </Box>
            <Chip size="small" label="상세" sx={{ height: 20, fontSize: 10, fontWeight: 850, bgcolor: "#ECFDF5", color: "#006E43" }} />
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.6, fontSize: 10.5, wordBreak: "keep-all" }}>
            이름 또는 [상세] 클릭 시 우측 고객 슬라이드 열림
          </Typography>
        </Paper>

        <ArrowForwardRoundedIcon
          sx={{ fontSize: 17, color: "#0F766E", justifySelf: "center", transform: { xs: "rotate(90deg)", md: "none" } }}
        />

        <Paper variant="outlined" sx={{ p: 1.05, borderRadius: "11px", bgcolor: "#FFFFFF", borderColor: "rgba(15, 118, 110, 0.35)", minWidth: 0 }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={0.5} sx={{ mb: 0.65 }}>
            <Stack direction="row" alignItems="center" spacing={0.5}>
              <StepNumber num="2" color="#0F766E" />
              <Typography variant="caption" fontWeight={850} color="#0F172A">
                고객 슬라이드 · 상담 일지
              </Typography>
            </Stack>
            <SpotlightButton label="PlanHGA 불러오기" badge="BETA" tone="muted" active={false} />
          </Stack>
          <Box
            sx={{
              p: 0.8,
              borderRadius: "8px",
              bgcolor: "#F8FAFC",
              border: "1px solid #CBD5E1",
              fontSize: 11,
              color: "#334155",
              lineHeight: 1.45,
              wordBreak: "keep-all",
            }}
          >
            12/5(금) 오후 2시 방문 상담 약속 확정
          </Box>
          <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={0.6} sx={{ mt: 0.7 }}>
            <Chip
              size="small"
              label="PlanHGA 동기화됨 (방문약속)"
              sx={{ height: 19, fontSize: 9.5, fontWeight: 850, bgcolor: "#ECFDF5", color: "#006E43" }}
            />
            <Box
              sx={{
                px: 0.9,
                py: 0.4,
                borderRadius: "7px",
                bgcolor: "#03C75A",
                color: "#FFFFFF",
                fontSize: 10.5,
                fontWeight: 850,
                whiteSpace: "nowrap",
              }}
            >
              상담 일지 추가
            </Box>
          </Stack>
        </Paper>

        <ArrowForwardRoundedIcon
          sx={{ fontSize: 17, color: "#03C75A", justifySelf: "center", transform: { xs: "rotate(90deg)", md: "none" } }}
        />

        <Paper variant="outlined" sx={{ p: 1.05, borderRadius: "11px", bgcolor: "#F0FDFA", borderColor: "rgba(3, 199, 90, 0.38)", minWidth: 0 }}>
          <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mb: 0.6 }}>
            <StepNumber num="3" color="#03C75A" />
            <Typography variant="caption" fontWeight={850} color="#006E43">
              PlanHGA 자동 동기화 창
            </Typography>
          </Stack>
          <Stack spacing={0.45} sx={{ mb: 0.7 }}>
            <Box sx={{ px: 0.8, py: 0.4, borderRadius: "6px", bgcolor: "#FFFFFF", border: "1px solid #CBD5E1", fontSize: 10.5, fontWeight: 750 }}>
              상담 상태: <strong>방문약속 (60)</strong>
            </Box>
            <Box sx={{ px: 0.8, py: 0.4, borderRadius: "6px", bgcolor: "#FFFFFF", border: "1px solid #CBD5E1", fontSize: 10.5, color: "#475569" }}>
              방금 입력한 상담 메모 자동 채움
            </Box>
          </Stack>
          <Box
            sx={{
              px: 1,
              py: 0.45,
              borderRadius: "7px",
              bgcolor: "#006E43",
              color: "#FFFFFF",
              fontSize: 10.5,
              fontWeight: 850,
              textAlign: "center",
              wordBreak: "keep-all",
            }}
          >
            확인 · PlanHGA에 올리기 → PlanH 자동 기록
          </Box>
        </Paper>
      </Box>
    </CutoutFrame>
  );
}

function Step3GoogleContactsCutout() {
  return (
    <CutoutFrame location="고객관리 > 내 고객 > [구글 연락처]" tag="4단계 · 휴대폰 전화번호 자동 등록 잘라내기" accent="#0284C7">
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "1.1fr auto 0.9fr" },
          gap: 1,
          alignItems: "center",
        }}
      >
        <Paper variant="outlined" sx={{ p: 1.1, borderRadius: "11px", bgcolor: "#F8FAFC" }}>
          <Stack direction="row" flexWrap="wrap" gap={0.6} alignItems="center" sx={{ mb: 0.75 }}>
            <SpotlightButton icon={<ContactsOutlinedIcon sx={{ fontSize: 13 }} />} label="구글 연락처" tone="blue" />
            <Chip size="small" label="자동 동기화 ON" sx={{ height: 20, fontSize: 10, fontWeight: 850, bgcolor: "#ECFDF5", color: "#006E43" }} />
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", fontSize: 11, lineHeight: 1.5, wordBreak: "keep-all" }}>
            1회 Gmail 연결 후 <strong>자동 동기화</strong>를 켜두면 PlanH에서 추가한 고객이 즉시 내 구글 주소록으로 동기화됩니다.
          </Typography>
        </Paper>

        <ArrowForwardRoundedIcon
          sx={{ fontSize: 18, color: "#0284C7", justifySelf: "center", transform: { xs: "rotate(90deg)", sm: "none" } }}
        />

        <Paper
          variant="outlined"
          sx={{
            p: 1.1,
            borderRadius: "14px",
            bgcolor: "#0F172A",
            color: "#FFFFFF",
            borderColor: "#334155",
          }}
        >
          <Stack direction="row" alignItems="center" spacing={0.6} sx={{ mb: 0.6 }}>
            <PhoneAndroidRoundedIcon sx={{ fontSize: 15, color: "#38BDF8" }} />
            <Typography variant="caption" sx={{ fontWeight: 850, color: "#E2E8F0", fontSize: 11 }}>
              내 휴대폰 연락처 자동 저장
            </Typography>
          </Stack>
          <Box sx={{ p: 0.85, borderRadius: "9px", bgcolor: "rgba(255,255,255,0.08)" }}>
            <Typography variant="caption" sx={{ display: "block", fontWeight: 900, fontSize: 12, color: "#FFFFFF" }}>
              홍길동 (홈쇼핑 78 서울)
            </Typography>
            <Typography variant="caption" sx={{ display: "block", fontSize: 11, color: "#86EFAC", fontWeight: 750 }}>
              010-1234-5678 · 수신 시 바로 표시
            </Typography>
          </Box>
        </Paper>
      </Box>
    </CutoutFrame>
  );
}

function Step4ProposalContractCutout() {
  return (
    <CutoutFrame location="보고서 만들기 > 연결할 고객 · 보고서 리스트 [청약]" tag="5단계 · 제안서 연결 & 계약 자동 등록 잘라내기" accent="#6B38FB">
      <Stack spacing={1}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "1fr auto 1.15fr" },
            gap: 1,
            alignItems: "center",
          }}
        >
          <Paper variant="outlined" sx={{ p: 1.05, borderRadius: "10px", bgcolor: "#F0FDF4", borderColor: "rgba(3,199,90,0.38)" }}>
            <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mb: 0.55 }}>
              <StepNumber num="1" color="#03C75A" />
              <Typography variant="caption" fontWeight={850} color="#006E43">보고서 만들기 · 연결할 고객</Typography>
            </Stack>
            <Box
              sx={{
                px: 0.9,
                py: 0.55,
                borderRadius: "8px",
                bgcolor: "#FFFFFF",
                border: "1.5px solid #03C75A",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 0.5,
              }}
            >
              <Stack direction="row" alignItems="center" spacing={0.5}>
                <PersonOutlineRoundedIcon sx={{ fontSize: 14, color: "#03C75A" }} />
                <Typography variant="caption" fontWeight={850}>홍길동 (1978 · 홈쇼핑)</Typography>
              </Stack>
              <Chip size="small" label="연결됨" sx={{ height: 18, fontSize: 9.5, fontWeight: 850, bgcolor: "#ECFDF5", color: "#006E43" }} />
            </Box>
          </Paper>

          <ArrowForwardRoundedIcon
            sx={{ fontSize: 18, color: "#6B38FB", justifySelf: "center", transform: { xs: "rotate(90deg)", sm: "none" } }}
          />

          <Paper variant="outlined" sx={{ p: 1.05, borderRadius: "10px", bgcolor: "#FFFFFF", borderColor: "rgba(107,56,251,0.32)" }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={0.6} sx={{ mb: 0.65 }}>
              <Stack direction="row" alignItems="center" spacing={0.5}>
                <StepNumber num="2" color="#6B38FB" />
                <DescriptionRoundedIcon sx={{ fontSize: 14, color: "#475569" }} />
                <Typography variant="caption" fontWeight={850}>홍길동님 제안서</Typography>
              </Stack>
              <SpotlightButton icon={<AutoAwesomeRoundedIcon sx={{ fontSize: 12 }} />} label="청약" tone="violet" />
            </Stack>
            <Box sx={{ px: 0.9, py: 0.55, borderRadius: "8px", bgcolor: "#F5F3FF", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 0.5 }}>
              <Stack direction="row" alignItems="center" spacing={0.45}>
                <ReceiptLongRoundedIcon sx={{ fontSize: 14, color: "#6B38FB" }} />
                <Typography variant="caption" fontWeight={850} color="#5B21B6">내 계약 자동 입력</Typography>
              </Stack>
              <Typography variant="caption" sx={{ fontSize: 10.5, color: "#475569", fontWeight: 700 }}>
                보험사·보험료·만기·계약자 자동 저장
              </Typography>
            </Box>
          </Paper>
        </Box>
      </Stack>
    </CutoutFrame>
  );
}

function Step5KakaoSendCutout() {
  return (
    <CutoutFrame location="카톡 상용구/서명 관리 · 보조개톡 앱" tag="6단계 · 카카오톡 자동 발송 화면 잘라내기" accent="#B45309">
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "190px 1fr" },
          gap: 1.25,
          alignItems: "center",
        }}
      >
        <SidebarCutout
          items={[
            { label: "카톡 상용구/서명 관리" },
            { label: "상용구", sub: true, active: true },
            { label: "서명", sub: true },
            { label: "보조개톡 다운로드", active: true },
          ]}
        />
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "1fr auto 1fr" },
            gap: 0.9,
            alignItems: "center",
          }}
        >
          <Paper variant="outlined" sx={{ p: 1, borderRadius: "10px", bgcolor: "#F8FAFC" }}>
            <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mb: 0.45 }}>
              <ChatBubbleOutlineRoundedIcon sx={{ fontSize: 14, color: "#B45309" }} />
              <Typography variant="caption" fontWeight={850}>카톡 대화명 자동 매칭</Typography>
            </Stack>
            <Chip
              size="small"
              label="홍길동 홈쇼핑 78 서울"
              sx={{ height: 21, fontSize: 10.5, fontWeight: 850, bgcolor: "#FEFCE8", color: "#854D0E", border: "1px solid rgba(234,179,8,0.45)" }}
            />
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5, fontSize: 10.5 }}>
              PlanH 불러오기 시 자동 생성된 대화명으로 바로 검색
            </Typography>
          </Paper>

          <ArrowForwardRoundedIcon
            sx={{ fontSize: 16, color: "#B45309", justifySelf: "center", transform: { xs: "rotate(90deg)", sm: "none" } }}
          />

          <Paper variant="outlined" sx={{ p: 1, borderRadius: "10px", bgcolor: "#BACEE0", borderColor: "#94A3B8" }}>
            <Box sx={{ p: 0.85, borderRadius: "9px", bgcolor: "#FEE500", color: "#1E293B" }}>
              <Typography variant="caption" sx={{ display: "block", fontWeight: 900, fontSize: 11 }}>
                홍길동님, 현대홈쇼핑 상담 안내
              </Typography>
              <Typography variant="caption" sx={{ display: "block", fontSize: 10.5, lineHeight: 1.45, mt: 0.25 }}>
                보장분석 제안서와 안내 서명까지 상용구로 원클릭 자동 발송!
              </Typography>
            </Box>
          </Paper>
        </Box>
      </Box>
    </CutoutFrame>
  );
}

export default function PlanHNoticeVisual({ demoKey, highlight }) {
  const resolvedHighlight = highlight || PLANH_DEMO_HIGHLIGHTS[demoKey];
  return (
    <Box sx={{ my: 0.5, minWidth: 0 }}>
      {demoKey === "planh-workflow-overview" && <WorkflowOverviewDiagram />}
      {demoKey === "planh-step1-connect" && <Step1ConnectCutout />}
      {demoKey === "planh-step2-import" && <Step2ImportCutout />}
      {demoKey === "planh-step3-consultation-sync" && <Step3ConsultationSyncCutout />}
      {demoKey === "planh-step3-google-contacts" && <Step3GoogleContactsCutout />}
      {demoKey === "planh-step4-proposal-contract" && <Step4ProposalContractCutout />}
      {demoKey === "planh-step5-kakao-send" && <Step5KakaoSendCutout />}
      {!PLANH_DEMO_HIGHLIGHTS[demoKey] && resolvedHighlight && (
        <Typography variant="caption" color="text.secondary">{resolvedHighlight}</Typography>
      )}
    </Box>
  );
}
