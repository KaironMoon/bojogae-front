import { lazy } from "react";
import { createLazyLoader } from "./chunk-recovery";

export default function lazyWithRetry(importer) {
  return lazy(() => createLazyLoader(importer));
}
