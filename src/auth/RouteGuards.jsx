import { Alert, Box, Button, CircularProgress, Paper, Stack, Typography } from "@mui/material";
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
  PublicOnlyRoute,
  RestrictedUserRoute,
};
