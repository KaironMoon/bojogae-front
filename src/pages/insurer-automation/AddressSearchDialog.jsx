/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
  useMediaQuery,
} from "@mui/material";

const POSTCODE_SCRIPT_URL =
  "https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";

let postcodeScriptPromise = null;

function resolvePostcodeCtor() {
  if (typeof window === "undefined") return null;
  return window.kakao?.Postcode || window.daum?.Postcode || null;
}

function loadPostcodeScript() {
  const existingCtor = resolvePostcodeCtor();
  if (existingCtor) {
    return Promise.resolve(existingCtor);
  }
  if (postcodeScriptPromise) {
    return postcodeScriptPromise;
  }
  postcodeScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${POSTCODE_SCRIPT_URL}"]`);
    if (existing) {
      existing.addEventListener("load", () => {
        const ctor = resolvePostcodeCtor();
        if (ctor) resolve(ctor);
        else reject(new Error("주소 검색 모듈을 초기화하지 못했습니다."));
      });
      existing.addEventListener("error", () => {
        postcodeScriptPromise = null;
        reject(new Error("주소 검색 스크립트를 불러오지 못했습니다."));
      });
      return;
    }
    const script = document.createElement("script");
    script.src = POSTCODE_SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      const ctor = resolvePostcodeCtor();
      if (ctor) {
        resolve(ctor);
      } else {
        postcodeScriptPromise = null;
        reject(new Error("주소 검색 모듈을 초기화하지 못했습니다."));
      }
    };
    script.onerror = () => {
      postcodeScriptPromise = null;
      reject(new Error("주소 검색 스크립트를 불러오지 못했습니다. 네트워크 연결을 확인해 주세요."));
    };
    document.head.appendChild(script);
  });
  return postcodeScriptPromise;
}

export default function AddressSearchDialog({ open, onClose, onSelect }) {
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  const containerRef = useRef(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setLoading(true);
    setError("");

    loadPostcodeScript()
      .then((Postcode) => {
        if (cancelled || !containerRef.current) return;
        containerRef.current.innerHTML = "";
        new Postcode({
          width: "100%",
          height: "100%",
          oncomplete: (data) => {
            const roadAddress = data.roadAddress || data.jibunAddress || data.address || "";
            const extraPart =
              data.userSelectedType === "R" && data.bname && /[동로가]$/.test(data.bname)
                ? data.bname
                : "";
            const building = String(data.buildingName || "").trim();
            const suggestedDetail = building || extraPart;
            onSelectRef.current({
              address_base: String(roadAddress).trim(),
              building_name: suggestedDetail,
              postal_code: String(data.zonecode || "").trim(),
            });
          },
        }).embed(containerRef.current);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.message || "주소 검색 화면을 불러오지 못했습니다.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" fullScreen={isMobile}>
      <DialogTitle fontWeight={800}>도로명 주소 조회</DialogTitle>
      <DialogContent dividers sx={{ p: 0, display: "flex", flexDirection: "column" }}>
        {error ? (
          <Box sx={{ p: 3 }}>
            <Alert severity="warning">
              {error} 창을 닫고 도로명 주소를 직접 입력해 주세요.
            </Alert>
          </Box>
        ) : (
          <Box
            sx={{
              position: "relative",
              width: "100%",
              flex: isMobile ? 1 : "none",
              height: isMobile ? "100%" : 460,
              minHeight: isMobile ? 420 : undefined,
              bgcolor: "#fff",
            }}
          >
            {loading && (
              <Box
                sx={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  bgcolor: "#fff",
                  zIndex: 1,
                }}
              >
                <CircularProgress size={28} />
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                  주소 검색창을 불러오는 중입니다...
                </Typography>
              </Box>
            )}
            <Box ref={containerRef} sx={{ width: "100%", height: "100%", bgcolor: "#fff" }} />
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>닫기</Button>
      </DialogActions>
    </Dialog>
  );
}
