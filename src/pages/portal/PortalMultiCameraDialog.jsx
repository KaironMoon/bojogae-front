/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import PhotoCameraRoundedIcon from "@mui/icons-material/PhotoCameraRounded";
import CollectionsRoundedIcon from "@mui/icons-material/CollectionsRounded";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";

const MAX_EDGE_PX = 2000;

function PortalMultiCameraBody({
  maxShots = 20,
  themeColor = "#1565c0",
  onClose,
  onComplete,
  onFallbackFilePick,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const urlsRef = useRef([]);

  const [ready, setReady] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [shots, setShots] = useState([]);
  const [capturing, setCapturing] = useState(false);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    let active = true;
    const startCamera = async () => {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        if (active) {
          setCameraError(
            "현재 브라우저에서는 연속 촬영 카메라를 직접 열 수 없습니다. 기본 카메라 또는 앨범에서 여러 장을 선택해 주세요.",
          );
        }
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        if (active) setReady(true);
      } catch {
        if (active) {
          setCameraError(
            "카메라 권한이 허용되지 않았거나 사용할 수 없습니다. 아래 버튼으로 기본 카메라·앨범에서 선택해 주세요.",
          );
        }
      }
    };
    startCamera();
    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      urlsRef.current = [];
    };
  }, []);

  const handleCapture = async () => {
    const video = videoRef.current;
    if (!video || !ready || capturing || shots.length >= maxShots) return;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return;
    setCapturing(true);
    setFlash(true);
    window.setTimeout(() => setFlash(false), 120);
    try {
      const scale = Math.min(1, MAX_EDGE_PX / Math.max(vw, vh));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(vw * scale));
      canvas.height = Math.max(1, Math.round(vh * scale));
      const ctx = canvas.getContext("2d");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (result) => (result ? resolve(result) : reject(new Error("capture_failed"))),
          "image/jpeg",
          0.88,
        );
      });
      const index = shots.length + 1;
      const file = new File([blob], `claim_${Date.now()}_${index}.jpg`, {
        type: "image/jpeg",
      });
      const previewUrl = URL.createObjectURL(blob);
      urlsRef.current.push(previewUrl);
      setShots((prev) => [
        ...prev,
        { id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, file, previewUrl },
      ]);
    } catch {
      // Keep camera open for retry
    } finally {
      setCapturing(false);
    }
  };

  const handleRemoveShot = (shotId) => {
    setShots((prev) => {
      const target = prev.find((s) => s.id === shotId);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
        urlsRef.current = urlsRef.current.filter((u) => u !== target.previewUrl);
      }
      return prev.filter((s) => s.id !== shotId);
    });
  };

  const handleDone = () => {
    if (!shots.length) return;
    onComplete?.(shots.map((s) => s.file));
  };

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100dvh",
        bgcolor: "#090d16",
        color: "#fff",
      }}
    >
      {/* Top Bar */}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{
          px: 1.5,
          py: 1.25,
          bgcolor: "rgba(9,13,22,0.92)",
          borderBottom: "1px solid rgba(255,255,255,0.1)",
          flexShrink: 0,
        }}
      >
        <IconButton color="inherit" onClick={onClose} aria-label="카메라 닫기">
          <CloseRoundedIcon />
        </IconButton>
        <Typography variant="subtitle2" fontWeight={800}>
          서류 연속 촬영 ({shots.length} / {maxShots}장)
        </Typography>
        <Button
          size="small"
          variant="contained"
          disabled={shots.length === 0}
          onClick={handleDone}
          sx={{
            bgcolor: shots.length > 0 ? themeColor : "rgba(255,255,255,0.16)",
            color: "#fff",
            fontWeight: 800,
            borderRadius: 2,
            minWidth: 76,
          }}
        >
          완료 ({shots.length}장)
        </Button>
      </Stack>

      {/* Live Viewfinder */}
      <Box
        sx={{
          position: "relative",
          flex: 1,
          overflow: "hidden",
          display: "grid",
          placeItems: "center",
          bgcolor: "#000",
        }}
      >
        {cameraError ? (
          <Box sx={{ p: 3, maxWidth: 360, textAlign: "center" }}>
            <Alert severity="warning" sx={{ mb: 2, textAlign: "left", borderRadius: 2.5 }}>
              {cameraError}
            </Alert>
            <Button
              variant="contained"
              startIcon={<CollectionsRoundedIcon />}
              onClick={() => onFallbackFilePick?.()}
              sx={{ bgcolor: themeColor, fontWeight: 800, borderRadius: 2.5 }}
            >
              기본 카메라 · 앨범에서 선택
            </Button>
          </Box>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                display: "block",
              }}
            />
            {!ready && (
              <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
                <Stack spacing={1} alignItems="center">
                  <CircularProgress color="inherit" size={28} />
                  <Typography variant="caption" sx={{ opacity: 0.85 }}>
                    카메라를 준비하는 중...
                  </Typography>
                </Stack>
              </Box>
            )}
            {/* Subtle Document Guide Frame */}
            {ready && (
              <Box
                sx={{
                  position: "absolute",
                  inset: "8% 7%",
                  border: "2px dashed rgba(255,255,255,0.55)",
                  borderRadius: 3,
                  pointerEvents: "none",
                }}
              />
            )}
            {flash && (
              <Box
                sx={{
                  position: "absolute",
                  inset: 0,
                  bgcolor: "rgba(255,255,255,0.75)",
                  pointerEvents: "none",
                }}
              />
            )}
          </>
        )}
      </Box>

      {/* Bottom Thumbnail Strip & Shutter */}
      <Box
        sx={{
          px: 2,
          pt: 1.5,
          pb: "calc(env(safe-area-inset-bottom, 0px) + 18px)",
          bgcolor: "rgba(9,13,22,0.95)",
          borderTop: "1px solid rgba(255,255,255,0.1)",
          flexShrink: 0,
        }}
      >
        {shots.length > 0 && (
          <Stack
            direction="row"
            spacing={1}
            sx={{
              overflowX: "auto",
              pb: 1.5,
              "&::-webkit-scrollbar": { height: 4 },
            }}
          >
            {shots.map((shot, idx) => (
              <Box
                key={shot.id}
                sx={{
                  position: "relative",
                  width: 54,
                  height: 54,
                  borderRadius: 1.75,
                  overflow: "hidden",
                  border: "1.5px solid rgba(255,255,255,0.4)",
                  flexShrink: 0,
                }}
              >
                <img
                  src={shot.previewUrl}
                  alt={`촬영 ${idx + 1}`}
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                />
                <Box
                  sx={{
                    position: "absolute",
                    left: 3,
                    bottom: 3,
                    px: 0.5,
                    borderRadius: 1,
                    bgcolor: "rgba(0,0,0,0.65)",
                    fontSize: 10,
                    fontWeight: 800,
                    lineHeight: 1.4,
                  }}
                >
                  {idx + 1}
                </Box>
                <IconButton
                  size="small"
                  aria-label={`촬영 ${idx + 1} 삭제`}
                  onClick={() => handleRemoveShot(shot.id)}
                  sx={{
                    position: "absolute",
                    top: 1,
                    right: 1,
                    p: 0.25,
                    bgcolor: "rgba(0,0,0,0.68)",
                    color: "#fff",
                    "&:hover": { bgcolor: "rgba(220,38,38,0.85)" },
                  }}
                >
                  <CloseRoundedIcon sx={{ fontSize: 13 }} />
                </IconButton>
              </Box>
            ))}
          </Stack>
        )}

        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Button
            size="small"
            color="inherit"
            startIcon={<CollectionsRoundedIcon />}
            onClick={() => onFallbackFilePick?.()}
            sx={{ opacity: 0.85, fontSize: 12 }}
          >
            앨범·PDF
          </Button>

          <Box
            component="button"
            type="button"
            disabled={!ready || shots.length >= maxShots || capturing}
            onClick={handleCapture}
            aria-label="촬영하기"
            sx={{
              width: 70,
              height: 70,
              borderRadius: "50%",
              border: "4px solid #fff",
              bgcolor: ready && shots.length < maxShots ? "rgba(255,255,255,0.92)" : "rgba(255,255,255,0.3)",
              color: "#0f172a",
              display: "grid",
              placeItems: "center",
              cursor: ready && shots.length < maxShots ? "pointer" : "default",
              transition: "transform 0.1s ease",
              "&:active": { transform: "scale(0.92)" },
            }}
          >
            <PhotoCameraRoundedIcon sx={{ fontSize: 30 }} />
          </Box>

          <Typography variant="caption" sx={{ minWidth: 68, textAlign: "right", opacity: 0.8 }}>
            {shots.length >= maxShots ? "최대 도달" : "계속 촬영"}
          </Typography>
        </Stack>
      </Box>
    </Box>
  );
}

export default function PortalMultiCameraDialog({
  open,
  maxShots = 20,
  themeColor = "#1565c0",
  onClose,
  onComplete,
  onFallbackFilePick,
}) {
  return (
    <Dialog
      fullScreen
      open={Boolean(open)}
      onClose={onClose}
      slotProps={{ paper: { sx: { bgcolor: "#090d16", color: "#fff" } } }}
    >
      {open && (
        <PortalMultiCameraBody
          maxShots={maxShots}
          themeColor={themeColor}
          onClose={onClose}
          onComplete={onComplete}
          onFallbackFilePick={onFallbackFilePick}
        />
      )}
    </Dialog>
  );
}
