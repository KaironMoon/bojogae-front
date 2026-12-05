import { useEffect, useRef, useState } from "react";
import { isRouteErrorResponse, useRouteError } from "react-router-dom";

import AppErrorView from "@/pages/error/AppErrorView";
import {
  canAttemptChunkReload,
  isChunkLoadError,
  tryChunkReload,
} from "@/utils/chunk-recovery";

export default function RouteErrorPage() {
  const error = useRouteError();
  const chunkError = isChunkLoadError(error);
  const statusCode = isRouteErrorResponse(error) ? error.status : null;
  const [reloading, setReloading] = useState(
    () => chunkError && canAttemptChunkReload(),
  );
  const attemptedRef = useRef(false);

  useEffect(() => {
    if (!chunkError || attemptedRef.current) return;
    attemptedRef.current = true;
    if (!canAttemptChunkReload()) {
      setReloading(false);
      return;
    }
    const didReload = tryChunkReload();
    setReloading(didReload);
  }, [chunkError]);

  return (
    <AppErrorView
      error={error}
      isChunkError={chunkError}
      statusCode={statusCode}
      reloading={reloading}
    />
  );
}
