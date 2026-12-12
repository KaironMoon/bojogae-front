import { isAndroidWebView } from "@/utils/android-webview";
import { Alert, Box, Button, Chip, CircularProgress, Paper, Stack, Typography } from "@mui/material";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";

import { useAuth } from "@/auth/AuthContext";
import { hasAdminPermission } from "@/auth/admin-permissions";

function LoadingScreen() {
  return (
    <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
      <CircularProgress size={32} />
    </Box>
  );
}

function destinationFor(user) {
  if (!user) return "/";
  if (user.must_change_password) return "/group/change-password";
  if (user.status === "ACTIVE") return pendingNotificationTarget() || "/home";
  if (user.status === "PENDING") return "/access-restricted";
  return "/access-restricted";
}

function pendingNotificationTarget() {
  const value = sessionStorage.getItem('bojogae.notificationTarget');
  return /^\/notifications\/[1-9]\d*$/.test(value || '') ? value : null;
}

function PublicOnlyRoute() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  return user ? <Navigate to={destinationFor(user)} replace /> : <Outlet />;
}

function ActiveUserRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingScreen />;
  if (!user && /^\/notifications\/[1-9]\d*$/.test(location.pathname)) {
    sessionStorage.setItem('bojogae.notificationTarget', location.pathname);
  }
  const pending = pendingNotificationTarget();
  if (user?.status === 'ACTIVE' && !user.must_change_password && location.pathname === '/home' && pending) {
    return <Navigate to={pending} replace />;
  }
  return user?.status === "ACTIVE" && !user.must_change_password ? <Outlet /> : <Navigate to={destinationFor(user)} replace />;
}

function RestrictedUserRoute() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  return user && ["PENDING", "REJECTED", "SUSPENDED"].includes(user.status) ? (
    <Outlet />
  ) : (
    <Navigate to={destinationFor(user)} replace />
  );
}

function AdminRoute() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  return user?.status === "ACTIVE" && user.role === "ADMIN" && !user.must_change_password ? (
    <Outlet />
  ) : (
    <Navigate to={destinationFor(user)} replace />
  );
}

function InsurerAutomationRoute() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  const allowed =
    user?.status === "ACTIVE" &&
    !user.must_change_password &&
    (user.role === "ADMIN" || Boolean(user.can_use_insurer_automation));
  return allowed ? <Outlet /> : <Navigate to={destinationFor(user)} replace />;
}

function hasPointsAccess(user) {
  if (!user || user.status !== "ACTIVE" || user.must_change_password) return false;
  if (user.role === "ADMIN") return true;
  if (typeof user.has_points === "boolean") return user.has_points;
  return Number(user.total_points || 0) > 0;
}

function resolvePointsFeatureLabel(pathname) {
  if (pathname.startsWith("/proposal-trends")) return "설계 트렌드";
  if (pathname.startsWith("/crm")) return "고객관리";
  if (pathname.startsWith("/kakao-message-templates") || pathname.startsWith("/talk")) return "보조개톡";
  if (pathname.startsWith("/claims")) return "보험금 청구";
  if (pathname.startsWith("/assistant")) return "보조개 AI";
  if (pathname.startsWith("/tax")) return "세무자동화 (BETA)";
  return "보조개 프리미엄 기능";
}

// eslint-disable-next-line react/prop-types
function PointsRequiredPanel({ featureLabel, totalPoints = 0 }) {
  return (
    <Box sx={{ maxWidth: 640, mx: "auto", px: 2, py: 8 }}>
      <Paper variant="outlined" sx={{ p: { xs: 3, sm: 4 }, borderRadius: 3, textAlign: "center" }}>
        <Stack spacing={2} alignItems="center">
          <Box
            sx={{
              width: 52,
              height: 52,
              borderRadius: "14px",
              bgcolor: "#FEF2F2",
              color: "#DC2626",
              display: "grid",
              placeItems: "center",
            }}
          >
            <LockOutlinedIcon />
          </Box>
          <Chip
            size="small"
            color="warning"
            variant="outlined"
            label={`현재 보유 꼬막: ${Number(totalPoints || 0).toLocaleString("ko-KR")}꼬막`}
            sx={{ fontWeight: 750 }}
          />
          <Typography variant="h6" fontWeight={850} sx={{ wordBreak: "keep-all" }}>
            {featureLabel ? `${featureLabel}은(는) 꼬막 보유 회원 전용 기능입니다` : "꼬막 보유 회원 전용 기능입니다"}
          </Typography>
          <Alert severity="info" sx={{ textAlign: "left", width: "100%", wordBreak: "keep-all" }}>
            현재 보유 중인 꼬막이 0꼬막입니다. 꼬막을 1개 이상 보유하시면 <strong>설계 트렌드 · 고객관리 · 보조개톡 · 보험금 청구 · 보조개 AI · 세무자동화(BETA)</strong>를 모두 이용하실 수 있습니다.
          </Alert>
          <Stack direction="row" spacing={1.25} flexWrap="wrap" justifyContent="center" useFlexGap>
            {!isAndroidWebView && <Button component={Link} to="/plans" variant="contained" sx={{ fontWeight: 800 }}>
              요금 안내 · 꼬막 충전
            </Button>}
            <Button component={Link} to="/my-coins" variant="outlined" sx={{ fontWeight: 700 }}>
              내 꼬막 확인
            </Button>
          </Stack>
        </Stack>
      </Paper>
    </Box>
  );
}

function PointsRequiredRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingScreen />;
  if (!(user?.status === "ACTIVE" && !user.must_change_password)) {
    return <Navigate to={destinationFor(user)} replace />;
  }
  if (!hasPointsAccess(user)) {
    return <PointsRequiredPanel featureLabel={resolvePointsFeatureLabel(location.pathname)} totalPoints={user?.total_points ?? 0} />;
  }
  return <Outlet />;
}

// eslint-disable-next-line react/prop-types
function AdminPermissionRoute({ permission }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!(user?.status === "ACTIVE" && user.role === "ADMIN" && !user.must_change_password)) {
    return <Navigate to={destinationFor(user)} replace />;
  }
  if (!hasAdminPermission(user, permission)) {
    return (
      <Box sx={{ maxWidth: 640, mx: "auto", px: 2, py: 8 }}>
        <Paper variant="outlined" sx={{ p: { xs: 3, sm: 4 }, borderRadius: 3, textAlign: "center" }}>
          <Stack spacing={2} alignItems="center">
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: "14px",
                bgcolor: "#FEF2F2",
                color: "#DC2626",
                display: "grid",
                placeItems: "center",
              }}
            >
              <LockOutlinedIcon />
            </Box>
            <Typography variant="h6" fontWeight={850}>
              조회 권한이 필요한 페이지입니다
            </Typography>
            <Alert severity="warning" sx={{ textAlign: "left", width: "100%" }}>
              이 화면은 지정된 운영자 계정만 접근할 수 있습니다. 권한이 필요한 경우 최고 권한 운영자(tangeedad@gmail.com)에게 계정 추가를 요청해 주세요.
            </Alert>
            <Button component={Link} to="/admin/dashboard" variant="contained">
              관리자 대시보드로 이동
            </Button>
          </Stack>
        </Paper>
      </Box>
    );
  }
  return <Outlet />;
}

export {
  ActiveUserRoute,
  AdminPermissionRoute,
  AdminRoute,
  InsurerAutomationRoute,
  PointsRequiredPanel,
  PointsRequiredRoute,
  PublicOnlyRoute,
  RestrictedUserRoute,
  hasPointsAccess,
};
