import test from "node:test";
import assert from "node:assert/strict";

import {
  CHUNK_RELOAD_COOLDOWN_MS,
  CHUNK_RELOAD_PARAM,
  CHUNK_RELOAD_STORAGE_KEY,
  buildCacheBustedUrl,
  canAttemptChunkReload,
  clearChunkReloadMark,
  createLazyLoader,
  isChunkLoadError,
  isLazyImportError,
  normalizeLocationKey,
  reloadPageNow,
  stripChunkReloadParam,
  tryChunkReload,
} from "../src/utils/chunk-recovery.js";

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    dump() {
      return Object.fromEntries(store.entries());
    },
  };
}

test("isChunkLoadError detects browser chunk/module/css errors and nested causes", () => {
  const cases = [
    new TypeError("Failed to fetch dynamically imported module: https://bojogae.net/assets/PlanGuidePage-Ccgiky9j.js"),
    new TypeError("error loading dynamically imported module: https://bojogae.net/assets/PlanGuidePage-Ccgiky9j.js"),
    new Error("Importing a module script failed."),
    new Error("Failed to load module script: Expected a JavaScript module script but the server responded with a MIME type of \"text/html\"."),
    new Error("Unable to preload CSS for /assets/PlanGuidePage-123.css"),
    new Error("Loading chunk 42 failed."),
    new SyntaxError("Unexpected token '<'"),
    Object.assign(new Error("ChunkLoadError wrapper"), { name: "ChunkLoadError" }),
    Object.assign(new Error("Tagged error"), { isChunkLoadError: true }),
    new Error("Route failed", {
      cause: new TypeError("Failed to fetch dynamically imported module: /assets/Foo.js"),
    }),
  ];

  for (const err of cases) {
    assert.equal(isChunkLoadError(err), true, `Expected chunk error for: ${err.message}`);
  }

  for (const nonChunk of [
    new TypeError("Cannot read properties of undefined (reading 'id')"),
    new Error("Network Error"),
    null,
    undefined,
    {},
  ]) {
    assert.equal(isChunkLoadError(nonChunk), false);
  }
});

test("tryChunkReload reloads once per path within cooldown, allows after cooldown or on different path", () => {
  const storage = createMemoryStorage();
  let reloads = 0;
  const reload = () => {
    reloads += 1;
  };

  const t0 = 1_000_000;
  assert.equal(tryChunkReload({ storage, locationKey: "/plans", reload, now: t0 }), true);
  assert.equal(reloads, 1);
  assert.deepEqual(
    JSON.parse(storage.getItem(CHUNK_RELOAD_STORAGE_KEY)),
    { path: "/plans", at: t0 },
  );

  // Same path within cooldown -> blocked
  assert.equal(
    tryChunkReload({
      storage,
      locationKey: "/plans",
      reload,
      now: t0 + CHUNK_RELOAD_COOLDOWN_MS - 1,
    }),
    false,
  );
  assert.equal(reloads, 1);

  // Different path within cooldown -> allowed
  assert.equal(
    tryChunkReload({
      storage,
      locationKey: "/profile",
      reload,
      now: t0 + 1_000,
    }),
    true,
  );
  assert.equal(reloads, 2);

  // Same path after cooldown expires -> allowed
  assert.equal(
    tryChunkReload({
      storage,
      locationKey: "/profile",
      reload,
      now: t0 + 1_000 + CHUNK_RELOAD_COOLDOWN_MS,
    }),
    true,
  );
  assert.equal(reloads, 3);
});

test("tryChunkReload and canAttemptChunkReload never reload when storage is missing or throws", () => {
  let reloads = 0;
  const reload = () => {
    reloads += 1;
  };

  assert.equal(canAttemptChunkReload({ storage: null, locationKey: "/plans" }), false);
  assert.equal(tryChunkReload({ storage: null, locationKey: "/plans", reload }), false);

  const throwingGetStorage = {
    getItem() {
      throw new Error("SecurityError");
    },
    setItem() {},
    removeItem() {},
  };
  assert.equal(
    canAttemptChunkReload({ storage: throwingGetStorage, locationKey: "/plans" }),
    false,
  );
  assert.equal(
    tryChunkReload({ storage: throwingGetStorage, locationKey: "/plans", reload }),
    false,
  );

  const throwingSetStorage = {
    getItem() {
      return null;
    },
    setItem() {
      throw new Error("QuotaExceededError");
    },
    removeItem() {},
  };
  assert.equal(
    tryChunkReload({ storage: throwingSetStorage, locationKey: "/plans", reload }),
    false,
  );
  assert.equal(reloads, 0);
});

test("clearChunkReloadMark removes matching path record and ignores storage errors", () => {
  const storage = createMemoryStorage();
  tryChunkReload({ storage, locationKey: "/plans", reload: () => {}, now: 5_000 });

  clearChunkReloadMark({ storage, locationKey: "/other" });
  assert.ok(storage.getItem(CHUNK_RELOAD_STORAGE_KEY));

  clearChunkReloadMark({ storage, locationKey: "/plans" });
  assert.equal(storage.getItem(CHUNK_RELOAD_STORAGE_KEY), null);
  assert.equal(canAttemptChunkReload({ storage, locationKey: "/plans", now: 5_100 }), true);

  const throwingStorage = {
    getItem() {
      throw new Error("blocked");
    },
    removeItem() {
      throw new Error("blocked");
    },
  };
  assert.doesNotThrow(() => clearChunkReloadMark({ storage: throwingStorage, locationKey: "/plans" }));
});

test("reloadPageNow records mark best-effort and invokes reload even when storage throws", () => {
  const storage = createMemoryStorage();
  let reloads = 0;
  reloadPageNow({
    storage,
    locationKey: "/plans",
    reload: () => {
      reloads += 1;
    },
    now: 9_000,
  });
  assert.equal(reloads, 1);
  assert.deepEqual(
    JSON.parse(storage.getItem(CHUNK_RELOAD_STORAGE_KEY)),
    { path: "/plans", at: 9_000 },
  );

  const brokenStorage = {
    setItem() {
      throw new Error("blocked");
    },
  };
  reloadPageNow({
    storage: brokenStorage,
    locationKey: "/plans",
    reload: () => {
      reloads += 1;
    },
    now: 9_500,
  });
  assert.equal(reloads, 2);
});

test("createLazyLoader resolves module and clears reload mark on success", async () => {
  const storage = createMemoryStorage();
  tryChunkReload({ storage, locationKey: "/plans", reload: () => {}, now: 1_000 });

  const mod = { default: () => "ok" };
  const result = await createLazyLoader(async () => mod, {
    storage,
    locationKey: "/plans",
  });
  assert.equal(result, mod);
  assert.equal(storage.getItem(CHUNK_RELOAD_STORAGE_KEY), null);
});

test("createLazyLoader auto-reloads and stays pending on first chunk error, rejects within cooldown, and rethrows non-chunk errors", async () => {
  const storage = createMemoryStorage();
  let reloads = 0;
  const reload = () => {
    reloads += 1;
  };
  const chunkErr = new TypeError(
    "Failed to fetch dynamically imported module: https://bojogae.net/assets/PlanGuidePage-Ccgiky9j.js",
  );

  // First chunk error -> triggers reload and stays pending so Suspense fallback remains visible
  const firstPromise = createLazyLoader(async () => {
    throw chunkErr;
  }, { storage, locationKey: "/plans", reload, now: 10_000 });

  const raceResult = await Promise.race([
    firstPromise.then(
      () => "resolved",
      () => "rejected",
    ),
    new Promise((resolve) => setTimeout(() => resolve("pending"), 25)),
  ]);
  assert.equal(raceResult, "pending");
  assert.equal(reloads, 1);

  // Second chunk error within cooldown -> does NOT reload again, rejects with original error
  await assert.rejects(
    createLazyLoader(async () => {
      throw chunkErr;
    }, { storage, locationKey: "/plans", reload, now: 12_000 }),
    (err) => err === chunkErr,
  );
  assert.equal(reloads, 1);

  // Non-chunk error -> does NOT reload, rejects immediately
  const runtimeErr = new TypeError("Cannot read properties of null");
  await assert.rejects(
    createLazyLoader(async () => {
      throw runtimeErr;
    }, { storage, locationKey: "/other", reload, now: 12_000 }),
    (err) => err === runtimeErr,
  );
  assert.equal(reloads, 1);
});

test("buildCacheBustedUrl, normalizeLocationKey, and stripChunkReloadParam manage _r parameter cleanly", () => {
  assert.equal(
    buildCacheBustedUrl("https://bojogae.net/plans?tab=pro#section", 12345),
    `https://bojogae.net/plans?tab=pro&${CHUNK_RELOAD_PARAM}=12345#section`,
  );
  assert.equal(
    buildCacheBustedUrl(`https://bojogae.net/plans?${CHUNK_RELOAD_PARAM}=111&tab=pro`, 222),
    `https://bojogae.net/plans?${CHUNK_RELOAD_PARAM}=222&tab=pro`,
  );

  assert.equal(normalizeLocationKey("/plans", `?_r=999`), "/plans");
  assert.equal(normalizeLocationKey("/plans", `?tab=pro&_r=999`), "/plans?tab=pro");
  assert.equal(normalizeLocationKey(`/plans?_r=999&tab=pro`), "/plans?tab=pro");

  // Cooldown matches across cache-busted reload URL and stripped URL
  const storage = createMemoryStorage();
  let reloads = 0;
  assert.equal(
    tryChunkReload({
      storage,
      locationKey: "/plans",
      reload: () => {
        reloads += 1;
      },
      now: 10_000,
    }),
    true,
  );
  assert.equal(
    tryChunkReload({
      storage,
      locationKey: `/plans?${CHUNK_RELOAD_PARAM}=10000`,
      reload: () => {
        reloads += 1;
      },
      now: 12_000,
    }),
    false,
  );
  assert.equal(reloads, 1);

  const historyCalls = [];
  stripChunkReloadParam({
    location: { href: `https://bojogae.net/plans?tab=pro&${CHUNK_RELOAD_PARAM}=123#top` },
    history: {
      state: { idx: 1 },
      replaceState(state, title, url) {
        historyCalls.push({ state, title, url });
      },
    },
  });
  assert.deepEqual(historyCalls, [{ state: { idx: 1 }, title: "", url: "/plans?tab=pro#top" }]);

  // Skips replaceState when _r is absent
  stripChunkReloadParam({
    location: { href: "https://bojogae.net/plans?tab=pro" },
    history: {
      state: null,
      replaceState() {
        throw new Error("Should not be called when _r is absent");
      },
    },
  });
});

test("isLazyImportError and createLazyLoader handle Safari/Chrome/Firefox import errors and tag blocked errors", async () => {
  const safariErr = new TypeError("Load failed");
  const chromeErr = new TypeError("Failed to fetch");
  const firefoxErr = new TypeError("NetworkError when attempting to fetch resource.");

  for (const err of [safariErr, chromeErr, firefoxErr]) {
    assert.equal(isLazyImportError(err), true);
  }
  assert.equal(isLazyImportError(new TypeError("Cannot read properties of undefined")), false);

  const storage = createMemoryStorage();
  let reloads = 0;
  const reload = () => {
    reloads += 1;
  };

  // Safari Load failed -> auto-reloads on first occurrence
  const p = createLazyLoader(async () => {
    throw safariErr;
  }, { storage, locationKey: "/plans", reload, now: 20_000 });
  const outcome = await Promise.race([
    p.then(
      () => "resolved",
      () => "rejected",
    ),
    new Promise((resolve) => setTimeout(() => resolve("pending"), 25)),
  ]);
  assert.equal(outcome, "pending");
  assert.equal(reloads, 1);

  // Within cooldown -> rejects AND tags error.isChunkLoadError = true for RouteErrorPage
  await assert.rejects(
    createLazyLoader(async () => {
      throw chromeErr;
    }, { storage, locationKey: "/plans", reload, now: 22_000 }),
    (err) => err === chromeErr && err.isChunkLoadError === true && isChunkLoadError(err) === true,
  );
  assert.equal(reloads, 1);
});
