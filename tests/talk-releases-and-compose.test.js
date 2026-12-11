import test from "node:test";
import assert from "node:assert/strict";

import {
  MAX_TALK_COMPOSE_CHARS,
  MAX_TALK_COMPOSE_FRIEND_NAMES,
  MAX_TALK_COMPOSE_RECIPIENTS,
  isMobileShareEnvironment,
  isValidTalkLaunchUrl,
  launchBojogaeTalk,
  normalizeTalkComposeText,
  normalizeTalkCustomerIds,
  normalizeTalkFriendNames,
  prepareMobileShareText,
  shareMessageOnMobile,
  talkComposeError,
} from "../src/services/talk-compose-utils.js";
import { talkReleaseError, talkReleaseFiles } from "../src/services/talk-releases-config.js";

test("talkReleaseFiles contains only installer EXE", () => {
  assert.deepEqual(
    talkReleaseFiles.map(({ kind, extension }) => ({ kind, extension })),
    [{ kind: "installer", extension: "EXE" }],
  );
  assert.equal(
    talkReleaseError({ response: { data: { detail: "invalid_talk_file_type" } } }),
    "설치형 EXE 파일을 확인해 주세요.",
  );
});

test("isValidTalkLaunchUrl validates bojogaetalk compose URL strictly", () => {
  const validCode = "A".repeat(32) + "-_" + "9".repeat(30);
  assert.equal(isValidTalkLaunchUrl(`bojogaetalk://compose?code=${validCode}`), true);
  assert.equal(isValidTalkLaunchUrl("bojogaetalk://compose?code=short"), false);
  assert.equal(isValidTalkLaunchUrl(`https://bojogae.net/?code=${validCode}`), false);
  assert.equal(isValidTalkLaunchUrl(`bojogaetalk://other?code=${validCode}`), false);
});

test("launchBojogaeTalk clicks temporary anchor for valid URL and rejects invalid URL", () => {
  const validUrl = `bojogaetalk://compose?code=${"a".repeat(64)}`;
  const created = [];
  const originalDocument = globalThis.document;
  globalThis.document = {
    body: {
      appendChild(el) {
        el.appended = true;
      },
    },
    createElement(tag) {
      const el = {
        tag,
        href: "",
        style: {},
        clicked: false,
        removed: false,
        click() {
          this.clicked = true;
        },
        remove() {
          this.removed = true;
        },
      };
      created.push(el);
      return el;
    },
  };
  try {
    launchBojogaeTalk(validUrl);
    assert.equal(created.length, 1);
    assert.equal(created[0].href, validUrl);
    assert.equal(created[0].appended, true);
    assert.equal(created[0].clicked, true);
    assert.equal(created[0].removed, true);
    assert.throws(() => launchBojogaeTalk("javascript:alert(1)"), /invalid_talk_launch_url/);
  } finally {
    globalThis.document = originalDocument;
  }
});

test("talkComposeError formats local and HTTP errors", () => {
  assert.equal(MAX_TALK_COMPOSE_CHARS, 5000);
  assert.match(talkComposeError(new Error("compose_text_too_long")), /5,000/);
  assert.match(talkComposeError({ response: { status: 401 } }), /로그인 세션/);
  assert.match(talkComposeError({ response: { status: 422 } }), /1~5,000자/);
  assert.match(talkComposeError({ response: { status: 503 } }), /불안정/);
});

test("normalizeTalkCustomerIds deduplicates valid positive IDs and caps at max", () => {
  assert.equal(MAX_TALK_COMPOSE_RECIPIENTS, 500);
  assert.deepEqual(normalizeTalkCustomerIds(null), []);
  assert.deepEqual(normalizeTalkCustomerIds([]), []);
  assert.deepEqual(
    normalizeTalkCustomerIds([10, "20", 10, 0, -3, 1.5, true, false, null, undefined, "", "abc", 30]),
    [10, 20, 30],
  );
  const many = Array.from({ length: 600 }, (_, i) => i + 1);
  const normalized = normalizeTalkCustomerIds(many);
  assert.equal(normalized.length, 500);
  assert.equal(normalized[0], 1);
  assert.equal(normalized[499], 500);
});

test("normalizeTalkFriendNames trims, rejects invalid strings, deduplicates, and caps at max", () => {
  assert.equal(MAX_TALK_COMPOSE_FRIEND_NAMES, 100);
  assert.deepEqual(normalizeTalkFriendNames(null), []);
  assert.deepEqual(normalizeTalkFriendNames([]), []);
  assert.deepEqual(
    normalizeTalkFriendNames([
      " 삼성 김매니저 ",
      "",
      "   ",
      123,
      "오류\n이름",
      "x".repeat(101),
      "삼성 박대직",
      "삼성 김매니저",
    ]),
    ["삼성 김매니저", "삼성 박대직"],
  );
  const many = Array.from({ length: 120 }, (_, i) => `매니저${i + 1}`);
  const capped = normalizeTalkFriendNames(many);
  assert.equal(capped.length, 100);
  assert.equal(capped[0], "매니저1");
  assert.equal(capped[99], "매니저100");
});

test("isMobileShareEnvironment distinguishes mobile platforms from desktop browsers", () => {
  assert.equal(isMobileShareEnvironment(null), false);
  assert.equal(isMobileShareEnvironment(undefined), false);
  assert.equal(
    isMobileShareEnvironment({
      userAgent: "Mozilla/5.0 (Linux; Android 14; SM-S928N) AppleWebKit/537.36 Mobile Safari/537.36",
    }),
    true,
  );
  assert.equal(
    isMobileShareEnvironment({
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15",
    }),
    true,
  );
  assert.equal(
    isMobileShareEnvironment({
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15",
      platform: "MacIntel",
      maxTouchPoints: 5,
    }),
    true,
  );
  assert.equal(
    isMobileShareEnvironment({
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      userAgentData: { mobile: true },
    }),
    true,
  );
  assert.equal(
    isMobileShareEnvironment({
      userAgent: "Mozilla/5.0 (Linux; Android 14; SM-S928N) Mobile",
      userAgentData: { mobile: false },
    }),
    false,
  );
  assert.equal(
    isMobileShareEnvironment({
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      maxTouchPoints: 10,
    }),
    false,
  );
  assert.equal(
    isMobileShareEnvironment({
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15",
      platform: "MacIntel",
      maxTouchPoints: 0,
    }),
    false,
  );
});

test("normalizeTalkComposeText converts CRLF and CR line endings to LF", () => {
  assert.equal(normalizeTalkComposeText("첫줄\r\n둘째줄\r셋째줄"), "첫줄\n둘째줄\n셋째줄");
  assert.equal(normalizeTalkComposeText(null), "");
});

test("shareMessageOnMobile invokes navigator.share with text only and handles AbortError", async () => {
  const calls = [];
  let clipboardCalled = false;
  const result = await shareMessageOnMobile({
    text: "안녕하세요\r\n고객님",
    nav: {
      share: async (payload) => {
        calls.push(payload);
      },
      clipboard: {
        writeText: async () => {
          clipboardCalled = true;
        },
      },
    },
    doc: null,
  });
  assert.deepEqual(calls, [{ text: "안녕하세요\n고객님" }]);
  assert.equal(clipboardCalled, false);
  assert.deepEqual(result, { status: "shared", text: "안녕하세요\n고객님" });

  let abortClipboardCalled = false;
  const cancelled = await shareMessageOnMobile({
    text: "취소 테스트",
    nav: {
      share: async () => {
        const err = new Error("User cancelled");
        err.name = "AbortError";
        throw err;
      },
      clipboard: {
        writeText: async () => {
          abortClipboardCalled = true;
        },
      },
    },
    doc: null,
  });
  assert.equal(abortClipboardCalled, false);
  assert.deepEqual(cancelled, { status: "cancelled", text: "취소 테스트" });
});

test("shareMessageOnMobile falls back to clipboard.writeText and execCommand", async () => {
  const copiedTexts = [];
  const noShareResult = await shareMessageOnMobile({
    text: "공유 미지원",
    nav: {
      clipboard: {
        writeText: async (val) => {
          copiedTexts.push(val);
        },
      },
    },
    doc: null,
  });
  assert.deepEqual(copiedTexts, ["공유 미지원"]);
  assert.deepEqual(noShareResult, { status: "copied", text: "공유 미지원" });

  const fallbackCopied = [];
  const notAllowedResult = await shareMessageOnMobile({
    text: "권한 오류 폴백",
    nav: {
      share: async () => {
        const err = new Error("Permission denied");
        err.name = "NotAllowedError";
        throw err;
      },
      clipboard: {
        writeText: async (val) => {
          fallbackCopied.push(val);
        },
      },
    },
    doc: null,
  });
  assert.deepEqual(fallbackCopied, ["권한 오류 폴백"]);
  assert.deepEqual(notAllowedResult, { status: "copied", text: "권한 오류 폴백" });

  const created = [];
  let execCopiedText = "";
  const execResult = await shareMessageOnMobile({
    text: "execCommand 폴백",
    nav: {},
    doc: {
      body: {
        appendChild(el) {
          el.appended = true;
        },
      },
      createElement(tag) {
        const el = {
          tag,
          value: "",
          style: {},
          attrs: {},
          setAttribute(k, v) {
            this.attrs[k] = v;
          },
          select() {
            this.selected = true;
          },
          setSelectionRange(start, end) {
            this.selection = [start, end];
          },
          remove() {
            this.removed = true;
          },
        };
        created.push(el);
        return el;
      },
      execCommand(cmd) {
        if (cmd === "copy" && created[0]?.selected) {
          execCopiedText = created[0].value;
          return true;
        }
        return false;
      },
    },
  });
  assert.equal(execCopiedText, "execCommand 폴백");
  assert.equal(created[0].removed, true);
  assert.deepEqual(execResult, { status: "copied", text: "execCommand 폴백" });
});

test("shareMessageOnMobile rejects empty text or unsupported environments and formats error", async () => {
  await assert.rejects(() => shareMessageOnMobile({ text: "   \n  ", nav: {}, doc: null }), /empty_compose_text/);
  await assert.rejects(() => shareMessageOnMobile({ text: "테스트", nav: {}, doc: null }), /mobile_share_unsupported/);
  assert.match(
    talkComposeError(new Error("mobile_share_unsupported")),
    /공유하기와 클립보드 복사를 지원하지 않습니다/,
  );
});

test("prepareMobileShareText strips unresolved [[[이름]]] phrases cleanly when recipient is unspecified", () => {
  assert.equal(
    prepareMobileShareText("[[[이름]]]님 안녕하세요! 😊🌸\n\n본문"),
    "안녕하세요! 😊🌸\n\n본문",
  );
  assert.equal(
    prepareMobileShareText("[[[이름]]]님, 비 오는 날이라 길도 미끄럽네요."),
    "비 오는 날이라 길도 미끄럽네요.",
  );
  assert.equal(
    prepareMobileShareText("안녕하세요, [[[이름]]]님 :) 요즘 아침저녁으로"),
    "안녕하세요 :) 요즘 아침저녁으로",
  );
  assert.equal(
    prepareMobileShareText("안녕하세요, [[[이름]]]님! 오늘 날씨가"),
    "안녕하세요! 오늘 날씨가",
  );
  assert.equal(
    prepareMobileShareText("안녕하세요 [[[이름]]]님! 새로운 한 주가"),
    "안녕하세요! 새로운 한 주가",
  );
  assert.equal(
    prepareMobileShareText("안녕하세요 [[[이름]]]님, 요즘 어떻게"),
    "안녕하세요, 요즘 어떻게",
  );
  assert.equal(
    prepareMobileShareText("기분 좋은 날이네요, [[[이름]]]님!\n\n점심 식사"),
    "기분 좋은 날이네요!\n\n점심 식사",
  );
  assert.equal(
    prepareMobileShareText("[[[이름]]] 고객님, 안녕하세요!\n가입하신"),
    "안녕하세요!\n가입하신",
  );
  assert.equal(
    prepareMobileShareText("[[[이름]]] 고객님! 병원 진료 후"),
    "병원 진료 후",
  );
  assert.equal(
    prepareMobileShareText("[[[이름]]]님!\n오늘도 좋은 하루"),
    "오늘도 좋은 하루",
  );
  assert.equal(
    prepareMobileShareText("늘 사업 번창과 함께 [[[이름]]]님의 건강을 진심으로"),
    "늘 사업 번창과 함께 고객님의 건강을 진심으로",
  );
  assert.equal(
    prepareMobileShareText("소개해 주신 [[[이름]]]님께도 부끄럽지 않도록"),
    "소개해 주신 고객님께도 부끄럽지 않도록",
  );
  assert.equal(
    prepareMobileShareText("일이 술술 잘 풀리고, [[[이름]]]님과 가족분들 모두 늘"),
    "일이 술술 잘 풀리고, 고객님과 가족분들 모두 늘",
  );
  assert.equal(
    prepareMobileShareText("[[[이름]]]님 안녕하세요!", { recipientName: "홍길동" }),
    "홍길동님 안녕하세요!",
  );
});

test("shareMessageOnMobile shares stripped text when recipientName is omitted and keeps real name when provided", async () => {
  const sharedPayloads = [];
  const nav = {
    share: async (payload) => {
      sharedPayloads.push(payload);
    },
  };
  const stripped = await shareMessageOnMobile({
    text: "[[[이름]]]님, 오늘도 좋은 하루 보내세요!",
    nav,
    doc: null,
  });
  assert.deepEqual(stripped, { status: "shared", text: "오늘도 좋은 하루 보내세요!" });

  const named = await shareMessageOnMobile({
    text: "[[[이름]]]님, 오늘도 좋은 하루 보내세요!",
    recipientName: "김보조",
    nav,
    doc: null,
  });
  assert.deepEqual(named, { status: "shared", text: "김보조님, 오늘도 좋은 하루 보내세요!" });
  assert.deepEqual(sharedPayloads, [
    { text: "오늘도 좋은 하루 보내세요!" },
    { text: "김보조님, 오늘도 좋은 하루 보내세요!" },
  ]);
});
