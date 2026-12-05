/* eslint-disable react/prop-types */
import { useState } from "react";
import { Box, Typography } from "@mui/material";
import { getInsurerLogoPath } from "@/services/insurer-automation-service";

const SIZE_MAP = {
  xs: { width: 76, height: 24, font: "0.68rem" },
  sm: { width: 88, height: 30, font: "0.7rem" },
  md: { width: 112, height: 40, font: "0.75rem" },
  lg: { width: 148, height: 44, font: "0.85rem" },
};

export default function InsurerLogoBadge({ logo, insurer, code, name, size = "md" }) {
  const [failedPath, setFailedPath] = useState("");
  const resolvedLogo = logo || insurer?.logo || null;
  const logoSrc = resolvedLogo?.path || getInsurerLogoPath(insurer || code);
  const label = name || insurer?.name || code || "";
  const dims = SIZE_MAP[size] || SIZE_MAP.md;
  const hasSvgCrop = Boolean(
    resolvedLogo?.path && resolvedLogo?.view_box && failedPath !== resolvedLogo.path
  );
  const showImage = Boolean(logoSrc) && failedPath !== logoSrc;

  return (
    <Box
      sx={{
        width: dims.width,
        height: dims.height,
        borderRadius: 1.5,
        bgcolor: "#fff",
        px: 0.25,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        overflow: "hidden",
      }}
    >
      {hasSvgCrop ? (
        <svg
          viewBox={resolvedLogo.view_box}
          role="img"
          aria-label={`${label} 로고`}
          preserveAspectRatio="xMidYMid meet"
          style={{ width: "100%", height: "100%", display: "block" }}
        >
          <image
            href={resolvedLogo.path}
            width={resolvedLogo.width}
            height={resolvedLogo.height}
            ref={(node) => {
              if (node) {
                node.onerror = () => setFailedPath(resolvedLogo.path);
              }
            }}
          />
        </svg>
      ) : showImage ? (
        <Box
          component="img"
          src={logoSrc}
          alt={`${label} 로고`}
          loading="lazy"
          decoding="async"
          onError={() => setFailedPath(logoSrc)}
          sx={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
            display: "block",
          }}
        />
      ) : (
        <Typography
          variant="caption"
          fontWeight={800}
          color="text.secondary"
          sx={{ fontSize: dims.font, lineHeight: 1 }}
        >
          {label.slice(0, 4)}
        </Typography>
      )}
    </Box>
  );
}
