import test from "node:test";
import assert from "node:assert/strict";

import {
  createVersionMonitor,
  fetchLatestBuildId,
  hasUnsavedFormInteraction,
} from "../src/utils/version-check.js";

test("fetchLatestBuildId returns buildId for valid JSON and null for HTML fallback, non-OK, or network error", async () => {
  const validFetch = async () => ({
    ok: true,
    headers: { get: (name) => (name.toLowerCase() === "content-type" ? "application/json; charset=utf-8" : null) },
    async json() {
      return { buildId: "build-abc123" };
    },
  });
  assert.equal(await fetchLatestBuildId({ fetchImpl: validFetch, now: 100 }), "build-abc123");

  const htmlFallbackFetch = async () => ({
    ok: true,
    headers: { get: () => "text/html; charset=utf-8" },
    async json() {
      throw new SyntaxError("Unexpected token '<'");
    },
  });
  assert.equal(await fetchLatestBuildId({ fetchImpl: htmlFallbackFetch, now: 100 }), null);

  const errorStatusFetch = async () => ({
    ok: false,
    headers: { get: () => "application/json" },
    async json() {
      return { buildId: "build-abc123" };
    },
  });
  assert.equal(await fetchLatestBuildId({ fetchImpl: errorStatusFetch, now: 100 }), null);

  const networkErrorFetch = async () => {
    throw new Error("Network failure");
  };
  assert.equal(await fetchLatestBuildId({ fetchImpl: networkErrorFetch, now: 100 }), null);
});

test("createVersionMonitor throttles checks, honors force, sticks on updateDetected, and fires callback once", async () => {
  let serverBuild = "build-1";
  let fetches = 0;
  let clock = 10_000;
  const detected = [];

  const monitor = createVersionMonitor({
    currentBuildId: "build-1",
    minGapMs: 5_000,
    now: () => clock,
    fetchBuildId: async () => {
      fetches += 1;
      return serverBuild;
    },
    onUpdateDetected: (nextId) => detected.push(nextId),
  });

  assert.equal(await monitor.checkForUpdate(), false);
  assert.equal(fetches, 1);

  // Throttled within minGapMs
  clock += 2_000;
  assert.equal(await monitor.checkForUpdate(), false);
  assert.equal(fetches, 1);

  // Force bypasses minGapMs
  serverBuild = "build-2";
  assert.equal(await monitor.checkForUpdate({ force: true }), true);
  assert.equal(fetches, 2);
  assert.equal(monitor.isUpdateDetected(), true);
  assert.deepEqual(detected, ["build-2"]);

  // Sticky after detection — no further fetches or callbacks
  clock += 60_000;
  assert.equal(await monitor.checkForUpdate({ force: true }), true);
  assert.equal(fetches, 2);
  assert.deepEqual(detected, ["build-2"]);
});

test("hasUnsavedFormInteraction protects dialogs and dirty/focused inputs while allowing clean or empty search pages", () => {
  const cleanDoc = {
    activeElement: null,
    querySelector: () => null,
    querySelectorAll: () => [
      { tagName: "INPUT", type: "text", value: "", defaultValue: "" },
      { tagName: "INPUT", type: "checkbox", checked: false, defaultChecked: false },
    ],
  };
  assert.equal(hasUnsavedFormInteraction(cleanDoc), false);

  const dialogDoc = {
    activeElement: null,
    querySelector: (selector) => (selector.includes("dialog") ? {} : null),
    querySelectorAll: () => [],
  };
  assert.equal(hasUnsavedFormInteraction(dialogDoc), true);

  const focusedInputDoc = {
    activeElement: { tagName: "INPUT", type: "text", value: "" },
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  assert.equal(hasUnsavedFormInteraction(focusedInputDoc), true);

  const dirtyTextareaDoc = {
    activeElement: null,
    querySelector: () => null,
    querySelectorAll: () => [
      { tagName: "TEXTAREA", value: "고객 상담 메모", defaultValue: "" },
    ],
  };
  assert.equal(hasUnsavedFormInteraction(dirtyTextareaDoc), true);

  const emptySearchFocusDoc = {
    activeElement: {
      tagName: "INPUT",
      type: "text",
      value: "",
      closest: (sel) => (sel === '[role="search"]' ? {} : null),
    },
    querySelector: () => null,
    querySelectorAll: () => [
      {
        tagName: "INPUT",
        type: "text",
        value: "ignored",
        defaultValue: "",
        closest: (sel) => (sel === '[role="search"]' ? {} : null),
      },
    ],
  };
  assert.equal(hasUnsavedFormInteraction(emptySearchFocusDoc), false);
});
