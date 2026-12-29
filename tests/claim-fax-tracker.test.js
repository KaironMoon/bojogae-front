import test from "node:test";
import assert from "node:assert/strict";
import {
  acknowledgedStorageKey,
  buildClaimFaxNotificationPayload,
  isActiveFaxStatus,
  isTerminalFaxStatus,
  loadKeySet,
  loadTrackedClaimFaxEntries,
  makeClaimFaxResultKey,
  normalizeClaimFaxRequest,
  normalizeFaxStatus,
  removeTrackedClaimFaxEntries,
  saveKeySet,
  upsertTrackedClaimFaxEntry,
} from "../src/services/claim-fax-tracker.js";

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
}

test("normalizeFaxStatus·상태 분류 헬퍼가 대소문자·공백을 안전하게 판별한다", () => {
  assert.equal(normalizeFaxStatus(" pending "), "PENDING");
  assert.equal(isActiveFaxStatus("pending"), true);
  assert.equal(isActiveFaxStatus("SENDING"), true);
  assert.equal(isActiveFaxStatus("SUCCESS"), false);
  assert.equal(isTerminalFaxStatus("SUCCESS"), true);
  assert.equal(isTerminalFaxStatus("FAILED"), true);
  assert.equal(isTerminalFaxStatus("UNKNOWN"), true);
  assert.equal(isTerminalFaxStatus("PENDING"), false);
});

test("normalizeClaimFaxRequest는 빈 객체나 id 누락 응답에서 null을 반환한다", () => {
  assert.equal(normalizeClaimFaxRequest(null), null);
  assert.equal(normalizeClaimFaxRequest({}), null);
  assert.equal(normalizeClaimFaxRequest({ id: 99, deliveries: [], fax_history: [] }), null);
  assert.equal(
    normalizeClaimFaxRequest({
      id: 55,
      save_mode: "FILE",
      deliveries: [{ id: 1, insurer_id: "35", insurer_name: "테스트보험", status: "STORED" }],
      fax_history: [],
    }),
    null
  );
});

test("normalizeClaimFaxRequest는 deliveries와 fax_history를 병합해 진행·완료·실패·환불 정보를 정규화한다", () => {
  const raw = {
    id: 101,
    insured_name: "홍길동",
    accident_date: "2026-12-01",
    created_at: "2026-12-09T01:00:00Z",
    save_mode: "FAX",
    deliveries: [
      { id: 10, insurer_id: "1", insurer_name: "삼성화재", pages: 5, status: "PENDING" },
      { id: 11, insurer_id: "2", insurer_name: "현대해상", pages: 7, status: "FAILED" },
      { id: 12, insurer_id: "3", insurer_name: "메리츠화재", pages: 4, status: "STORED" },
    ],
    fax_history: [
      {
        id: 201,
        delivery_id: 10,
        insurer_id: "1",
        insurer_name: "삼성화재",
        fax_number: "02-1111-2222",
        status: "SUCCESS",
        point_cost: 10,
      },
      {
        id: 202,
        delivery_id: 11,
        insurer_id: "2",
        insurer_name: "현대해상",
        fax_number: "02-3333-4444",
        status: "FAILED",
        failure_reason: "수신자 통화중(응답 없음)",
        point_cost: 10,
        refunded_points: 10,
      },
    ],
  };

  const normalized = normalizeClaimFaxRequest(raw);
  assert.ok(normalized);
  assert.equal(normalized.id, "101");
  assert.equal(normalized.insuredName, "홍길동");
  assert.equal(normalized.items.length, 2);
  assert.equal(normalized.pendingCount, 0);
  assert.equal(normalized.successCount, 1);
  assert.equal(normalized.failedCount, 1);
  assert.equal(normalized.isActive, false);
  assert.equal(normalized.isFinished, true);
  assert.equal(normalized.overallOutcome, "PARTIAL_FAILED");
  assert.equal(normalized.items[0].status, "SUCCESS");
  assert.equal(normalized.items[1].failureReason, "수신자 통화중(응답 없음)");
  assert.equal(normalized.items[1].refundedPoints, 10);
});

test("normalizeClaimFaxRequest는 deliveries가 비어있는 최소 응답에도 fallback 메타로 복원한다", () => {
  const normalized = normalizeClaimFaxRequest(
    {
      id: 99,
      save_mode: "FAX",
      deliveries: [],
      fax_history: [{ status: "PENDING" }],
    },
    {
      insuredName: "시험고객",
      accidentDate: "2026-01-01",
      insurers: [{ id: "35", name: "카디프(BNP)생명", fax_numbers: ["021234567"] }],
      faxNumbers: { 35: "02-999-8888" },
    }
  );

  assert.ok(normalized);
  assert.equal(normalized.insuredName, "시험고객");
  assert.equal(normalized.isActive, true);
  assert.equal(normalized.isFinished, false);
  assert.equal(normalized.overallOutcome, "PENDING");
  assert.equal(normalized.items[0].insurerName, "카디프(BNP)생명");
  assert.equal(normalized.items[0].faxNumber, "02-999-8888");
});

test("makeClaimFaxResultKey는 상태 변화를 결정적으로 반영한다", () => {
  const base = normalizeClaimFaxRequest({
    id: 77,
    insured_name: "김철수",
    deliveries: [{ id: 1, insurer_id: "10", insurer_name: "KB손보", status: "PENDING" }],
  });
  const done = normalizeClaimFaxRequest({
    id: 77,
    insured_name: "김철수",
    deliveries: [{ id: 1, insurer_id: "10", insurer_name: "KB손보", status: "SUCCESS" }],
  });

  assert.equal(makeClaimFaxResultKey(base), "77:1=PENDING");
  assert.equal(makeClaimFaxResultKey(done), "77:1=SUCCESS");
  assert.notEqual(makeClaimFaxResultKey(base), makeClaimFaxResultKey(done));
});

test("buildClaimFaxNotificationPayload는 성공·실패·부분실패·미상 알림 문구를 생성한다", () => {
  const successReq = normalizeClaimFaxRequest({
    id: 1,
    insured_name: "홍길동",
    deliveries: [
      { id: 1, insurer_name: "삼성화재", status: "SUCCESS" },
      { id: 2, insurer_name: "현대해상", status: "SUCCESS" },
    ],
  });
  const successNotice = buildClaimFaxNotificationPayload(successReq);
  assert.equal(successNotice.title, "보험금 청구 팩스 발송 완료");
  assert.equal(successNotice.severity, "success");
  assert.equal(successNotice.requireInteraction, false);
  assert.match(successNotice.body, /삼성화재 외 1곳/);

  const failedReq = normalizeClaimFaxRequest({
    id: 2,
    insured_name: "홍길동",
    deliveries: [{ id: 1, insurer_name: "KB손해보험", status: "FAILED" }],
    fax_history: [{ delivery_id: 1, status: "FAILED", failure_reason: "결번 또는 수신 불가" }],
  });
  const failedNotice = buildClaimFaxNotificationPayload(failedReq);
  assert.equal(failedNotice.title, "보험금 청구 팩스 발송 실패");
  assert.equal(failedNotice.severity, "error");
  assert.equal(failedNotice.requireInteraction, true);
  assert.match(failedNotice.body, /결번 또는 수신 불가/);

  const partialReq = normalizeClaimFaxRequest({
    id: 3,
    insured_name: "홍길동",
    deliveries: [
      { id: 1, insurer_name: "삼성화재", status: "SUCCESS" },
      { id: 2, insurer_name: "DB손해보험", status: "FAILED" },
      { id: 3, insurer_name: "한화손해보험", status: "UNKNOWN" },
    ],
  });
  const partialNotice = buildClaimFaxNotificationPayload(partialReq);
  assert.equal(partialNotice.title, "보험금 청구 팩스 일부 실패");
  assert.equal(partialNotice.severity, "warning");
  assert.match(partialNotice.body, /성공 1곳, 실패 1곳, 확인 필요 1곳/);

  const unknownReq = normalizeClaimFaxRequest({
    id: 4,
    insured_name: "홍길동",
    deliveries: [{ id: 1, insurer_name: "흥국화재", status: "UNKNOWN" }],
  });
  const unknownNotice = buildClaimFaxNotificationPayload(unknownReq);
  assert.equal(unknownNotice.title, "보험금 청구 팩스 결과 확인 필요");
  assert.equal(unknownNotice.severity, "warning");
});

test("localStorage 추적·확인 키 저장소는 만료 정리, 삭제, 상한 제한을 수행한다", () => {
  const storage = createMemoryStorage();
  const now = 1_700_000_000_000;

  const active = normalizeClaimFaxRequest({
    id: 10,
    insured_name: "이영희",
    deliveries: [{ id: 1, insurer_name: "삼성생명", status: "PENDING" }],
  });
  const stale = normalizeClaimFaxRequest({
    id: 11,
    insured_name: "오래된건",
    deliveries: [{ id: 2, insurer_name: "교보생명", status: "PENDING" }],
  });

  upsertTrackedClaimFaxEntry(7, stale, storage, now - 25 * 60 * 60 * 1000);
  upsertTrackedClaimFaxEntry(7, active, storage, now);

  const loaded = loadTrackedClaimFaxEntries(7, storage, now);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].id, "10");

  removeTrackedClaimFaxEntries(7, ["10"], storage);
  assert.equal(loadTrackedClaimFaxEntries(7, storage, now).length, 0);

  const ackKey = acknowledgedStorageKey(7);
  saveKeySet(ackKey, new Set(["1:1=SUCCESS", "2:2=FAILED", "3:3=SUCCESS"]), storage, 2);
  const acked = loadKeySet(ackKey, storage);
  assert.deepEqual(Array.from(acked), ["2:2=FAILED", "3:3=SUCCESS"]);
});

test("normalizeClaimFaxRequest는 같은 보험사 재전송 이력 중 최신(id DESC/ASC) 시도를 선택한다", () => {
  const desc = normalizeClaimFaxRequest({
    id: 301,
    insured_name: "김고객",
    deliveries: [{ id: 10, insurer_id: "1", insurer_name: "삼성화재", pages: 3, status: "PENDING" }],
    fax_history: [
      { id: 202, delivery_id: 10, insurer_id: "1", status: "PENDING", fax_number: "05051234567" },
      { id: 201, delivery_id: 10, insurer_id: "1", status: "FAILED", failure_reason: "DIAL_FAILED" },
    ],
  });
  assert.equal(desc.items[0].attemptId, 202);
  assert.equal(desc.items[0].status, "PENDING");
  assert.equal(desc.isActive, true);

  const asc = normalizeClaimFaxRequest({
    id: 302,
    insured_name: "김고객",
    deliveries: [{ id: 10, insurer_id: "1", insurer_name: "삼성화재", pages: 3, status: "SUCCESS" }],
    fax_history: [
      { id: 201, delivery_id: 10, insurer_id: "1", status: "FAILED", failure_reason: "DIAL_FAILED" },
      { id: 202, delivery_id: 10, insurer_id: "1", status: "SUCCESS", fax_number: "05051234567" },
    ],
  });
  assert.equal(asc.items[0].attemptId, 202);
  assert.equal(asc.items[0].status, "SUCCESS");
  assert.equal(asc.overallOutcome, "SUCCESS");
});
