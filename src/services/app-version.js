// Version and update availability belong to this installation and Play account.
export function observeAppVersion(bridge, onChange) {
  if (typeof bridge?.postMessage !== "function") return undefined;
  bridge.onmessage = ({ data }) => {
    let info;
    try { info = JSON.parse(data); } catch { return; }
    if (typeof info?.versionName !== "string" || !info.versionName.trim() ||
        !Number.isSafeInteger(info.versionCode) || info.versionCode < 1) return;
    const status = info.status === "current" ? " · 최신 버전" :
      info.status === "available" ? " · 업데이트 가능" : "";
    onChange(`앱 버전 ${info.versionName} (빌드 ${info.versionCode})${status}`);
  };
  try {
    bridge.postMessage("subscribe");
  } catch {
    bridge.onmessage = null;
    return undefined;
  }
  return () => {
    bridge.onmessage = null;
    try { bridge.postMessage("unsubscribe"); } catch { /* WebView closed */ }
  };
}
