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

export function isSamsungInternet(userAgent = globalThis.navigator?.userAgent || "") {
  return /SamsungBrowser/i.test(String(userAgent));
}

export function isAndroidChrome(userAgent = globalThis.navigator?.userAgent || "") {
  const ua = String(userAgent);
  return (
    /Android/i.test(ua) &&
    /Chrome\//i.test(ua) &&
    !/SamsungBrowser|EdgA|OPR|KAKAOTALK|NAVER|Whale/i.test(ua)
  );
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

export function clampCropOffset({
  naturalWidth,
  naturalHeight,
  viewportSize,
  zoom = 1,
  offsetX = 0,
  offsetY = 0,
}) {
  const w = Math.max(1, Number(naturalWidth) || 1);
  const h = Math.max(1, Number(naturalHeight) || 1);
  const vp = Math.max(1, Number(viewportSize) || 1);
  const z = Math.max(1, Number(zoom) || 1);
  const coverScale = vp / Math.min(w, h);
  const displayW = w * coverScale * z;
  const displayH = h * coverScale * z;
  const maxOffsetX = Math.max(0, (displayW - vp) / 2);
  const maxOffsetY = Math.max(0, (displayH - vp) / 2);
  const clamp = (val, min, max) => Math.min(max, Math.max(min, Number(val) || 0));
  return {
    offsetX: clamp(offsetX, -maxOffsetX, maxOffsetX),
    offsetY: clamp(offsetY, -maxOffsetY, maxOffsetY),
    maxOffsetX,
    maxOffsetY,
    displayW,
    displayH,
    coverScale,
  };
}

export function computeSquareCropRect({
  naturalWidth,
  naturalHeight,
  viewportSize,
  zoom = 1,
  offsetX = 0,
  offsetY = 0,
}) {
  const w = Math.max(1, Number(naturalWidth) || 1);
  const h = Math.max(1, Number(naturalHeight) || 1);
  const vp = Math.max(1, Number(viewportSize) || 1);
  const z = Math.max(1, Number(zoom) || 1);
  const clamped = clampCropOffset({
    naturalWidth: w,
    naturalHeight: h,
    viewportSize: vp,
    zoom: z,
    offsetX,
    offsetY,
  });
  const totalScale = clamped.coverScale * z;
  const drawX = (vp - clamped.displayW) / 2 + clamped.offsetX;
  const drawY = (vp - clamped.displayH) / 2 + clamped.offsetY;
  const sSize = Math.min(w, h, vp / totalScale);
  const sx = Math.max(0, Math.min(w - sSize, -drawX / totalScale));
  const sy = Math.max(0, Math.min(h - sSize, -drawY / totalScale));
  return {
    sx,
    sy,
    sSize,
    drawX,
    drawY,
    displayW: clamped.displayW,
    displayH: clamped.displayH,
    offsetX: clamped.offsetX,
    offsetY: clamped.offsetY,
    maxOffsetX: clamped.maxOffsetX,
    maxOffsetY: clamped.maxOffsetY,
  };
}

export function buildPortalInviteDraft({
  customerName = "",
  portalUrl = "",
  agentName = "",
  proposalTitle = "",
  claimInsurerSummary = "",
} = {}) {
  const name = String(customerName || "").trim() || "고객";
  const agent = String(agentName || "").trim();
  const url = String(portalUrl || "").trim();
  const senderLabel = agent ? `담당 설계사 ${agent}` : "담당 설계사";
  const consentUrl = url ? (url.includes("?") ? `${url}&consent=1` : `${url}?consent=1`) : "";
  const chatUrl = url ? (url.includes("?") ? `${url}&tab=chat` : `${url}?tab=chat`) : "";
  const proposalUrl = url ? (url.includes("?") ? `${url}&tab=proposals` : `${url}?tab=proposals`) : "";
  const proposalLine = String(proposalTitle || "").trim()
    ? `방금 준비한 [${String(proposalTitle).trim()}] 자료와 기존 보험 내역을`
    : "준비해 드린 제안서·보장분석 자료와 기존 보험 내역을";
  const claimLine = String(claimInsurerSummary || "").trim()
    ? `${String(claimInsurerSummary).trim()} 보험금 청구 서류 접수를 마쳤습니다.`
    : "요청하신 보험금 청구 서류 접수를 마쳤습니다.";
  const title = `${name}님 고객 포털 초대`;
  const presets = [
    {
      id: "default",
      label: "기본 초대",
      title,
      text: [
        `${name}님, 안녕하세요! ${senderLabel}입니다.`,
        "카톡처럼 편하게 대화하는 1:1 실시간 채팅 상담(사진·파일 전송)부터 계약·보장 확인, 사진 보험금 청구, 상담 예약·서류 확인까지 한 곳에서 이용하실 수 있는 전용 링크를 보내드립니다.",
        "",
        url,
        "",
        "휴대폰에서 열어보신 뒤 '홈 화면에 추가'와 '알림 켜기'를 눌러두시면 앱처럼 바로 1:1 상담과 알림을 이용하실 수 있습니다.",
        "본인확인은 휴대폰 뒷자리 4자리(또는 생년월일 6자리)로 간편하게 가능합니다.",
      ].join("\n"),
    },
    {
      id: "short",
      label: "간단 안내",
      title: `${name}님 고객 포털 · 1:1 상담 안내`,
      text: [
        `[${agent ? `${agent} ` : ""}내 보험비서 · 1:1 상담]`,
        `${name}님 전용 포털에서 1:1 실시간 채팅 상담(사진·서류 전송)·보장분석·보험금 청구·내 계약 조회를 한 번에 이용하세요!`,
        url,
      ].join("\n"),
    },
    {
      id: "chat",
      label: "1:1 채팅 상담",
      title: `${name}님 1:1 실시간 상담 채팅 안내`,
      text: [
        `${name}님, 안녕하세요! ${senderLabel}입니다.`,
        "궁금하신 보험 내용이나 서류·사진 전달은 아래 전용 1:1 상담 채팅방에서 카톡처럼 편하게 보내주시면 바로 확인해 드리겠습니다.",
        "",
        chatUrl,
        "",
        "열어보신 뒤 '알림 켜기'를 눌러두시면 답변이 등록될 때 바로 알림으로 받아보실 수 있습니다.",
      ].join("\n"),
    },
    {
      id: "claim",
      label: "청구·서류 접수용",
      title: `${name}님 보험금 청구 서류 접수 안내`,
      text: [
        `${name}님, 안녕하세요! ${senderLabel}입니다.`,
        "병원 영수증·세부내역서 등 보험금 청구 서류는 아래 전용 링크에서 사진으로 바로 올리시거나 1:1 상담 채팅으로 보내주시면 확인 후 신속히 접수 도와드리겠습니다.",
        "",
        url,
        "",
        "본인확인은 휴대폰 뒷자리 4자리(또는 생년월일 6자리)로 진행됩니다.",
      ].join("\n"),
    },
    {
      id: "consent",
      label: "전자동의 요청",
      title: `${name}님 보험업무 정보활용 전자동의 안내`,
      text: [
        `${name}님, 안녕하세요! ${senderLabel}입니다.`,
        "보조개(BOJOGAE)에 저장되는 고객님 정보는 상담·보장분석·설계의뢰·계약관리·보험금 청구 등 보험 관련 업무에만 안전하게 활용됩니다.",
        "",
        "아래 링크에서 1분 만에 내용 확인 및 자필 전자동의를 완료하실 수 있습니다.",
        consentUrl,
        "",
        "본인확인은 휴대폰 뒷자리 4자리(또는 생년월일 6자리)로 간편하게 진행됩니다.",
      ].join("\n"),
    },
    {
      id: "wallet_proposal",
      label: "제안서·보장분석 지갑",
      title: `${name}님 전용 보험 지갑 보관 안내`,
      text: [
        `${name}님, 안녕하세요! ${senderLabel}입니다.`,
        `카톡 파일은 시간이 지나면 만료되니, ${proposalLine} ${name}님 전용 보험 지갑에 안전하게 보관해 두었습니다.`,
        "",
        proposalUrl,
        "",
        "홈 화면에 추가해 두시면 언제든 내 보험·보장분석을 꺼내 보고, 병원 다녀온 날 사진으로 바로 청구하실 수 있습니다.",
      ].join("\n"),
    },
    {
      id: "wallet_after_claim",
      label: "청구 완료 · 다음 청구 지갑",
      title: `${name}님 청구 접수 완료 · 전용 보험 지갑`,
      text: [
        `${name}님, 안녕하세요! ${senderLabel}입니다.`,
        claimLine,
        "다음 병원 방문 때도 번거롭게 여러 앱 찾지 마시고, 아래 전용 보험 지갑에서 영수증 사진만 올려주시면 바로 도와드리겠습니다.",
        "",
        url,
        "",
        "보험사 긴급출동(SOS)·내 보험 확인·1:1 채팅도 함께 이용하실 수 있습니다.",
      ].join("\n"),
    },
  ];
  return {
    title,
    text: presets[0].text,
    presets,
  };
}

export function supportsCustomerWebPush() {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function urlBase64ToUint8Array(value) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from([...raw].map((character) => character.charCodeAt(0)));
}

export const PORTAL_INSTALL_UPDATED_EVENT = "bj-portal-install-updated";

const installPromptState = {
  deferredPrompt: null,
  appInstalled: false,
};
const installPromptListeners = new Set();
const boundInstallWindows = new WeakSet();

function emitInstallPromptState() {
  const snapshot = {
    deferredPrompt: installPromptState.deferredPrompt,
    appInstalled: installPromptState.appInstalled,
  };
  installPromptListeners.forEach((listener) => listener(snapshot));
}

export function initInstallPromptCapture(win = globalThis.window) {
  if (!win || typeof win.addEventListener !== "function") return;
  if (boundInstallWindows.has(win)) return;
  boundInstallWindows.add(win);

  win.addEventListener("beforeinstallprompt", (event) => {
    if (typeof event?.preventDefault === "function") {
      event.preventDefault();
    }
    installPromptState.deferredPrompt = event;
    emitInstallPromptState();
  });

  win.addEventListener("appinstalled", () => {
    installPromptState.deferredPrompt = null;
    installPromptState.appInstalled = true;
    emitInstallPromptState();
  });
}

export function getDeferredInstallPrompt() {
  return installPromptState.deferredPrompt;
}

export function getInstallPromptState() {
  return {
    deferredPrompt: installPromptState.deferredPrompt,
    appInstalled: installPromptState.appInstalled,
  };
}

export function clearDeferredInstallPrompt() {
  if (!installPromptState.deferredPrompt) return;
  installPromptState.deferredPrompt = null;
  emitInstallPromptState();
}

export function subscribeInstallPromptState(listener) {
  if (typeof listener !== "function") return () => {};
  installPromptListeners.add(listener);
  return () => {
    installPromptListeners.delete(listener);
  };
}

export function notifyPortalInstallUpdated(win = globalThis.window) {
  if (!win || typeof win.dispatchEvent !== "function") return;
  const EventCtor = typeof win.CustomEvent === "function" ? win.CustomEvent : globalThis.CustomEvent;
  if (typeof EventCtor === "function") {
    win.dispatchEvent(new EventCtor(PORTAL_INSTALL_UPDATED_EVENT));
  }
}

export function resolveInstallActionMode({
  hasDeferredPrompt = false,
  isKakao = false,
  isIos = false,
  isInstalled = false,
} = {}) {
  if (hasDeferredPrompt) return "android";
  if (isKakao) return "kakao";
  if (isIos) return "ios";
  if (isInstalled) return "installed";
  return "guide";
}

export function registerPortalServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !window.isSecureContext) {
    return;
  }
  navigator.serviceWorker
    .register("/push-service-worker.js", { scope: "/", updateViaCache: "none" })
    .catch(() => {});
}

export function useDynamicPortalManifest({
  manifestUrl,
  title,
  themeColor,
  iconUrl,
  appleTouchIconUrl,
}) {
  useEffect(() => {
    initInstallPromptCapture();
    if (typeof document === "undefined") return undefined;
    const prevTitle = document.title;
    const manifestLink = document.querySelector('link[rel="manifest"]');
    const prevManifestHref = manifestLink?.getAttribute("href") || "/manifest.webmanifest";
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    const prevThemeColor = themeMeta?.getAttribute("content") || "#1565c0";
    const appleTitleMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    const prevAppleTitle = appleTitleMeta?.getAttribute("content") || "보조개 보험비서";

    const iconLinks = Array.from(document.querySelectorAll('link[rel~="icon"]'));
    const prevIconHrefs = iconLinks.map((el) => el.getAttribute("href"));
    const appleIconLink = document.querySelector('link[rel="apple-touch-icon"]');
    const prevAppleIconHref = appleIconLink?.getAttribute("href") || "/apple-touch-icon.png";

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
    if (iconUrl) {
      iconLinks.forEach((el) => el.setAttribute("href", iconUrl));
    }
    const nextAppleIcon = appleTouchIconUrl || iconUrl;
    if (nextAppleIcon && appleIconLink) {
      appleIconLink.setAttribute("href", nextAppleIcon);
    }
    registerPortalServiceWorker();

    return () => {
      document.title = prevTitle;
      if (manifestLink) manifestLink.setAttribute("href", prevManifestHref);
      if (themeMeta) themeMeta.setAttribute("content", prevThemeColor);
      if (appleTitleMeta) appleTitleMeta.setAttribute("content", prevAppleTitle);
      iconLinks.forEach((el, idx) => {
        if (prevIconHrefs[idx] != null) el.setAttribute("href", prevIconHrefs[idx]);
      });
      if (appleIconLink) appleIconLink.setAttribute("href", prevAppleIconHref);
    };
  }, [manifestUrl, title, themeColor, iconUrl, appleTouchIconUrl]);
}
