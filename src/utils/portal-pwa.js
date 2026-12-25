import { useEffect } from "react";

export function isKakaoInAppBrowser(userAgent = globalThis.navigator?.userAgent || "") {
  return /KAKAOTALK/i.test(String(userAgent));
}

export function isIosSafari(userAgent = globalThis.navigator?.userAgent || "") {
  const ua = String(userAgent);
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isWebKit = /WebKit/i.test(ua);
  const isOtherBrowser = /CriOS|FxiOS|OPiOS|EdgiOS|KAKAOTALK|NAVER|Instagram|FBAN|FBAV/i.test(ua);
  return isIos && isWebKit && !isOtherBrowser;
}

export function isAndroidDevice(userAgent = globalThis.navigator?.userAgent || "") {
  return /Android/i.test(String(userAgent));
}

export function isStandalonePwa(win = globalThis.window) {
  if (!win) return false;
  const displayStandalone = Boolean(win.matchMedia?.("(display-mode: standalone)")?.matches);
  const iosStandalone = Boolean(win.navigator?.standalone);
  return displayStandalone || iosStandalone;
}

export function buildKakaoExternalOpenUrl(rawUrl) {
  const target = new URL(String(rawUrl || globalThis.window?.location?.href || "https://bojogae.net"));
  target.searchParams.set("autoInstall", "1");
  return `kakaotalk://web/openExternal?url=${encodeURIComponent(target.toString())}`;
}

export const CLAIM_CHECKLIST_BY_VISIT = {
  OUTPATIENT: {
    label: "통원 치료 (실손·정액)",
    required: [
      { kind: "RECEIPT", label: "진료비 계산서·영수증", hint: "카드 매출전표는 인정되지 않아요" },
      { kind: "DETAIL_STATEMENT", label: "진료비 세부내역서", hint: "비급여 항목이 있을 때 필수" },
    ],
    optional: [
      { kind: "PRESCRIPTION", label: "약제비 영수증·처방전", hint: "약국 처방약이 있는 경우" },
      { kind: "MEDICAL_CERT", label: "진단서·통원확인서", hint: "질병코드 확인이 필요할 때" },
    ],
  },
  INPATIENT: {
    label: "입원 치료",
    required: [
      { kind: "RECEIPT", label: "진료비 계산서·영수증", hint: "입원~퇴원 전체 기간 영수증" },
      { kind: "DETAIL_STATEMENT", label: "진료비 세부내역서", hint: "병실료·비급여 확인용" },
      { kind: "MEDICAL_CERT", label: "입퇴원 확인서 (진단명·코드)", hint: "진단서로 갈음 가능" },
    ],
    optional: [
      { kind: "PRESCRIPTION", label: "약제비 영수증", hint: "퇴원약 처방 시" },
    ],
  },
  SURGERY: {
    label: "수술·시술 (용종 제거 등)",
    required: [
      { kind: "RECEIPT", label: "진료비 계산서·영수증", hint: "병원 수납 영수증" },
      { kind: "DETAIL_STATEMENT", label: "진료비 세부내역서", hint: "수술·처치 코드 확인" },
      { kind: "SURGERY_CERT", label: "수술확인서 또는 진단서", hint: "수술명·질병코드·일자 필수" },
    ],
    optional: [
      { kind: "PATHOLOGY", label: "조직검사 결과지", hint: "용종·종양 제거 시 필수 권장" },
    ],
  },
  DENTAL: {
    label: "치아 치료 (임플란트·크라운 등)",
    required: [
      { kind: "DENTAL_CERT", label: "치과 치료 확인서", hint: "치아번호·발치일·치료내용 기재" },
      { kind: "RECEIPT", label: "진료비 계산서·영수증", hint: "치료별 영수증" },
    ],
    optional: [
      { kind: "MEDICAL_CERT", label: "진료기록부·파노라마 X-ray", hint: "보철·임플란트 청구 시" },
    ],
  },
  PET: {
    label: "반려동물 (펫보험)",
    required: [
      { kind: "RECEIPT", label: "동물병원 진료비 영수증", hint: "반려동물 이름·병원 직인 확인" },
      { kind: "DETAIL_STATEMENT", label: "진료비 세부내역서", hint: "검사·처치·약제 항목 기재" },
    ],
    optional: [
      { kind: "MEDICAL_CERT", label: "진료차트·진단서", hint: "초진 또는 고액 청구 시" },
    ],
  },
};

export function getClaimChecklistByVisitType(visitType) {
  return CLAIM_CHECKLIST_BY_VISIT[visitType] || CLAIM_CHECKLIST_BY_VISIT.OUTPATIENT;
}

export function formatDwellDuration(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds || 0)));
  if (total < 60) return `${total}초`;
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return sec ? `${min}분 ${sec}초` : `${min}분`;
}

export function registerPortalServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !window.isSecureContext) {
    return;
  }
  navigator.serviceWorker.register("/push-service-worker.js", { scope: "/" }).catch(() => {});
}

export function useDynamicPortalManifest({ manifestUrl, title, themeColor }) {
  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    const prevTitle = document.title;
    const manifestLink = document.querySelector('link[rel="manifest"]');
    const prevManifestHref = manifestLink?.getAttribute("href") || "/manifest.webmanifest";
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    const prevThemeColor = themeMeta?.getAttribute("content") || "#1565c0";
    const appleTitleMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    const prevAppleTitle = appleTitleMeta?.getAttribute("content") || "보조개 보험비서";

    if (title) {
      document.title = title;
      if (appleTitleMeta) appleTitleMeta.setAttribute("content", title.slice(0, 24));
    }
    if (manifestUrl && manifestLink) {
      manifestLink.setAttribute("href", manifestUrl);
    }
    if (themeColor && themeMeta) {
      themeMeta.setAttribute("content", themeColor);
    }
    registerPortalServiceWorker();

    return () => {
      document.title = prevTitle;
      if (manifestLink) manifestLink.setAttribute("href", prevManifestHref);
      if (themeMeta) themeMeta.setAttribute("content", prevThemeColor);
      if (appleTitleMeta) appleTitleMeta.setAttribute("content", prevAppleTitle);
    };
  }, [manifestUrl, title, themeColor]);
}
