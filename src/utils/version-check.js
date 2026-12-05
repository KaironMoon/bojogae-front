/* global __BOJOGAE_BUILD_ID__ */
export const VERSION_CHECK_INTERVAL_MS = 60_000;
export const VERSION_CHECK_MIN_GAP_MS = 10_000;

const TEXT_INPUT_TYPES = new Set([
  "",
  "text",
  "email",
  "tel",
  "number",
  "password",
  "date",
  "datetime-local",
  "month",
  "time",
  "url",
  "week",
]);

export function getCurrentBuildId() {
  return typeof __BOJOGAE_BUILD_ID__ === "string" ? __BOJOGAE_BUILD_ID__ : "";
}

function isInsideSearchForm(element) {
  try {
    return Boolean(element?.closest?.('[role="search"]'));
  } catch {
    return false;
  }
}

export function hasUnsavedFormInteraction(doc = globalThis.document) {
  if (!doc) return false;

  try {
    if (doc.querySelector?.('[role="dialog"], .MuiDialog-root')) {
      return true;
    }

    const active = doc.activeElement;
    if (active) {
      const activeTag = String(active.tagName || "").toUpperCase();
      if (active.isContentEditable === true) return true;
      if (activeTag === "TEXTAREA" || activeTag === "SELECT") return true;
      if (activeTag === "INPUT") {
        const activeType = String(active.type || "").toLowerCase();
        const isEmptySearch =
          (activeType === "search" || isInsideSearchForm(active)) &&
          String(active.value || "").trim() === "";
        if (!isEmptySearch) return true;
      }
    }

    const fields = doc.querySelectorAll?.(
      'input, textarea, select, [contenteditable="true"]',
    );
    if (!fields) return false;

    for (const el of fields) {
      if (!el || el.disabled || el.readOnly) continue;
      const tag = String(el.tagName || "").toUpperCase();

      if (el.isContentEditable === true || el.getAttribute?.("contenteditable") === "true") {
        if (String(el.textContent || "").trim() !== "") return true;
        continue;
      }

      if (tag === "SELECT") {
        const options = Array.from(el.options || []);
        if (options.length > 0) {
          const hasDefault = options.some((opt) => Boolean(opt.defaultSelected));
          if (hasDefault) {
            if (options.some((opt) => Boolean(opt.selected) !== Boolean(opt.defaultSelected))) {
              return true;
            }
          } else if (typeof el.selectedIndex === "number" && el.selectedIndex > 0) {
            return true;
          }
        }
        continue;
      }

      if (tag === "TEXTAREA") {
        const val = String(el.value || "");
        const def = String(el.defaultValue || "");
        if (val !== def && val.trim() !== "") return true;
        continue;
      }

      if (tag === "INPUT") {
        const type = String(el.type || "").toLowerCase();
        if (
          type === "hidden" ||
          type === "submit" ||
          type === "button" ||
          type === "reset" ||
          type === "image" ||
          type === "search" ||
          isInsideSearchForm(el)
        ) {
          continue;
        }
        if (type === "file") {
          if (el.files?.length > 0) return true;
          continue;
        }
        if (type === "checkbox" || type === "radio") {
          if (Boolean(el.checked) !== Boolean(el.defaultChecked)) return true;
          continue;
        }
        if (TEXT_INPUT_TYPES.has(type)) {
          const val = String(el.value || "");
          const def = String(el.defaultValue || "");
          if (val !== def && val.trim() !== "") return true;
        }
      }
    }
  } catch {
    return false;
  }

  return false;
}

export async function fetchLatestBuildId({
  fetchImpl = globalThis.fetch,
  now = Date.now(),
  versionUrl = "/version.json",
} = {}) {
  if (typeof fetchImpl !== "function") return null;
  try {
    const response = await fetchImpl(`${versionUrl}?_v=${now}`, {
      cache: "no-store",
      headers: { "Cache-Control": "no-cache" },
    });
    if (!response?.ok) return null;
    const contentType = String(response.headers?.get?.("content-type") || "").toLowerCase();
    if (!contentType.includes("json")) return null;
    const data = await response.json();
    return typeof data?.buildId === "string" && data.buildId ? data.buildId : null;
  } catch {
    return null;
  }
}

export function createVersionMonitor({
  currentBuildId = getCurrentBuildId(),
  fetchBuildId = fetchLatestBuildId,
  onUpdateDetected,
  minGapMs = VERSION_CHECK_MIN_GAP_MS,
  now = () => Date.now(),
} = {}) {
  let updateDetected = false;
  let inFlight = null;
  let lastCheckedAt = 0;

  return {
    isUpdateDetected() {
      return updateDetected;
    },
    async checkForUpdate({ force = false } = {}) {
      if (!currentBuildId) return false;
      if (updateDetected) return true;
      if (inFlight) return inFlight;
      const timestamp = now();
      if (!force && lastCheckedAt > 0 && timestamp - lastCheckedAt < minGapMs) {
        return false;
      }
      lastCheckedAt = timestamp;
      inFlight = Promise.resolve()
        .then(() => fetchBuildId())
        .then((latest) => {
          if (latest && latest !== currentBuildId) {
            if (!updateDetected) {
              updateDetected = true;
              onUpdateDetected?.(latest);
            }
            return true;
          }
          return false;
        })
        .catch(() => false)
        .finally(() => {
          inFlight = null;
        });
      return inFlight;
    },
  };
}
