import test from "node:test";
import assert from "node:assert/strict";
import {
  buildClaimCustomerDraft,
  claimCustomerKey,
  parseClaimIdentityForCrm,
  shouldPromptClaimCustomerRegister,
} from "../src/pages/claims/claim-customer-register-utils.js";

test("parseClaimIdentityForCrm은 주민번호 13자리를 앞 7자리까지만 보존하고 생년월일·성별을 추출한다", () => {
  const male90 = parseClaimIdentityForCrm("900101-1234567");
  assert.deepEqual(male90, {
    resident_number: "900101-1",
    resident_number_manual: true,
    gender: "MALE",
    birth_raw: "19900101",
    birth_date: "1990-01-01",
    birth_calendar: "SOLAR",
  });

  const female00 = parseClaimIdentityForCrm("0305074999999");
  assert.deepEqual(female00, {
    resident_number: "030507-4",
    resident_number_manual: true,
    gender: "FEMALE",
    birth_raw: "20030507",
    birth_date: "2003-05-07",
    birth_calendar: "SOLAR",
  });

  assert.equal(parseClaimIdentityForCrm("9912319000000").birth_date, "1899-12-31");
  assert.equal(parseClaimIdentityForCrm("9912319000000").gender, "MALE");
  assert.equal(parseClaimIdentityForCrm("0002290000000").birth_date, null);
  assert.equal(parseClaimIdentityForCrm("0002290000000").gender, "FEMALE");
  assert.equal(parseClaimIdentityForCrm("1203047000000").birth_date, "2012-03-04");
  assert.equal(parseClaimIdentityForCrm("1203047000000").gender, "MALE");
  assert.equal(parseClaimIdentityForCrm("8811226000000").birth_date, "1988-11-22");
  assert.equal(parseClaimIdentityForCrm("8811226000000").gender, "FEMALE");
});

test("parseClaimIdentityForCrm은 잘못된 날짜·부분 입력·빈 입력을 안전하게 처리한다", () => {
  assert.deepEqual(parseClaimIdentityForCrm("900230-1234567"), {
    resident_number: "900230-1",
    resident_number_manual: true,
    gender: "MALE",
    birth_raw: "",
    birth_date: null,
    birth_calendar: "UNKNOWN",
  });

  assert.deepEqual(parseClaimIdentityForCrm("900101"), {
    resident_number: "900101",
    resident_number_manual: true,
    gender: "UNKNOWN",
    birth_raw: "",
    birth_date: null,
    birth_calendar: "UNKNOWN",
  });

  assert.deepEqual(parseClaimIdentityForCrm("9001"), {
    resident_number: "",
    resident_number_manual: false,
    gender: "UNKNOWN",
    birth_raw: "",
    birth_date: null,
    birth_calendar: "UNKNOWN",
  });
});

test("buildClaimCustomerDraft는 청구 입력값을 CRM 고객 등록 초안으로 변환한다", () => {
  const draft = buildClaimCustomerDraft(
    {
      insured_name: " 홍길동 ",
      insured_phone: "01012345678",
      insured_id: "900101-1234567",
      insured_occupation: "사무직",
      insured_work: "회사원",
      insured_address: "서울시 강남구 테헤란로 123",
    },
    "2026-12-01",
  );

  assert.equal(draft.name, "홍길동");
  assert.equal(draft.phone, "010-1234-5678");
  assert.equal(draft.resident_number, "900101-1");
  assert.equal(draft.resident_number.length, 8);
  assert.equal(draft.gender, "MALE");
  assert.equal(draft.birth_date, "1990-01-01");
  assert.equal(draft.occupation, "사무직 / 회사원");
  assert.equal(draft.location.address, "서울시 강남구 테헤란로 123");
  assert.equal(draft.alias, "");
  assert.equal(draft.received_raw, "2026-12-01");
});

test("shouldPromptClaimCustomerRegister는 직접 입력 여부와 변경·처리 이력을 판별한다", () => {
  const payload = { insured_name: "김직접", insured_phone: "010-1111-2222" };

  assert.equal(
    shouldPromptClaimCustomerRegister({
      payload: { insured_name: " ", insured_phone: "010-1111-2222" },
      loadedInsuredName: "",
      handledCustomerKey: "",
    }),
    false,
  );

  assert.equal(
    shouldPromptClaimCustomerRegister({
      payload,
      loadedInsuredName: "",
      handledCustomerKey: "",
    }),
    true,
  );

  assert.equal(
    shouldPromptClaimCustomerRegister({
      payload,
      loadedInsuredName: "김직접",
      handledCustomerKey: "",
    }),
    false,
  );

  assert.equal(
    shouldPromptClaimCustomerRegister({
      payload: { insured_name: "김변경", insured_phone: "010-1111-2222" },
      loadedInsuredName: "김직접",
      handledCustomerKey: "",
    }),
    true,
  );

  assert.equal(
    shouldPromptClaimCustomerRegister({
      payload,
      loadedInsuredName: "",
      handledCustomerKey: claimCustomerKey("김직접", "01011112222"),
    }),
    false,
  );

  assert.equal(
    shouldPromptClaimCustomerRegister({
      payload: { insured_name: "박다른", insured_phone: "010-3333-4444" },
      loadedInsuredName: "",
      handledCustomerKey: claimCustomerKey("김직접", "010-1111-2222"),
    }),
    true,
  );
});
