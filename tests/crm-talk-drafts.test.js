import test from "node:test";
import assert from "node:assert/strict";

import {
  applyTemplateWithCustomer,
  buildContractBatchTalkDraft,
  buildContractTalkDraft,
  buildCustomerTalkDraft,
  buildSmsHref,
  buildTaskEventTalkDraft,
  buildTaskTalkDraft,
  composeFinalTalkText,
  extractContractRecipients,
} from "../src/pages/crm/crm-talk-drafts.js";

test("buildContractTalkDraft generates coverage and insurance_age drafts", () => {
  const contract = {
    insurer: "삼성화재",
    product: "건강보험",
    parties: [
      { role: "HOLDER", name: "홍길동", customer_id: 1, phone: "010-1111-2222" },
      { role: "INSURED", name: "김영희", customer_id: 2, phone: "010-3333-4444" },
    ],
    reminders: [
      { kind: "waiver", date: "2026-12-20" },
      { kind: "reduction", date: "2027-06-01" },
      { kind: "insurance_age", date: "2026-12-28" },
    ],
  };

  const coverage = buildContractTalkDraft({ contract, mode: "coverage" });
  assert.match(coverage.text, /김영희 고객님/);
  assert.match(coverage.text, /삼성화재 건강보험/);
  assert.match(coverage.text, /2026-12-20/);
  assert.match(coverage.text, /2027-06-01/);
  assert.equal(coverage.presets.length, 4);

  const age = buildContractTalkDraft({ contract, mode: "insurance_age" });
  assert.match(age.text, /상령일\(2026-12-28\)/);

  const noDates = buildContractTalkDraft({
    contract: { insurer: "한화생명", product: "암보험", parties: [] },
    mode: "coverage",
  });
  assert.match(noDates.text, /\[\[\[이름\]\]\] 고객님/);
  assert.match(noDates.text, /한화생명 암보험/);
});

test("buildContractBatchTalkDraft distinguishes single vs multi-contract drafts", () => {
  const single = buildContractBatchTalkDraft({
    contracts: [
      {
        insurer: "DB손해보험",
        product: "참좋은운전자",
        parties: [{ role: "INSURED", name: "이민수", customer_id: 10 }],
        reminders: [{ kind: "insurance_age", date: "2026-12-15" }],
      },
    ],
    reminder: "insurance_age",
  });
  assert.match(single.text, /이민수 고객님/);
  assert.match(single.text, /2026-12-15/);

  const multi = buildContractBatchTalkDraft({
    contracts: [
      { id: 1, insurer: "A", product: "P1", parties: [] },
      { id: 2, insurer: "B", product: "P2", parties: [] },
    ],
    reminder: "waiver",
  });
  assert.match(multi.text, /\[\[\[이름\]\]\] 고객님/);
  assert.match(multi.text, /90일 면책기간/);
  assert.equal(multi.presets.length, 5);
});

test("buildTaskEventTalkDraft formats BIRTHDAY, SANGNYEONG, EXEMPTION, REDUCTION", () => {
  const bday = buildTaskEventTalkDraft({
    category: "BIRTHDAY",
    customer_name: "박지민",
    date: "2026-12-04",
    days: 0,
  });
  assert.match(bday.text, /박지민 고객님/);
  assert.match(bday.text, /오늘 생일/);

  const age = buildTaskEventTalkDraft({
    category: "SANGNYEONG",
    customer_name: "박지민",
    date: "2026-12-10",
    days: 6,
  });
  assert.match(age.text, /2026-12-10/);
  assert.match(age.text, /상령일/);

  const exemption = buildTaskEventTalkDraft({
    category: "EXEMPTION",
    customer_name: "박지민",
    date: "2026-12-12",
    days: 8,
    title: "암 면책 종료",
  });
  assert.match(exemption.text, /\[암 면책 종료\]/);

  const reduction = buildTaskEventTalkDraft({
    category: "REDUCTION",
    customer_name: "박지민",
    date: "2026-12-20",
    days: 16,
    title: "감액기간 종료",
  });
  assert.match(reduction.text, /감액기간/);
});

test("buildTaskTalkDraft formats VISIT, CALL, DOCUMENT, REVIEW", () => {
  const visit = buildTaskTalkDraft({
    kind: "VISIT",
    customer_name: "최수진",
    title: "증권 전달 미팅",
    due_date: "2026-12-05",
    time: "14:30",
    location: { address: "서울 강남구 테헤란로 100" },
  });
  assert.match(visit.text, /최수진 고객님/);
  assert.match(visit.text, /2026-12-05 14:30/);
  assert.match(visit.text, /서울 강남구 테헤란로 100/);

  const call = buildTaskTalkDraft({ kind: "CALL", customer_name: "최수진", title: "리모델링 통화" });
  assert.match(call.text, /통화 가능 시간대/);

  const doc = buildTaskTalkDraft({ kind: "DOCUMENT", customer_name: "최수진", title: "보장분석 리포트" });
  assert.match(doc.text, /보장분석 리포트/);

  const review = buildTaskTalkDraft({ kind: "REVIEW", customer_name: "최수진", title: "상령일 점검" });
  assert.match(review.text, /상령일 점검/);
});

test("buildCustomerTalkDraft handles single and multiple customers", () => {
  const single = buildCustomerTalkDraft({ customers: [{ id: 1, name: "강서연" }] });
  assert.match(single.text, /강서연 고객님/);
  assert.equal(single.presets.length, 4);

  const multi = buildCustomerTalkDraft({
    customers: [{ id: 1, name: "강서연" }, { id: 2, name: "이도현" }],
  });
  assert.match(multi.text, /\[\[\[이름\]\]\] 고객님/);
  assert.match(multi.title, /선택 고객 2명/);
});

test("applyTemplateWithCustomer substitutes [[[이름]]] only for single recipient", () => {
  assert.equal(
    applyTemplateWithCustomer("[[[이름]]] 고객님 안녕하세요", {
      customerName: "정우성",
      multiRecipient: false,
    }),
    "정우성 고객님 안녕하세요",
  );
  assert.equal(
    applyTemplateWithCustomer("[[[이름]]] 고객님 안녕하세요", {
      customerName: "정우성",
      multiRecipient: true,
    }),
    "[[[이름]]] 고객님 안녕하세요",
  );
});

test("buildSmsHref normalizes phone numbers and URL-encodes body", () => {
  assert.equal(buildSmsHref("", "안녕"), "");
  assert.equal(buildSmsHref("미등록", "안녕"), "");
  assert.equal(
    buildSmsHref("010-1234-5678", "안녕하세요 고객님"),
    "sms:01012345678?body=%EC%95%88%EB%85%95%ED%95%98%EC%84%B8%EC%9A%94%20%EA%B3%A0%EA%B0%9D%EB%8B%98",
  );
  assert.equal(buildSmsHref("+82 10-1234-5678", ""), "sms:+821012345678");
});

test("extractContractRecipients prefers INSURED and deduplicates", () => {
  const recipients = extractContractRecipients([
    {
      parties: [
        { role: "HOLDER", customer_id: 1, name: "계약자", phone: "010-0000-0001" },
        { role: "INSURED", customer_id: 2, name: "피보험자", phone: "010-0000-0002" },
      ],
    },
    {
      parties: [
        { role: "INSURED", customer_id: 2, name: "피보험자", phone: "010-0000-0002" },
      ],
    },
  ]);

  assert.equal(recipients.length, 2);
  assert.equal(recipients[0].name, "피보험자");
  assert.equal(recipients[1].name, "계약자");
});

test("composeFinalTalkText joins body and optional signature cleanly", () => {
  assert.equal(composeFinalTalkText("본문입니다.   \n", ""), "본문입니다.");
  assert.equal(
    composeFinalTalkText("본문입니다.\n", "  홍길동 팀장  "),
    "본문입니다.\n\n홍길동 팀장",
  );
});
