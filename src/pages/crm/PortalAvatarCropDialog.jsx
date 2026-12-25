/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from "react";
import RestartAltRoundedIcon from "@mui/icons-material/RestartAltRounded";
import ZoomInRoundedIcon from "@mui/icons-material/ZoomInRounded";
import ZoomOutRoundedIcon from "@mui/icons-material/ZoomOutRounded";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Slider,
  Stack,
  Typography,
} from "@mui/material";
import { clampCropOffset, computeSquareCropRect } from "@/utils/portal-pwa";

const VIEWPORT_SIZE = 280;
const PREVIEW_CANVAS_SIZE = 112;
const OUTPUT_SIZE = 512;

function PortalAvatarCropDialogBody({
  file,
  appShortName = "내 보험비서",
  themeColor = "#1565c0",
  busy = false,
  onClose,
  onConfirm,
}) {
  const imgRef = useRef(null);
  const circlePreviewRef = useRef(null);
  const appIconPreviewRef = useRef(null);
  const dragRef = useRef(null);

  const [imageUrl, setImageUrl] = useState("");
  const [naturalSize, setNaturalSize] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setImageUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  const cropRect = useMemo(() => {
    if (!naturalSize) return null;
    return computeSquareCropRect({
      naturalWidth: naturalSize.width,
      naturalHeight: naturalSize.height,
      viewportSize: VIEWPORT_SIZE,
      zoom,
      offsetX: offset.x,
      offsetY: offset.y,
    });
  }, [naturalSize, zoom, offset.x, offset.y]);

  useEffect(() => {
    const img = imgRef.current;
    if (!img || !cropRect || !img.complete) return;
    [circlePreviewRef.current, appIconPreviewRef.current].forEach((canvas) => {
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, PREVIEW_CANVAS_SIZE, PREVIEW_CANVAS_SIZE);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        img,
        cropRect.sx,
        cropRect.sy,
        cropRect.sSize,
        cropRect.sSize,
        0,
        0,
        PREVIEW_CANVAS_SIZE,
        PREVIEW_CANVAS_SIZE,
      );
    });
  }, [cropRect]);

  const resetPosition = (size = naturalSize) => {
    if (!size) return;
    const clamped = clampCropOffset({
      naturalWidth: size.width,
      naturalHeight: size.height,
      viewportSize: VIEWPORT_SIZE,
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
    });
    const initialOffsetY =
      size.height > size.width ? Math.round(clamped.maxOffsetY * 0.35) : 0;
    setZoom(1);
    setOffset({ x: 0, y: initialOffsetY });
  };

  const handleImageLoad = (e) => {
    const nextSize = {
      width: e.currentTarget.naturalWidth,
      height: e.currentTarget.naturalHeight,
    };
    setNaturalSize(nextSize);
    setError("");
    resetPosition(nextSize);
  };

  const handleImageError = () => {
    setError("이미지를 불러오지 못했습니다. JPG, PNG, WEBP 형식의 사진을 선택해 주세요.");
  };

  const updateZoom = (nextZoomRaw) => {
    const nextZoom = Math.min(3, Math.max(1, Number(nextZoomRaw) || 1));
    setZoom(nextZoom);
    if (naturalSize) {
      const clamped = clampCropOffset({
        naturalWidth: naturalSize.width,
        naturalHeight: naturalSize.height,
        viewportSize: VIEWPORT_SIZE,
        zoom: nextZoom,
        offsetX: offset.x,
        offsetY: offset.y,
      });
      setOffset({ x: clamped.offsetX, y: clamped.offsetY });
    }
  };

  const handlePointerDown = (e) => {
    if (!naturalSize) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
    setDragging(true);
  };

  const handlePointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !naturalSize) return;
    const clamped = clampCropOffset({
      naturalWidth: naturalSize.width,
      naturalHeight: naturalSize.height,
      viewportSize: VIEWPORT_SIZE,
      zoom,
      offsetX: drag.originX + (e.clientX - drag.startX),
      offsetY: drag.originY + (e.clientY - drag.startY),
    });
    setOffset({ x: clamped.offsetX, y: clamped.offsetY });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
    setDragging(false);
  };

  const handleWheel = (e) => {
    if (!naturalSize) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    updateZoom(Number((zoom + delta).toFixed(2)));
  };

  const handleConfirm = async () => {
    const img = imgRef.current;
    if (!img || !cropRect || exporting || busy) return;
    setExporting(true);
    setError("");
    try {
      const canvas = document.createElement("canvas");
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        img,
        cropRect.sx,
        cropRect.sy,
        cropRect.sSize,
        cropRect.sSize,
        0,
        0,
        OUTPUT_SIZE,
        OUTPUT_SIZE,
      );
      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (result) => (result ? resolve(result) : reject(new Error("crop_export_failed"))),
          "image/png",
        );
      });
      const croppedFile = new File([blob], "agent-avatar.png", { type: "image/png" });
      await onConfirm(croppedFile);
    } catch {
      setError("이미지를 자르는 중 오류가 발생했습니다. 다시 시도해 주세요.");
    } finally {
      setExporting(false);
    }
  };

  const disabled = busy || exporting;

  return (
    <>
      <DialogTitle sx={{ fontWeight: 900, pb: 1 }}>
        얼굴 영역 선택 & 확대 조정
      </DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          사진을 <strong>드래그</strong>해 얼굴을 원 안에 맞추고, 슬라이더나 마우스 휠로 확대·축소하세요.
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={2.5}
          alignItems={{ xs: "center", sm: "flex-start" }}
          justifyContent="center"
        >
          {/* Crop viewport */}
          <Box>
            <Box
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onWheel={handleWheel}
              sx={{
                position: "relative",
                width: VIEWPORT_SIZE,
                height: VIEWPORT_SIZE,
                borderRadius: 3,
                overflow: "hidden",
                bgcolor: "#0f172a",
                touchAction: "none",
                userSelect: "none",
                cursor: dragging ? "grabbing" : "grab",
                boxShadow: "0 8px 24px rgba(15,23,42,0.18)",
              }}
            >
              {imageUrl && (
                <img
                  ref={imgRef}
                  src={imageUrl}
                  alt="프로필 사진 자르기"
                  draggable={false}
                  onLoad={handleImageLoad}
                  onError={handleImageError}
                  style={
                    cropRect
                      ? {
                          position: "absolute",
                          left: cropRect.drawX,
                          top: cropRect.drawY,
                          width: cropRect.displayW,
                          height: cropRect.displayH,
                          maxWidth: "none",
                          pointerEvents: "none",
                        }
                      : { opacity: 0, position: "absolute" }
                  }
                />
              )}

              {!naturalSize && !error && (
                <Box
                  sx={{
                    position: "absolute",
                    inset: 0,
                    display: "grid",
                    placeItems: "center",
                    color: "#fff",
                  }}
                >
                  <CircularProgress size={26} color="inherit" />
                </Box>
              )}

              {/* Rounded-square app icon guide */}
              <Box
                sx={{
                  position: "absolute",
                  inset: 6,
                  borderRadius: "22%",
                  border: "1.5px dashed rgba(255,255,255,0.45)",
                  pointerEvents: "none",
                }}
              />

              {/* Circular face crop guide */}
              <Box
                sx={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: "50%",
                  border: "2.5px solid rgba(255,255,255,0.95)",
                  boxShadow: "0 0 0 9999px rgba(15,23,42,0.48)",
                  pointerEvents: "none",
                }}
              />
            </Box>

            {/* Zoom Controls */}
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1.5, width: VIEWPORT_SIZE }}>
              <IconButton
                size="small"
                aria-label="축소"
                disabled={!naturalSize || zoom <= 1}
                onClick={() => updateZoom(Number((zoom - 0.15).toFixed(2)))}
              >
                <ZoomOutRoundedIcon fontSize="small" />
              </IconButton>
              <Slider
                size="small"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                disabled={!naturalSize}
                onChange={(_, value) => updateZoom(value)}
                aria-label="확대 비율"
                sx={{ color: themeColor }}
              />
              <IconButton
                size="small"
                aria-label="확대"
                disabled={!naturalSize || zoom >= 3}
                onClick={() => updateZoom(Number((zoom + 0.15).toFixed(2)))}
              >
                <ZoomInRoundedIcon fontSize="small" />
              </IconButton>
              <Typography variant="caption" fontWeight={700} sx={{ minWidth: 38, textAlign: "right" }}>
                {Math.round(zoom * 100)}%
              </Typography>
            </Stack>

            <Box sx={{ mt: 0.5, textAlign: "right" }}>
              <Button
                size="small"
                startIcon={<RestartAltRoundedIcon />}
                disabled={!naturalSize || disabled}
                onClick={() => resetPosition()}
              >
                위치·배율 초기화
              </Button>
            </Box>
          </Box>

          {/* Live Previews */}
          <Stack
            direction={{ xs: "row", sm: "column" }}
            spacing={2.5}
            alignItems="center"
            sx={{ pt: { sm: 1 }, minWidth: { sm: 112 } }}
          >
            <Box sx={{ textAlign: "center" }}>
              <Box
                sx={{
                  width: 64,
                  height: 64,
                  borderRadius: "50%",
                  overflow: "hidden",
                  border: "2px solid #e2e8f0",
                  boxShadow: "0 4px 12px rgba(15,23,42,0.1)",
                  mx: "auto",
                  bgcolor: "#fff",
                }}
              >
                <canvas
                  ref={circlePreviewRef}
                  width={PREVIEW_CANVAS_SIZE}
                  height={PREVIEW_CANVAS_SIZE}
                  style={{ width: "100%", height: "100%", display: "block" }}
                />
              </Box>
              <Typography variant="caption" fontWeight={700} color="text.secondary" display="block" sx={{ mt: 0.75 }}>
                명함 프로필
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10.5 }}>
                (원형)
              </Typography>
            </Box>

            <Box sx={{ textAlign: "center" }}>
              <Box
                sx={{
                  width: 60,
                  height: 60,
                  borderRadius: 3.5,
                  overflow: "hidden",
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 6px 14px rgba(15,23,42,0.16)",
                  mx: "auto",
                  bgcolor: "#fff",
                }}
              >
                <canvas
                  ref={appIconPreviewRef}
                  width={PREVIEW_CANVAS_SIZE}
                  height={PREVIEW_CANVAS_SIZE}
                  style={{ width: "100%", height: "100%", display: "block" }}
                />
              </Box>
              <Typography variant="caption" fontWeight={700} color="text.secondary" display="block" sx={{ mt: 0.75 }}>
                홈 화면 앱 아이콘
              </Typography>
              <Typography
                variant="caption"
                color="text.secondary"
                display="block"
                noWrap
                sx={{ fontSize: 10.5, maxWidth: 96, mx: "auto" }}
              >
                {appShortName}
              </Typography>
            </Box>
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2.5, py: 1.5 }}>
        <Button onClick={onClose} disabled={disabled}>
          취소
        </Button>
        <Button
          variant="contained"
          disabled={!cropRect || disabled}
          startIcon={disabled ? <CircularProgress size={16} color="inherit" /> : null}
          onClick={handleConfirm}
          sx={{ bgcolor: themeColor, fontWeight: 800 }}
        >
          {disabled ? "적용 중..." : "이 영역으로 적용"}
        </Button>
      </DialogActions>
    </>
  );
}

export default function PortalAvatarCropDialog({
  open,
  file,
  appShortName,
  themeColor,
  busy = false,
  onClose,
  onConfirm,
}) {
  const isOpen = Boolean(open && file);
  const bodyKey = file ? `${file.name}:${file.size}:${file.lastModified}` : "none";
  return (
    <Dialog
      open={isOpen}
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="sm"
    >
      {isOpen && (
        <PortalAvatarCropDialogBody
          key={bodyKey}
          file={file}
          appShortName={appShortName}
          themeColor={themeColor}
          busy={busy}
          onClose={onClose}
          onConfirm={onConfirm}
        />
      )}
    </Dialog>
  );
}
