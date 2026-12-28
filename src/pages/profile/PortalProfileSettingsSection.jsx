import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AddPhotoAlternateRoundedIcon from "@mui/icons-material/AddPhotoAlternateRounded";
import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  FormControlLabel,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";

import { useAuth } from "@/auth/AuthContext";
import PortalAvatarCropDialog from "@/pages/crm/PortalAvatarCropDialog";
import {
  crmPortalDeleteAvatar,
  crmPortalGetProfile,
  crmPortalUpdateProfile,
  crmPortalUploadAvatar,
  portalAssetUrl,
  portalError,
} from "@/services/customer-portal-service";
import { canUseInsurerRegistration } from "@/services/user-menu-config";
import { isAndroidWebView } from "@/utils/android-webview";
import ProfileIcon from "./design/ProfileIcon";

const EMPTY_FORM = {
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
};

function toFormState(profile) {
  return {
    slug: profile?.slug || "",
    display_name: profile?.display_name || "",
    title_badge: profile?.title_badge || "",
    affiliation: profile?.affiliation || "",
    bio: profile?.bio || "",
    phone: profile?.phone || "",
    kakao_open_chat_url: profile?.kakao_open_chat_url || "",
    theme_color: profile?.theme_color || "#1565c0",
    app_short_name: profile?.app_short_name || "",
    booking_enabled: Boolean(profile?.booking_enabled),
    booking_duration_minutes: profile?.booking_duration_minutes || 30,
    is_public: Boolean(profile?.is_public),
  };
}

export default function PortalProfileSettingsSection() {
  const { user } = useAuth();
  const eligible = canUseInsurerRegistration(user);

  const [profileData, setProfileData] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(eligible);
  const [busy, setBusy] = useState(false);
  const [cropFile, setCropFile] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadProfile = useCallback(async () => {
    if (!eligible) return;
    setLoading(true);
    setError("");
    try {
      const data = await crmPortalGetProfile();
      setProfileData(data);
      setForm(toFormState(data));
    } catch (err) {
      setError(portalError(err));
    } finally {
      setLoading(false);
    }
  }, [eligible]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSave = async (event) => {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const updated = await crmPortalUpdateProfile(form);
      setProfileData(updated);
      setForm(toFormState(updated));
      setNotice("1:1 프로필 및 디지털 명함 설정을 저장했습니다.");
    } catch (err) {
      setError(portalError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAvatarSelect = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (!allowed.has((file.type || "").toLowerCase())) {
      setError("JPG, PNG, WEBP 형식의 이미지 파일만 등록할 수 있습니다.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("프로필 사진은 10MB 이하 파일만 등록할 수 있습니다.");
      return;
    }
    setError("");
    setNotice("");
    setCropFile(file);
  };

  const handleAvatarCropConfirm = async (croppedFile) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const updated = await crmPortalUploadAvatar(croppedFile);
      setCropFile(null);
      setProfileData((prev) => ({ ...(prev || {}), ...(updated || {}) }));
      setNotice("얼굴 영역으로 프로필 사진과 홈 화면 앱 아이콘을 적용했습니다.");
      await loadProfile();
    } catch (err) {
      setError(portalError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAvatarReset = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const updated = await crmPortalDeleteAvatar();
      setProfileData((prev) => ({ ...(prev || {}), ...(updated || {}), has_avatar: false, avatar_url: null }));
      setNotice("기본 보조개 아이콘으로 복원했습니다.");
      await loadProfile();
    } catch (err) {
      setError(portalError(err));
    } finally {
      setBusy(false);
    }
  };

  if (!eligible) {
    return (
      <section id="portal-profile" className="ns-card profile-account-section" aria-labelledby="portal-profile-title">
        <header className="profile-account-heading">
          <span className="profile-account-icon"><ProfileIcon name="sparkles" /></span>
          <div>
            <h2 id="portal-profile-title">1:1 상담 프로필 아이콘 · 디지털 명함 설정</h2>
            <p>고객에게 보이는 1:1 상담 프로필 사진, 홈 화면 앱 아이콘, 디지털 명함을 관리합니다.</p>
          </div>
        </header>
        <div className="profile-account-note profile-account-note-neutral">
          <ProfileIcon name="sparkles" />
          <div>
            <strong>이용권 또는 꼬막 보유 시 사용할 수 있습니다.</strong>
            <p>활성 이용권 또는 꼬막 잔액이 있으면 1:1 상담 프로필 아이콘과 디지털 명함을 설정할 수 있습니다.</p>
          </div>
          <Link
            to={isAndroidWebView ? "/my-coins" : "/plans"}
            className="profile-account-button profile-account-secondary"
          >
            {isAndroidWebView ? "내꼬막 확인" : "요금 안내 보기"}
          </Link>
        </div>
      </section>
    );
  }

  const avatarSrc = profileData?.avatar_url ? portalAssetUrl(profileData.avatar_url) : undefined;
  const appShortLabel = form.app_short_name || `${(form.display_name || "보조개").slice(0, 6)} 보험비서`;

  return (
    <section id="portal-profile" className="ns-card profile-account-section" aria-labelledby="portal-profile-title">
      <header className="profile-account-heading profile-account-heading-split">
        <div className="profile-account-heading-main">
          <span className="profile-account-icon"><ProfileIcon name="sparkles" /></span>
          <div>
            <h2 id="portal-profile-title">1:1 상담 프로필 아이콘 · 디지털 명함 설정</h2>
            <p>고객 포털(1:1 상담)의 프로필 사진, 홈 화면 앱 아이콘, 공개 명함 정보를 여기서 바로 관리합니다.</p>
          </div>
        </div>
        <div className="profile-portal-quick-links">
          <Link to="/crm/portal" className="profile-account-button profile-account-secondary">
            고객 포털(1:1 상담) ↗
          </Link>
          {profileData?.slug && (
            <a
              href={`/m/${profileData.slug}`}
              target="_blank"
              rel="noreferrer"
              className="profile-account-button profile-account-secondary"
            >
              내 명함 보기 ↗
            </a>
          )}
        </div>
      </header>

      {notice && <Alert severity="success">{notice}</Alert>}
      {error && <Alert severity="error">{error}</Alert>}

      {loading && !profileData ? (
        <Box sx={{ py: 2, display: "flex", alignItems: "center", gap: 1.5 }}>
          <CircularProgress size={22} aria-label="1:1 프로필 설정 불러오는 중" />
          <Typography variant="body2" color="text.secondary">설정을 불러오는 중입니다...</Typography>
        </Box>
      ) : (
        <Stack spacing={2.5}>
          <div className="profile-account-panel">
            <div className="profile-panel-heading">
              <ProfileIcon name="id-card" />
              <h3>프로필 사진 &amp; 홈 화면 앱 아이콘 (파비콘)</h3>
            </div>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2.5} alignItems={{ sm: "center" }}>
              <Stack direction="row" spacing={2} alignItems="center">
                <Avatar
                  src={avatarSrc}
                  alt={form.display_name || "설계사"}
                  sx={{ width: 72, height: 72, bgcolor: form.theme_color || "#1565c0", fontWeight: 900, fontSize: 26 }}
                >
                  {(form.display_name || "보").slice(0, 1)}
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
                      src={avatarSrc || "/bojogae-icon.png"}
                      alt="홈 화면 아이콘 미리보기"
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  </Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    display="block"
                    sx={{ mt: 0.5, fontSize: 10.5, maxWidth: 88 }}
                    noWrap
                  >
                    {appShortLabel}
                  </Typography>
                </Box>
              </Stack>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2" fontWeight={700} color="#121314">
                  등록한 사진이 고객 휴대폰의 홈 화면 앱 아이콘 · 파비콘 · 카톡 공유 썸네일에 자동 적용됩니다.
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5, mb: 1.25 }}>
                  JPG · PNG · WEBP, 최대 10MB (정사각형 인물 사진 권장, 얼굴 위주로 크롭할 수 있습니다)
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
                      onChange={handleAvatarSelect}
                    />
                  </Button>
                  {profileData?.has_avatar && (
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
          </div>

          <div className="profile-account-panel">
            <div className="profile-panel-heading">
              <ProfileIcon name="sparkles" />
              <h3>내 디지털 명함 &amp; 고객 포털 브랜딩 설정</h3>
            </div>
            <Box component="form" onSubmit={handleSave}>
              <Stack spacing={2} maxWidth={720}>
                <TextField
                  size="small"
                  label="명함 공개 주소 (영문 소문자·숫자·하이픈)"
                  value={form.slug}
                  onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value.toLowerCase() }))}
                  helperText={`${window.location.origin}/m/${form.slug || "my-name"}`}
                  disabled={busy}
                  sx={{ bgcolor: "#fff", borderRadius: 1 }}
                />
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                  <TextField
                    size="small"
                    fullWidth
                    label="설계사 표시 이름"
                    value={form.display_name}
                    onChange={(e) => setForm((p) => ({ ...p, display_name: e.target.value }))}
                    disabled={busy}
                    sx={{ bgcolor: "#fff", borderRadius: 1 }}
                  />
                  <TextField
                    size="small"
                    fullWidth
                    label="홈 화면 앱 짧은 이름 (PWA)"
                    value={form.app_short_name}
                    onChange={(e) => setForm((p) => ({ ...p, app_short_name: e.target.value }))}
                    placeholder="예: 김보조 보험비서"
                    disabled={busy}
                    sx={{ bgcolor: "#fff", borderRadius: 1 }}
                  />
                </Stack>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                  <TextField
                    size="small"
                    fullWidth
                    label="직함·배지"
                    value={form.title_badge}
                    onChange={(e) => setForm((p) => ({ ...p, title_badge: e.target.value }))}
                    disabled={busy}
                    sx={{ bgcolor: "#fff", borderRadius: 1 }}
                  />
                  <TextField
                    size="small"
                    fullWidth
                    label="소속·지점"
                    value={form.affiliation}
                    onChange={(e) => setForm((p) => ({ ...p, affiliation: e.target.value }))}
                    disabled={busy}
                    sx={{ bgcolor: "#fff", borderRadius: 1 }}
                  />
                </Stack>
                <TextField
                  size="small"
                  multiline
                  minRows={3}
                  label="소개 문구"
                  value={form.bio}
                  onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
                  disabled={busy}
                  sx={{ bgcolor: "#fff", borderRadius: 1 }}
                />
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                  <TextField
                    size="small"
                    fullWidth
                    label="직통 전화번호"
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    disabled={busy}
                    sx={{ bgcolor: "#fff", borderRadius: 1 }}
                  />
                  <TextField
                    size="small"
                    fullWidth
                    label="카카오톡 오픈채팅 / 채널 URL"
                    value={form.kakao_open_chat_url}
                    onChange={(e) => setForm((p) => ({ ...p, kakao_open_chat_url: e.target.value }))}
                    placeholder="https://open.kakao.com/..."
                    disabled={busy}
                    sx={{ bgcolor: "#fff", borderRadius: 1 }}
                  />
                </Stack>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }}>
                  <TextField
                    size="small"
                    label="테마 색상"
                    type="color"
                    value={form.theme_color}
                    onChange={(e) => setForm((p) => ({ ...p, theme_color: e.target.value }))}
                    disabled={busy}
                    sx={{ width: 120, bgcolor: "#fff", borderRadius: 1 }}
                  />
                  <TextField
                    size="small"
                    type="number"
                    label="상담 예약 기본 단위(분)"
                    value={form.booking_duration_minutes}
                    onChange={(e) => setForm((p) => ({ ...p, booking_duration_minutes: Number(e.target.value) || 30 }))}
                    inputProps={{ min: 15, max: 120, step: 15 }}
                    disabled={busy}
                    sx={{ width: 180, bgcolor: "#fff", borderRadius: 1 }}
                  />
                </Stack>
                <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={form.is_public}
                        onChange={(e) => setForm((p) => ({ ...p, is_public: e.target.checked }))}
                        disabled={busy}
                      />
                    }
                    label="디지털 명함 공개"
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={form.booking_enabled}
                        onChange={(e) => setForm((p) => ({ ...p, booking_enabled: e.target.checked }))}
                        disabled={busy}
                      />
                    }
                    label="온라인 상담 예약 받기"
                  />
                </Stack>
                <Box>
                  <Button type="submit" variant="contained" size="large" disabled={busy}>
                    {busy ? "저장 중..." : "1:1 프로필 · 명함 저장"}
                  </Button>
                </Box>
              </Stack>
            </Box>
          </div>
        </Stack>
      )}

      <PortalAvatarCropDialog
        open={Boolean(cropFile)}
        file={cropFile}
        appShortName={appShortLabel}
        themeColor={form.theme_color || "#1565c0"}
        busy={busy}
        onClose={() => !busy && setCropFile(null)}
        onConfirm={handleAvatarCropConfirm}
      />
    </section>
  );
}
