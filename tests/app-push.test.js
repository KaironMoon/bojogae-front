import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const hook = registerHooks({
  resolve(name, context, next) {
    if (name !== "@/services/api-caller") return next(name, context);
    return { shortCircuit: true, url: "data:text/javascript,export default {}" };
  },
});
const { default: api } = await import("@/services/api-caller");
const push = await import("../src/services/app-push-service.js");
hook.deregister();

function setup(t, permission = "granted") {
  const local = { configured: true, installation_id: "device", permission };
  const posts = [];
  api.get = async () => ({ data: { app_push: { enabled: true } } });
  api.post = async (path, body) => {
    posts.push({ path, body });
    return { data: { subscribed: true } };
  };
  globalThis.window = { BojogaePush: {
    postMessage(raw) {
      const { action, id, binding_id } = JSON.parse(raw);
      if (action === "activate") local.binding_id = binding_id;
      if (action === "clear") delete local.binding_id;
      const token = permission === "granted" && ["enable", "refresh"].includes(action) ? "mock" : undefined;
      this.onmessage({ data: JSON.stringify({ id, ...local, token }) });
    },
  } };
  t.after(() => { delete globalThis.window; });
  return { posts, local };
}

test("앱 알림 동의 후 갱신하고 해제하면 서버와 기기 연결을 모두 해제한다", async t => {
  const { posts, local } = setup(t);
  assert.equal((await push.enableAppPush()).subscribed, true);
  await push.reconcileAppPush({ status: "ACTIVE" });
  assert.equal(posts[1].body.refresh, true);
  assert.equal(posts[1].body.binding_id, local.binding_id);
  await push.disableAppPush();
  assert.match(posts[2].path, /unsubscribe$/);
  assert.equal(local.binding_id, undefined);
});

test("권한 거부 시 토큰을 서버로 전송하지 않는다", async t => {
  const { posts } = setup(t, "denied");
  await assert.rejects(push.enableAppPush(), /permission_denied/);
  assert.equal(posts.length, 0);
});

test("이전 로그인 연결이 무효이면 기기에서 지운다", async t => {
  const { local } = setup(t);
  await push.enableAppPush();
  api.post = async () => ({ data: { subscribed: false } });
  await push.reconcileAppPush({ status: "ACTIVE" });
  assert.equal(local.binding_id, undefined);
});

test("resolvePushPromptAction은 네이티브 및 웹 푸시 자동 활성화·요청·모달을 올바르게 분기한다", () => {
  const nativeBase = { native: true, supported: true, configured: true, subscribed: false };
  assert.equal(
    push.resolvePushPromptAction({ ...nativeBase, permission: "granted" }, { pathname: "/home" }),
    "auto_enable",
  );
  assert.equal(
    push.resolvePushPromptAction({ ...nativeBase, permission: "granted" }, { pathname: "/profile" }),
    "auto_enable",
  );
  assert.equal(
    push.resolvePushPromptAction(
      { ...nativeBase, permission: "granted" },
      { pathname: "/home", explicitlyDisabled: true },
    ),
    "none",
  );
  assert.equal(
    push.resolvePushPromptAction(
      { ...nativeBase, permission: "default" },
      { pathname: "/home", nativeAutoPrompted: false },
    ),
    "native_auto_prompt",
  );
  assert.equal(
    push.resolvePushPromptAction(
      { ...nativeBase, permission: "default" },
      { pathname: "/profile", nativeAutoPrompted: false },
    ),
    "native_auto_prompt",
  );
  assert.equal(
    push.resolvePushPromptAction(
      { ...nativeBase, permission: "default" },
      { pathname: "/notifications/1", nativeAutoPrompted: false },
    ),
    "none",
  );
  assert.equal(
    push.resolvePushPromptAction(
      { ...nativeBase, permission: "default" },
      { pathname: "/home", nativeAutoPrompted: true },
    ),
    "none",
  );
  assert.equal(
    push.resolvePushPromptAction({ ...nativeBase, permission: "denied" }, { pathname: "/home" }),
    "close",
  );
  assert.equal(
    push.resolvePushPromptAction({ ...nativeBase, permission: "granted", subscribed: true }, { pathname: "/home" }),
    "close",
  );

  const webBase = { native: false, supported: true, configured: true, publicKey: "pk", subscribed: false };
  assert.equal(
    push.resolvePushPromptAction({ ...webBase, permission: "default" }, { pathname: "/home" }),
    "open_modal",
  );
  assert.equal(
    push.resolvePushPromptAction({ ...webBase, permission: "default" }, { pathname: "/profile" }),
    "none",
  );
  assert.equal(
    push.resolvePushPromptAction(
      { ...webBase, permission: "default" },
      { pathname: "/home", snoozed: true },
    ),
    "none",
  );
  assert.equal(
    push.resolvePushPromptAction(
      { ...webBase, permission: "default" },
      { pathname: "/home", sessionDismissed: true },
    ),
    "none",
  );
});
