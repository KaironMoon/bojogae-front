import CheckoutLink from "./CheckoutLink";
import { Avatar, Badge, Box, Button, ButtonBase, Chip, IconButton, InputBase, Stack, Toolbar, Tooltip, Typography } from "@mui/material";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import NotificationsNoneRoundedIcon from "@mui/icons-material/NotificationsNoneRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import { useTheme } from "@mui/material/styles";
import { useEffect, useState } from "react";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "@/auth/AuthContext";
import { openKnowledgeDrawer } from "@/services/knowledge-drawer";
import {
  USER_NOTIFICATIONS_CHANGED_EVENT,
  getUnreadUserNotificationCount,
} from "@/services/user-notification-service";

function PageHeader({ onMenuClick }) { // eslint-disable-line react/prop-types
  const theme = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const currentQuery = new URLSearchParams(location.search).get("promptQuery") || "";
  const isProfileActive = location.pathname.startsWith("/profile");
  const isNotifTabActive = isProfileActive && new URLSearchParams(location.search).get("tab") === "notifications";
  const [query, setQuery] = useState(currentQuery);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  useEffect(() => setQuery(currentQuery), [currentQuery, location.pathname]);

  useEffect(() => {
    if (!user?.id || user.status !== "ACTIVE") {
      setUnreadNotifCount(0);
      return undefined;
    }
    let active = true;
    const refreshUnread = () => {
      getUnreadUserNotificationCount()
        .then((cnt) => { if (active) setUnreadNotifCount(cnt); })
        .catch(() => {});
    };
    refreshUnread();
    const onChanged = (event) => {
      const next = event?.detail?.unreadCount;
      if (typeof next === "number") setUnreadNotifCount(next);
      else refreshUnread();
    };
    window.addEventListener(USER_NOTIFICATIONS_CHANGED_EVENT, onChanged);
    return () => {
      active = false;
      window.removeEventListener(USER_NOTIFICATIONS_CHANGED_EVENT, onChanged);
    };
  }, [user?.id, user?.status]);

  function searchPrompts(event) {
    event.preventDefault();
    const term = query.trim();
    navigate({ pathname: "/proposals", search: term ? new URLSearchParams({ promptQuery: term }).toString() : "" });
  }

  const handleLogout = async () => {
    const returnTo = await logout();
    if (returnTo) window.location.assign(returnTo);
    else navigate("/", { replace: true });
  };

  return (
    <Toolbar
      sx={{
        minHeight: { xs: "56px !important", md: "64px !important" },
        px: { xs: 1.5, sm: 2, lg: 3 },
        py: 0,
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr) auto", md: "auto minmax(0, 1fr) auto" },
        columnGap: { xs: 1, md: 2 },
        rowGap: { xs: 0, md: 0.75 },
        backgroundColor: theme.palette.background.header,
      }}
    >
      <Stack direction="row" spacing={1.25} alignItems="center">
        <IconButton
          edge="start"
          aria-label="메뉴 열기"
          onClick={onMenuClick}
          sx={{ display: { xs: "inline-flex", lg: "none" }, mr: 0.25, borderRadius: "12px", bgcolor: "background.default" }}
        >
          <MenuRoundedIcon />
        </IconButton>
        <Stack
          component={RouterLink}
          to="/home"
          aria-label="보조개 홈으로 이동"
          direction="row"
          spacing={1.25}
          alignItems="center"
          sx={{
            color: "inherit",
            textDecoration: "none",
            borderRadius: 1,
            "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 4 },
          }}
        >
          <Box component="img" src="/bojogae-icon.png" alt="" sx={{ width: { xs: 32, sm: 36 }, height: { xs: 32, sm: 36 }, borderRadius: "14px", display: "block" }} />
          <Typography variant="h6" component="span" sx={{ color: "text.primary", display: "none", "@media (min-width:490px) and (max-width:599px), (min-width:750px)": { display:"block" }, fontWeight: 900, letterSpacing: "-0.025em" }}>
            BOJOGAE
          </Typography>
        </Stack>
        <Chip label="GA PRO Edition" size="small" sx={{ display: { xs: "none", lg: "inline-flex" }, height: 22, bgcolor: "#F5F3FF", color: "#5B21B6", border: "1px solid #DDD1FF", fontSize: 11, fontWeight: 800 }} />
      </Stack>
      <Box component="form" role="search" aria-label="프롬프트 검색" onSubmit={searchPrompts} sx={{
        gridColumn: { xs: "1 / -1", md: 2 }, gridRow: { xs: 2, md: 1 }, width: "100%", maxWidth: 576, mx: "auto",
        display: { xs: "none", md: "flex" }, alignItems: "center", gap: 0.75, pl: 1.5, pr: 0.5, minHeight: 38,
        border: "2px solid #03C75A", borderRadius: 99, bgcolor: "background.paper",
        "&:focus-within": { boxShadow: "0 0 0 4px #D1FAE5" },
      }}>
        <Box component="span" sx={{ px: 0.9, py: 0.25, borderRadius: 99, bgcolor: "#6B38FB", color: "white", fontSize: 10, fontWeight: 850, whiteSpace: "nowrap" }}>프롬프트</Box>
        <InputBase value={query} onChange={(event) => setQuery(event.target.value)} placeholder="프롬프트 검색"
          inputProps={{ "aria-label": "프롬프트 검색어", maxLength: 100 }} sx={{ flex: 1, minWidth: 0, fontSize: 12 }} />
        <IconButton type="submit" aria-label="프롬프트 검색 실행" size="small" sx={{ bgcolor: "primary.main", color: "primary.contrastText", "&:hover": { bgcolor: "#00A84B" } }}>
          <SearchRoundedIcon sx={{ fontSize: 17 }} />
        </IconButton>
      </Box>
      <Stack direction="row" spacing={{ xs: 0.5, sm: 1.5 }} alignItems="center" sx={{ gridColumn: { xs: 2, md: 3 }, gridRow: 1, justifySelf: "end" }}>
        <Button
          type="button"
          variant="outlined"
          size="small"
          onClick={() => openKnowledgeDrawer()}
          startIcon={<MenuBookRoundedIcon sx={{ fontSize: "16px !important" }} />}
          sx={{
            display: { xs: "none", sm: "inline-flex" },
            alignItems: "center",
            borderRadius: 99,
            px: 1.4,
            py: 0.45,
            minHeight: 32,
            bgcolor: "#F5F3FF",
            color: "#5B21B6",
            borderColor: "#DDD6FE",
            fontSize: 12.5,
            fontWeight: 850,
            whiteSpace: "nowrap",
            "&:hover": { bgcolor: "#EDE9FE", borderColor: "#C4B5FD" },
          }}
        >
          상담자료
          <Box
            component="span"
            sx={{
              ml: 0.7,
              px: 0.65,
              py: 0.1,
              borderRadius: 99,
              bgcolor: "#6B38FB",
              color: "#FFFFFF",
              fontSize: 10,
              fontWeight: 900,
              lineHeight: 1.35,
            }}
          >
            21
          </Box>
        </Button>
        <IconButton
          type="button"
          size="small"
          aria-label="보험 지식·상담자료 열기"
          onClick={() => openKnowledgeDrawer()}
          sx={{
            display: { xs: "inline-flex", sm: "none" },
            bgcolor: "#F5F3FF",
            color: "#5B21B6",
            border: "1px solid #DDD6FE",
            borderRadius: "10px",
            "&:hover": { bgcolor: "#EDE9FE" },
          }}
        >
          <MenuBookRoundedIcon sx={{ fontSize: 19 }} />
        </IconButton>
        <CheckoutLink />
        {user?.id && user.status === "ACTIVE" && (
          <Tooltip title="알림 내역">
            <IconButton
              component={RouterLink}
              to="/profile?tab=notifications"
              size="small"
              aria-label={unreadNotifCount > 0 ? `알림 내역 (안 읽음 ${unreadNotifCount}건)` : "알림 내역"}
              aria-current={isNotifTabActive ? "page" : undefined}
              sx={{
                bgcolor: isNotifTabActive ? "#ECFDF5" : "#F8FAFC",
                color: isNotifTabActive ? "#008A52" : "#334155",
                border: "1px solid",
                borderColor: isNotifTabActive ? "#A7F3D0" : "#E2E8F0",
                borderRadius: "10px",
                "&:hover": { bgcolor: isNotifTabActive ? "#D1FAE5" : "#F1F5F9" },
              }}
            >
              <Badge
                badgeContent={unreadNotifCount}
                color="error"
                max={99}
                sx={{ "& .MuiBadge-badge": { fontSize: 10, fontWeight: 900, minWidth: 16, height: 16, px: 0.4 } }}
              >
                <NotificationsNoneRoundedIcon sx={{ fontSize: 19 }} />
              </Badge>
            </IconButton>
          </Tooltip>
        )}
        <Tooltip title="내 정보 · 설정">
          <ButtonBase
            component={RouterLink}
            to="/profile"
            aria-label="내 정보 및 설정으로 이동"
            aria-current={isProfileActive ? "page" : undefined}
            sx={{
              display: { xs: "none", sm: "inline-flex" },
              alignItems: "center",
              gap: 0.85,
              px: 1.1,
              py: 0.45,
              borderRadius: 99,
              border: "1px solid",
              borderColor: isProfileActive ? "#A7F3D0" : "transparent",
              bgcolor: isProfileActive ? "#ECFDF5" : "transparent",
              transition: "background-color 150ms ease, border-color 150ms ease",
              "&:hover": {
                bgcolor: isProfileActive ? "#D1FAE5" : "#F1F5F9",
                borderColor: isProfileActive ? "#6EE7B7" : "#E2E8F0",
              },
              "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 },
            }}
          >
            <Avatar sx={{ width: 28, height: 28, bgcolor: "#121314", color: "white", fontSize: 10, fontWeight: 850 }}>
              {user?.role === "ADMIN" ? "AD" : "GA"}
            </Avatar>
            <Typography variant="body2" color="text.primary" sx={{ display: { xs: "none", lg: "block" }, maxWidth: 100, overflow: "hidden", textOverflow: "ellipsis", fontWeight: 700, whiteSpace: "nowrap" }}>
              {user?.display_name}
            </Typography>
            <SettingsRoundedIcon sx={{ fontSize: 15, color: isProfileActive ? "#00B04E" : "text.secondary" }} />
          </ButtonBase>
        </Tooltip>
        <IconButton
          component={RouterLink}
          to="/profile"
          size="small"
          aria-label="설정 열기"
          aria-current={isProfileActive ? "page" : undefined}
          sx={{
            display: { xs: "inline-flex", sm: "none" },
            bgcolor: isProfileActive ? "#ECFDF5" : "#F8FAFC",
            color: isProfileActive ? "#00B04E" : "#334155",
            border: "1px solid",
            borderColor: isProfileActive ? "#A7F3D0" : "#E2E8F0",
            borderRadius: "10px",
            "&:hover": { bgcolor: isProfileActive ? "#D1FAE5" : "#F1F5F9" },
          }}
        >
          <SettingsRoundedIcon sx={{ fontSize: 19 }} />
        </IconButton>
        <Button
          size="small"
          aria-label="로그아웃"
          color="inherit"
          onClick={handleLogout}
          startIcon={<LogoutRoundedIcon />}
          sx={{ color: "text.secondary", minWidth: { xs: 40, md: 64 }, px: { xs: 1, md: 1.5 }, "& .MuiButton-startIcon": { mr: { xs: 0, md: 0.5 } } }}
        >
          <Box component="span" sx={{ display: { xs: "none", md: "inline" } }}>로그아웃</Box>
        </Button>
      </Stack>
    </Toolbar>
  );
}

export default PageHeader;
