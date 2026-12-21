export const ANDROID_APP_PACKAGE = "net.bojogae.android";
export const ANDROID_APP_PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=net.bojogae.android";
export const ANDROID_APP_DOWNLOAD_LABEL = "보조개 Android 앱 다운로드";

export function isAndroidAppStoreUrl(url = "") {
  return String(url || "").trim().startsWith(ANDROID_APP_PLAY_STORE_URL);
}
