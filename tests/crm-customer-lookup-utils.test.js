import test from "node:test";
import assert from "node:assert/strict";
import {
  buildInsurerCustomerDraft,
  findRegisteredCrmCustomerWithFetcher,
  isLoadedInsurerCrmCustomerMatch,
  matchRegisteredCrmCustomer,
  normalizeLookupPhoneDigits,
  shouldCheckInsurerCrmCustomer,
} from "../src/services/crm-customer-lookup-utils.js";
import { claimCustomerKey } from "../src/pages/claims/claim-customer-register-utils.js";

test("normalizeLookupPhoneDigits는 하이픈·국제번호·누락된 선행 0을 정규화한다", () => {
  assert.equal(normalizeLookupPhoneDigits("010-1234-5678"), "01012345678");
  assert.equal(normalizeLookupPhoneDigits("+82 10-1234-5678"), "01012345678");
  assert.equal(normalizeLookupPhoneDigits("8201012345678"), "01012345678");
  assert.equal(normalizeLookupPhoneDigits("1012345678"), "01012345678");
});

test("matchRegisteredCrmCustomer는 높은 신뢰도의 일치만 허용하고 오탐을 제외한다", () => {
  const candidates = [
    {
      id: 1,
      name: "홍길동",
      phone: "01012345678",
      resident_number: "900101-1",
      birth_date: "1990-01-01",
      gender: "MALE",
    },
    {
      id: 2,
      name: "이영희(배우자)",
      phone: "01099998888",
      resident_number: "920304-2",
      birth_date: "1992-03-04",
      gender: "FEMALE",
    },
    {
      id: 3,
      name: "김엄마",
      phone: "01077776666",
      resident_number: "880505-2",
      birth_date: "1988-05-05",
      gender: "FEMALE",
    },
    {
      id: 4,
      name: "박보관",
      phone: "01055554444",
      resident_number: "850101-1",
      archived: true,
    },
    {
      id: 5,
      name: "최생일",
      phone: "",
      birth_date: "1995-07-08",
      gender: "FEMALE",
    },
    {
      id: 6,
      name: "정연락",
      phone: "01033332222",
      resident_number: "910203-1",
    },
  ];

  // exact name + exact phone
  assert.equal(
    matchRegisteredCrmCustomer(candidates, {
      name: "홍길동",
      phone: "010-1234-5678",
      rrn: "900101-1234567",
    })?.id,
    1,
  );

  // decorated CRM name + exact phone
  assert.equal(
    matchRegisteredCrmCustomer(candidates, {
      name: "이영희",
      phone: "01099998888",
    })?.id,
    2,
  );

  // exact name + matching 7-digit RRN (different/missing phone)
  assert.equal(
    matchRegisteredCrmCustomer(candidates, {
      name: "홍길동",
      phone: "010-0000-1111",
      rrn: "900101-1999999",
    })?.id,
    1,
  );

  // exact name + matching 6-digit birthDate + compatible gender
  assert.equal(
    matchRegisteredCrmCustomer(candidates, {
      name: "최생일",
      phone: "010-2222-3333",
      rrn: "950708-2345678",
    })?.id,
    5,
  );

  // exact name + matching 6-digit birthDate + conflicting gender -> NOT matched
  assert.equal(
    matchRegisteredCrmCustomer(candidates, {
      name: "최생일",
      phone: "010-2222-3333",
      rrn: "950708-1345678",
    }),
    null,
  );

  // exact phone + matching 7-digit RRN (even with different name)
  assert.equal(
    matchRegisteredCrmCustomer(candidates, {
      name: "개명전이름",
      phone: "010-3333-2222",
      rrn: "910203-1111111",
    })?.id,
    6,
  );

  // family member sharing same phone with different name & different RRN -> NOT matched
  assert.equal(
    matchRegisteredCrmCustomer(candidates, {
      name: "김아기",
      phone: "010-7777-6666",
      rrn: "200101-3123456",
    }),
    null,
  );

  // 동명이인 (same name, different phone & different RRN) -> NOT matched
  assert.equal(
    matchRegisteredCrmCustomer(candidates, {
      name: "홍길동",
      phone: "010-4444-5555",
      rrn: "800202-1234567",
    }),
    null,
  );

  // archived candidate -> ignored
  assert.equal(
    matchRegisteredCrmCustomer(candidates, {
      name: "박보관",
      phone: "010-5555-4444",
      rrn: "850101-1234567",
    }),
    null,
  );
});

test("findRegisteredCrmCustomerWithFetcher는 숫자 연락처로 조회·중복 제거하고 상태를 정확히 반환한다", async () => {
  const seenQueries = [];
  const resRegistered = await findRegisteredCrmCustomerWithFetcher(
    { name: "홍길동", phone: "010-1234-5678", rrn: "900101-1234567" },
    async (params) => {
      seenQueries.push(params);
      if (params.q === "01012345678") {
        return {
          items: [{ id: 10, name: "홍길동", phone: "01012345678", resident_number: "900101-1" }],
        };
      }
      return {
        items: [
          { id: 10, name: "홍길동", phone: "01012345678", resident_number: "900101-1" },
          { id: 11, name: "홍길동", phone: "01099990000", resident_number: "800101-1" },
        ],
      };
    },
  );
  assert.equal(resRegistered.status, "registered");
  assert.equal(resRegistered.customer?.id, 10);
  assert.deepEqual(
    seenQueries.map((p) => p.q),
    ["01012345678", "홍길동"],
  );

  const resNotFound = await findRegisteredCrmCustomerWithFetcher(
    { name: "신규고객", phone: "010-0000-0001", rrn: "990101-1234567" },
    async () => ({ items: [] }),
  );
  assert.deepEqual(resNotFound, { status: "not_found", customer: null });

  const resUnavailable = await findRegisteredCrmCustomerWithFetcher(
    { name: "홍길동", phone: "010-1234-5678" },
    async () => {
      const err = new Error("forbidden");
      err.response = { status: 403, data: { detail: "crm_unavailable" } };
      throw err;
    },
  );
  assert.deepEqual(resUnavailable, { status: "unavailable", customer: null });

  const resUnavailable503 = await findRegisteredCrmCustomerWithFetcher(
    { name: "홍길동", phone: "010-1234-5678" },
    async () => {
      const err = new Error("service unavailable");
      err.response = { status: 503, data: { detail: "crm_schema_required" } };
      throw err;
    },
  );
  assert.deepEqual(resUnavailable503, { status: "unavailable", customer: null });

  const resError = await findRegisteredCrmCustomerWithFetcher(
    { name: "홍길동", phone: "010-1234-5678" },
    async () => {
      const err = new Error("network");
      err.response = { status: 500 };
      throw err;
    },
  );
  assert.deepEqual(resError, { status: "error", customer: null });
});

test("buildInsurerCustomerDraft는 주민번호 앞 7자리만 보존하고 주소·직업을 채운다", () => {
  const draft = buildInsurerCustomerDraft(
    {
      customerForm: {
        name: " 김자동 ",
        phone: "01098765432",
        rrn: "880405-2345678",
        address_base: "서울시 송파구 올림픽로 300",
        address_detail: "101동 1202호",
      },
      occupation: "회사 사무직 종사자",
    },
    "2026-12-21",
  );

  assert.equal(draft.name, "김자동");
  assert.equal(draft.phone, "010-9876-5432");
  assert.equal(draft.resident_number, "880405-2");
  assert.equal(draft.resident_number.length, 8);
  assert.equal(draft.gender, "FEMALE");
  assert.equal(draft.birth_date, "1988-04-05");
  assert.equal(draft.birth_calendar, "SOLAR");
  assert.equal(draft.occupation, "회사 사무직 종사자");
  assert.equal(draft.location.address, "서울시 송파구 올림픽로 300");
  assert.equal(draft.address_detail, "101동 1202호");
  assert.equal(draft.alias, "");
  assert.equal(draft.received_raw, "2026-12-21");
});

test("shouldCheckInsurerCrmCustomer와 isLoadedInsurerCrmCustomerMatch는 직접 입력/변경/처리 이력을 판별한다", () => {
  const loaded = { id: 7, name: "홍길동" };

  assert.equal(
    isLoadedInsurerCrmCustomerMatch({ name: " 홍길동 " }, loaded),
    true,
  );
  assert.equal(
    shouldCheckInsurerCrmCustomer({
      customerForm: { name: "홍길동", phone: "010-1234-5678" },
      loadedCrmCustomer: loaded,
      handledCustomerKey: "",
    }),
    false,
  );

  // Overwriting loaded customer name with a different person triggers CRM check again
  assert.equal(
    isLoadedInsurerCrmCustomerMatch({ name: "이순신" }, loaded),
    false,
  );
  assert.equal(
    shouldCheckInsurerCrmCustomer({
      customerForm: { name: "이순신", phone: "010-1234-5678" },
      loadedCrmCustomer: loaded,
      handledCustomerKey: "",
    }),
    true,
  );

  // Skips when handledCustomerKey matches current name|phone
  assert.equal(
    shouldCheckInsurerCrmCustomer({
      customerForm: { name: "이순신", phone: "010-1234-5678" },
      loadedCrmCustomer: null,
      handledCustomerKey: claimCustomerKey("이순신", "01012345678"),
    }),
    false,
  );
});
