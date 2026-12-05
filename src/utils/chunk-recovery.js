export const CHUNK_RELOAD_STORAGE_KEY = "bojogae:chunk-reload";
export const CHUNK_RELOAD_COOLDOWN_MS = 15_000;
export const CHUNK_RELOAD_PARAM = "_r";

const CHUNK_ERROR_PATTERNS = [
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /importing a module script failed/i,
  /failed to load module script/i,
  /unable to preload css/i,
  /loading (css )?chunk .* failed/i,
  /unexpected token ['"]?<['"]?/i,
];

const LAZY_IMPORT_ERROR_PATTERNS = [
  /^load failed$/i,
  /^failed to fetch$/i,
  /networkerror when attempting to fetch resource/i,
  /dynamically imported module/i,
  /module script/i,
];

function isSingleChunkError(value) {
  if (!value) return false;
  if (typeof value === "string") {
    return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(value));
  }
  if (typeof value !== "object") return false;
  if (value.isChunkLoadError === true || value.name === "ChunkLoadError") return true;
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

export function isLazyImportError(error) {
  if (isChunkLoadError(error)) return true;
  let current = error;
  let depth = 0;
  while (current && depth < 4) {
    const raw =
      typeof current === "string"
        ? current
        : typeof current === "object" && typeof current.message === "string"
          ? current.message
          : "";
    const message = raw.trim();
    if (message && LAZY_IMPORT_ERROR_PATTERNS.some((pattern) => pattern.test(message))) {
      return true;
    }
    current = typeof current === "object" ? current.cause : null;
    depth += 1;
  }
  return false;
}

export function normalizeLocationKey(pathname = "/", search = "") {
  let cleanPath = pathname || "/";
  let rawSearch = search || "";
  if (!rawSearch && cleanPath.includes("?")) {
    const idx = cleanPath.indexOf("?");
    rawSearch = cleanPath.slice(idx);
    cleanPath = cleanPath.slice(0, idx) || "/";
  }
  if (!rawSearch) return cleanPath;
  const params = new URLSearchParams(
    rawSearch.startsWith("?") ? rawSearch.slice(1) : rawSearch,
  );
  params.delete(CHUNK_RELOAD_PARAM);
  const remaining = params.toString();
  return remaining ? `${cleanPath}?${remaining}` : cleanPath;
}

export function buildCacheBustedUrl(href, now = Date.now()) {
  try {
    const url = new URL(href);
    url.searchParams.set(CHUNK_RELOAD_PARAM, String(now));
    return url.toString();
  } catch {
    return href;
  }
}

export function stripChunkReloadParam(win = globalThis.window) {
  try {
    const href = win?.location?.href;
    if (!href) return;
    const url = new URL(href);
    if (!url.searchParams.has(CHUNK_RELOAD_PARAM)) return;
    url.searchParams.delete(CHUNK_RELOAD_PARAM);
    const clean = `${url.pathname}${url.search}${url.hash}`;
    win.history?.replaceState?.(win.history.state, "", clean);
  } catch {
    // Ignore URL or history errors.
  }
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
    return normalizeLocationKey(pathname, search);
  } catch {
    return "/";
  }
}

function resolveStorage(storage) {
  return storage === undefined ? safeGetSessionStorage() : storage;
}

function resolveLocationKey(locationKey) {
  if (locationKey === undefined) return getCurrentLocationKey();
  return locationKey ? normalizeLocationKey(locationKey) : locationKey;
}

function resolveReload(reload, now = Date.now()) {
  if (reload !== undefined) return reload;
  const win = globalThis.window;
  if (!win?.location) return null;
  if (win.location.href && typeof win.location.replace === "function") {
    return () => win.location.replace(buildCacheBustedUrl(win.location.href, now));
  }
  return () => win.location.reload();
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
  const targetReload = resolveReload(reload, now);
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
    locationKey === undefined ? getCurrentLocationKey() : resolveLocationKey(locationKey);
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
  const targetReload = resolveReload(reload, now);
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
      if (isLazyImportError(error)) {
        if (tryChunkReload(options)) {
          return new Promise(() => {});
        }
        try {
          if (error && typeof error === "object") {
            error.isChunkLoadError = true;
          }
        } catch {
          // Ignore frozen or primitive errors.
        }
      }
      throw error;
    });
}
