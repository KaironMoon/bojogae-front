import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_CONTRACT_SORT,
  CONTRACT_SORTS,
  nextContractSort,
  contractSortState,
} from "../src/pages/crm/contract-sort-options.js";

describe("Contract sort helpers", () => {
  it("uses establishment_desc as the default sort key", () => {
    assert.equal(DEFAULT_CONTRACT_SORT, "establishment_desc");
    assert.ok(DEFAULT_CONTRACT_SORT in CONTRACT_SORTS);
  });

  it("toggles sort keys bidirectionally using only supported values", () => {
    const allowed = new Set(Object.keys(CONTRACT_SORTS));
    const transitions = [
      ["establishment_desc", "establishment", "establishment_asc"],
      ["establishment_asc", "establishment", "establishment_desc"],
      ["premium_desc", "establishment", "establishment_desc"],
      ["establishment_desc", "premium", "premium_desc"],
      ["premium_desc", "premium", "premium_asc"],
      ["premium_asc", "premium", "premium_desc"],
      ["establishment_desc", "insurer", "insurer_asc"],
      ["insurer_asc", "insurer", "insurer_desc"],
      ["insurer_desc", "insurer", "insurer_asc"],
      ["establishment_desc", "product", "product_asc"],
      ["product_asc", "product", "product_desc"],
      ["product_desc", "product", "product_asc"],
      ["establishment_desc", "insured", "insured_asc"],
      ["insured_asc", "insured", "insured_desc"],
      ["insured_desc", "insured", "insured_asc"],
      ["establishment_desc", "created", "created_desc"],
      ["created_desc", "created", "created_asc"],
      ["created_asc", "created", "created_desc"],
      ["establishment_desc", "updated", "updated_desc"],
      ["updated_desc", "updated", "updated_asc"],
      ["updated_asc", "updated", "updated_desc"],
      ["premium_asc", "unknown", "establishment_desc"],
    ];
    for (const [current, field, expected] of transitions) {
      const next = nextContractSort(current, field);
      assert.equal(next, expected);
      assert.ok(allowed.has(next));
    }
  });

  it("reports active, direction, and bidirectional state per field", () => {
    assert.deepEqual(contractSortState("establishment_desc", "establishment"), {
      active: true,
      direction: "desc",
      bidirectional: true,
    });
    assert.deepEqual(contractSortState("establishment_asc", "establishment"), {
      active: true,
      direction: "asc",
      bidirectional: true,
    });
    assert.deepEqual(contractSortState("premium_desc", "establishment"), {
      active: false,
      direction: null,
      bidirectional: true,
    });
    assert.deepEqual(contractSortState("insurer_asc", "insurer"), {
      active: true,
      direction: "asc",
      bidirectional: true,
    });
    assert.deepEqual(contractSortState("insured_desc", "insured"), {
      active: true,
      direction: "desc",
      bidirectional: true,
    });
    assert.deepEqual(contractSortState("establishment_desc", "unknown"), {
      active: false,
      direction: null,
      bidirectional: false,
    });
  });
});
