/* eslint-disable react/prop-types */
import { Button, CircularProgress } from "@mui/material";
import {
  BOJOGAE_TALK_BUTTON_COMPACT_SX,
  BOJOGAE_TALK_BUTTON_SX,
  TALK_MESSAGE_CIRCLE_PATH,
} from "./bojogae-talk-button-style";

export function TalkMessageCircleIcon({ size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={TALK_MESSAGE_CIRCLE_PATH} />
    </svg>
  );
}

export default function BojogaeTalkButton({
  loading = false,
  compact = false,
  icon = null,
  children,
  sx,
  disabled,
  "data-disabled-reason": disabledReason,
  ...props
}) {
  const baseSx = compact ? BOJOGAE_TALK_BUTTON_COMPACT_SX : BOJOGAE_TALK_BUTTON_SX;
  const mergedSx = Array.isArray(sx) ? [baseSx, ...sx] : sx ? [baseSx, sx] : baseSx;
  const resolvedReason =
    disabledReason ?? (loading ? "정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." : undefined);
  return (
    <Button
      variant="outlined"
      startIcon={
        loading ? (
          <CircularProgress size={compact ? 12 : 14} sx={{ color: "#B45309" }} />
        ) : (
          icon || <TalkMessageCircleIcon size={compact ? 13 : 14} />
        )
      }
      data-disabled-reason={resolvedReason}
      disabled={disabled || loading}
      sx={mergedSx}
      {...props}
    >
      {children}
    </Button>
  );
}
