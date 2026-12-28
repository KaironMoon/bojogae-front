import api from "@/services/api-caller";

const base = "/api/v1/notification-channels/app-push";
export const hasAppPush = () => typeof window !== "undefined" && !!window.BojogaePush?.postMessage;

export function resolvePushPromptAction(
  state,
  {
    pathname = "",
    explicitlyDisabled = false,
    nativeAutoPrompted = false,
    snoozed = false,
    sessionDismissed = false,
  } = {},
) {
  if (!state?.supported || !state?.configured || (!state.native && !state.publicKey)) {
    return "none";
  }
  if (state.subscribed || state.permission === "denied") {
    return "close";
  }
  if (explicitlyDisabled) {
    return "none";
  }
  if (state.permission === "granted") {
    return "auto_enable";
  }
  if (state.native) {
    if (state.permission === "default" && !nativeAutoPrompted && !pathname.startsWith("/notifications")) {
      return "native_auto_prompt";
    }
    return "none";
  }
  if (pathname.startsWith("/profile") || pathname.startsWith("/notifications")) {
    return "none";
  }
  if (state.permission === "default" && !snoozed && !sessionDismissed) {
    return "open_modal";
  }
  return "none";
}

const pending = new Map();

function native(action, binding_id) {
  return new Promise((resolve, reject) => {
    const bridge = window.BojogaePush;
    const id = crypto.randomUUID();
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error("app_push_timeout"));
    }, 60000);
    pending.set(id, data => { clearTimeout(timer); pending.delete(id); resolve(data); });
    bridge.onmessage = event => {
      const result = JSON.parse(event.data);
      pending.get(result.id)?.(result);
    };
    try {
      bridge.postMessage(JSON.stringify({ action, id, binding_id }));
    } catch (error) {
      clearTimeout(timer);
      pending.delete(id);
      reject(error);
    }
  });
}

// Serialize permission prompts, token refresh and sign-out on this installation.
let previous = Promise.resolve();
function serial(task) {
  const operation = previous.then(task);
  previous = operation.catch(() => {});
  return operation;
}

export const openAppNotificationSettings = () => native("settings");

async function state() {
  const local = await native("status");
  const configured = local.configured &&
    !!(await api.get("/api/v1/notification-channels")).data.app_push?.enabled;
  return {
    native: true, supported: true, configured, permission: local.permission,
    subscribed: configured && local.permission === "granted" && !!local.binding_id,
  };
}

export const appPushState = () => serial(state);

async function disconnect(local, notifyServer) {
  const { installation_id, binding_id } = local;
  if (!binding_id) return;
  await native("clear", binding_id);
  if (notifyServer) await api.post(base + "/unsubscribe", { installation_id, binding_id });
}

async function subscribe(local, refresh) {
  if (!local.token) {
    throw new Error(local.permission !== "granted" ? "browser_push_permission_denied" : "app_push_token_failed");
  }
  const binding_id = refresh ? local.binding_id : crypto.randomUUID();
  const { data } = await api.post(base + "/subscribe", {
    installation_id: local.installation_id, binding_id, token: local.token, refresh,
  });
  if (!data.subscribed) {
    await native("clear", binding_id);
    return;
  }
  if (!refresh) {
    const confirmed = await native("activate", binding_id);
    if (confirmed.binding_id !== binding_id) {
      await disconnect({ ...local, binding_id }, true);
      throw new Error("app_push_activation_failed");
    }
  }
}

export const enableAppPush = () => serial(async () => {
  if (!(await state()).configured) throw new Error("app_push_unavailable");
  await subscribe(await native("enable"), false);
  return state();
});

export const disableAppPush = (notifyServer = true) => serial(async () => {
  await disconnect(await native("status"), notifyServer);
  if (notifyServer) return state();
});

export const reconcileAppPush = user => serial(async () => {
  const local = await native("status");
  if (!local.binding_id) return;
  if (user?.status !== "ACTIVE") return disconnect(local, false);
  if (local.permission !== "granted") return disconnect(local, true);
  if (!local.configured) return;
  await subscribe(await native("refresh", local.binding_id), true);
});
