import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  filterPreviewRows,
  formatContractImportResult,
  hasRequiredContractMapping,
  isRowSelectable,
} from "../src/pages/crm/crm-contract-import-utils.js";

describe("crm-contract-import-utils", () => {
  it("checks required mapping columns", () => {
    assert.equal(
      hasRequiredContractMapping({
        보험사: "insurer",
        상품명: "product",
        계약자명: "holder_name",
      }),
      true,
    );
    assert.equal(
      hasRequiredContractMapping({
        보험사: "insurer",
        상품명: "product",
        피보험자명: "insured_name",
      }),
      true,
    );
    assert.equal(
      hasRequiredContractMapping({
        보험사: "insurer",
        상품명: "product",
        계약자명: "__ignore__",
      }),
      false,
    );
    assert.equal(
      hasRequiredContractMapping({
        보험사: "insurer",
        계약자명: "holder_name",
      }),
      false,
    );
    assert.equal(
      hasRequiredContractMapping({}, { transform_source: "def transform(rows): return {}" }),
      true,
    );
  });

  it("determines row selectability for READY and AMBIGUOUS resolution", () => {
    const readyRow = { index: 0, status: "READY", holder: { status: "MATCHED", customer: { id: 1 } } };
    const dupRow = { index: 1, status: "DUPLICATE" };
    const unmatchedRow = { index: 2, status: "UNMATCHED" };
    const invalidRow = { index: 3, status: "INVALID" };
    const ambiguousSameRow = {
      index: 4,
      status: "AMBIGUOUS",
      same_as_holder: true,
      holder: { status: "AMBIGUOUS", candidates: [{ id: 10 }, { id: 11 }] },
      insured: { status: "AMBIGUOUS", candidates: [{ id: 10 }, { id: 11 }] },
    };
    const ambiguousSplitRow = {
      index: 5,
      status: "AMBIGUOUS",
      same_as_holder: false,
      holder: { status: "AMBIGUOUS", candidates: [{ id: 20 }, { id: 21 }] },
      insured: { status: "AMBIGUOUS", candidates: [{ id: 30 }, { id: 31 }] },
    };

    assert.equal(isRowSelectable(readyRow), true);
    assert.equal(isRowSelectable(dupRow), false);
    assert.equal(isRowSelectable(unmatchedRow), false);
    assert.equal(isRowSelectable(invalidRow), false);
    assert.equal(isRowSelectable(ambiguousSameRow, {}), false);
    assert.equal(isRowSelectable(ambiguousSameRow, { 4: { holder_customer_id: 11 } }), true);
    assert.equal(isRowSelectable(ambiguousSplitRow, { 5: { holder_customer_id: 20 } }), false);
    assert.equal(
      isRowSelectable(ambiguousSplitRow, { 5: { holder_customer_id: 20, insured_customer_id: 31 } }),
      true,
    );
  });

  it("filters preview rows by status tab and search query", () => {
    const rows = [
      {
        index: 0,
        status: "READY",
        contract: { insurer: "현대해상", product: "생활보장", policy_number: "L001" },
        holder: { raw_name: "김현수", raw_phone: "010****1801", customer: { name: "김현수", phone: "01012341801" } },
        insured: { raw_name: "김현수", raw_phone: "010****1801", customer: { name: "김현수", phone: "01012341801" } },
      },
      {
        index: 1,
        status: "DUPLICATE",
        contract: { insurer: "DB손보", product: "고당지", policy_number: "D002" },
        holder: { raw_name: "임재영", raw_phone: "010****2229" },
        insured: { raw_name: "이문경", raw_phone: "010****2239" },
      },
    ];
    assert.equal(filterPreviewRows(rows, { tab: "READY", query: "" }).length, 1);
    assert.equal(filterPreviewRows(rows, { tab: "ALL", query: "1801" }).length, 1);
    assert.equal(filterPreviewRows(rows, { tab: "ALL", query: "이문경" }).length, 1);
    assert.equal(filterPreviewRows(rows, { tab: "READY", query: "이문경" }).length, 0);
  });

  it("formats commit summary banner", () => {
    assert.equal(
      formatContractImportResult({ count: 84, skipped_duplicates: 0 }),
      "엑셀에서 계약 84건을 내 계약에 등록했습니다.",
    );
    assert.equal(
      formatContractImportResult({ count: 84, skipped_duplicates: 5 }),
      "엑셀에서 계약 84건을 내 계약에 등록했습니다. · 중복 제외 5건",
    );
  });
});
