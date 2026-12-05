export const CHUNK_RELOAD_STORAGE_KEY = "bojogae:chunk-reload";
export const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

const CHUNK_ERROR_PATTERNS = [
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /importing a module script failed/i,
  /failed to load module script/i,
  /unable to preload css/i,
  /loading (css )?chunk .* failed/i,
];

function isSingleChunkError(value) {
  if (!value) return false;
  if (typeof value === "string") {
    return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(value));
  }
  if (typeof value !== "object") return false;
  if (value.name === "ChunkLoadError") return true;
  const message = typeof value.message === "string" ? value.message : "";
  return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(message));
}

export function isChunkLoadError(error) {
  let current = error;
  let depth = 0;
  while (current && depth < 4) {
    if (isSingleChunkError(current)) return true;
    current = typeof current === "object" ? current.cause : null;
    depth += 1;
  }
  return false;
}

function safeGetSessionStorage(win = globalThis.window) {
  try {
    return win?.sessionStorage ?? null;
  } catch {
    return null;
  }
}

function getCurrentLocationKey(win = globalThis.window) {
  try {
    const pathname = win?.location?.pathname || "/";
    const search = win?.location?.search || "";
    return `${pathname}${search}`;
  } catch {
    return "/";
  }
}

function resolveStorage(storage) {
  return storage === undefined ? safeGetSessionStorage() : storage;
}

function resolveLocationKey(locationKey) {
  return locationKey === undefined ? getCurrentLocationKey() : locationKey;
}

function resolveReload(reload) {
  if (reload !== undefined) return reload;
  const win = globalThis.window;
  return win?.location ? () => win.location.reload() : null;
}

function readReloadRecord(storage) {
  if (!storage) return { ok: false, record: null };
  let raw;
  try {
    raw = storage.getItem(CHUNK_RELOAD_STORAGE_KEY);
  } catch {
    return { ok: false, record: null };
  }
  if (!raw) return { ok: true, record: null };
  try {
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      typeof parsed.path === "string" &&
      typeof parsed.at === "number" &&
      Number.isFinite(parsed.at)
    ) {
      return { ok: true, record: { path: parsed.path, at: parsed.at } };
    }
    return { ok: true, record: null };
  } catch {
    return { ok: true, record: null };
  }
}

function writeReloadRecord(storage, locationKey, now) {
  if (!storage) return false;
  try {
    storage.setItem(
      CHUNK_RELOAD_STORAGE_KEY,
      JSON.stringify({ path: locationKey, at: now }),
    );
    return true;
  } catch {
    return false;
  }
}

export function canAttemptChunkReload({
  storage,
  locationKey,
  now = Date.now(),
  cooldownMs = CHUNK_RELOAD_COOLDOWN_MS,
} = {}) {
  const targetStorage = resolveStorage(storage);
  const targetLocation = resolveLocationKey(locationKey);
  const { ok, record } = readReloadRecord(targetStorage);
  if (!ok) return false;
  if (!record) return true;
  if (
    record.path === targetLocation &&
    now >= record.at &&
    now - record.at < cooldownMs
  ) {
    return false;
  }
  return true;
}

export function tryChunkReload({
  storage,
  locationKey,
  reload,
  now = Date.now(),
  cooldownMs = CHUNK_RELOAD_COOLDOWN_MS,
} = {}) {
  const targetStorage = resolveStorage(storage);
  const targetLocation = resolveLocationKey(locationKey);
  const targetReload = resolveReload(reload);
  if (!targetStorage || typeof targetReload !== "function") return false;
  if (
    !canAttemptChunkReload({
      storage: targetStorage,
      locationKey: targetLocation,
      now,
      cooldownMs,
    })
  ) {
    return false;
  }
  if (!writeReloadRecord(targetStorage, targetLocation, now)) {
    return false;
  }
  targetReload();
  return true;
}

export function clearChunkReloadMark({ storage, locationKey } = {}) {
  const targetStorage = resolveStorage(storage);
  const targetLocation =
    locationKey === undefined ? getCurrentLocationKey() : locationKey;
  if (!targetStorage) return;
  const { ok, record } = readReloadRecord(targetStorage);
  if (!ok || !record) return;
  if (!targetLocation || record.path === targetLocation) {
    try {
      targetStorage.removeItem(CHUNK_RELOAD_STORAGE_KEY);
    } catch {
      // Ignore storage errors when clearing the reload mark.
    }
  }
}

export function reloadPageNow({
  storage,
  locationKey,
  reload,
  now = Date.now(),
} = {}) {
  const targetStorage = resolveStorage(storage);
  const targetLocation = resolveLocationKey(locationKey);
  const targetReload = resolveReload(reload);
  writeReloadRecord(targetStorage, targetLocation, now);
  if (typeof targetReload === "function") {
    targetReload();
  }
}

export function createLazyLoader(importer, options = {}) {
  return Promise.resolve()
    .then(importer)
    .then((mod) => {
      clearChunkReloadMark(options);
      return mod;
    })
    .catch((error) => {
      if (isChunkLoadError(error) && tryChunkReload(options)) {
        return new Promise(() => {});
      }
      throw error;
    });
}
