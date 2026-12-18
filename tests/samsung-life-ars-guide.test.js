import test from "node:test";
import assert from "node:assert/strict";

import {
  LIFE_INSURER_ARS_GUIDES,
  SAMSUNG_LIFE_ARS_PHONE,
  SAMSUNG_LIFE_ARS_WAIT_MINUTES,
  SAMSUNG_LIFE_FAX_PHONE,
  buildLifeInsurerCustomerArsGuideText,
  buildSamsungLifeCustomerArsGuideText,
  getLifeInsurerArsGuide,
  getLifeInsurerArsSteps,
  getSamsungLifeArsFallbackMessage,
  hasLifeInsurerArsGuide,
  isLifeInsurerArsWaitingJob,
  isSamsungLifeArsWaitingJob,
} from "../src/services/samsung-life-ars-guide.js";

test("LIFE_INSURER_ARS_GUIDES & isLifeInsurerArsWaitingJob cover SAMSUNG_LIFE cleanly", () => {
  assert.ok(LIFE_INSURER_ARS_GUIDES.SAMSUNG_LIFE);
  assert.equal(getLifeInsurerArsGuide("SAMSUNG_LIFE")?.arsPhone, SAMSUNG_LIFE_ARS_PHONE);
  assert.equal(hasLifeInsurerArsGuide("SAMSUNG_LIFE"), true);
  assert.equal(hasLifeInsurerArsGuide({ insurer_code: "SAMSUNG_LIFE", status: "COMPLETED" }), true);
  assert.equal(hasLifeInsurerArsGuide("KB_INSURE"), false);

  assert.equal(
    isLifeInsurerArsWaitingJob({ insurer_code: "SAMSUNG_LIFE", status: "FAX_SENT" }),
    true
  );
  assert.equal(
    isLifeInsurerArsWaitingJob({ insurer_code: "SAMSUNG_LIFE", status: "COMPLETED" }),
    false
  );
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

test("buildLifeInsurerCustomerArsGuideText & steps include consultant code, serial number with # and same-day warning", () => {
  const textWithCode = buildSamsungLifeCustomerArsGuideText("정영숙", "2167158", "261210001");
  assert.match(textWithCode, /정영숙 고객님/);
  assert.match(textWithCode, new RegExp(SAMSUNG_LIFE_ARS_PHONE));
  assert.match(textWithCode, /2167158/);
  assert.match(textWithCode, /261210001/);
  assert.match(textWithCode, /#\(우물정자\)/);
  assert.match(textWithCode, /주민등록번호 13자리/);
  assert.match(textWithCode, /당일/);
  assert.match(textWithCode, /다음 날/);

  const viaGeneric = buildLifeInsurerCustomerArsGuideText("SAMSUNG_LIFE", {
    customerName: "정영숙",
    agentId: "2167158",
    serialNumber: "261210001",
  });
  assert.equal(viaGeneric, textWithCode);

  const fallbackWithoutCode = buildSamsungLifeCustomerArsGuideText("정영숙");
  assert.match(fallbackWithoutCode, /컨설턴트 코드/);
  assert.match(fallbackWithoutCode, /일련번호/);
  assert.match(fallbackWithoutCode, /#\(우물정자\)/);

  const steps = getLifeInsurerArsSteps("SAMSUNG_LIFE", "2167158", "261210001");
  assert.equal(steps.length, 4);
  assert.match(steps[1], /2167158/);
  assert.match(steps[2], /261210001/);
  assert.match(steps[2], /#\(우물정자\)/);
});

test("getSamsungLifeArsFallbackMessage handles FAX_SENT and FAX_CONSENT_TIMEOUT", () => {
  const sent = getSamsungLifeArsFallbackMessage("FAX_SENT", "", "");
  assert.ok(sent);
  assert.match(sent, new RegExp(SAMSUNG_LIFE_FAX_PHONE));
  assert.match(sent, new RegExp(SAMSUNG_LIFE_ARS_PHONE));
  assert.match(sent, /컨설턴트 코드/);
  assert.match(sent, /#\(우물정자\)/);
  assert.match(sent, new RegExp(`${SAMSUNG_LIFE_ARS_WAIT_MINUTES}분`));

  const retrySent = getSamsungLifeArsFallbackMessage("FAX_SENT", "", "재발송 생략");
  assert.match(retrySent, /재발송 없이/);
  assert.match(retrySent, /컨설턴트 코드/);

  const timeout = getSamsungLifeArsFallbackMessage("FAILED", "FAX_CONSENT_TIMEOUT", "");
  assert.match(timeout, /1599-9551/);
  assert.match(timeout, /팩스 재발송 없이/);

  const sameDayExpired = getSamsungLifeArsFallbackMessage("FAILED", "FAX_CONSENT_TIMEOUT", "당일발행≠당일승인");
  assert.match(sameDayExpired, /발행 당일/);

  assert.equal(getSamsungLifeArsFallbackMessage("RUNNING", "", ""), null);
});
