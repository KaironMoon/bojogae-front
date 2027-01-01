import test from "node:test";
import assert from "node:assert/strict";

import {
  buildKakaoExternalOpenUrl,
  buildPortalInviteDraft,
  clampCropOffset,
  clearDeferredInstallPrompt,
  computeSquareCropRect,
  formatDwellDuration,
  getDeferredInstallPrompt,
  getClaimChecklistByVisitType,
  initInstallPromptCapture,
  isAndroidChrome,
  isAndroidDevice,
  isIosSafari,
  isKakaoInAppBrowser,
  isSamsungInternet,
  resolveInstallActionMode,
  subscribeInstallPromptState,
} from "../src/utils/portal-pwa.js";

test("isKakaoInAppBrowser detects KakaoTalk webview", () => {
  assert.equal(isKakaoInAppBrowser("Mozilla/5.0 KAKAOTALK 11.2.0"), true);
  assert.equal(isKakaoInAppBrowser("Mozilla/5.0 Chrome/120.0"), false);
});

test("isIosSafari distinguishes Safari from Chrome and KakaoTalk on iOS", () => {
  assert.equal(
    isIosSafari("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1"),
    true,
  );
  assert.equal(
    isIosSafari("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 CriOS/125.0 Safari/604.1"),
    false,
  );
  assert.equal(
    isIosSafari("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 KAKAOTALK 11.0"),
    false,
  );
});

test("isAndroidDevice detects Android user agent", () => {
  assert.equal(isAndroidDevice("Mozilla/5.0 (Linux; Android 14; SM-S928N)"), true);
  assert.equal(isAndroidDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5)"), false);
});

test("isSamsungInternet and isAndroidChrome distinguish Android browsers", () => {
  const samsungUa = "Mozilla/5.0 (Linux; Android 14; SM-S928N) AppleWebKit/537.36 SamsungBrowser/25.0 Chrome/121.0 Mobile Safari/537.36";
  const chromeUa = "Mozilla/5.0 (Linux; Android 14; SM-S928N) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36";
  const kakaoUa = "Mozilla/5.0 (Linux; Android 14; SM-S928N) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36 KAKAOTALK 11.2.0";
  const edgeUa = "Mozilla/5.0 (Linux; Android 14; SM-S928N) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36 EdgA/126.0";
  assert.equal(isSamsungInternet(samsungUa), true);
  assert.equal(isAndroidChrome(samsungUa), false);
  assert.equal(isSamsungInternet(chromeUa), false);
  assert.equal(isAndroidChrome(chromeUa), true);
  assert.equal(isAndroidChrome(kakaoUa), false);
  assert.equal(isAndroidChrome(edgeUa), false);
});

test("buildKakaoExternalOpenUrl wraps target with autoInstall=1", () => {
  const result = buildKakaoExternalOpenUrl("https://bojogae.net/c/abc123");
  assert.equal(result.startsWith("kakaotalk://web/openExternal?url="), true);
  const decoded = decodeURIComponent(result.split("?url=")[1]);
  assert.equal(decoded, "https://bojogae.net/c/abc123?autoInstall=1");
});

test("getClaimChecklistByVisitType returns required docs and falls back", () => {
  const surgery = getClaimChecklistByVisitType("SURGERY");
  assert.equal(surgery.required.some((d) => d.kind === "SURGERY_CERT"), true);
  const fallback = getClaimChecklistByVisitType("UNKNOWN_TYPE");
  assert.equal(fallback.label, "통원 치료 (실손·정액)");
});

test("formatDwellDuration formats seconds and minutes", () => {
  assert.equal(formatDwellDuration(0), "0초");
  assert.equal(formatDwellDuration(45), "45초");
  assert.equal(formatDwellDuration(120), "2분");
  assert.equal(formatDwellDuration(135), "2분 15초");
});

test("buildPortalInviteDraft includes customer name, agent name, and url across presets", () => {
  const url = "https://bojogae.net/c/token123";
  const draft = buildPortalInviteDraft({
    customerName: "김성춘",
    portalUrl: url,
    agentName: "홍길동",
    proposalTitle: "2026 보장분석 요약",
    claimInsurerSummary: "삼성화재·현대해상",
  });
  assert.equal(draft.presets.length, 7);
  assert.equal(draft.title, "김성춘님 고객 포털 초대");
  assert.equal(draft.text.includes("김성춘님"), true);
  assert.equal(draft.text.includes("홍길동"), true);
  assert.equal(draft.text.includes("1:1"), true);
  assert.equal(draft.text.includes(url), true);
  for (const preset of draft.presets) {
    assert.equal(preset.text.includes("김성춘님"), true);
    assert.equal(preset.text.includes(url), true);
  }
  const chatPreset = draft.presets.find((p) => p.id === "chat");
  assert.ok(chatPreset);
  assert.equal(chatPreset.text.includes("?tab=chat"), true);
  assert.equal(chatPreset.text.includes("1:1 상담"), true);
  const consentPreset = draft.presets.find((p) => p.id === "consent");
  assert.ok(consentPreset);
  assert.equal(consentPreset.text.includes("?consent=1"), true);
  assert.equal(consentPreset.text.includes("보험 관련 업무"), true);
  const walletProposalPreset = draft.presets.find((p) => p.id === "wallet_proposal");
  assert.ok(walletProposalPreset);
  assert.equal(walletProposalPreset.text.includes("?tab=proposals"), true);
  assert.equal(walletProposalPreset.text.includes("2026 보장분석 요약"), true);
  const walletAfterClaimPreset = draft.presets.find((p) => p.id === "wallet_after_claim");
  assert.ok(walletAfterClaimPreset);
  assert.equal(walletAfterClaimPreset.text.includes("삼성화재·현대해상"), true);
  const fallback = buildPortalInviteDraft({ portalUrl: url });
  assert.equal(fallback.title, "고객님 고객 포털 초대");
  assert.equal(fallback.text.includes("고객님"), true);
  assert.equal(fallback.text.includes(url), true);
});

test("clampCropOffset and computeSquareCropRect keep crop inside image bounds", () => {
  const portrait = clampCropOffset({
    naturalWidth: 600,
    naturalHeight: 1200,
    viewportSize: 300,
    zoom: 1,
    offsetX: 999,
    offsetY: 999,
  });
  assert.equal(portrait.maxOffsetX, 0);
  assert.equal(portrait.offsetX, 0);
  assert.equal(portrait.maxOffsetY, 150);
  assert.equal(portrait.offsetY, 150);

  const topRect = computeSquareCropRect({
    naturalWidth: 600,
    naturalHeight: 1200,
    viewportSize: 300,
    zoom: 1,
    offsetX: 0,
    offsetY: 150,
  });
  assert.equal(topRect.sy, 0);
  assert.equal(topRect.sSize, 600);

  const bottomRect = computeSquareCropRect({
    naturalWidth: 600,
    naturalHeight: 1200,
    viewportSize: 300,
    zoom: 1,
    offsetX: 0,
    offsetY: -150,
  });
  assert.equal(bottomRect.sy, 600);
  assert.equal(bottomRect.sy + bottomRect.sSize, 1200);

  const zoomedLandscape = computeSquareCropRect({
    naturalWidth: 1200,
    naturalHeight: 600,
    viewportSize: 300,
    zoom: 2,
    offsetX: -500,
    offsetY: 500,
  });
  assert.equal(zoomedLandscape.sSize, 300);
  assert.ok(zoomedLandscape.sx >= 0 && zoomedLandscape.sx + zoomedLandscape.sSize <= 1200);
  assert.ok(zoomedLandscape.sy >= 0 && zoomedLandscape.sy + zoomedLandscape.sSize <= 600);
  assert.equal(zoomedLandscape.sy, 0);
  assert.equal(zoomedLandscape.sx, 900);
});

test("resolveInstallActionMode returns expected branch for each environment", () => {
  assert.equal(
    resolveInstallActionMode({ hasDeferredPrompt: true, isKakao: true, isIos: true, isInstalled: true }),
    "android",
  );
  assert.equal(
    resolveInstallActionMode({ hasDeferredPrompt: false, isKakao: true, isIos: true, isInstalled: false }),
    "kakao",
  );
  assert.equal(
    resolveInstallActionMode({ hasDeferredPrompt: false, isKakao: false, isIos: true, isInstalled: false }),
    "ios",
  );
  assert.equal(
    resolveInstallActionMode({ hasDeferredPrompt: false, isKakao: false, isIos: false, isInstalled: true }),
    "installed",
  );
  assert.equal(
    resolveInstallActionMode({ hasDeferredPrompt: false, isKakao: false, isIos: false, isInstalled: false }),
    "guide",
  );
});

test("install prompt capture store preserves beforeinstallprompt globally and clears on appinstalled", () => {
  const listeners = new Map();
  const mockWin = {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type, event) {
      for (const fn of listeners.get(type) || []) fn(event);
    },
  };

  initInstallPromptCapture(mockWin);
  // Idempotent bind check
  initInstallPromptCapture(mockWin);
  assert.equal(listeners.get("beforeinstallprompt").length, 1);
  assert.equal(listeners.get("appinstalled").length, 1);

  const updates = [];
  const unsubscribe = subscribeInstallPromptState((state) => updates.push(state));

  let prevented = false;
  const fakeEvent = {
    preventDefault() {
      prevented = true;
    },
    prompt() {},
  };
  mockWin.dispatch("beforeinstallprompt", fakeEvent);
  assert.equal(prevented, true);
  assert.equal(getDeferredInstallPrompt(), fakeEvent);
  assert.equal(updates.at(-1).deferredPrompt, fakeEvent);
  assert.equal(updates.at(-1).appInstalled, false);

  clearDeferredInstallPrompt();
  assert.equal(getDeferredInstallPrompt(), null);
  assert.equal(updates.at(-1).deferredPrompt, null);

  mockWin.dispatch("beforeinstallprompt", fakeEvent);
  assert.equal(getDeferredInstallPrompt(), fakeEvent);

  mockWin.dispatch("appinstalled", {});
  assert.equal(getDeferredInstallPrompt(), null);
  assert.equal(updates.at(-1).appInstalled, true);

  unsubscribe();
});
