import { Container, Box, Divider, Drawer, useMediaQuery, Alert, Button, CircularProgress, Stack } from "@mui/material";
import AppBar from "@mui/material/AppBar";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useTheme } from "@mui/material/styles";
import { useEffect, useState } from "react";

import { useAuth } from "@/auth/AuthContext";

import ManualConversionNotice from "./profile/ManualConversionNotice";
import PageHeader from "@/pages/components/layout/PageHeader";
import PageLeftMenu from "@/pages/components/layout/PageLeftMenu";
import PageFooter from "@/pages/components/layout/PageFooter";
import PagePopupNoticeHost from "@/pages/components/layout/PagePopupNoticeHost";
import UserNotificationPopupHost from "@/components/UserNotificationPopupHost";
import GlobalBrowserPushPromptHost from "@/components/GlobalBrowserPushPromptHost";
import GlobalClaimFaxHost from "@/pages/claims/GlobalClaimFaxHost";
import GlobalInsurerOtpHost from "@/pages/insurer-automation/GlobalInsurerOtpHost";
import KnowledgeQuickDrawer from "@/components/KnowledgeQuickDrawer";
import MobileBottomNav from "@/pages/components/layout/MobileBottomNav";

function PageLayout({ publicAccess = false }) { // eslint-disable-line react/prop-types
  const theme = useTheme();
  const { user, loading } = useAuth();
  const [dismissedReminder, setDismissedReminder] = useState('');
  const reminderKey = user?.pending_email ? `${user.id}:${user.pending_email}` : '';
  useEffect(() => { if (!user) setDismissedReminder(''); }, [user]);
  const compactMenu = useMediaQuery(theme.breakpoints.down("lg"));
  const isMobileViewport = useMediaQuery(theme.breakpoints.down("md"));
  const location = useLocation();
  const isAssistantMobile = isMobileViewport && location.pathname.startsWith("/assistant");
  const hasMobileStickyFooter =
    location.pathname.startsWith("/claims/new") ||
    location.pathname.startsWith("/assistant") ||
    location.pathname.startsWith("/insurer-registration") ||
    location.pathname.startsWith("/proposal-trends");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (publicAccess && loading) {
    return <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
      <CircularProgress size={32} aria-label="불러오는 중" />
    </Box>;
  }
  if (publicAccess && (user?.status !== "ACTIVE" || user.must_change_password)) return <Outlet />;

  return (
    <Container
      maxWidth={false}
      disableGutters
      sx={{
        display: "flex",
        flexDirection: "column",
        minHeight: ["100vh", "100dvh"],
        backgroundColor: theme.palette.background.default,
      }}
    >
      <AppBar
        position="static"
        elevation={0}
        sx={{
          position: { xs: "sticky", lg: "static" },
          top: { xs: 0, lg: "auto" },
          zIndex: { xs: theme.zIndex.drawer + 1, lg: theme.zIndex.appBar },
          backgroundColor: theme.palette.background.paper,
          border: 0,
          borderBottom: "1px solid var(--bojogae-line)",
        }}
      >
        <PageHeader onMenuClick={() => setMobileMenuOpen((prev) => !prev)} />
      </AppBar>
      <Box sx={{ display: "flex", flexGrow: 1 }}>
        <Box sx={{ display: { xs: "none", lg: "block" }, backgroundColor: theme.palette.background.leftMenu, minHeight: "100%", flexShrink: 0 }}>
          <PageLeftMenu />
        </Box>
        <Drawer
          anchor="left"
          open={compactMenu && mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          ModalProps={{ keepMounted: true }}
          slotProps={{
            paper: {
              sx: {
                width: { xs: "82vw", sm: 292 },
                maxWidth: 320,
                top: { xs: 57, md: 65 },
                height: { xs: "calc(100% - 57px)", md: "calc(100% - 65px)" },
                overflowY: "auto",
              },
            },
          }}
        >
          <PageLeftMenu inDrawer={compactMenu} onNavigate={() => setMobileMenuOpen(false)} />
        </Drawer>
        <Box sx={{ flexGrow: 1, minWidth: 0, backgroundColor: theme.palette.background.default }}>
          {reminderKey && dismissedReminder !== reminderKey && <Alert severity="warning" sx={{ m:2 }} onClose={() => setDismissedReminder(reminderKey)}
            action={<><Button component={Link} to="/profile#email-verification" color="inherit" size="small">내정보에서 인증하기</Button><Button color="inherit" size="small" onClick={() => setDismissedReminder(reminderKey)}>닫기</Button></>}>
            인증하지 않은 이메일이 있습니다. 내정보에서 이메일 인증을 완료해 주세요.
          </Alert>}
          <Outlet />
          <PagePopupNoticeHost />
          {!publicAccess && <UserNotificationPopupHost />}
          <ManualConversionNotice />
          {!publicAccess && <KnowledgeQuickDrawer />}
          {!publicAccess && <GlobalBrowserPushPromptHost />}
          {!publicAccess && (
            <Stack
              spacing={1.25}
              alignItems="flex-end"
              sx={{
                position: "fixed",
                right: { xs: 16, sm: 28 },
                bottom: {
                  xs: hasMobileStickyFooter
                    ? "calc(140px + env(safe-area-inset-bottom, 0px))"
                    : "calc(76px + env(safe-area-inset-bottom, 0px))",
                  md: 28,
                },
                zIndex: theme.zIndex.modal - 1,
                pointerEvents: "none",
                "& > *": { pointerEvents: "auto" },
              }}
            >
              <GlobalClaimFaxHost embeddedInDock />
              <GlobalInsurerOtpHost embeddedInDock />
            </Stack>
          )}
        </Box>
      </Box>
      {!isAssistantMobile && (
        <>
          <Divider />
          <PageFooter />
        </>
      )}
      <Box sx={{ display: { xs: publicAccess ? "none" : "block", md: "none" }, height: isAssistantMobile ? "calc(60px + env(safe-area-inset-bottom, 0px))" : "calc(68px + env(safe-area-inset-bottom, 0px))" }} aria-hidden="true" />
      <MobileBottomNav
        hidden={publicAccess}
        menuOpen={compactMenu && mobileMenuOpen}
        onOpenMenu={() => setMobileMenuOpen((prev) => !prev)}
      />
    </Container>
  );
}

export default PageLayout;
