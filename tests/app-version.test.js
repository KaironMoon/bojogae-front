import test from "node:test";
import assert from "node:assert/strict";
import { observeAppVersion } from "../src/services/app-version.js";

test("설치 버전과 빌드를 표시하고 Play가 확인한 상태만 덧붙인다", () => {
  const sent = [];
  const bridge = { postMessage: command => sent.push(command) };
  const labels = [];
  const stop = observeAppVersion(bridge, value => labels.push(value));
  for (const status of ["unknown", "current", "available"]) {
    bridge.onmessage({ data: JSON.stringify({ versionName: "0.2.7", versionCode: 9, status }) });
  }
  assert.deepEqual(labels, [
    "앱 버전 0.2.7 (빌드 9)",
    "앱 버전 0.2.7 (빌드 9) · 최신 버전",
    "앱 버전 0.2.7 (빌드 9) · 업데이트 가능",
  ]);
  stop();
  assert.equal(bridge.onmessage, null);
  assert.deepEqual(sent, ["subscribe", "unsubscribe"]);
});

test("브라우저와 구버전 앱 및 잘못된 응답은 버전을 추측하지 않는다", () => {
  assert.equal(observeAppVersion(undefined, assert.fail), undefined);
  const bridge = { postMessage() {} };
  const stop = observeAppVersion(bridge, assert.fail);
  for (const data of ["invalid", "null", '{"status":"current","versionName":"0.2.7"}']) {
    bridge.onmessage({ data });
  }
  stop();
});
