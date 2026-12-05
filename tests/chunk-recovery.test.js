import test from "node:test";
import assert from "node:assert/strict";

import {
  CHUNK_RELOAD_COOLDOWN_MS,
  CHUNK_RELOAD_STORAGE_KEY,
  canAttemptChunkReload,
  clearChunkReloadMark,
  createLazyLoader,
  isChunkLoadError,
  reloadPageNow,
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
    Object.assign(new Error("ChunkLoadError wrapper"), { name: "ChunkLoadError" }),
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
