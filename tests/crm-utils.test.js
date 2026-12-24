import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  naverLinks,
  hasLocation,
  localDateTime,
  canShowPlanHgaGiftTalkRowAction,
  canShowPlanHgaGiftRegisterRowAction,
} from "../src/pages/crm/crm-utils.js";
import {
  CUSTOMER_SORTS,
  nextCustomerSort,
  customerSortState,
  filterDuplicateAliasGroups,
  suggestDistinctAliases,
} from "../src/pages/crm/customer-group-options.js";
const location = { lat: 37.5, lng: 127, address: "테스트 주소" };
describe("CRM navigation", () => {
  it("rejects missing, nonfinite and out-of-service coordinates", () => {
    for (const c of [
      null,
      {},
      { lat: null, lng: 127 },
      { lat: NaN, lng: 127 },
      { lat: 90, lng: 0 },
    ]) {
      assert.ok(!hasLocation(c));
      assert.throws(() => naverLinks(c));
    }
  });
  it("passes destination and explicit origin for every supported mode", () => {
    for (const mode of ["car", "walk", "public"]) {
      const links = naverLinks(location, mode, { lat: 37.6, lng: 127.1 });
      const url = new URL(links.app);
      assert.equal(url.hostname, "route");
      assert.equal(url.pathname, `/${mode}`);
      assert.equal(url.searchParams.get("dlat"), "37.5");
      assert.equal(url.searchParams.get("slat"), "37.6");
      assert.equal(url.searchParams.get("appname"), "https://bojogae.net");
      assert.ok(links.android.startsWith("intent://route/"));
    }
  });
  it("does not send customer identity or contact information", () => {
    const links = naverLinks({
      ...location,
      name: "비공개 고객",
      phone: "01000000000",
    });
    assert.ok(!decodeURIComponent(links.app).includes("비공개 고객"));
    assert.ok(!links.app.includes("01000000000"));
    assert.ok(!new URL(links.app).searchParams.has("slat"));
  });
  it("uses Korean local time regardless of host timezone", () => {
    assert.equal(localDateTime("2026-10-23T16:00:00Z"), "2026-10-24T01:00");
  });
});


describe("NAVER SDK loading", () => {
  it("waits for script evaluation before reading the SDK namespace", async () => {
    let script;
    const oldWindow = globalThis.window;
    const oldDocument = globalThis.document;
    globalThis.window = {};
    globalThis.document = {
      createElement: () => ({ remove() {} }),
      head: { append(value) { script = value; } },
    };
    try {
      const { loadNaver } = await import("../src/pages/crm/crm-utils.js?loader-success");
      const first = loadNaver("test-key");
      assert.equal(loadNaver("test-key"), first);
      assert.ok(!script.src.includes("callback="));
      assert.equal(window.naver, undefined);
      const maps = { Map: class {} };
      window.naver = { maps };
      script.onload();
      assert.equal(await first, maps);
    } finally {
      globalThis.window = oldWindow;
      globalThis.document = oldDocument;
    }
  });
  it("rejects missing SDK and auth failures instead of leaving a pending loader", async () => {
    const oldWindow = globalThis.window;
    const oldDocument = globalThis.document;
    try {
      for (const kind of ["missing", "auth", "network"]) {
        let script;
        globalThis.window = {};
        globalThis.document = { createElement: () => ({ remove() {} }), head: { append(value) { script = value; } } };
        const { loadNaver } = await import(`../src/pages/crm/crm-utils.js?loader-${kind}`);
        const loading = loadNaver("test-key");
        if (kind === "auth") window.navermap_authFailure();
        else if (kind === "network") script.onerror();
        else script.onload();
        await assert.rejects(loading, /Web 서비스 URL/);
        assert.equal(loadNaver("test-key"), loading);
      }
    } finally {
      globalThis.window = oldWindow;
      globalThis.document = oldDocument;
    }
  });
});

describe("Customer sort helpers", () => {
  it("toggles sort keys using only backend-supported values", () => {
    const allowed = new Set(Object.keys(CUSTOMER_SORTS));
    const transitions = [
      ["updated_desc", "updated", "updated_asc"],
      ["updated_asc", "updated", "updated_desc"],
      ["name_asc", "updated", "updated_desc"],
      ["updated_desc", "created", "created_desc"],
      ["created_desc", "created", "created_asc"],
      ["created_asc", "created", "created_desc"],
      ["updated_desc", "name", "name_asc"],
      ["name_asc", "name", "name_desc"],
      ["name_desc", "name", "name_asc"],
      ["updated_desc", "rrn", "rrn_asc"],
      ["rrn_asc", "rrn", "rrn_desc"],
      ["rrn_desc", "rrn", "rrn_asc"],
      ["updated_desc", "unknown", "updated_desc"],
    ];
    for (const [current, field, expected] of transitions) {
      const next = nextCustomerSort(current, field);
      assert.equal(next, expected);
      assert.ok(allowed.has(next));
    }
  });

  it("reports active, direction, and bidirectional state per field", () => {
    assert.deepEqual(customerSortState("updated_desc", "updated"), {
      active: true,
      direction: "desc",
      bidirectional: true,
    });
    assert.deepEqual(customerSortState("updated_asc", "updated"), {
      active: true,
      direction: "asc",
      bidirectional: true,
    });
    assert.deepEqual(customerSortState("created_desc", "updated"), {
      active: false,
      direction: null,
      bidirectional: true,
    });
    assert.deepEqual(customerSortState("created_asc", "created"), {
      active: true,
      direction: "asc",
      bidirectional: true,
    });
    assert.deepEqual(customerSortState("name_asc", "name"), {
      active: true,
      direction: "asc",
      bidirectional: true,
    });
    assert.deepEqual(customerSortState("name_desc", "name"), {
      active: true,
      direction: "desc",
      bidirectional: true,
    });
    assert.deepEqual(customerSortState("updated_desc", "name"), {
      active: false,
      direction: null,
      bidirectional: true,
    });
    assert.deepEqual(customerSortState("rrn_asc", "rrn"), {
      active: true,
      direction: "asc",
      bidirectional: true,
    });
    assert.deepEqual(customerSortState("rrn_desc", "rrn"), {
      active: true,
      direction: "desc",
      bidirectional: true,
    });
  });
});

describe("Duplicate alias cleanup helpers", () => {
  it("filters duplicate alias groups by alias or customer attributes", () => {
    const groups = [
      {
        alias: "홍길동",
        count: 2,
        customers: [
          { id: 1, name: "홍길동", phone: "01011112222", memo: "VIP", location: { address: "서울 강남구" } },
          { id: 2, name: "홍길동2", phone: "01033334444", memo: "", location: { address: "부산 해운대구" } },
        ],
      },
      {
        alias: "김철수",
        count: 2,
        customers: [
          { id: 3, name: "김철수", phone: "01055556666", memo: "기존고객", location: { address: "대구 수성구" } },
          { id: 4, name: "김철수B", phone: "01077778888", memo: "", location: { address: "" } },
        ],
      },
    ];
    assert.equal(filterDuplicateAliasGroups(groups, "").length, 2);
    assert.deepEqual(filterDuplicateAliasGroups(groups, "홍길동").map((g) => g.alias), ["홍길동"]);
    assert.deepEqual(filterDuplicateAliasGroups(groups, "해운대구").map((g) => g.alias), ["홍길동"]);
    assert.deepEqual(filterDuplicateAliasGroups(groups, "5555").map((g) => g.alias), ["김철수"]);
    assert.deepEqual(filterDuplicateAliasGroups(groups, "없는검색어"), []);
  });

  it("suggests distinct aliases within 20 chars without collisions", () => {
    const longAlias = "가나다라마바사아자차카타파하가나다라마바"; // 20 chars
    const suggestions = suggestDistinctAliases(
      longAlias,
      [{ id: 10 }, { id: 20 }, { id: 30 }],
      ["가나다라마바사아자차카타파하가나다라마2"],
    );
    assert.equal(suggestions[10], longAlias);
    assert.equal(suggestions[20], "가나다라마바사아자차카타파하가나다라마3");
    assert.equal(suggestions[30], "가나다라마바사아자차카타파하가나다라마4");
    assert.ok(Object.values(suggestions).every((value) => value.length <= 20));
    assert.equal(new Set(Object.values(suggestions)).size, 3);
  });
});

describe("PlanH gift talk row visibility", () => {
  it("shows only for non-permission PlanH customers", () => {
    assert.equal(
      canShowPlanHgaGiftTalkRowAction({
        id: 1,
        tags: ["PlanHGA", "현대해상"],
        source: "라이브_현대해상_퍼펙트",
        planhga_linked: true,
      }),
      true,
    );
    assert.equal(
      canShowPlanHgaGiftTalkRowAction({
        id: 2,
        tags: [],
        source: "이브_흥국생명_오튼튼",
        planhga_linked: true,
      }),
      true,
    );
    assert.equal(
      canShowPlanHgaGiftTalkRowAction({
        id: 3,
        tags: ["PlanHGA", "현대해상"],
        source: "라이브_현대해상_퍼펙트",
        planhga_linked: true,
        memo: "[퍼미션 상담원 메모] 방송 문의",
      }),
      true,
    );

    assert.equal(
      canShowPlanHgaGiftTalkRowAction({
        id: 4,
        tags: ["PlanHGA", "퍼미션"],
        source: "퍼미션DB(일반)",
        planhga_linked: true,
      }),
      false,
    );
    assert.equal(
      canShowPlanHgaGiftTalkRowAction({
        id: 5,
        tags: ["PlanHGA"],
        source: "퍼미션DB(기계약)",
        planhga_linked: true,
      }),
      false,
    );
    assert.equal(
      canShowPlanHgaGiftTalkRowAction({
        id: 6,
        tags: [],
        source: "",
        planhga_linked: true,
        planhga_campaign_nm: "20261217_해피콜동의",
      }),
      false,
    );
    assert.equal(
      canShowPlanHgaGiftTalkRowAction({
        id: 7,
        tags: ["PlanHGA"],
        alias: "홍길동 퍼미션 80 서울",
        customer_category: "신규분배",
        planhga_linked: true,
      }),
      false,
    );
    assert.equal(
      canShowPlanHgaGiftTalkRowAction({
        id: 8,
        tags: ["PlanHGA"],
        customer_category: "퍼미션",
        planhga_linked: true,
      }),
      false,
    );
    assert.equal(
      canShowPlanHgaGiftTalkRowAction({
        id: 9,
        tags: ["사은품TF", "20260323_라이브방송(삼성화재)"],
        source: "20260323_라이브방송(삼성화재)",
        planhga_linked: false,
      }),
      false,
    );
    assert.equal(
      canShowPlanHgaGiftTalkRowAction({
        id: 10,
        archived: true,
        tags: ["PlanHGA", "현대해상"],
        source: "라이브_현대해상_퍼펙트",
        planhga_linked: true,
      }),
      false,
    );
  });

  it("matches gift register visibility with gift talk visibility", () => {
    const samples = [
      { id: 1, tags: ["PlanHGA", "현대해상"], source: "라이브_현대해상_퍼펙트", planhga_linked: true },
      { id: 2, tags: ["PlanHGA", "퍼미션"], source: "퍼미션DB(일반)", planhga_linked: true },
      { id: 3, tags: [], source: "", planhga_linked: true, planhga_campaign_nm: "20261217_해피콜동의" },
      { id: 4, tags: ["사은품TF"], source: "20260323_라이브방송(삼성화재)", planhga_linked: false },
      { id: 5, archived: true, tags: ["PlanHGA"], source: "라이브_현대해상", planhga_linked: true },
    ];
    for (const s of samples) {
      assert.equal(canShowPlanHgaGiftRegisterRowAction(s), canShowPlanHgaGiftTalkRowAction(s));
    }
  });
});
