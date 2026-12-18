import test from "node:test";
import assert from "node:assert/strict";
import { hasAppShare, share, shareFilesOnApp } from "../src/services/app-share-service.js";

function setupBridge(t, responder) {
  const sent = [];
  globalThis.window = {
    BojogaeShare: {
      postMessage(raw) {
        const payload = JSON.parse(raw);
        sent.push(payload);
        const reply = responder(payload);
        this.onmessage({ data: JSON.stringify({ id: payload.id, ...reply }) });
      },
    },
  };
  t.after(() => {
    delete globalThis.window;
  });
  return sent;
}

test("hasAppShare는 BojogaeShare 브릿지 유무를 정확히 판별한다", (t) => {
  assert.equal(hasAppShare(), false);
  setupBridge(t, () => ({ ok: true, status: "shared" }));
  assert.equal(hasAppShare(), true);
});

test("shareFilesOnApp는 파일 base64와 메타데이터를 브릿지로 전달하고 shared를 반환한다", async (t) => {
  const sent = setupBridge(t, () => ({ ok: true, status: "shared" }));
  const sample = new File(["hello-pdf"], "claim.pdf", { type: "application/pdf" });
  const result = await shareFilesOnApp({
    files: [sample],
    title: "청구서",
    text: "안내 문구",
    target: "mobilefax",
  });

  assert.equal(result.status, "shared");
  assert.equal(sent.length, 1);
  assert.equal(sent[0].action, "shareFiles");
  assert.equal(sent[0].title, "청구서");
  assert.equal(sent[0].text, "안내 문구");
  assert.equal(sent[0].target, "mobilefax");
  assert.equal(sent[0].files.length, 1);
  assert.equal(sent[0].files[0].name, "claim.pdf");
  assert.equal(sent[0].files[0].mimeType, "application/pdf");
  assert.equal(atob(sent[0].files[0].base64), "hello-pdf");
});

test("shareFilesOnApp는 사용자가 공유를 취소하면 cancelled를 반환한다", async (t) => {
  setupBridge(t, () => ({ ok: false, status: "cancelled" }));
  const sample = new File(["img"], "gift.jpg", { type: "image/jpeg" });
  const result = await shareFilesOnApp({
    files: [sample],
    text: "사은품 안내",
    target: "kakaotalk",
  });
  assert.deepEqual(result, { status: "cancelled" });
});

test("shareFilesOnApp는 브릿지 실패 응답 시 오류를 던진다", async (t) => {
  setupBridge(t, () => ({ ok: false, error: "share_failed" }));
  const sample = new File(["img"], "gift.jpg", { type: "image/jpeg" });
  await assert.rejects(
    shareFilesOnApp({
      files: [sample],
      target: "kakaotalk",
    }),
    /share_failed/,
  );
});

test("명함과 사진은 순서대로 분할 전송하고 안내 문구를 유지한다", async (t) => {
  const sent = [];
  let id;
  globalThis.window = {
    BojogaeShareStream: {
      postMessage(data) {
        if (typeof data === "string") id = JSON.parse(data).id;
        sent.push(data);
        this.onmessage({ data: JSON.stringify({ id, ok: true }) });
      },
    },
  };
  t.after(() => { delete globalThis.window; });
  const files = [
    new File([new Uint8Array(262145)], "명함.jpg", { type: "image/jpeg" }),
    new File(["photo"], "사진.png", { type: "image/png" }),
  ];
  assert.equal(hasAppShare(), true);
  const result = await shareFilesOnApp({ files, target: "kakaotalk", text: "부재 안내" });
  assert.equal(result.status, "opened");
  const request = JSON.parse(sent[0]);
  assert.equal(request.target, "kakaotalk");
  assert.equal(request.text, "부재 안내");
  assert.deepEqual(request.files.map((file) => file.name), ["명함.jpg", "사진.png"]);
  assert.deepEqual(sent.slice(1).map((data) => data.byteLength), [262144, 1, 5]);
  assert.equal(new TextDecoder().decode(sent.at(-1)), "photo");
});

test("팩스 앱이 없으면 설치 안내를 표시하고 공유 성공으로 처리하지 않는다", async (t) => {
  let id;
  globalThis.window = {
    BojogaeShareStream: {
      postMessage(data) {
        const ok = typeof data === "string";
        if (ok) id = JSON.parse(data).id;
        this.onmessage({ data: JSON.stringify({ id, ok, error: ok ? "" : "target_unavailable" }) });
      },
    },
  };
  t.after(() => { delete globalThis.window; });
  const files = [new File(["pdf"], "claim.pdf", { type: "application/pdf" })];
  await assert.rejects(shareFilesOnApp({ files, target: "mobilefax" }), /모바일팩스.*설치/);
});

function genericBridge(t, confirm) {
  const requests = [];
  let request;
  globalThis.window = {
    confirm,
    BojogaeShareStream: {
      postMessage(data) {
        if (typeof data === "string") {
          request = JSON.parse(data);
          requests.push(request);
        }
        const ok = request.packageName !== "org.example.missing";
        this.onmessage({ data: JSON.stringify({ id: request.id, ok, error: ok ? "" : "target_unavailable" }) });
      },
    },
  };
  t.after(() => { delete globalThis.window; });
  return requests;
}

test("범용 공유는 텍스트와 URL만 보내거나 여러 형식의 파일과 대상 앱을 지정한다", async (t) => {
  const sent = genericBridge(t);
  await share({ text: "링크", url: "https://bojogae.net" });
  assert.equal(sent[0].target, "generic");
  assert.equal(sent[0].packageName, "");
  assert.equal(sent[0].text, "링크\nhttps://bojogae.net");
  assert.deepEqual(sent[0].files, []);
  const files = [
    new File(["a"], "첨부.hwp", { type: "application/x-hwp" }),
    new File(["b"], "녹음.mp3", { type: "audio/mpeg" }),
  ];
  await shareFilesOnApp({ packageName: "org.example.chat", title: "자료", files });
  assert.equal(sent[1].packageName, "org.example.chat");
  assert.equal(sent[1].title, "자료");
  assert.deepEqual(sent[1].files.map((item) => item.mimeType), ["application/x-hwp", "audio/mpeg"]);
});

test("지정 앱이 없으면 명시적으로 동의한 경우에만 선택창을 다시 연다", async (t) => {
  let allow = false;
  const sent = genericBridge(t, () => allow);
  const message = { packageName: "org.example.missing", text: "자료" };
  await assert.rejects(share(message), { code: "target_unavailable" });
  assert.equal((await share({ ...message, fallback: "confirm" })).status, "cancelled");
  assert.equal(sent.length, 2);
  allow = true;
  await share({ ...message, fallback: "confirm" });
  assert.deepEqual(sent.slice(2).map((item) => item.packageName), ["org.example.missing", ""]);
});

test("빈 내용, 잘못된 대상, 기기 내부 URL과 파일 개수 초과 요청을 거절한다", async (t) => {
  const sent = genericBridge(t);
  await assert.rejects(share({}));
  await assert.rejects(share({ packageName: "invalid/package", text: "test" }));
  await assert.rejects(share({ url: "file:///private/test.txt" }));
  await assert.rejects(share({ files: Array(101).fill(new Blob(["x"])) }));
  assert.equal(sent.length, 0);
});
