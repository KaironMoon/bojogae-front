import test from "node:test";
import assert from "node:assert/strict";

import {
  SAMSUNG_LIFE_ARS_PHONE,
  SAMSUNG_LIFE_ARS_WAIT_MINUTES,
  SAMSUNG_LIFE_FAX_PHONE,
  buildSamsungLifeCustomerArsGuideText,
  getSamsungLifeArsFallbackMessage,
  isSamsungLifeArsWaitingJob,
} from "../src/services/samsung-life-ars-guide.js";

test("isSamsungLifeArsWaitingJob matches only SAMSUNG_LIFE FAX_SENT jobs", () => {
  assert.equal(
    isSamsungLifeArsWaitingJob({ insurer_code: "SAMSUNG_LIFE", status: "FAX_SENT" }),
    true
  );
  assert.equal(
    isSamsungLifeArsWaitingJob({ insurer_code: "SAMSUNG_LIFE", status: "FAX_PENDING" }),
    false
  );
  assert.equal(
    isSamsungLifeArsWaitingJob({ insurer_code: "KB_INSURE", status: "FAX_SENT" }),
    false
  );
  assert.equal(isSamsungLifeArsWaitingJob(null), false);
});

test("buildSamsungLifeCustomerArsGuideText includes ARS phone and same-day warning", () => {
  const text = buildSamsungLifeCustomerArsGuideText("정영숙");
  assert.match(text, /정영숙 고객님/);
  assert.match(text, new RegExp(SAMSUNG_LIFE_ARS_PHONE));
  assert.match(text, /주민등록번호 13자리/);
  assert.match(text, /당일/);
  assert.match(text, /다음 날/);
});

test("getSamsungLifeArsFallbackMessage handles FAX_SENT and FAX_CONSENT_TIMEOUT", () => {
  const sent = getSamsungLifeArsFallbackMessage("FAX_SENT", "", "");
  assert.ok(sent);
  assert.match(sent, new RegExp(SAMSUNG_LIFE_FAX_PHONE));
  assert.match(sent, new RegExp(SAMSUNG_LIFE_ARS_PHONE));
  assert.match(sent, new RegExp(`${SAMSUNG_LIFE_ARS_WAIT_MINUTES}분`));

  const retrySent = getSamsungLifeArsFallbackMessage("FAX_SENT", "", "재발송 생략");
  assert.match(retrySent, /재발송 없이/);

  const timeout = getSamsungLifeArsFallbackMessage("FAILED", "FAX_CONSENT_TIMEOUT", "");
  assert.match(timeout, /1599-9551/);
  assert.match(timeout, /팩스 재발송 없이/);

  const sameDayExpired = getSamsungLifeArsFallbackMessage("FAILED", "FAX_CONSENT_TIMEOUT", "당일발행≠당일승인");
  assert.match(sameDayExpired, /발행 당일/);

  assert.equal(getSamsungLifeArsFallbackMessage("RUNNING", "", ""), null);
});
