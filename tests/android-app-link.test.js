import test from "node:test";
import assert from "node:assert/strict";
import {
  ANDROID_APP_DOWNLOAD_LABEL,
  ANDROID_APP_PACKAGE,
  ANDROID_APP_PLAY_STORE_URL,
  isAndroidAppStoreUrl,
} from "../src/constants/android-app.js";

test("Android app constants point to the official Google Play listing", () => {
  assert.equal(ANDROID_APP_PACKAGE, "net.bojogae.android");
  assert.equal(
    ANDROID_APP_PLAY_STORE_URL,
    "https://play.google.com/store/apps/details?id=net.bojogae.android",
  );
  assert.equal(ANDROID_APP_DOWNLOAD_LABEL, "보조개 Android 앱 다운로드");
});

test("isAndroidAppStoreUrl matches only the Bojogae Android Play Store URL", () => {
  assert.equal(isAndroidAppStoreUrl(ANDROID_APP_PLAY_STORE_URL), true);
  assert.equal(isAndroidAppStoreUrl(`${ANDROID_APP_PLAY_STORE_URL}&hl=ko`), true);
  assert.equal(isAndroidAppStoreUrl(`  ${ANDROID_APP_PLAY_STORE_URL}  `), true);
  assert.equal(isAndroidAppStoreUrl("/boards/notices/16"), false);
  assert.equal(isAndroidAppStoreUrl("https://play.google.com/store/apps/details?id=other.app"), false);
  assert.equal(isAndroidAppStoreUrl(""), false);
  assert.equal(isAndroidAppStoreUrl(null), false);
});
