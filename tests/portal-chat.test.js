import assert from "node:assert/strict";
import test from "node:test";

import {
  formatChatBytes,
  formatChatDateHeading,
  formatChatTime,
  getChatFileBadgeMeta,
} from "../src/utils/portal-chat-utils.js";

test("formatChatBytes formats B, KB, and MB cleanly", () => {
  assert.equal(formatChatBytes(512), "512 B");
  assert.equal(formatChatBytes(2048), "2.0 KB");
  assert.equal(formatChatBytes(2.5 * 1024 * 1024), "2.5 MB");
});

test("formatChatTime and formatChatDateHeading format Korean labels", () => {
  const iso = "2026-12-26T17:08:00+09:00";
  const timeText = formatChatTime(iso);
  assert.match(timeText, /^(오전|오후) \d{1,2}:\d{2}$/);
  const heading = formatChatDateHeading(iso);
  assert.match(heading, /^\d{4}년 \d{1,2}월 \d{1,2}일 [일월화수목금토]요일$/);
});

test("getChatFileBadgeMeta recognizes document extensions", () => {
  assert.equal(getChatFileBadgeMeta("약관.pdf").label, "PDF");
  assert.equal(getChatFileBadgeMeta("보장비교.xlsx").label, "XLS");
  assert.equal(getChatFileBadgeMeta("신청서.hwpx").label, "HWP");
  assert.equal(getChatFileBadgeMeta("서류모음.zip").label, "ZIP");
  assert.equal(getChatFileBadgeMeta("readme").label, "FILE");
});
