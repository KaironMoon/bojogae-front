/* eslint-disable react/prop-types */
import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Chip, Paper, Stack, Typography } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import DescriptionRoundedIcon from "@mui/icons-material/DescriptionRounded";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";
import PhoneAndroidRoundedIcon from "@mui/icons-material/PhoneAndroidRounded";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import VerifiedUserRoundedIcon from "@mui/icons-material/VerifiedUserRounded";
import GooglePlayIcon from "@/components/GooglePlayIcon";
import { ANDROID_APP_PLAY_STORE_URL } from "@/constants/android-app";
import { isAndroidWebView } from "@/utils/android-webview";

const REDUCED_MOTION_SX = {
  "@media (prefers-reduced-motion: reduce)": {
    animation: "none !important",
    opacity: 1,
    transform: "none",
  },
};

const ANDROID_DEMO_HIGHLIGHTS = {
  "android-app-overview": "Google Play 설치 → 로그인·알림 허용 → 고객등록·OTP·보고서·팩스 완료 알림",
  "android-app-notifications": "내 정보 > 알림 설정에서 원하는 알림을 켜고 끌 수 있습니다",
};

function AndroidDemoBadge({ label = "Android 앱 안내" }) {
  return (
    <Chip
      size="small"
      icon={<PlayArrowRoundedIcon sx={{ fontSize: "14px !important", color: "#006E43 !important" }} />}
      label={label}
      sx={{
        height: 22,
        bgcolor: "#ECFDF5",
        color: "#006E43",
        border: "1px solid rgba(3, 199, 90, 0.28)",
        fontWeight: 800,
        fontSize: 11,
        "& .MuiChip-label": { px: 0.85 },
      }}
    />
  );
}

function AndroidAppOverviewDemo({ onNavigate }) {
  const notifications = [
    {
      badge: "고객등록",
      badgeBg: "#DCFCE7",
      badgeColor: "#006E43",
      title: "보험사 고객등록이 완료됐어요",
      body: "보조개에서 고객등록 처리 결과를 확인해 주세요.",
      anim: "androidPush1",
      icon: CheckCircleRoundedIcon,
      iconColor: "#03C75A",
    },
    {
      badge: "즉시 알림",
      badgeBg: "#DBEAFE",
      badgeColor: "#1D4ED8",
      title: "보험사 인증번호(OTP) 입력 필요",
      body: "휴대폰으로 발송된 인증번호를 보조개에서 입력해 주세요.",
      anim: "androidPush2",
      icon: VerifiedUserRoundedIcon,
      iconColor: "#2563EB",
    },
    {
      badge: "작업 완료",
      badgeBg: "#F3E8FF",
      badgeColor: "#6B21A8",
      title: "보고서가 완성됐어요 · 팩스 전송 완료",
      body: "알림을 누르면 결과 화면으로 바로 이동합니다.",
      anim: "androidPush3",
      icon: DescriptionRoundedIcon,
      iconColor: "#7C3AED",
    },
  ];

  return (
    <Stack
      spacing={1.5}
      sx={{
        "@keyframes androidPush1": {
          "0%, 100%": { borderColor: "#E2E8F0", boxShadow: "none", transform: "translateY(0)" },
          "10%, 30%": { borderColor: "#03C75A", boxShadow: "0 4px 14px rgba(3, 199, 90, 0.16)", transform: "translateY(-1px)" },
        },
        "@keyframes androidPush2": {
          "0%, 30%, 100%": { borderColor: "#E2E8F0", boxShadow: "none", transform: "translateY(0)" },
          "40%, 60%": { borderColor: "#2563EB", boxShadow: "0 4px 14px rgba(37, 99, 235, 0.15)", transform: "translateY(-1px)" },
        },
        "@keyframes androidPush3": {
          "0%, 60%, 100%": { borderColor: "#E2E8F0", boxShadow: "none", transform: "translateY(0)" },
          "70%, 90%": { borderColor: "#7C3AED", boxShadow: "0 4px 14px rgba(124, 58, 237, 0.14)", transform: "translateY(-1px)" },
        },
      }}
    >
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "1fr auto 1.25fr" },
          gap: 1.25,
          alignItems: "center",
        }}
      >
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 1.5, sm: 1.75 },
            borderRadius: "14px",
            bgcolor: "#FFFFFF",
            borderColor: "rgba(3, 199, 90, 0.32)",
            minWidth: 0,
          }}
        >
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.15 }}>
            <Box
              sx={{
                width: 44,
                height: 44,
                borderRadius: "12px",
                bgcolor: "#2B282C",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
                overflow: "hidden",
              }}
            >
              <Box
                component="img"
                src="/bojogae-icon.png"
                alt="보조개 앱 아이콘"
                sx={{ width: "100%", height: "100%", objectFit: "contain", p: 0.4 }}
              />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle2" fontWeight={900} color="#0F172A" sx={{ lineHeight: 1.25, wordBreak: "keep-all" }}>
                보조개 Android 앱
              </Typography>
              <Chip
                size="small"
                icon={<GooglePlayIcon size={12} />}
                label="Google Play"
                sx={{
                  mt: 0.45,
                  height: 20,
                  bgcolor: "#F1F5F9",
                  color: "#0F172A",
                  fontSize: 10.5,
                  fontWeight: 800,
                  "& .MuiChip-icon": { ml: 0.6 },
                }}
              />
            </Box>
          </Stack>

          <Stack direction="row" flexWrap="wrap" gap={0.65} useFlexGap>
            {["고객등록 완료 알림", "OTP 즉시 알림", "보고서·팩스 알림"].map((label) => (
              <Chip
                key={label}
                size="small"
                label={label}
                sx={{
                  height: 22,
                  bgcolor: "#ECFDF5",
                  color: "#006E43",
                  border: "1px solid rgba(3, 199, 90, 0.24)",
                  fontSize: 11,
                  fontWeight: 800,
                }}
              />
            ))}
          </Stack>
        </Paper>

        <Stack alignItems="center" justifyContent="center">
          <Box
            sx={{
              width: 30,
              height: 30,
              borderRadius: "50%",
              bgcolor: "#ECFDF5",
              color: "#03C75A",
              display: "grid",
              placeItems: "center",
              border: "1px solid rgba(3, 199, 90, 0.3)",
            }}
          >
            <ArrowForwardRoundedIcon
              sx={{
                fontSize: 17,
                transform: { xs: "rotate(90deg)", sm: "none" },
              }}
            />
          </Box>
        </Stack>

        <Paper
          variant="outlined"
          sx={{
            p: { xs: 1.25, sm: 1.5 },
            borderRadius: "16px",
            bgcolor: "#0F172A",
            borderColor: "#1E293B",
            minWidth: 0,
          }}
        >
          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1, px: 0.25 }}>
            <Stack direction="row" alignItems="center" spacing={0.6}>
              <PhoneAndroidRoundedIcon sx={{ fontSize: 14, color: "#34D399" }} />
              <Typography variant="caption" fontWeight={850} sx={{ color: "#E2E8F0", fontSize: 11 }}>
                실시간 푸시 알림 미리보기
              </Typography>
            </Stack>
            <Box
              sx={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                bgcolor: "#03C75A",
                boxShadow: "0 0 0 3px rgba(3, 199, 90, 0.25)",
              }}
            />
          </Stack>

          <Stack spacing={0.8}>
            {notifications.map((item) => {
              const IconComp = item.icon;
              return (
                <Box
                  key={item.title}
                  sx={{
                    p: 1,
                    borderRadius: "11px",
                    bgcolor: "#FFFFFF",
                    border: "1.5px solid #E2E8F0",
                    animation: `${item.anim} 6s ease-in-out infinite`,
                    ...REDUCED_MOTION_SX,
                  }}
                >
                  <Stack direction="row" alignItems="flex-start" spacing={0.85} sx={{ minWidth: 0 }}>
                    <Box
                      sx={{
                        width: 26,
                        height: 26,
                        borderRadius: "8px",
                        bgcolor: item.badgeBg,
                        display: "grid",
                        placeItems: "center",
                        flexShrink: 0,
                        mt: 0.15,
                      }}
                    >
                      <IconComp sx={{ fontSize: 15, color: item.iconColor }} />
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={0.75} flexWrap="wrap">
                        <Typography variant="caption" fontWeight={900} color="#0F172A" sx={{ fontSize: 11.5, lineHeight: 1.3, wordBreak: "keep-all" }}>
                          {item.title}
                        </Typography>
                        <Box
                          component="span"
                          sx={{
                            px: 0.7,
                            py: 0.1,
                            borderRadius: 99,
                            bgcolor: item.badgeBg,
                            color: item.badgeColor,
                            fontSize: 9.5,
                            fontWeight: 900,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {item.badge}
                        </Box>
                      </Stack>
                      <Typography variant="caption" sx={{ display: "block", color: "#475569", fontSize: 10.5, mt: 0.2, lineHeight: 1.35, wordBreak: "keep-all" }}>
                        {item.body}
                      </Typography>
                    </Box>
                  </Stack>
                </Box>
              );
            })}
          </Stack>
        </Paper>
      </Box>

      <Paper
        variant="outlined"
        sx={{
          p: { xs: 1.25, sm: 1.5 },
          borderRadius: "12px",
          bgcolor: isAndroidWebView ? "#F8FAFC" : "#ECFDF5",
          borderColor: isAndroidWebView ? "#CBD5E1" : "rgba(3, 199, 90, 0.35)",
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          alignItems: { xs: "stretch", sm: "center" },
          justifyContent: "space-between",
          gap: 1.25,
        }}
      >
        {isAndroidWebView ? (
          <>
            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
              <Chip
                size="small"
                icon={<CheckCircleRoundedIcon sx={{ fontSize: "14px !important", color: "#006E43 !important" }} />}
                label="현재 보조개 Android 앱을 사용 중입니다"
                sx={{
                  bgcolor: "#ECFDF5",
                  color: "#006E43",
                  border: "1px solid rgba(3, 199, 90, 0.28)",
                  fontWeight: 850,
                  fontSize: 11.5,
                }}
              />
            </Stack>
            <Button
              component={RouterLink}
              to="/profile"
              onClick={() => onNavigate?.()}
              variant="contained"
              startIcon={<SettingsRoundedIcon />}
              sx={{
                borderRadius: "10px",
                fontWeight: 850,
                bgcolor: "#121314",
                "&:hover": { bgcolor: "#006E43" },
                width: { xs: "100%", sm: "auto" },
                whiteSpace: "nowrap",
              }}
            >
              내 정보에서 알림 설정 확인하기
            </Button>
          </>
        ) : (
          <>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" fontWeight={900} color="#065F46" sx={{ wordBreak: "keep-all" }}>
                지금 설치하고 작업 완료 알림을 바로 받아보세요
              </Typography>
              <Typography variant="caption" sx={{ display: "block", color: "#047857", fontWeight: 650, mt: 0.2, wordBreak: "keep-all" }}>
                로그인 후 알림 허용만 누르면 즉시 연동됩니다.
              </Typography>
            </Box>
            <Button
              component="a"
              href={ANDROID_APP_PLAY_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              variant="contained"
              startIcon={<GooglePlayIcon size={17} />}
              sx={{
                borderRadius: "10px",
                fontWeight: 850,
                px: 2,
                py: 1,
                bgcolor: "#121314",
                color: "#FFFFFF",
                "&:hover": { bgcolor: "#006E43" },
                width: { xs: "100%", sm: "auto" },
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
            >
              Google Play에서 보조개 앱 다운로드 · 무료 설치 ↗
            </Button>
          </>
        )}
      </Paper>
    </Stack>
  );
}

function AndroidAppNotificationsDemo() {
  const cards = [
    {
      title: "보험사 고객등록 OTP · 완료 · 오류",
      desc: "SMS 인증번호(OTP) 요청과 고객등록 완료·오류 결과를 가장 먼저 알려드립니다.",
      tag: "앱 기본 ON",
      tagBg: "#DCFCE7",
      tagColor: "#006E43",
      border: "rgba(3, 199, 90, 0.3)",
      icon: VerifiedUserRoundedIcon,
      iconColor: "#059669",
      iconBg: "#ECFDF5",
    },
    {
      title: "보험금 청구 팩스 전송 결과",
      desc: "팩스 전송 완료·실패 및 결과 확인이 필요한 순간 바로 알림으로 확인하세요.",
      tag: "앱 기본 ON",
      tagBg: "#DCFCE7",
      tagColor: "#006E43",
      border: "rgba(3, 199, 90, 0.3)",
      icon: ReceiptLongRoundedIcon,
      iconColor: "#0284C7",
      iconBg: "#E0F2FE",
    },
    {
      title: "AI 보고서 완성 · 실패",
      desc: "기다릴 필요 없이 보고서 생성이 끝나면 바로 알림을 눌러 열어볼 수 있습니다.",
      tag: "내 정보에서 ON 가능",
      tagBg: "#EEF2FF",
      tagColor: "#3730A3",
      border: "#C7D2FE",
      icon: DescriptionRoundedIcon,
      iconColor: "#4F46E5",
      iconBg: "#EEF2FF",
    },
    {
      title: "문의 답변 · 환불 · 새 공지",
      desc: "남겨주신 문의·건의 답변, 환불 처리 결과, 정기결제·승인·공지 알림을 지원합니다.",
      tag: "내 정보에서 ON 가능",
      tagBg: "#EEF2FF",
      tagColor: "#3730A3",
      border: "#C7D2FE",
      icon: NotificationsActiveRoundedIcon,
      iconColor: "#7C3AED",
      iconBg: "#F5F3FF",
    },
  ];

  const steps = [
    { num: "1", title: "Google Play 앱 설치", desc: "보조개 Android 앱 다운로드" },
    { num: "2", title: "로그인 후 앱 알림 허용", desc: "푸시 알림 권한 동의" },
    { num: "3", title: "원하는 알림 선택", desc: "내 정보 > 알림 설정" },
  ];

  return (
    <Stack spacing={1.25}>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" },
          gap: 1.1,
        }}
      >
        {cards.map((card) => {
          const IconComp = card.icon;
          return (
            <Paper
              key={card.title}
              variant="outlined"
              sx={{
                p: 1.35,
                borderRadius: "12px",
                bgcolor: "#FFFFFF",
                borderColor: card.border,
                minWidth: 0,
              }}
            >
              <Stack direction="row" spacing={1} alignItems="flex-start" justifyContent="space-between" sx={{ mb: 0.7 }}>
                <Box
                  sx={{
                    width: 32,
                    height: 32,
                    borderRadius: "9px",
                    bgcolor: card.iconBg,
                    display: "grid",
                    placeItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <IconComp sx={{ fontSize: 18, color: card.iconColor }} />
                </Box>
                <Chip
                  size="small"
                  label={card.tag}
                  sx={{
                    height: 20,
                    bgcolor: card.tagBg,
                    color: card.tagColor,
                    fontSize: 10,
                    fontWeight: 850,
                    "& .MuiChip-label": { px: 0.8 },
                  }}
                />
              </Stack>
              <Typography variant="caption" fontWeight={900} color="#0F172A" sx={{ display: "block", fontSize: 12.5, wordBreak: "keep-all" }}>
                {card.title}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.35, lineHeight: 1.5, wordBreak: "keep-all" }}>
                {card.desc}
              </Typography>
            </Paper>
          );
        })}
      </Box>

      <Paper
        variant="outlined"
        sx={{
          p: { xs: 1.25, sm: 1.5 },
          borderRadius: "12px",
          bgcolor: "#FFFFFF",
          borderColor: "#E2E8F0",
        }}
      >
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
            gap: 1,
          }}
        >
          {steps.map((step) => (
            <Stack
              key={step.num}
              direction="row"
              spacing={1}
              alignItems="center"
              sx={{
                p: 0.9,
                borderRadius: "10px",
                bgcolor: "#F8FAFC",
                border: "1px solid #EEF2F6",
                minWidth: 0,
              }}
            >
              <Box
                component="span"
                sx={{
                  width: 24,
                  height: 24,
                  borderRadius: "50%",
                  bgcolor: "#03C75A",
                  color: "#FFFFFF",
                  fontSize: 12,
                  fontWeight: 900,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                {step.num}
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" fontWeight={900} color="#0F172A" sx={{ display: "block", fontSize: 11.5, wordBreak: "keep-all" }}>
                  {step.title}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", fontSize: 10.5, wordBreak: "keep-all" }}>
                  {step.desc}
                </Typography>
              </Box>
            </Stack>
          ))}
        </Box>
      </Paper>
    </Stack>
  );
}

export default function AndroidAppNoticeVisual({ demoKey, highlight, onNavigate }) {
  const resolvedHighlight = highlight || ANDROID_DEMO_HIGHLIGHTS[demoKey];
  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 1.25, sm: 2 },
        borderRadius: "16px",
        bgcolor: "#F1F5F9",
        borderColor: "rgba(15, 23, 42, 0.1)",
        minWidth: 0,
      }}
    >
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        flexWrap="wrap"
        gap={0.75}
        sx={{ mb: 1.25 }}
      >
        <AndroidDemoBadge
          label={demoKey === "android-app-notifications" ? "알림 종류 · 시작 방법" : "Android 앱 출시 안내"}
        />
        {resolvedHighlight && (
          <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 750, wordBreak: "keep-all" }}>
            {resolvedHighlight}
          </Typography>
        )}
      </Stack>

      {demoKey === "android-app-overview" && <AndroidAppOverviewDemo onNavigate={onNavigate} />}
      {demoKey === "android-app-notifications" && <AndroidAppNotificationsDemo />}
    </Paper>
  );
}
