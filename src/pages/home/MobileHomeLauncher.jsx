/* eslint-disable react/prop-types */
import BalanceAction from "../profile/BalanceAction";
import { isAndroidWebView } from "@/utils/android-webview";
import {
  ANDROID_APP_DOWNLOAD_LABEL,
  ANDROID_APP_PLAY_STORE_URL,
} from "@/constants/android-app";
import GooglePlayIcon from "@/components/GooglePlayIcon";
import { Box, Button, Chip, Paper, Stack, Typography } from "@mui/material";
import { Link } from "react-router-dom";
import AccountBalanceOutlinedIcon from "@mui/icons-material/AccountBalanceOutlined";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import AdminPanelSettingsOutlinedIcon from "@mui/icons-material/AdminPanelSettingsOutlined";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import CalculateOutlinedIcon from "@mui/icons-material/CalculateOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import ChatBubbleOutlineRoundedIcon from "@mui/icons-material/ChatBubbleOutlineRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import EditNoteRoundedIcon from "@mui/icons-material/EditNoteRounded";
import EventNoteOutlinedIcon from "@mui/icons-material/EventNoteOutlined";
import FolderSharedOutlinedIcon from "@mui/icons-material/FolderSharedOutlined";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import HelpOutlineOutlinedIcon from "@mui/icons-material/HelpOutlineOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import ManageAccountsOutlinedIcon from "@mui/icons-material/ManageAccountsOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import SupportAgentOutlinedIcon from "@mui/icons-material/SupportAgentOutlined";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";

const CORE_FEATURES = [
  {
    key: "customers",
    title: "내 고객 관리",
    desc: "고객 목록 · 주변 지도",
    to: "/crm/customers",
    icon: PeopleAltOutlinedIcon,
    color: "#4F46E5",
    bg: "#EEF2FF",
  },
  {
    key: "insurer_registration",
    title: "보험사 고객등록",
    desc: "19개사 자동등록 · KB보장분석",
    to: "/insurer-registration/apply",
    icon: SmartToyOutlinedIcon,
    color: "#2563EB",
    bg: "#EFF6FF",
    defaultBadge: { label: "BETA", color: "#1D4ED8", bg: "#DBEAFE" },
  },
  {
    key: "contracts",
    title: "내 계약 관리",
    desc: "계약 현황 · 갱신 관리",
    to: "/crm/contracts",
    icon: DescriptionOutlinedIcon,
    color: "#0284C7",
    bg: "#E0F2FE",
  },
  {
    key: "documents",
    title: "고객 문서함",
    desc: "보장분석 PDF · 고객 서류",
    to: "/crm/documents",
    icon: FolderSharedOutlinedIcon,
    color: "#0D9488",
    bg: "#CCFBF1",
    defaultBadge: { label: "NEW", color: "#0F766E", bg: "#CCFBF1" },
  },
  {
    key: "claims",
    title: "보험금 청구",
    desc: "모바일 팩스 0꼬막 · 청구내역",
    to: "/claims/new",
    icon: ReceiptLongOutlinedIcon,
    color: "#059669",
    bg: "#ECFDF5",
  },
  {
    key: "tasks",
    title: "할 일 · 방문 일정",
    desc: "오늘 일정 · 고객 이벤트",
    to: "/crm/tasks",
    icon: EventNoteOutlinedIcon,
    color: "#E11D48",
    bg: "#FFF1F2",
  },
  {
    key: "calendar",
    title: "캘린더(달력)",
    desc: "일정 달력 · 구글 양방향 연동",
    to: "/crm/calendar-sync",
    icon: CalendarMonthOutlinedIcon,
    color: "#4338CA",
    bg: "#EEF2FF",
  },
  {
    key: "snippets",
    title: "카톡 상용구·서명",
    desc: "상용구 · 부재카톡 · 서명",
    to: "/kakao-message-templates/snippets",
    icon: ChatBubbleOutlineRoundedIcon,
    color: "#D97706",
    bg: "#FFFBEB",
  },
];

const INSIGHT_FEATURES = [
  {
    key: "assistant",
    title: "보조개 AI",
    desc: "병력 추천 · 주간문자 · 내 CRM",
    to: "/assistant",
    icon: AutoAwesomeRoundedIcon,
    color: "#6B38FB",
    bg: "#F5F3FF",
    badge: { label: "BETA", color: "#5B21B6", bg: "#EDE9FE" },
  },
  {
    key: "insurance_knowledge",
    title: "보험 지식 · 상담자료",
    desc: "A4 안내서 21종 · PDF 인쇄/공유",
    to: "/boards/insurance-knowledge",
    icon: MenuBookOutlinedIcon,
    color: "#6B38FB",
    bg: "#F5F3FF",
    badge: { label: "21종", color: "#5B21B6", bg: "#EDE9FE" },
  },
  {
    key: "trends",
    title: "설계 트렌드",
    desc: "비통치·간병인 실시간 시세",
    to: "/proposal-trends",
    icon: TrendingUpRoundedIcon,
    color: "#4F46E5",
    bg: "#EEF2FF",
    badge: { label: "NEW", color: "#3730A3", bg: "#E0E7FF" },
  },
  {
    key: "tax",
    title: "세무자동화",
    desc: "장부 · 원천징수 · 경조사 증빙",
    to: "/tax",
    icon: CalculateOutlinedIcon,
    color: "#059669",
    bg: "#ECFDF5",
    badge: { label: "BETA", color: "#047857", bg: "#D1FAE5" },
  },
  {
    key: "insurers",
    title: "보험사 정보·링크",
    desc: "고객센터 · 전산 · 카드납",
    to: "/insurers",
    icon: AccountBalanceOutlinedIcon,
    color: "#7C3AED",
    bg: "#F5F3FF",
  },
  {
    key: "help_contact",
    title: "AI 고객센터",
    desc: "24시간 AI 상담 · 운영자 문의",
    to: "/help/contact",
    icon: SupportAgentOutlinedIcon,
    color: "#0284C7",
    bg: "#E0F2FE",
    badge: { label: "NEW", color: "#0369A1", bg: "#BAE6FD" },
  },
];

const SUPPORT_FEATURES = [
  { title: "내 꼬막", desc: "보유 잔액 · 내역", to: "/my-coins", icon: AccountBalanceWalletOutlinedIcon },
  { title: "요금 안내", desc: "플랜 · 혜택 보기", to: "/plans", icon: InfoOutlinedIcon },
  { title: "게시판 · 소식", desc: "공지 · 업계소식 · 지식", to: "/boards/notices", icon: ArticleOutlinedIcon },
  { title: "환불 · 개선 건의", desc: "건의 · 환불 요청", to: "/document-suggestions", icon: EditNoteRoundedIcon },
  { title: "도움말 · FAQ", desc: "자주 묻는 질문 · 문의", to: "/help/faq", icon: HelpOutlineOutlinedIcon },
  { title: "내 정보 수정", desc: "계정 · 구독 설정", to: "/profile", icon: ManageAccountsOutlinedIcon },
];

function getCoreBadge(key, stats, hasPoints, defaultBadge) {
  if (!hasPoints || !stats) return defaultBadge || null;
  const crm = stats.crm;
  const insurer = stats.insurer;
  const vault = stats.vault;
  const calendar = stats.calendar;

  if (key === "customers" && typeof crm?.customers === "number") {
    return { label: `${crm.customers.toLocaleString("ko-KR")}명`, color: "#3730A3", bg: "#EEF2FF" };
  }
  if (key === "insurer_registration") {
    if (insurer?.needsAttentionCount > 0) {
      return { label: `대기 ${insurer.needsAttentionCount}`, color: "#991B1B", bg: "#FEE2E2" };
    }
    if (insurer?.activeCount > 0) {
      return { label: `진행 ${insurer.activeCount}`, color: "#1D4ED8", bg: "#DBEAFE" };
    }
    return defaultBadge;
  }
  if (key === "contracts" && typeof crm?.contracts === "number") {
    return { label: `${crm.contracts.toLocaleString("ko-KR")}건`, color: "#0369A1", bg: "#E0F2FE" };
  }
  if (key === "documents" && typeof vault?.total === "number") {
    return { label: `${vault.total.toLocaleString("ko-KR")}건`, color: "#0F766E", bg: "#CCFBF1" };
  }
  if (key === "tasks") {
    const overdue = Number(crm?.overdue?.total || 0);
    const today = Number(crm?.today?.total || 0);
    if (overdue > 0) {
      return { label: `초과 ${overdue}`, color: "#BE123C", bg: "#FFE4E6" };
    }
    if (today > 0) {
      return { label: `오늘 ${today}`, color: "#047857", bg: "#D1FAE5" };
    }
  }
  if (key === "calendar" && calendar?.connected) {
    return { label: "연동됨", color: "#047857", bg: "#D1FAE5" };
  }
  return defaultBadge || null;
}

export default function MobileHomeLauncher({
  user,
  balance,
  action,
  promptCount,
  favoriteCount,
  stats,
  hasPoints = false,
  onOpenDashboard,
}) {
  const displayName = user?.display_name || user?.name || "설계사";
  const supportItems = SUPPORT_FEATURES.filter(item => !isAndroidWebView || item.to !== "/plans");
  if (user?.group_role === "LEADER") {
    supportItems.push({ title: "조직 관리", desc: "구성원 · 꼬막 배분", to: "/group", icon: GroupOutlinedIcon });
  }
  if (user?.role === "ADMIN") {
    supportItems.push({ title: "관리자 대시보드", desc: "통계 · 운영 현황", to: "/admin/dashboard", icon: AdminPanelSettingsOutlinedIcon });
  }

  const portal = stats?.portal || null;
  const unreadChatCount = hasPoints ? Number(portal?.unreadChatCount || 0) : 0;
  const pendingPortalClaims = hasPoints ? Number(portal?.pendingClaims || 0) : 0;
  const attentionCount = hasPoints ? Number(stats?.insurer?.needsAttentionCount || 0) : 0;
  const overdueCount = hasPoints ? Number(stats?.crm?.overdue?.total || 0) : 0;
  const todayCount = hasPoints ? Number(stats?.crm?.today?.total || 0) : 0;
  const showAlerts =
    unreadChatCount > 0 ||
    pendingPortalClaims > 0 ||
    attentionCount > 0 ||
    overdueCount > 0 ||
    todayCount > 0;

  return (
    <Box sx={{ p: 1.75, pb: 3, maxWidth: 640, mx: "auto", minWidth: 0 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1.5} sx={{ mb: 2 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h6" sx={{ fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.25 }}>
            {displayName}님, 무엇을 할까요?
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.4 }}>
            자주 쓰는 기능을 바로 선택해 시작하세요.
          </Typography>
        </Box>
        <Button
          type="button"
          size="small"
          variant="outlined"
          startIcon={<DashboardOutlinedIcon fontSize="small" />}
          onClick={onOpenDashboard}
          sx={{
            flexShrink: 0,
            borderRadius: 99,
            fontWeight: 800,
            whiteSpace: "nowrap",
            px: 1.5,
            minHeight: 36,
            bgcolor: "#FFFFFF",
          }}
        >
          홈 대시보드
        </Button>
      </Stack>

      {balance?.total_points != null && <Paper variant="outlined" sx={{ mb: 1.5, p: 1.5, borderRadius: 3 }}>
        <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center" justifyContent="space-between">
          <Box component={Link} to="/my-coins" sx={{ textDecoration: "none" }}>
            <Typography fontSize={12} fontWeight={800} color="#92400e">보유 꼬막 · 내역 보기 ↗</Typography>
            <Typography fontSize={19} fontWeight={900} color={action === "topup" ? "#c62828" : "#121314"}>
              {balance.total_points.toLocaleString("ko-KR")} 꼬막
            </Typography>
          </Box>
          <BalanceAction action={action} />
        </Stack>
      </Paper>}

      <Paper
        component={Link}
        to="/proposals"
        elevation={0}
        sx={{
          display: "block",
          textDecoration: "none",
          p: 2.25,
          mb: showAlerts ? 1.5 : 2.5,
          borderRadius: "18px",
          background: "linear-gradient(135deg, #121314 0%, #132A21 55%, #006E43 100%)",
          color: "#FFFFFF",
          boxShadow: "0 10px 24px rgba(3, 199, 90, 0.18)",
        }}
      >
        <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 1.25 }}>
          <Chip
            icon={<AutoAwesomeRoundedIcon sx={{ fontSize: "14px !important", color: "#34D399 !important" }} />}
            label="BOJOGAE AI"
            size="small"
            sx={{
              height: 24,
              bgcolor: "rgba(3, 199, 90, 0.2)",
              color: "#6EE7B7",
              border: "1px solid rgba(3, 199, 90, 0.45)",
              fontWeight: 900,
              fontSize: 11,
            }}
          />
          {typeof promptCount === "number" && (
            <Chip
              label={`총 ${promptCount}종`}
              size="small"
              sx={{ height: 24, bgcolor: "rgba(255,255,255,0.12)", color: "#F8FAFC", fontWeight: 750, fontSize: 11 }}
            />
          )}
          {favoriteCount > 0 && (
            <Chip
              label={`즐겨찾기 ${favoriteCount}`}
              size="small"
              sx={{ height: 24, bgcolor: "rgba(245,158,11,0.22)", color: "#FDE68A", fontWeight: 800, fontSize: 11 }}
            />
          )}
        </Stack>

        <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1.5}>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 19, fontWeight: 900, letterSpacing: "-0.02em", color: "#FFFFFF" }}>
              보고서 만들기
            </Typography>
            <Typography variant="caption" sx={{ color: "#CBD5E1", display: "block", mt: 0.35, lineHeight: 1.4 }}>
              AI 자동 추천 · 보장분석 · 리모델링 · 청구 보고서
            </Typography>
          </Box>
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: "50%",
              bgcolor: "#03C75A",
              color: "#FFFFFF",
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            <ArrowForwardRoundedIcon fontSize="small" />
          </Box>
        </Stack>
      </Paper>

      <Paper
        elevation={0}
        sx={{
          overflow: "hidden",
          mb: showAlerts ? 1.25 : 2,
          borderRadius: "16px",
          background: "linear-gradient(135deg, #EFF6FF 0%, #ECFEFF 100%)",
          border: "1px solid #93C5FD",
          transition: "border-color 140ms ease, transform 140ms ease",
          "&:hover": { borderColor: "#0284C7", transform: "translateY(-1px)" },
        }}
      >
        <Box
          component={Link}
          to={unreadChatCount > 0 ? "/crm/portal?tab=chat" : "/crm/portal"}
          sx={{
            display: "block",
            textDecoration: "none",
            p: 1.75,
            pb: 1.25,
          }}
        >
          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1.25}>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
            <Box
              sx={{
                width: 42,
                height: 42,
                borderRadius: "13px",
                background: "linear-gradient(135deg, #0284C7 0%, #0D9488 100%)",
                color: "#FFFFFF",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <ForumOutlinedIcon fontSize="small" />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={0.6} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="body2" fontWeight={900} color="#0F172A" sx={{ wordBreak: "keep-all" }}>
                  고객 포털 (1:1 상담)
                </Typography>
                <Chip
                  label="NEW"
                  size="small"
                  sx={{
                    height: 18,
                    fontSize: 10,
                    fontWeight: 900,
                    bgcolor: "#0284C7",
                    color: "#FFFFFF",
                    "& .MuiChip-label": { px: 0.7 },
                  }}
                />
                {hasPoints && unreadChatCount > 0 ? (
                  <Chip
                    label={`새 톡 ${unreadChatCount}건`}
                    size="small"
                    sx={{
                      height: 18,
                      fontSize: 10,
                      fontWeight: 900,
                      bgcolor: "#E11D48",
                      color: "#FFFFFF",
                      "& .MuiChip-label": { px: 0.7 },
                    }}
                  />
                ) : hasPoints && portal?.linkedCustomers > 0 ? (
                  <Chip
                    label={`연결 ${portal.linkedCustomers}명`}
                    size="small"
                    sx={{
                      height: 18,
                      fontSize: 10,
                      fontWeight: 850,
                      bgcolor: "#E0F2FE",
                      color: "#0369A1",
                      "& .MuiChip-label": { px: 0.7 },
                    }}
                  />
                ) : null}
              </Stack>
              <Typography
                variant="caption"
                sx={{ display: "block", color: "#334155", mt: 0.3, lineHeight: 1.35, wordBreak: "keep-all" }}
              >
                내 얼굴 앱 아이콘 · 실시간 1:1 채팅 · 디지털 명함 · 모바일 청구
              </Typography>
            </Box>
          </Stack>
          <ChevronRightRoundedIcon sx={{ color: "#0369A1", flexShrink: 0 }} />
          </Stack>
        </Box>
        <Box
          component="a"
          href="https://youtu.be/etYIP8ziCEc"
          target="_blank"
          rel="noopener noreferrer"
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            px: 1.75,
            py: 0.9,
            borderTop: "1px solid #BFDBFE",
            bgcolor: "rgba(255, 255, 255, 0.72)",
            textDecoration: "none",
            color: "#B91C1C",
            fontSize: 12,
            fontWeight: 800,
            "&:hover": { bgcolor: "#FEF2F2" },
          }}
        >
          <span>▶ 2분 사용법 영상으로 바로 배우기</span>
          <span style={{ fontSize: 11, color: "#64748B", fontWeight: 700 }}>YouTube ↗</span>
        </Box>
      </Paper>

      {showAlerts && (
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2.25 }}>
          {unreadChatCount > 0 && (
            <Chip
              component={Link}
              to="/crm/portal?tab=chat"
              clickable
              label={`미읽은 고객 1:1 톡 ${unreadChatCount}건`}
              size="small"
              sx={{
                bgcolor: "#FFF1F2",
                color: "#BE123C",
                border: "1px solid #FECDD3",
                fontWeight: 850,
                fontSize: 12,
                height: 30,
              }}
            />
          )}
          {pendingPortalClaims > 0 && (
            <Chip
              component={Link}
              to="/crm/portal?tab=claims"
              clickable
              label={`포털 청구 접수 대기 ${pendingPortalClaims}건`}
              size="small"
              sx={{
                bgcolor: "#EFF6FF",
                color: "#1D4ED8",
                border: "1px solid #BFDBFE",
                fontWeight: 850,
                fontSize: 12,
                height: 30,
              }}
            />
          )}
          {attentionCount > 0 && (
            <Chip
              component={Link}
              to="/insurer-registration/history"
              clickable
              label={`고객등록 인증·ARS 대기 ${attentionCount}건`}
              size="small"
              sx={{
                bgcolor: "#FEF2F2",
                color: "#B91C1C",
                border: "1px solid #FECACA",
                fontWeight: 850,
                fontSize: 12,
                height: 30,
              }}
            />
          )}
          {overdueCount > 0 && (
            <Chip
              component={Link}
              to="/crm/tasks?scope=OVERDUE"
              clickable
              label={`기한 초과 리터치 ${overdueCount}건`}
              size="small"
              sx={{
                bgcolor: "#FFF1F2",
                color: "#BE123C",
                border: "1px solid #FECDD3",
                fontWeight: 850,
                fontSize: 12,
                height: 30,
              }}
            />
          )}
          {todayCount > 0 && (
            <Chip
              component={Link}
              to="/crm/tasks?scope=TODAY"
              clickable
              label={`오늘 일정 ${todayCount}건`}
              size="small"
              sx={{
                bgcolor: "#ECFDF5",
                color: "#047857",
                border: "1px solid #A7F3D0",
                fontWeight: 850,
                fontSize: 12,
                height: 30,
              }}
            />
          )}
        </Stack>
      )}

      {!isAndroidWebView && (
        <Paper
          component="a"
          href={ANDROID_APP_PLAY_STORE_URL}
          target="_blank"
          rel="noopener noreferrer"
          variant="outlined"
          aria-label={ANDROID_APP_DOWNLOAD_LABEL}
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.25,
            p: 1.5,
            mb: 2.25,
            borderRadius: "16px",
            textDecoration: "none",
            background: "linear-gradient(135deg, #ECFDF5 0%, #F0F9FF 100%)",
            borderColor: "#A7F3D0",
            transition: "border-color 140ms ease, transform 140ms ease",
            "&:hover": { borderColor: "#03C75A", transform: "translateY(-1px)" },
          }}
        >
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: "12px",
                bgcolor: "#121314",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <GooglePlayIcon size={20} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={0.6} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="body2" fontWeight={900} color="#0F172A" sx={{ wordBreak: "keep-all" }}>
                  보조개 Android 앱 다운로드
                </Typography>
                <Chip
                  label="Google Play"
                  size="small"
                  sx={{
                    height: 18,
                    fontSize: 10,
                    fontWeight: 850,
                    bgcolor: "#DCFCE7",
                    color: "#006E43",
                    "& .MuiChip-label": { px: 0.7 },
                  }}
                />
              </Stack>
              <Typography
                variant="caption"
                sx={{ display: "block", color: "#334155", mt: 0.25, lineHeight: 1.35, wordBreak: "keep-all" }}
              >
                고객등록(OTP·완료)·보고서·팩스 완료 알림을 앱으로 바로 받으세요
              </Typography>
            </Box>
          </Stack>
          <Stack direction="row" spacing={0.4} alignItems="center" sx={{ flexShrink: 0 }}>
            <Chip
              label="설치"
              size="small"
              sx={{
                height: 24,
                bgcolor: "#121314",
                color: "#FFFFFF",
                fontWeight: 900,
                fontSize: 11,
                "& .MuiChip-label": { px: 1 },
              }}
            />
            <ArrowForwardRoundedIcon sx={{ fontSize: 16, color: "#006E43" }} />
          </Stack>
        </Paper>
      )}

      <Typography variant="subtitle2" sx={{ fontWeight: 850, color: "#0F172A", mb: 1.25 }}>
        핵심 업무
      </Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1.25, mb: 2.5 }}>
        {CORE_FEATURES.map((item) => {
          const IconComponent = item.icon;
          const badge = getCoreBadge(item.key, stats, hasPoints, item.defaultBadge);
          return (
            <Paper
              key={item.to}
              component={Link}
              to={item.to}
              variant="outlined"
              sx={{
                display: "block",
                textDecoration: "none",
                p: 1.5,
                borderRadius: "16px",
                bgcolor: "#FFFFFF",
                minWidth: 0,
                transition: "border-color 140ms ease, transform 140ms ease",
                "&:hover": { borderColor: "#03C75A" },
              }}
            >
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={0.75} sx={{ mb: 1 }}>
                <Box
                  sx={{
                    width: 36,
                    height: 36,
                    borderRadius: 2.25,
                    bgcolor: item.bg,
                    color: item.color,
                    display: "grid",
                    placeItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <IconComponent fontSize="small" />
                </Box>
                {badge && (
                  <Box
                    component="span"
                    sx={{
                      px: 0.85,
                      py: 0.25,
                      borderRadius: 99,
                      bgcolor: badge.bg,
                      color: badge.color,
                      fontSize: 10,
                      fontWeight: 900,
                      lineHeight: 1.35,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {badge.label}
                  </Box>
                )}
              </Stack>
              <Typography variant="body2" fontWeight={850} color="#0F172A" noWrap>
                {item.title}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25, lineHeight: 1.35 }}>
                {item.desc}
              </Typography>
            </Paper>
          );
        })}
      </Box>

      <Typography variant="subtitle2" sx={{ fontWeight: 850, color: "#0F172A", mb: 1.25 }}>
        AI · 상담자료 · 시장 분석 · 세무
      </Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1.25, mb: 2.5 }}>
        {INSIGHT_FEATURES.map((item) => {
          const IconComponent = item.icon;
          return (
            <Paper
              key={item.to}
              component={Link}
              to={item.to}
              variant="outlined"
              sx={{
                display: "block",
                textDecoration: "none",
                p: 1.5,
                borderRadius: "16px",
                bgcolor: "#FFFFFF",
                minWidth: 0,
                transition: "border-color 140ms ease, transform 140ms ease",
                "&:hover": { borderColor: "#03C75A" },
              }}
            >
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={0.75} sx={{ mb: 1 }}>
                <Box
                  sx={{
                    width: 34,
                    height: 34,
                    borderRadius: 2.25,
                    bgcolor: item.bg,
                    color: item.color,
                    display: "grid",
                    placeItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <IconComponent fontSize="small" />
                </Box>
                {item.badge && (
                  <Box
                    component="span"
                    sx={{
                      px: 0.85,
                      py: 0.25,
                      borderRadius: 99,
                      bgcolor: item.badge.bg,
                      color: item.badge.color,
                      fontSize: 10,
                      fontWeight: 900,
                      lineHeight: 1.35,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {item.badge.label}
                  </Box>
                )}
              </Stack>
              <Typography variant="body2" fontWeight={850} color="#0F172A" noWrap>
                {item.title}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25, lineHeight: 1.35 }}>
                {item.desc}
              </Typography>
            </Paper>
          );
        })}
      </Box>

      <Typography variant="subtitle2" sx={{ fontWeight: 850, color: "#0F172A", mb: 1.25 }}>
        계정 · 소식 · 지원
      </Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1, mb: 2.5 }}>
        {supportItems.map((item) => {
          const IconComponent = item.icon;
          return (
            <Paper
              key={item.to}
              component={Link}
              to={item.to}
              variant="outlined"
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.1,
                textDecoration: "none",
                p: 1.35,
                borderRadius: "14px",
                bgcolor: "#FFFFFF",
                minWidth: 0,
                "&:hover": { borderColor: "#03C75A" },
              }}
            >
              <Box
                sx={{
                  width: 32,
                  height: 32,
                  borderRadius: 2,
                  bgcolor: "#F1F5F9",
                  color: "#475569",
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                <IconComponent sx={{ fontSize: 18 }} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" fontWeight={800} color="#0F172A" noWrap>
                  {item.title}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", fontSize: 11 }} noWrap>
                  {item.desc}
                </Typography>
              </Box>
            </Paper>
          );
        })}
      </Box>

      <Paper
        component="button"
        type="button"
        variant="outlined"
        onClick={onOpenDashboard}
        sx={{
          width: "100%",
          p: 1.75,
          borderRadius: "16px",
          bgcolor: "#F8FAFC",
          borderColor: "divider",
          textAlign: "left",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
          "&:hover": { borderColor: "#03C75A", bgcolor: "#ECFDF5" },
        }}
      >
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: "14px",
              bgcolor: "#FFFFFF",
              border: "1px solid #E2E8F0",
              color: "#03C75A",
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            <DashboardOutlinedIcon fontSize="small" />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" fontWeight={850} color="#0F172A">
              홈 대시보드 보기
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
              배너 · 신규 업무 통계 · 인기 보고서 · 고객 이벤트
            </Typography>
          </Box>
        </Stack>
        <ChevronRightRoundedIcon sx={{ color: "#64748B", flexShrink: 0 }} />
      </Paper>
    </Box>
  );
}
