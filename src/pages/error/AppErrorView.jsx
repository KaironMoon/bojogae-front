/* eslint-disable react/prop-types */
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import HomeRoundedIcon from "@mui/icons-material/HomeRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import UpdateRoundedIcon from "@mui/icons-material/UpdateRounded";
import {
  Box,
  Button,
  CircularProgress,
  Paper,
  Stack,
  Typography,
} from "@mui/material";

import { brand } from "@/styles/palette";
import { buildCacheBustedUrl, reloadPageNow } from "@/utils/chunk-recovery";

function resolveCopy({ isChunkError, statusCode }) {
  if (isChunkError) {
    return {
      badgeLabel: "서비스 업데이트 안내",
      badgeSx: {
        bgcolor: brand.tint,
        color: brand.accentInk,
        border: "1px solid #D1FAE5",
      },
      icon: <UpdateRoundedIcon sx={{ fontSize: 18 }} />,
      title: "보조개가 새 버전으로 업데이트되었습니다",
      description:
        "최신 기능과 개선 사항이 반영되어 이전 화면 정보를 불러올 수 없습니다. 페이지를 새로고침하면 바로 이어서 이용하실 수 있습니다.",
      tip: "새로고침 후에도 같은 화면이 보이면 브라우저에서 강력 새로고침(Ctrl + Shift + R 또는 ⌘ + Shift + R)을 시도해 주세요.",
    };
  }

  if (statusCode === 404) {
    return {
      badgeLabel: "페이지 안내",
      badgeSx: {
        bgcolor: "#F1F5F9",
        color: "#334155",
        border: "1px solid var(--bojogae-line)",
      },
      icon: <ErrorOutlineRoundedIcon sx={{ fontSize: 18, color: "#475569" }} />,
      title: "요청하신 페이지를 찾을 수 없습니다",
      description:
        "주소가 변경되었거나 삭제된 페이지입니다. 아래 버튼으로 홈으로 이동하거나 페이지를 새로고침해 주세요.",
      tip: null,
    };
  }

  return {
    badgeLabel: "일시적인 오류",
    badgeSx: {
      bgcolor: "#FFF1F2",
      color: "#9F1239",
      border: "1px solid #FECDD3",
    },
    icon: <ErrorOutlineRoundedIcon sx={{ fontSize: 18, color: "#E11D48" }} />,
    title: "화면을 불러오는 중 문제가 발생했습니다",
    description:
      "일시적인 오류로 페이지를 표시하지 못했습니다. 페이지를 새로고침하거나 잠시 후 다시 시도해 주세요.",
    tip: null,
  };
}

function getDevErrorMessage(error) {
  if (!error) return "";
  if (typeof error === "string") return error;
  if (typeof error === "object") {
    const parts = [];
    if (error.status) parts.push(`${error.status} ${error.statusText || ""}`.trim());
    if (error.message) parts.push(error.message);
    if (error.data && typeof error.data === "string") parts.push(error.data);
    return parts.join("\n");
  }
  return String(error);
}

export default function AppErrorView({
  error = null,
  isChunkError = false,
  statusCode = null,
  reloading = false,
  onReload,
  onGoHome,
}) {
  const handleReload = onReload || (() => reloadPageNow());
  const handleGoHome =
    onGoHome ||
    (() => {
      window.location.assign(buildCacheBustedUrl(`${window.location.origin}/`));
    });

  const copy = resolveCopy({ isChunkError, statusCode });
  const devMessage = import.meta.env.DEV ? getDevErrorMessage(error) : "";

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        bgcolor: "background.default",
        px: 2,
        py: 3,
        wordBreak: "keep-all",
      }}
    >
      <Paper
        elevation={0}
        sx={{
          width: "100%",
          maxWidth: 520,
          p: { xs: 3, sm: 5 },
          borderRadius: "22px",
          border: "1px solid var(--bojogae-line)",
          bgcolor: "background.paper",
        }}
      >
        <Stack direction="row" spacing={1.25} alignItems="center">
          <Box
            component="img"
            src="/bojogae-icon.png"
            alt=""
            sx={{ width: 36, height: 36, borderRadius: "14px", display: "block" }}
          />
          <Typography
            variant="h6"
            component="span"
            sx={{ fontWeight: 900, letterSpacing: "-0.025em", color: "text.primary" }}
          >
            BOJOGAE
          </Typography>
        </Stack>

        {reloading ? (
          <Stack
            role="status"
            spacing={2}
            alignItems="center"
            textAlign="center"
            sx={{ py: 4, mt: 2 }}
          >
            <CircularProgress size={32} aria-label="최신 버전으로 업데이트 중" />
            <Box>
              <Typography
                variant="h6"
                component="h1"
                sx={{ fontWeight: 850, letterSpacing: "-0.025em", color: "text.primary" }}
              >
                최신 버전으로 업데이트 중입니다
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1, lineHeight: 1.65 }}>
                잠시만 기다려 주세요. 페이지를 새로 불러오고 있습니다.
              </Typography>
            </Box>
          </Stack>
        ) : (
          <Box sx={{ mt: 3.5 }}>
            <Box
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 0.75,
                px: 1.5,
                py: 0.625,
                borderRadius: 99,
                fontSize: 13,
                fontWeight: 700,
                ...copy.badgeSx,
              }}
            >
              {copy.icon}
              <span>{copy.badgeLabel}</span>
            </Box>

            <Typography
              variant="h5"
              component="h1"
              sx={{
                mt: 2,
                fontWeight: 850,
                letterSpacing: "-0.03em",
                lineHeight: 1.32,
                color: "text.primary",
              }}
            >
              {copy.title}
            </Typography>

            <Typography
              variant="body1"
              color="text.secondary"
              sx={{ mt: 1.25, lineHeight: 1.65 }}
            >
              {copy.description}
            </Typography>

            {copy.tip && (
              <Box
                sx={{
                  mt: 2.25,
                  p: 1.75,
                  borderRadius: "14px",
                  bgcolor: "#F8FAFC",
                  border: "1px solid var(--bojogae-line)",
                }}
              >
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ lineHeight: 1.6 }}
                >
                  {copy.tip}
                </Typography>
              </Box>
            )}

            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1.25}
              sx={{ mt: 3.5 }}
            >
              <Button
                variant="contained"
                size="large"
                startIcon={<RefreshRoundedIcon />}
                onClick={handleReload}
                sx={{ flex: 1, minHeight: 46 }}
              >
                페이지 새로고침
              </Button>
              <Button
                variant="outlined"
                size="large"
                startIcon={<HomeRoundedIcon />}
                onClick={handleGoHome}
                sx={{ flex: { xs: 1, sm: "0 0 auto" }, minHeight: 46, px: 2.5 }}
              >
                홈으로 이동
              </Button>
            </Stack>

            {devMessage && (
              <Box
                component="details"
                sx={{
                  mt: 3,
                  pt: 2,
                  borderTop: "1px solid var(--bojogae-line)",
                  color: "text.secondary",
                  fontSize: 12,
                }}
              >
                <Box component="summary" sx={{ cursor: "pointer", fontWeight: 700 }}>
                  개발자용 오류 정보
                </Box>
                <Box
                  component="pre"
                  sx={{
                    mt: 1,
                    p: 1.25,
                    borderRadius: "10px",
                    bgcolor: "#F8FAFC",
                    overflowX: "auto",
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                    fontSize: 12,
                    m: 0,
                  }}
                >
                  {devMessage}
                </Box>
              </Box>
            )}
          </Box>
        )}
      </Paper>
    </Box>
  );
}
