import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

import { normalizeLocationKey, tryChunkReload } from "@/utils/chunk-recovery";
import {
  VERSION_CHECK_INTERVAL_MS,
  createVersionMonitor,
  getCurrentBuildId,
  hasUnsavedFormInteraction,
} from "@/utils/version-check";

export default function AppUpdateWatcher() {
  const location = useLocation();
  const enabled = import.meta.env.PROD && Boolean(getCurrentBuildId());
  const monitorRef = useRef(null);
  const currentRouteKey = normalizeLocationKey(location.pathname, location.search);
  const prevRouteRef = useRef(currentRouteKey);

  if (!monitorRef.current && enabled) {
    monitorRef.current = createVersionMonitor();
  }

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return undefined;
    const monitor = monitorRef.current;
    if (!monitor) return undefined;

    const reloadIfSafe = () => {
      if (!hasUnsavedFormInteraction(document)) {
        tryChunkReload();
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        monitor.checkForUpdate({ force: true }).then((updated) => {
          if (updated) reloadIfSafe();
        });
      }
    };

    const onFocus = () => {
      monitor.checkForUpdate().then((updated) => {
        if (updated) reloadIfSafe();
      });
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", onFocus);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        monitor.checkForUpdate();
      }
    }, VERSION_CHECK_INTERVAL_MS);

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", onFocus);
      window.clearInterval(interval);
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    if (currentRouteKey === prevRouteRef.current) return;
    prevRouteRef.current = currentRouteKey;

    const monitor = monitorRef.current;
    if (!monitor) return;
    if (monitor.isUpdateDetected()) {
      tryChunkReload();
      return;
    }
    monitor.checkForUpdate();
  }, [enabled, currentRouteKey]);

  return null;
}
