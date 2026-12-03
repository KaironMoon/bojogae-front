import test from "node:test";
import assert from "node:assert/strict";

import {
  MAX_TALK_COMPOSE_CHARS,
  isValidTalkLaunchUrl,
  launchBojogaeTalk,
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
