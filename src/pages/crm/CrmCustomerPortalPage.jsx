import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AddPhotoAlternateRoundedIcon from "@mui/icons-material/AddPhotoAlternateRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import ChatRoundedIcon from "@mui/icons-material/ChatRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import DoneAllRoundedIcon from "@mui/icons-material/DoneAllRounded";
import EventAvailableRoundedIcon from "@mui/icons-material/EventAvailableRounded";
import GroupRoundedIcon from "@mui/icons-material/GroupRounded";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import PersonAddAlt1RoundedIcon from "@mui/icons-material/PersonAddAlt1Rounded";
import PhoneIphoneRoundedIcon from "@mui/icons-material/PhoneIphoneRounded";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import PlayCircleFilledRoundedIcon from "@mui/icons-material/PlayCircleFilledRounded";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SavingsRoundedIcon from "@mui/icons-material/SavingsRounded";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import ShareRoundedIcon from "@mui/icons-material/ShareRounded";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import BojogaeTalkButton from "@/components/BojogaeTalkButton";
import { Page, Panel, Empty } from "./CrmShared";
import CrmPortalChatPanel from "./CrmPortalChatPanel";
import PortalAvatarCropDialog from "./PortalAvatarCropDialog";
import PortalConsentReceiptDialog from "./PortalConsentReceiptDialog";
import { PortalCustomerInviteDialog } from "./PortalCustomerInviteButton";
import { dateTime } from "./crm-utils";
import {
  crmPortalClaimFileUrl,
  crmPortalClaimToDraft,
  crmPortalCreateLink,
  crmPortalDeleteAvatar,
  crmPortalGetClaim,
  crmPortalListAlerts,
  crmPortalListBookings,
  crmPortalListClaims,
  crmPortalListCoverageChecks,
  crmPortalListEngagements,
  crmPortalListLinks,
  crmPortalListPensionIntakes,
  crmPortalListReferrals,
  crmPortalMarkAlertsRead,
  crmPortalOverview,
  crmPortalReplyCoverageCheck,
  crmPortalRevokeLink,
  crmPortalRotateLink,
  crmPortalUpdateBookingStatus,
  crmPortalUpdateClaimStatus,
  crmPortalUpdateProfile,
  crmPortalUpdateReferralStatus,
  crmPortalUploadAvatar,
  portalAssetUrl,
  portalError,
} from "@/services/customer-portal-service";
import { formatDwellDuration } from "@/utils/portal-pwa";

const CrmCustomerPickerDialog = lazy(() =>
  import("@/pages/insurer-automation/CrmCustomerPickerDialog"),
);

const TAB_KEYS = ["alerts", "chat", "claims", "radar", "links", "pension", "care", "settings"];

const PORTAL_GUIDE_VIDEO_URL = "https://youtu.be/etYIP8ziCEc";
const PORTAL_GUIDE_VIDEO_EMBED_URL = "https://www.youtube.com/embed/etYIP8ziCEc?rel=0&autoplay=1";
const PORTAL_GUIDE_VIDEO_THUMB = "/images/portal-1on1-video-thumb.jpg";
const PORTAL_GUIDE_VIDEO_DISMISS_KEY = "bojogae-portal-guide-video-dismissed";

function SectionPanel({ title, actions, children }) { // eslint-disable-line react/prop-types
  return (
    <Panel>
      {(title || actions) && (
        <Stack
          direction={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "flex-start", sm: "center" }}
          gap={1}
          sx={{ mb: 1.5 }}
        >
          {title && (
            <Typography variant="subtitle1" fontWeight={800}>
              {title}
            </Typography>
          )}
          {actions && <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>{actions}</Stack>}
        </Stack>
      )}
      {children}
    </Panel>
  );
}

function EmptyNotice({ text, hint }) { // eslint-disable-line react/prop-types
  return (
    <Empty>
      <Box component="span" sx={{ display: "block", fontWeight: 700, color: "text.primary" }}>
        {text}
      </Box>
      {hint && (
        <Box component="span" sx={{ display: "block", fontSize: 13, mt: 0.5, color: "text.secondary" }}>
          {hint}
        </Box>
      )}
    </Empty>
  );
}

const CLAIM_STATUS_OPTIONS = [
  { value: "SUBMITTED", label: "서류 접수 완료" },
  { value: "REVIEWING", label: "설계사 확인 중" },
  { value: "SUPPLEMENT_REQUIRED", label: "추가 서류 요청" },
  { value: "SENT_TO_INSURER", label: "보험사 발송 완료" },
  { value: "PAID", label: "보험금 지급 완료" },
];

const REFERRAL_STATUS_OPTIONS = [
  { value: "APPLIED", label: "상담 신청됨" },
  { value: "CONSULTED", label: "상담 완료" },
  { value: "REWARDED", label: "감사 선물 전달 완료" },
];

export default function CrmCustomerPortalPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab") || "alerts";
  const tab = TAB_KEYS.includes(tabParam) ? tabParam : "alerts";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState({ open: false, severity: "success", message: "" });

  const [overview, setOverview] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [claims, setClaims] = useState([]);
  const [engagements, setEngagements] = useState([]);
  const [links, setLinks] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [referrals, setReferrals] = useState([]);
  const [checks, setChecks] = useState([]);
  const [pensionIntakes, setPensionIntakes] = useState([]);

  // Profile form
  const [profileForm, setProfileForm] = useState({
    slug: "",
    display_name: "",
    title_badge: "",
    affiliation: "",
    bio: "",
    phone: "",
    kakao_open_chat_url: "",
    theme_color: "#1565c0",
    app_short_name: "",
    booking_enabled: true,
    booking_duration_minutes: 30,
    is_public: true,
  });

  // Claim detail dialog
  const [claimDetail, setClaimDetail] = useState(null);
  const [claimStatusDraft, setClaimStatusDraft] = useState("REVIEWING");
  const [claimNoteDraft, setClaimNoteDraft] = useState("");

  // Create link picker, invite dialog & avatar crop
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerCallback, setPickerCallback] = useState(null);
  const [inviteDialog, setInviteDialog] = useState(null);
  const [consentReceiptCustomer, setConsentReceiptCustomer] = useState(null);
  const [cropFile, setCropFile] = useState(null);
  const [setupBannerDismissed, setSetupBannerDismissed] = useState(false);
  const [guideVideoOpen, setGuideVideoOpen] = useState(false);
  const [guideVideoDismissed, setGuideVideoDismissed] = useState(() => {
    try {
      return window.localStorage.getItem(PORTAL_GUIDE_VIDEO_DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });
  const dismissGuideVideo = () => {
    setGuideVideoDismissed(true);
    try {
      window.localStorage.setItem(PORTAL_GUIDE_VIDEO_DISMISS_KEY, "1");
    } catch {
      /* ignore storage errors */
    }
  };
  const [liveUnreadChat, setLiveUnreadChat] = useState(null);
  const chatCustomerIdParam = searchParams.get("customerId");

  // Coverage reply drafts
  const [replyDrafts, setReplyDrafts] = useState({});

  const notify = useCallback((severity, message) => {
    setToast({ open: true, severity, message });
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [ov, al, cl, en, lk, bk, rf, ck, pi] = await Promise.all([
        crmPortalOverview(),
        crmPortalListAlerts(60),
        crmPortalListClaims(),
        crmPortalListEngagements(null, 100),
        crmPortalListLinks(),
        crmPortalListBookings(),
        crmPortalListReferrals(),
        crmPortalListCoverageChecks(),
        crmPortalListPensionIntakes().catch(() => ({ items: [] })),
      ]);
      setOverview(ov);
      if (ov?.profile) {
        setProfileForm({
          slug: ov.profile.slug || "",
          display_name: ov.profile.display_name || "",
          title_badge: ov.profile.title_badge || "",
          affiliation: ov.profile.affiliation || "",
          bio: ov.profile.bio || "",
          phone: ov.profile.phone || "",
          kakao_open_chat_url: ov.profile.kakao_open_chat_url || "",
          theme_color: ov.profile.theme_color || "#1565c0",
          app_short_name: ov.profile.app_short_name || "",
          booking_enabled: Boolean(ov.profile.booking_enabled),
          booking_duration_minutes: ov.profile.booking_duration_minutes || 30,
          is_public: Boolean(ov.profile.is_public),
        });
      }
      setAlerts(al?.items || []);
      setClaims(cl?.items || []);
      setEngagements(en?.items || []);
      setLinks(lk?.items || []);
      setBookings(bk?.items || []);
      setReferrals(rf?.items || []);
      setChecks(ck?.items || []);
      setPensionIntakes(pi?.items || []);
    } catch (err) {
      setError(portalError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const changeTab = (_e, next) => {
    const p = new URLSearchParams(searchParams);
    p.set("tab", next);
    setSearchParams(p, { replace: true });
  };

  const copyText = async (text, msg = "링크를 복사했습니다.") => {
    try {
      await navigator.clipboard.writeText(text);
      notify("success", msg);
    } catch {
      notify("warning", "복사에 실패했습니다. 직접 선택해 복사해 주세요.");
    }
  };

  const handleMarkAllRead = async () => {
    setBusy(true);
    try {
      await crmPortalMarkAlertsRead(null);
      notify("success", "모든 알림을 읽음 처리했습니다.");
      await loadAll();
    } catch (err) {
      notify("error", portalError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleOpenClaim = async (submissionId) => {
    try {
      const detail = await crmPortalGetClaim(submissionId);
      setClaimDetail(detail);
      setClaimStatusDraft(detail.status);
      setClaimNoteDraft(detail.status_note || "");
    } catch (err) {
      notify("error", portalError(err));
    }
  };

  const handleUpdateClaimStatus = async () => {
    if (!claimDetail) return;
    setBusy(true);
    try {
      const updated = await crmPortalUpdateClaimStatus(claimDetail.id, claimStatusDraft, claimNoteDraft);
      setClaimDetail(updated);
      notify("success", "청구 진행 상태를 업데이트했습니다.");
      await loadAll();
    } catch (err) {
      notify("error", portalError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleClaimToDraft = async (submissionId) => {
    setBusy(true);
    try {
      const res = await crmPortalClaimToDraft(submissionId);
      notify("success", "청구서 임시저장으로 변환했습니다. 청구 화면으로 이동합니다.");
      navigate(`/claims/new?draftId=${res.draft_id}`);
    } catch (err) {
      notify("error", portalError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateLinkForCustomer = async (customer) => {
    setPickerOpen(false);
    const pendingCb = pickerCallback;
    setPickerCallback(null);
    if (!customer?.id) return;
    setBusy(true);
    try {
      const link = await crmPortalCreateLink(customer.id);
      await loadAll();
      if (pendingCb) {
        pendingCb(customer, link);
      } else {
        setInviteDialog({ customer, link });
      }
    } catch (err) {
      notify("error", portalError(err));
    } finally {
      setBusy(false);
    }
  };

  const openChatForCustomer = (customerId) => {
    const p = new URLSearchParams(searchParams);
    p.set("tab", "chat");
    if (customerId) p.set("customerId", String(customerId));
    setSearchParams(p, { replace: true });
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await crmPortalUpdateProfile(profileForm);
      notify("success", "디지털 명함 및 고객 포털 설정을 저장했습니다.");
      await loadAll();
    } catch (err) {
      notify("error", portalError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (!allowed.has((file.type || "").toLowerCase())) {
      notify("warning", "JPG, PNG, WEBP 형식의 이미지 파일만 등록할 수 있습니다.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      notify("warning", "프로필 사진은 10MB 이하 파일만 등록할 수 있습니다.");
      return;
    }
    setCropFile(file);
  };

  const handleAvatarCropConfirm = async (croppedFile) => {
    setBusy(true);
    try {
      await crmPortalUploadAvatar(croppedFile);
      setCropFile(null);
      notify("success", "얼굴 영역으로 프로필 사진과 홈 화면 앱 아이콘을 적용했습니다.");
      await loadAll();
    } catch (err) {
      notify("error", portalError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAvatarReset = async () => {
    setBusy(true);
    try {
      await crmPortalDeleteAvatar();
      notify("success", "기본 보조개 아이콘으로 복원했습니다.");
      await loadAll();
    } catch (err) {
      notify("error", portalError(err));
    } finally {
      setBusy(false);
    }
  };

  const stats = overview?.stats || {};
  const unreadChatCount = liveUnreadChat !== null ? liveUnreadChat : (stats.unread_chat_messages ?? 0);
  const publicCardUrl = overview?.profile?.slug ? `${window.location.origin}/m/${overview.profile.slug}` : "";

  return (
    <Page
      title="고객 포털 (1:1 상담)"
      description="디지털 명함, 고객 전용 앱 링크(PWA), 실시간 1:1 채팅, 제안서 열람 레이더, 모바일 보험금 청구 접수, 예약·지인소개·AI 확인을 한곳에서 관리합니다."
      actions={
        <>
          <Button variant="contained" color="secondary" startIcon={<PersonAddAlt1RoundedIcon />} onClick={() => setPickerOpen(true)}>
            고객 링크 발급·톡 발송
          </Button>
          <Button
            variant="outlined"
            startIcon={<PlayCircleFilledRoundedIcon />}
            onClick={() => setGuideVideoOpen(true)}
            sx={{
              borderColor: "#DC2626",
              color: "#DC2626",
              fontWeight: 800,
              "&:hover": { borderColor: "#B91C1C", bgcolor: "#FEF2F2" },
            }}
          >
            2분 사용법 영상
          </Button>
          <Button
            variant={tab === "settings" ? "contained" : "outlined"}
            color="primary"
            startIcon={<SettingsRoundedIcon />}
            onClick={() => changeTab(null, "settings")}
          >
            명함·포털 설정
          </Button>
          <Button
            variant="contained"
            startIcon={<OpenInNewRoundedIcon />}
            component="a"
            href="/crm/portal/preview"
            target="_blank"
            rel="noopener noreferrer"
          >
            고객 화면 미리보기
          </Button>
          {publicCardUrl && (
            <>
              <Button variant="outlined" startIcon={<ContentCopyRoundedIcon />} onClick={() => copyText(publicCardUrl, "내 디지털 명함 주소를 복사했습니다.")}>
                공개 명함 복사
              </Button>
              <Button variant="outlined" startIcon={<OpenInNewRoundedIcon />} component="a" href={publicCardUrl} target="_blank" rel="noopener noreferrer">
                공개 명함 보기
              </Button>
            </>
          )}
          <Button variant="outlined" startIcon={<RefreshRoundedIcon />} onClick={loadAll} disabled={loading || busy}>
            새로고침
          </Button>
        </>
      }
    >
      {error && <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert>}

      {!loading && overview?.profile && !overview.profile.has_avatar && tab !== "settings" && !setupBannerDismissed && (
        <Paper
          variant="outlined"
          sx={{
            mb: 2,
            p: { xs: 1.5, sm: 2 },
            borderRadius: 2.5,
            borderColor: "primary.light",
            background: "linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%)",
          }}
        >
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.5}
            alignItems={{ xs: "flex-start", sm: "center" }}
            justifyContent="space-between"
          >
            <Stack direction="row" spacing={1.25} alignItems="center">
              <Box
                sx={{
                  width: 38,
                  height: 38,
                  borderRadius: 2,
                  bgcolor: "primary.main",
                  color: "#fff",
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                <SettingsRoundedIcon fontSize="small" />
              </Box>
              <Box>
                <Typography variant="subtitle2" fontWeight={800}>
                  아직 내 프로필 사진(앱 아이콘)이 등록되지 않았습니다
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  내 프로필 사진과 명함 정보를 설정하면, 고객 휴대폰 홈 화면에 내 얼굴 아이콘으로 앱이 설치됩니다.
                </Typography>
              </Box>
            </Stack>
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ flexShrink: 0 }}>
              <Button
                size="small"
                variant="contained"
                startIcon={<SettingsRoundedIcon />}
                onClick={() => changeTab(null, "settings")}
              >
                명함 · 사진 설정하러 가기
              </Button>
              <Button
                size="small"
                color="inherit"
                onClick={() => setSetupBannerDismissed(true)}
              >
                닫기
              </Button>
            </Stack>
          </Stack>
        </Paper>
      )}

      {!guideVideoDismissed && (
        <Paper
          variant="outlined"
          sx={{
            mb: 2,
            p: { xs: 1.5, sm: 2 },
            borderRadius: 2.5,
            borderColor: "#FECACA",
            background: "linear-gradient(135deg, #FFF7F7 0%, #FFFFFF 55%, #F8FAFC 100%)",
          }}
        >
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            alignItems={{ xs: "stretch", sm: "center" }}
          >
            <Box
              role="button"
              tabIndex={0}
              aria-label="보조개 고객 포털 · 1:1 상담 2분 사용법 영상 재생"
              onClick={() => setGuideVideoOpen(true)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setGuideVideoOpen(true);
                }
              }}
              sx={{
                position: "relative",
                width: { xs: "100%", sm: 224 },
                aspectRatio: "16 / 9",
                borderRadius: 2,
                overflow: "hidden",
                flexShrink: 0,
                cursor: "pointer",
                bgcolor: "#0F172A",
                boxShadow: "0 4px 14px rgba(15, 23, 42, 0.14)",
                "&:hover .portal-guide-play": { transform: "scale(1.08)" },
              }}
            >
              <Box
                component="img"
                src={PORTAL_GUIDE_VIDEO_THUMB}
                alt="보조개 고객 포털 · 1:1 상담 기능 완벽 안내 썸네일"
                sx={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
              <Box
                sx={{
                  position: "absolute",
                  inset: 0,
                  background: "linear-gradient(180deg, rgba(15,23,42,0.08) 0%, rgba(15,23,42,0.35) 100%)",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <Box
                  className="portal-guide-play"
                  sx={{
                    width: 44,
                    height: 44,
                    borderRadius: "50%",
                    bgcolor: "rgba(220, 38, 38, 0.94)",
                    color: "#FFFFFF",
                    display: "grid",
                    placeItems: "center",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.35)",
                    transition: "transform 160ms ease",
                  }}
                >
                  <PlayArrowRoundedIcon sx={{ fontSize: 28 }} />
                </Box>
              </Box>
              <Box
                component="span"
                sx={{
                  position: "absolute",
                  bottom: 6,
                  right: 6,
                  px: 0.8,
                  py: 0.2,
                  borderRadius: "5px",
                  bgcolor: "rgba(15, 23, 42, 0.86)",
                  color: "#FFFFFF",
                  fontSize: "0.7rem",
                  fontWeight: 800,
                }}
              >
                1:59
              </Box>
            </Box>

            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 0.5 }}>
                <Chip
                  size="small"
                  label="NEW · 2분 사용법 영상"
                  sx={{
                    height: 20,
                    fontSize: 10.5,
                    fontWeight: 900,
                    bgcolor: "#DC2626",
                    color: "#FFFFFF",
                  }}
                />
                <Typography variant="subtitle2" fontWeight={900} color="#0F172A">
                  보조개 고객 포털 · 1:1 상담 기능 완벽 안내
                </Typography>
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ fontSize: 13, lineHeight: 1.5, wordBreak: "keep-all" }}>
                ① 내 정보·설정에서 내 얼굴 사진 등록 → ② 고객 리스트 등록 후 1:1상담 링크 발급 → ③ 카톡형 실시간 채팅·청구·열람 레이더 활용법을 2분 만에 바로 익히세요.
              </Typography>
            </Box>

            <Stack
              direction={{ xs: "row", sm: "column" }}
              spacing={0.75}
              alignItems={{ xs: "center", sm: "stretch" }}
              sx={{ flexShrink: 0 }}
            >
              <Button
                size="small"
                variant="contained"
                startIcon={<PlayArrowRoundedIcon />}
                onClick={() => setGuideVideoOpen(true)}
                sx={{
                  bgcolor: "#DC2626",
                  fontWeight: 800,
                  whiteSpace: "nowrap",
                  "&:hover": { bgcolor: "#B91C1C" },
                }}
              >
                지금 바로 재생
              </Button>
              <Stack direction="row" spacing={0.5} justifyContent="center">
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  component="a"
                  href={PORTAL_GUIDE_VIDEO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  endIcon={<OpenInNewRoundedIcon sx={{ fontSize: "14px !important" }} />}
                  sx={{ fontSize: 11.5, fontWeight: 700, whiteSpace: "nowrap", borderColor: "#CBD5E1" }}
                >
                  YouTube
                </Button>
                <Button
                  size="small"
                  color="inherit"
                  onClick={dismissGuideVideo}
                  sx={{ fontSize: 11.5, fontWeight: 700, minWidth: "auto", px: 1 }}
                >
                  닫기
                </Button>
              </Stack>
            </Stack>
          </Stack>
        </Paper>
      )}

      <Grid container spacing={1.5} sx={{ mb: 2 }}>
        {[
          { label: "미확인 알림", value: stats.unread_alerts ?? 0, color: "error.main", tabTarget: "alerts" },
          { label: "미읽은 채팅", value: unreadChatCount, color: "#d97706", tabTarget: "chat" },
          { label: "연결 고객", value: stats.linked_customers ?? 0, color: "primary.main", tabTarget: "links" },
          { label: "홈화면 설치", value: stats.pwa_installed ?? 0, color: "success.main", tabTarget: "links" },
          { label: "제안서 열람", value: stats.proposal_views ?? 0, color: "info.main", tabTarget: "radar" },
          { label: "대기 청구", value: stats.pending_claims ?? 0, color: "warning.main", tabTarget: "claims" },
          { label: "예정 예약", value: stats.upcoming_bookings ?? 0, color: "secondary.main", tabTarget: "care" },
          { label: "AI 확인대기", value: stats.pending_checks ?? 0, color: "primary.dark", tabTarget: "care" },
        ].map((kpi) => (
          <Grid item xs={6} sm={3} md={1.5} key={kpi.label}>
            <Paper
              variant="outlined"
              onClick={() => changeTab(null, kpi.tabTarget)}
              sx={{ p: 1.5, borderRadius: 2.5, textAlign: "center", cursor: "pointer", "&:hover": { borderColor: "primary.light", bgcolor: "#f8fafc" } }}
            >
              <Typography variant="caption" color="text.secondary" fontWeight={700}>{kpi.label}</Typography>
              <Typography variant="h6" fontWeight={900} sx={{ color: kpi.color, mt: 0.25 }}>{kpi.value}</Typography>
            </Paper>
          </Grid>
        ))}
      </Grid>

      <Paper variant="outlined" sx={{ borderRadius: 2.5, mb: 2, px: 1, py: { xs: 0.75, md: 0 } }}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          alignItems={{ md: "center" }}
          justifyContent="space-between"
          spacing={{ xs: 1, md: 1.5 }}
        >
          <Tabs
            value={tab === "settings" ? false : tab}
            onChange={changeTab}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ minHeight: 50, flex: 1 }}
          >
            <Tab
              value="alerts"
              icon={<NotificationsActiveRoundedIcon fontSize="small" />}
              iconPosition="start"
              label={`실시간 알림 (${stats.unread_alerts || 0})`}
              sx={{ minHeight: 50, fontWeight: 700 }}
            />
            <Tab
              value="chat"
              icon={<ChatRoundedIcon fontSize="small" />}
              iconPosition="start"
              label={`1:1 채팅${unreadChatCount > 0 ? ` (${unreadChatCount})` : ""}`}
              sx={{ minHeight: 50, fontWeight: 700 }}
            />
            <Tab
              value="claims"
              icon={<ReceiptLongRoundedIcon fontSize="small" />}
              iconPosition="start"
              label={`모바일 청구 (${claims.length})`}
              sx={{ minHeight: 50, fontWeight: 700 }}
            />
            <Tab
              value="radar"
              icon={<VisibilityRoundedIcon fontSize="small" />}
              iconPosition="start"
              label={`열람 레이더 (${engagements.length})`}
              sx={{ minHeight: 50, fontWeight: 700 }}
            />
            <Tab
              value="links"
              icon={<GroupRoundedIcon fontSize="small" />}
              iconPosition="start"
              label={`연결 고객 (${links.length})`}
              sx={{ minHeight: 50, fontWeight: 700 }}
            />
            <Tab
              value="care"
              icon={<EventAvailableRoundedIcon fontSize="small" />}
              iconPosition="start"
              label={`예약·소개·AI (${bookings.length + referrals.length + checks.length})`}
              sx={{ minHeight: 50, fontWeight: 700 }}
            />
            <Tab
              value="pension"
              icon={<SavingsRoundedIcon fontSize="small" />}
              iconPosition="start"
              label={`은퇴·연금 접수 (${pensionIntakes.length})`}
              sx={{ minHeight: 50, fontWeight: 700 }}
            />
          </Tabs>

          <Divider orientation="vertical" flexItem sx={{ display: { xs: "none", md: "block" }, my: 1 }} />

          <Box sx={{ px: { xs: 0.5, md: 0 }, pb: { xs: 0.5, md: 0 }, pr: { md: 0.5 }, flexShrink: 0 }}>
            <Button
              size="small"
              variant={tab === "settings" ? "contained" : "outlined"}
              color="primary"
              startIcon={<SettingsRoundedIcon fontSize="small" />}
              onClick={() => changeTab(null, "settings")}
              sx={{
                borderRadius: 2,
                fontWeight: 800,
                px: 1.5,
                py: 0.75,
                whiteSpace: "nowrap",
                width: { xs: "100%", md: "auto" },
              }}
            >
              <span>명함 · 포털 설정</span>
              {!overview?.profile?.has_avatar && (
                <Chip
                  size="small"
                  label="사진 미등록"
                  sx={{
                    ml: 1,
                    height: 20,
                    fontSize: 10.5,
                    fontWeight: 800,
                    bgcolor: tab === "settings" ? "rgba(255,255,255,0.22)" : "#fef3c7",
                    color: tab === "settings" ? "#fff" : "#b45309",
                  }}
                />
              )}
            </Button>
          </Box>
        </Stack>
      </Paper>

      {loading && !overview ? (
        <Box sx={{ py: 6, textAlign: "center" }}><CircularProgress size={28} /></Box>
      ) : (
        <>
          {/* TAB 1: ALERTS */}
          {tab === "alerts" && (
            <SectionPanel
              title="실시간 고객 활동 알림"
              actions={
                alerts.some((a) => !a.is_read) && (
                  <Button size="small" startIcon={<DoneAllRoundedIcon />} onClick={handleMarkAllRead} disabled={busy}>
                    모두 읽음
                  </Button>
                )
              }
            >
              {alerts.length === 0 ? (
                <EmptyNotice text="아직 도착한 고객 포털 알림이 없습니다." hint="고객이 제안서를 열람하거나 청구 서류를 올리면 실시간으로 표시됩니다." />
              ) : (
                <Stack spacing={1}>
                  {alerts.map((al) => (
                    <Paper
                      key={al.id}
                      variant="outlined"
                      sx={{
                        p: 1.5,
                        borderRadius: 2.5,
                        bgcolor: al.is_read ? "#fff" : "#f0f9ff",
                        borderColor: al.is_read ? "divider" : "primary.light",
                      }}
                    >
                      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                        <Box sx={{ minWidth: 0 }}>
                          <Stack direction="row" spacing={0.75} alignItems="center">
                            {!al.is_read && <Chip size="small" color="primary" label="NEW" sx={{ height: 18, fontSize: 10 }} />}
                            <Typography variant="subtitle2" fontWeight={800}>{al.title}</Typography>
                          </Stack>
                          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>{al.body}</Typography>
                          <Typography variant="caption" color="text.secondary">{dateTime(al.created_at)}</Typography>
                        </Box>
                        <Button size="small" component={Link} to={al.target_url || "/crm/portal"}>이동</Button>
                      </Stack>
                    </Paper>
                  ))}
                </Stack>
              )}
            </SectionPanel>
          )}

          {/* TAB 1B: 1:1 CHAT */}
          {tab === "chat" && (
            <CrmPortalChatPanel
              initialCustomerId={chatCustomerIdParam ? Number(chatCustomerIdParam) : null}
              themeColor={profileForm.theme_color || "#1565c0"}
              onSelectCustomerId={(cid) => {
                const p = new URLSearchParams(searchParams);
                p.set("tab", "chat");
                p.set("customerId", String(cid));
                setSearchParams(p, { replace: true });
              }}
              onStartNewChat={(cb) => {
                setPickerCallback(() => cb);
                setPickerOpen(true);
              }}
              onInviteCustomer={(cust) => {
                const existing = links.find((l) => l.customer_id === cust.id) || null;
                setInviteDialog({ customer: cust, link: existing });
              }}
              onThreadsUpdated={(items) => {
                const total = (items || []).reduce((acc, it) => acc + Number(it.unread_count || 0), 0);
                setLiveUnreadChat(total);
              }}
            />
          )}

          {/* TAB 2: CLAIMS */}
          {tab === "claims" && (
            <SectionPanel title="모바일 청구 접수함">
              {claims.length === 0 ? (
                <EmptyNotice text="접수된 모바일 보험금 청구가 없습니다." hint="고객이 포털에서 사진·PDF와 전자서명을 제출하면 이곳에 도착합니다." />
              ) : (
                <Stack spacing={1.25}>
                  {claims.map((sub) => (
                    <Paper key={sub.id} variant="outlined" sx={{ p: 1.75, borderRadius: 2.5 }}>
                      <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ md: "center" }} spacing={1.25}>
                        <Box>
                          <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap mb={0.5}>
                            <Chip
                              size="small"
                              color={sub.status === "PAID" ? "success" : sub.status === "SUPPLEMENT_REQUIRED" ? "warning" : "primary"}
                              label={sub.status_label}
                            />
                            <Chip size="small" variant="outlined" label={sub.visit_type_label} />
                            {sub.ai_inspection?.ok === false && (
                              <Chip size="small" color="warning" variant="outlined" label={`AI 확인필요 ${sub.ai_inspection?.warnings?.length || 0}건`} />
                            )}
                            {sub.linked_claim_draft_id && (
                              <Chip size="small" color="info" variant="outlined" label={`임시저장 #${sub.linked_claim_draft_id}`} />
                            )}
                          </Stack>
                          <Typography variant="subtitle1" fontWeight={800}>
                            {sub.customer_name || `고객 #${sub.customer_id}`} · {sub.hospital_name || "병원 미입력"}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            진료일 {sub.accident_date || "미입력"} · 첨부 {sub.files?.length || 0}건 · 서명 {sub.has_signature ? "완료" : "없음"} · 접수 {dateTime(sub.created_at)}
                          </Typography>
                        </Box>
                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                          <Button size="small" variant="outlined" onClick={() => handleOpenClaim(sub.id)}>
                            서류·상태 관리
                          </Button>
                          <Button size="small" variant="contained" onClick={() => handleClaimToDraft(sub.id)} disabled={busy}>
                            청구서로 불러오기
                          </Button>
                        </Stack>
                      </Stack>
                    </Paper>
                  ))}
                </Stack>
              )}
            </SectionPanel>
          )}

          {/* TAB 3: RADAR */}
          {tab === "radar" && (
            <SectionPanel title="제안서 열람 레이더">
              {engagements.length === 0 ? (
                <EmptyNotice text="아직 감지된 제안서 열람 기록이 없습니다." hint="공유 링크(/s/...) 또는 고객 포털로 제안서를 보내면 체류시간과 반응이 실시간 집계됩니다." />
              ) : (
                <Stack spacing={1}>
                  {engagements.map((item) => (
                    <Paper key={item.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
                      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" spacing={1}>
                        <Box>
                          <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                            <Typography variant="subtitle2" fontWeight={800}>
                              {item.viewer_label}
                            </Typography>
                            <Chip size="small" variant="outlined" label={`체류 ${formatDwellDuration(item.dwell_seconds)}`} />
                            <Chip size="small" variant="outlined" label={`최대 ${item.max_page_reached}p`} />
                            {item.reaction_label && (
                              <Chip size="small" color="success" label={item.reaction_label} />
                            )}
                          </Stack>
                          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                            {item.proposal_title || `제안서 #${item.generation_id}`}
                          </Typography>
                          {item.reaction_note && (
                            <Typography variant="caption" color="primary.main" display="block">
                              메모: {item.reaction_note}
                            </Typography>
                          )}
                        </Box>
                        <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                          최근 {dateTime(item.last_heartbeat_at)}
                        </Typography>
                      </Stack>
                    </Paper>
                  ))}
                </Stack>
              )}
            </SectionPanel>
          )}

          {/* TAB 4: LINKS */}
          {tab === "links" && (
            <SectionPanel
              title="연결된 고객 관리"
              actions={
                <Button size="small" variant="contained" startIcon={<PersonAddAlt1RoundedIcon />} onClick={() => setPickerOpen(true)}>
                  새 고객 초대 링크 발급
                </Button>
              }
            >
              {links.length === 0 ? (
                <EmptyNotice text="발급된 고객 포털 링크가 없습니다." hint="상단 버튼이나 고객 상세 화면에서 고객 전용 앱 링크를 만들어 카톡으로 보내보세요." />
              ) : (
                <Stack spacing={1}>
                  {links.map((lk) => {
                    const url = `${window.location.origin}/c/${lk.token}`;
                    return (
                      <Paper key={lk.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
                        <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ md: "center" }} spacing={1}>
                          <Box>
                            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                              <Typography variant="subtitle2" fontWeight={800} component={Link} to={`/crm/customers/${lk.customer_id}`} sx={{ color: "inherit", textDecoration: "none" }}>
                                {lk.customer_name || `고객 #${lk.customer_id}`}
                              </Typography>
                              <Chip size="small" variant="outlined" label={`방문 ${lk.visit_count}회`} />
                              {lk.pwa_installed_at && (
                                <Chip size="small" color="success" icon={<PhoneIphoneRoundedIcon />} label="홈화면 설치됨" />
                              )}
                              {lk.push_enabled && (
                                <Chip size="small" color="success" variant="outlined" label="푸시 알림 ON" />
                              )}
                              {lk.last_verified_at && (
                                <Chip size="small" color="info" variant="outlined" label="본인확인 완료" />
                              )}
                              {lk.consent_status === "ACTIVE" ? (
                                <Chip
                                  size="small"
                                  clickable
                                  color="success"
                                  label="전자동의 완료"
                                  onClick={() =>
                                    setConsentReceiptCustomer({
                                      id: lk.customer_id,
                                      name: lk.customer_name,
                                    })
                                  }
                                />
                              ) : lk.consent_status === "REVOKED" ? (
                                <Chip
                                  size="small"
                                  clickable
                                  color="warning"
                                  label="동의 철회됨"
                                  onClick={() =>
                                    setConsentReceiptCustomer({
                                      id: lk.customer_id,
                                      name: lk.customer_name,
                                    })
                                  }
                                />
                              ) : (
                                <Chip size="small" variant="outlined" color="warning" label="동의 미완료" />
                              )}
                            </Stack>
                            <Typography variant="caption" color="text.secondary" sx={{ wordBreak: "break-all" }}>
                              {url}
                            </Typography>
                          </Box>
                          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                            <Button
                              size="small"
                              variant="contained"
                              startIcon={<ChatRoundedIcon fontSize="small" />}
                              onClick={() => openChatForCustomer(lk.customer_id)}
                              sx={{
                                bgcolor: "#fee500",
                                color: "#191919",
                                fontWeight: 800,
                                boxShadow: "none",
                                "&:hover": { bgcolor: "#facc15", boxShadow: "none" },
                              }}
                            >
                              1:1 채팅
                            </Button>
                            <BojogaeTalkButton
                              compact
                              onClick={() =>
                                setInviteDialog({
                                  customer: { id: lk.customer_id, name: lk.customer_name },
                                  link: lk,
                                })
                              }
                            >
                              보조개톡 발송
                            </BojogaeTalkButton>
                            <Button size="small" variant="contained" startIcon={<ContentCopyRoundedIcon />} onClick={() => copyText(url, "고객 전용 링크를 복사했습니다.")}>
                              링크 복사
                            </Button>
                            <Button size="small" variant="outlined" startIcon={<ShareRoundedIcon />} onClick={() => copyText(`[${profileForm.display_name || "담당 설계사"} 내 보험비서 · 1:1 상담]\n1:1 실시간 채팅 상담(사진·서류 전송)·보장분석·보험금 청구·내 계약 조회를 한 번에 이용하세요!\n${url}`, "카톡 발송 문구와 링크를 복사했습니다.")}>
                              카톡 문구
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              color="secondary"
                              startIcon={<SavingsRoundedIcon fontSize="small" />}
                              onClick={() => copyText(`${url}?action=pension`, "은퇴·연금 자료 요청 링크를 복사했습니다.")}
                            >
                              연금 자료 요청 링크
                            </Button>
                            {(lk.consent_status === "ACTIVE" || lk.consent_status === "REVOKED") && (
                              <Button
                                size="small"
                                variant="outlined"
                                color="success"
                                onClick={() =>
                                  setConsentReceiptCustomer({
                                    id: lk.customer_id,
                                    name: lk.customer_name,
                                  })
                                }
                              >
                                동의 증빙
                              </Button>
                            )}
                            <Button size="small" variant="outlined" onClick={async () => { await crmPortalRotateLink(lk.id); notify("success", "보안 토큰을 재발급했습니다."); await loadAll(); }}>
                              재발급
                            </Button>
                            <Button size="small" color="error" variant="outlined" startIcon={<DeleteOutlineIcon />} onClick={async () => { await crmPortalRevokeLink(lk.id); notify("success", "링크를 해지했습니다."); await loadAll(); }}>
                              해지
                            </Button>
                          </Stack>
                        </Stack>
                      </Paper>
                    );
                  })}
                </Stack>
              )}
            </SectionPanel>
          )}

          {/* TAB 4B: PENSION INTAKES */}
          {tab === "pension" && (
            <SectionPanel
              title="은퇴·연금 자료 접수"
              actions={
                <Button size="small" variant="outlined" onClick={() => changeTab(null, "links")}>
                  연금 요청 링크 보내기
                </Button>
              }
            >
              {pensionIntakes.length === 0 ? (
                <EmptyNotice
                  text="아직 접수된 은퇴·연금 자료가 없습니다."
                  hint="[연결 고객] 탭에서 '연금 자료 요청 링크'를 복사해 고객에게 보내면, 제출된 설문·캡처·엑셀이 이곳에 표시됩니다."
                />
              ) : (
                <Stack spacing={1.25}>
                  {pensionIntakes.map((item) => (
                    <Paper key={item.id} variant="outlined" sx={{ p: 1.75, borderRadius: 2.5 }}>
                      <Stack
                        direction={{ xs: "column", md: "row" }}
                        justifyContent="space-between"
                        alignItems={{ md: "center" }}
                        spacing={1.25}
                      >
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                            <Typography variant="subtitle2" fontWeight={900}>
                              {item.customer_name || `고객 #${item.customer_id}`}
                            </Typography>
                            <Chip size="small" color="primary" variant="outlined" label={`${item.household_type} 가구`} />
                            <Chip size="small" variant="outlined" label={`${item.retire_age}세 은퇴`} />
                            <Chip size="small" variant="outlined" label={`월 ${item.target_monthly_cost_man}만 원`} />
                            {item.linked_generation_id ? (
                              <Chip size="small" color="success" label="브리핑 연결됨" />
                            ) : (
                              <Chip size="small" color="warning" variant="outlined" label="브리핑 미생성" />
                            )}
                          </Stack>
                          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                            출생연도: {item.birth_year ? `${item.birth_year}년` : "미입력"} · {item.income_bracket_label} · 접수일: {dateTime(item.created_at)}
                          </Typography>
                          {item.memo && (
                            <Typography
                              variant="body2"
                              sx={{ mt: 0.75, p: 1, borderRadius: 1.5, bgcolor: "#f8fafc", whiteSpace: "pre-wrap" }}
                            >
                              {item.memo}
                            </Typography>
                          )}
                          {(item.files || []).length > 0 && (
                            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>
                              {item.files.map((f) => (
                                <Chip key={f.id} size="small" variant="outlined" label={f.filename} />
                              ))}
                            </Stack>
                          )}
                        </Box>
                        <Stack direction="row" spacing={0.75} flexShrink={0}>
                          <Button
                            size="small"
                            variant="contained"
                            startIcon={<AutoAwesomeRoundedIcon fontSize="small" />}
                            onClick={() => navigate(`/proposals?pensionIntakeId=${item.id}`)}
                            sx={{ fontWeight: 800, whiteSpace: "nowrap" }}
                          >
                            1클릭으로 은퇴·연금 브리핑 만들기
                          </Button>
                        </Stack>
                      </Stack>
                    </Paper>
                  ))}
                </Stack>
              )}
            </SectionPanel>
          )}

          {/* TAB 5: BOOKINGS, REFERRALS, COVERAGE CHECKS */}
          {tab === "care" && (
            <Stack spacing={2}>
              <SectionPanel title="상담 예약 & 사전 준비 설문">
                {bookings.length === 0 ? (
                  <EmptyNotice text="접수된 온라인 상담 예약이 없습니다." />
                ) : (
                  <Stack spacing={1}>
                    {bookings.map((bk) => (
                      <Paper key={bk.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
                        <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" spacing={1}>
                          <Box>
                            <Stack direction="row" spacing={0.75} alignItems="center">
                              <Chip size="small" color={bk.status === "COMPLETED" ? "success" : bk.status === "CANCELLED" ? "default" : "primary"} label={bk.status} />
                              <Typography variant="subtitle2" fontWeight={800}>
                                {bk.applicant_name} ({bk.booking_type_label})
                              </Typography>
                              {bk.referrer_name && <Chip size="small" color="warning" label={`추천인: ${bk.referrer_name}`} />}
                            </Stack>
                            <Typography variant="caption" color="text.secondary" display="block">
                              일시: {dateTime(bk.scheduled_start)} · 연락처: {bk.applicant_phone || "미입력"}
                            </Typography>
                            {(bk.survey?.concerns || []).length > 0 && (
                              <Typography variant="caption" display="block">관심: {bk.survey.concerns.join(", ")}</Typography>
                            )}
                            {bk.survey?.monthly_budget && <Typography variant="caption" display="block">예산: {bk.survey.monthly_budget}</Typography>}
                            {bk.survey?.medical_5y && <Typography variant="caption" display="block">병원력: {bk.survey.medical_5y}</Typography>}
                          </Box>
                          <Stack direction="row" spacing={0.75} alignItems="center">
                            {bk.status === "CONFIRMED" && (
                              <>
                                <Button size="small" variant="contained" onClick={async () => { await crmPortalUpdateBookingStatus(bk.id, "COMPLETED"); await loadAll(); }}>완료</Button>
                                <Button size="small" color="error" variant="outlined" onClick={async () => { await crmPortalUpdateBookingStatus(bk.id, "CANCELLED"); await loadAll(); }}>취소</Button>
                              </>
                            )}
                          </Stack>
                        </Stack>
                      </Paper>
                    ))}
                  </Stack>
                )}
              </SectionPanel>

              <SectionPanel title="지인 소개 현황">
                {referrals.length === 0 ? (
                  <EmptyNotice text="아직 지인 소개로 유입된 고객이 없습니다." hint="보험금 지급 완료(PAID) 후 고객 포털에 자동으로 소개 카드가 노출됩니다." />
                ) : (
                  <Stack spacing={1}>
                    {referrals.map((rf) => (
                      <Paper key={rf.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
                        <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} spacing={1}>
                          <Box>
                            <Typography variant="subtitle2" fontWeight={800}>
                              소개한 분: {rf.referrer_name || `#${rf.referrer_customer_id}`} → 소개받은 분: {rf.referred_name || "미입력"}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              연락처 {rf.referred_phone || "—"} · 상태: {rf.status_label}
                            </Typography>
                          </Box>
                          <Stack direction="row" spacing={1}>
                            <TextField
                              select
                              size="small"
                              value={rf.status}
                              onChange={async (e) => {
                                await crmPortalUpdateReferralStatus(rf.id, e.target.value, rf.note || "");
                                notify("success", "소개 상태를 변경했습니다.");
                                await loadAll();
                              }}
                              sx={{ minWidth: 150 }}
                            >
                              {REFERRAL_STATUS_OPTIONS.map((opt) => (
                                <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                              ))}
                            </TextField>
                            <Button size="small" variant="outlined" component={Link} to={`/crm/customers/${rf.referrer_customer_id}`}>
                              사은품톡/상세
                            </Button>
                          </Stack>
                        </Stack>
                      </Paper>
                    ))}
                  </Stack>
                )}
              </SectionPanel>

              <SectionPanel title="AI 보장 간편 확인 요청 · 설계사 답변">
                {checks.length === 0 ? (
                  <EmptyNotice text="접수된 보장 확인 질문이 없습니다." />
                ) : (
                  <Stack spacing={1.25}>
                    {checks.map((chk) => (
                      <Paper key={chk.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
                        <Stack direction="row" spacing={0.75} alignItems="center" mb={0.5}>
                          <AutoAwesomeRoundedIcon fontSize="small" color="primary" />
                          <Typography variant="subtitle2" fontWeight={800}>{chk.customer_name || `고객 #${chk.customer_id}`}</Typography>
                          <Chip size="small" label={chk.likelihood_text} />
                          {chk.agent_review_requested && !chk.agent_reply && <Chip size="small" color="warning" label="답변 필요" />}
                        </Stack>
                        <Typography variant="body2" fontWeight={700}>Q. {chk.question}</Typography>
                        <Typography variant="caption" color="text.secondary" display="block" sx={{ my: 0.5, whiteSpace: "pre-line" }}>
                          {chk.ai_answer}
                        </Typography>
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} mt={1}>
                          <TextField
                            size="small"
                            fullWidth
                            placeholder="고객에게 보여줄 담당 설계사 답변 입력"
                            value={replyDrafts[chk.id] ?? chk.agent_reply ?? ""}
                            onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [chk.id]: e.target.value }))}
                          />
                          <Button
                            size="small"
                            variant="contained"
                            sx={{ flexShrink: 0 }}
                            onClick={async () => {
                              const text = (replyDrafts[chk.id] ?? chk.agent_reply ?? "").trim();
                              if (!text) return;
                              await crmPortalReplyCoverageCheck(chk.id, text);
                              notify("success", "고객 포털에 답변을 등록했습니다.");
                              await loadAll();
                            }}
                          >
                            답변 저장
                          </Button>
                        </Stack>
                      </Paper>
                    ))}
                  </Stack>
                )}
              </SectionPanel>
            </Stack>
          )}

          {/* TAB 6: SETTINGS */}
          {tab === "settings" && (
            <Stack spacing={2}>
              <Alert
                severity="info"
                action={
                  <Button component={Link} to="/profile?tab=portal" color="inherit" size="small" sx={{ whiteSpace: "nowrap", fontWeight: 700 }}>
                    설정으로 이동
                  </Button>
                }
              >
                프로필 사진·앱 아이콘과 디지털 명함 설정은 상단 [내 정보 · 설정] 화면에서도 동일하게 수정할 수 있습니다.
              </Alert>
              <SectionPanel title="프로필 사진 & 홈 화면 앱 아이콘 (파비콘)">
                <Stack direction={{ xs: "column", sm: "row" }} spacing={2.5} alignItems={{ sm: "center" }}>
                  <Stack direction="row" spacing={2} alignItems="center">
                    <Avatar
                      src={overview?.profile?.avatar_url ? portalAssetUrl(overview.profile.avatar_url) : undefined}
                      alt={profileForm.display_name || "설계사"}
                      sx={{ width: 72, height: 72, bgcolor: profileForm.theme_color || "#1565c0", fontWeight: 900, fontSize: 26 }}
                    >
                      {(profileForm.display_name || "보").slice(0, 1)}
                    </Avatar>
                    <Box sx={{ textAlign: "center" }}>
                      <Box
                        sx={{
                          width: 56,
                          height: 56,
                          borderRadius: 3.5,
                          overflow: "hidden",
                          border: "1px solid #e2e8f0",
                          boxShadow: "0 4px 12px rgba(15,23,42,0.12)",
                          mx: "auto",
                          bgcolor: "#fff",
                          display: "grid",
                          placeItems: "center",
                        }}
                      >
                        <img
                          src={overview?.profile?.avatar_url ? portalAssetUrl(overview.profile.avatar_url) : "/bojogae-icon.png"}
                          alt="홈 화면 아이콘 미리보기"
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      </Box>
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5, fontSize: 10.5, maxWidth: 88 }} noWrap>
                        {profileForm.app_short_name || `${(profileForm.display_name || "보조개").slice(0, 6)} 보험비서`}
                      </Typography>
                    </Box>
                  </Stack>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="body2" fontWeight={700}>
                      등록한 프로필 사진이 고객 휴대폰의 홈 화면 앱 아이콘 · 브라우저 파비콘 · 카톡 공유 썸네일에 자동 적용됩니다.
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5, mb: 1.25 }}>
                      JPG · PNG · WEBP, 최대 10MB (정사각형 인물 사진 권장, 얼굴 위주로 자동 크롭됩니다)
                    </Typography>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                      <Button
                        variant="contained"
                        size="small"
                        component="label"
                        startIcon={<AddPhotoAlternateRoundedIcon />}
                        disabled={busy}
                      >
                        프로필 사진 등록/변경
                        <input
                          type="file"
                          hidden
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleAvatarUpload}
                        />
                      </Button>
                      {overview?.profile?.has_avatar && (
                        <Button
                          variant="outlined"
                          size="small"
                          color="inherit"
                          disabled={busy}
                          onClick={handleAvatarReset}
                        >
                          기본 아이콘으로 복원
                        </Button>
                      )}
                    </Stack>
                  </Box>
                </Stack>
              </SectionPanel>

              <SectionPanel title="내 디지털 명함 & 고객 포털 브랜딩 설정">
              <Box component="form" onSubmit={handleSaveProfile}>
                <Stack spacing={2} maxWidth={680}>
                  <TextField
                    size="small"
                    label="명함 공개 주소 (영문 소문자·숫자·하이픈)"
                    value={profileForm.slug}
                    onChange={(e) => setProfileForm((p) => ({ ...p, slug: e.target.value.toLowerCase() }))}
                    helperText={`${window.location.origin}/m/${profileForm.slug || "my-name"}`}
                  />
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                    <TextField
                      size="small"
                      fullWidth
                      label="설계사 표시 이름"
                      value={profileForm.display_name}
                      onChange={(e) => setProfileForm((p) => ({ ...p, display_name: e.target.value }))}
                    />
                    <TextField
                      size="small"
                      fullWidth
                      label="홈 화면 앱 짧은 이름 (PWA)"
                      value={profileForm.app_short_name}
                      onChange={(e) => setProfileForm((p) => ({ ...p, app_short_name: e.target.value }))}
                      placeholder="예: 김보조 보험비서"
                    />
                  </Stack>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                    <TextField
                      size="small"
                      fullWidth
                      label="직함·배지"
                      value={profileForm.title_badge}
                      onChange={(e) => setProfileForm((p) => ({ ...p, title_badge: e.target.value }))}
                    />
                    <TextField
                      size="small"
                      fullWidth
                      label="소속·지점"
                      value={profileForm.affiliation}
                      onChange={(e) => setProfileForm((p) => ({ ...p, affiliation: e.target.value }))}
                    />
                  </Stack>
                  <TextField
                    size="small"
                    multiline
                    minRows={3}
                    label="소개 문구"
                    value={profileForm.bio}
                    onChange={(e) => setProfileForm((p) => ({ ...p, bio: e.target.value }))}
                  />
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                    <TextField
                      size="small"
                      fullWidth
                      label="직통 전화번호"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                    />
                    <TextField
                      size="small"
                      fullWidth
                      label="카카오톡 오픈채팅 / 채널 URL"
                      value={profileForm.kakao_open_chat_url}
                      onChange={(e) => setProfileForm((p) => ({ ...p, kakao_open_chat_url: e.target.value }))}
                      placeholder="https://open.kakao.com/..."
                    />
                  </Stack>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }}>
                    <TextField
                      size="small"
                      label="테마 색상"
                      type="color"
                      value={profileForm.theme_color}
                      onChange={(e) => setProfileForm((p) => ({ ...p, theme_color: e.target.value }))}
                      sx={{ width: 120 }}
                    />
                    <TextField
                      size="small"
                      type="number"
                      label="상담 예약 기본 단위(분)"
                      value={profileForm.booking_duration_minutes}
                      onChange={(e) => setProfileForm((p) => ({ ...p, booking_duration_minutes: Number(e.target.value) || 30 }))}
                      inputProps={{ min: 15, max: 120, step: 15 }}
                      sx={{ width: 180 }}
                    />
                  </Stack>
                  <Stack direction="row" spacing={2}>
                    <FormControlLabel
                      control={<Switch checked={profileForm.is_public} onChange={(e) => setProfileForm((p) => ({ ...p, is_public: e.target.checked }))} />}
                      label="디지털 명함 공개"
                    />
                    <FormControlLabel
                      control={<Switch checked={profileForm.booking_enabled} onChange={(e) => setProfileForm((p) => ({ ...p, booking_enabled: e.target.checked }))} />}
                      label="온라인 상담 예약 받기"
                    />
                  </Stack>
                  <Box>
                    <Button type="submit" variant="contained" size="large" disabled={busy}>
                      설정 저장
                    </Button>
                  </Box>
                </Stack>
              </Box>
            </SectionPanel>
            </Stack>
          )}
        </>
      )}

      {/* Claim Detail Dialog */}
      <Dialog open={Boolean(claimDetail)} onClose={() => setClaimDetail(null)} fullWidth maxWidth="sm">
        <DialogTitle fontWeight={800}>모바일 청구 상세 · 상태 관리</DialogTitle>
        <DialogContent dividers>
          {claimDetail && (
            <Stack spacing={1.5}>
              <Typography variant="body2"><strong>고객:</strong> {claimDetail.customer_name}</Typography>
              <Typography variant="body2"><strong>치료 유형:</strong> {claimDetail.visit_type_label} / {claimDetail.accident_type}</Typography>
              <Typography variant="body2"><strong>병원 / 진료일:</strong> {claimDetail.hospital_name || "—"} / {claimDetail.accident_date || "—"}</Typography>
              <Typography variant="body2"><strong>증상·진단 메모:</strong> {claimDetail.diagnosis_summary || "—"}</Typography>
              {claimDetail.has_bank_account && (
                <Typography variant="body2">
                  <strong>지급 계좌:</strong> {claimDetail.bank_name} {claimDetail.bank_account} ({claimDetail.account_holder})
                </Typography>
              )}
              {claimDetail.signature_data_url && (
                <Box>
                  <Typography variant="caption" fontWeight={700}>고객 전자서명</Typography>
                  <Box sx={{ border: "1px solid #e2e8f0", borderRadius: 1.5, p: 0.5, bgcolor: "#fff", maxWidth: 260 }}>
                    <img src={claimDetail.signature_data_url} alt="고객 전자서명" style={{ width: "100%", display: "block" }} />
                  </Box>
                </Box>
              )}
              <Box>
                <Typography variant="caption" fontWeight={700} display="block" sx={{ mb: 0.5 }}>첨부 서류</Typography>
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                  {(claimDetail.files || []).map((f) => (
                    <Button
                      key={f.id}
                      size="small"
                      variant="outlined"
                      component="a"
                      href={crmPortalClaimFileUrl(claimDetail.id, f.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {f.filename}
                    </Button>
                  ))}
                </Stack>
              </Box>
              {(claimDetail.ai_inspection?.warnings || []).length > 0 && (
                <Alert severity="warning">
                  <Typography variant="caption" fontWeight={800} display="block">AI 사전 검수 알림</Typography>
                  {claimDetail.ai_inspection.warnings.map((w, idx) => (
                    <Typography key={idx} variant="caption" display="block">• {w}</Typography>
                  ))}
                </Alert>
              )}
              <TextField
                select
                size="small"
                label="진행 상태"
                value={claimStatusDraft}
                onChange={(e) => setClaimStatusDraft(e.target.value)}
              >
                {CLAIM_STATUS_OPTIONS.map((opt) => (
                  <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                ))}
              </TextField>
              <TextField
                size="small"
                label="고객 안내 메모 (포털에 표시됨)"
                multiline
                minRows={2}
                value={claimNoteDraft}
                onChange={(e) => setClaimNoteDraft(e.target.value)}
                placeholder="예: 진료비 세부내역서 사진을 추가로 올려주세요."
              />
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          {claimDetail && (
            <Button onClick={() => handleClaimToDraft(claimDetail.id)} disabled={busy}>
              청구서로 불러오기
            </Button>
          )}
          <Button onClick={() => setClaimDetail(null)}>닫기</Button>
          <Button variant="contained" onClick={handleUpdateClaimStatus} disabled={busy}>상태 저장</Button>
        </DialogActions>
      </Dialog>

      {/* Customer Picker for New Link */}
      {pickerOpen && (
        <Suspense fallback={null}>
          <CrmCustomerPickerDialog
            open={pickerOpen}
            onClose={() => {
              setPickerOpen(false);
              setPickerCallback(null);
            }}
            onSelect={handleCreateLinkForCustomer}
          />
        </Suspense>
      )}

      <PortalAvatarCropDialog
        open={Boolean(cropFile)}
        file={cropFile}
        appShortName={profileForm.app_short_name || `${(profileForm.display_name || "보조개").slice(0, 6)} 보험비서`}
        themeColor={profileForm.theme_color || "#1565c0"}
        busy={busy}
        onClose={() => setCropFile(null)}
        onConfirm={handleAvatarCropConfirm}
      />

      <PortalCustomerInviteDialog
        open={Boolean(inviteDialog)}
        customer={inviteDialog?.customer}
        initialLink={inviteDialog?.link}
        agentName={profileForm.display_name}
        onClose={() => setInviteDialog(null)}
        onSent={(msg) => notify("success", msg)}
      />

      <PortalConsentReceiptDialog
        open={Boolean(consentReceiptCustomer)}
        customerId={consentReceiptCustomer?.id}
        customerName={consentReceiptCustomer?.name}
        onClose={() => setConsentReceiptCustomer(null)}
      />

      <Dialog
        open={guideVideoOpen}
        onClose={() => setGuideVideoOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, overflow: "hidden" } }}
      >
        <DialogTitle
          sx={{
            bgcolor: "#0F172A",
            color: "#FFFFFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            py: 1.5,
            px: 2.25,
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
            <PlayCircleFilledRoundedIcon sx={{ color: "#EF4444", fontSize: 22 }} />
            <Typography variant="subtitle1" fontWeight={900} noWrap>
              보조개 고객 포털 · 1:1 상담 2분 가이드
            </Typography>
          </Stack>
          <IconButton
            aria-label="영상 창 닫기"
            size="small"
            onClick={() => setGuideVideoOpen(false)}
            sx={{ color: "#CBD5E1", "&:hover": { color: "#FFFFFF" } }}
          >
            <CloseRoundedIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ p: { xs: 1.5, sm: 2.5 }, bgcolor: "#F8FAFC" }}>
          <Box
            sx={{
              position: "relative",
              width: "100%",
              aspectRatio: "16 / 9",
              bgcolor: "#000000",
              borderRadius: 2,
              overflow: "hidden",
              boxShadow: "0 8px 24px rgba(15, 23, 42, 0.2)",
            }}
          >
            {guideVideoOpen && (
              <iframe
                src={PORTAL_GUIDE_VIDEO_EMBED_URL}
                title="보조개 고객 포털 · 1:1 상담 기능 완벽 안내"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
              />
            )}
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.5, lineHeight: 1.6, wordBreak: "keep-all" }}>
            <strong>챕터:</strong> 0:11 얼굴 사진 등록 · 0:26 고객 리스트 등록 &amp; 3초 초대 · 0:45 홈 화면 앱 설치 · 0:57 실시간 1:1 채팅 · 1:16 청구·열람 레이더·전자동의
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.5, justifyContent: "space-between" }}>
          <Button
            component="a"
            href={PORTAL_GUIDE_VIDEO_URL}
            target="_blank"
            rel="noopener noreferrer"
            endIcon={<OpenInNewRoundedIcon fontSize="small" />}
            sx={{ fontWeight: 800, color: "#DC2626" }}
          >
            YouTube 새 탭에서 보기
          </Button>
          <Button variant="outlined" onClick={() => setGuideVideoOpen(false)} sx={{ fontWeight: 800 }}>
            닫기
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={3000}
        onClose={() => setToast((t) => ({ ...t, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert severity={toast.severity} onClose={() => setToast((t) => ({ ...t, open: false }))}>
          {toast.message}
        </Alert>
      </Snackbar>
    </Page>
  );
}
