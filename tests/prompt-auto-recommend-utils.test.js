import assert from "node:assert/strict";
import test from "node:test";
import {
  areAutoRecommendFilesDirty,
  buildHydratedPromptState,
  formatRecommendCost,
  formatRecommendationTier,
  resolveInitialCreationMode,
  resolveRecommendedCustomerSelection,
} from "../src/services/prompt-auto-recommend-utils.js";

test("resolveInitialCreationMode honors query params and stored mode", () => {
  assert.equal(resolveInitialCreationMode(new URLSearchParams("promptId=5"), "auto"), "manual");
  assert.equal(resolveInitialCreationMode(new URLSearchParams("promptQuery=암"), "auto"), "manual");
  assert.equal(resolveInitialCreationMode(new URLSearchParams("tab=favorites"), "auto"), "manual");
  assert.equal(resolveInitialCreationMode(new URLSearchParams(""), "manual"), "manual");
  assert.equal(resolveInitialCreationMode(new URLSearchParams(""), "auto"), "auto");
  assert.equal(resolveInitialCreationMode(new URLSearchParams(""), null), "auto");
});

test("buildHydratedPromptState maps custom input_schema slots and respects max_files", () => {
  const f1 = { name: "old_coverage.pdf" };
  const f2 = { name: "new_plan.pdf" };
  const f3 = { name: "extra_plan.pdf" };

  const promptOption = {
    id: 202,
    max_input_files: 10,
    simple_template_available: true,
    simple_option_specs: [
      { key: "waiver_support", label: "납입면제", default: true },
      { key: "extra_services", label: "부가서비스", default: true },
    ],
    input_schema: [
      { key: "old_coverage", label: "기존 보장분석표", type: "file", max_files: 1, file_types: ["pdf"] },
      { key: "new_proposal", label: "신규 설계서", type: "file", max_files: 1, file_types: ["pdf"] },
    ],
  };

  const rec = {
    prompt_id: 202,
    recommended_variant: "simple",
    recommended_simple_options: { waiver_support: true, extra_services: false },
    file_mappings: [
      { field_key: "old_coverage", field_label: "기존 보장분석표", file_indices: [0] },
      { field_key: "new_proposal", field_label: "신규 설계서", file_indices: [1, 2] },
    ],
  };

  const hydrated = buildHydratedPromptState(rec, promptOption, [f1, f2, f3]);
  assert.equal(hydrated.customInputs, true);
  assert.deepEqual(hydrated.files, []);
  assert.deepEqual(hydrated.fieldUploads.old_coverage, [f1]);
  assert.deepEqual(hydrated.fieldUploads.new_proposal, [f2]); // capped at max_files: 1
  assert.equal(hydrated.reportVariant, "simple");
  assert.deepEqual(hydrated.simpleOptions, { waiver_support: true, extra_services: false });
  assert.equal(hydrated.suggestedTitle, "old_coverage");
});

test("buildHydratedPromptState handles default upload prompts without input_schema", () => {
  const f1 = { name: "홍길동_제안서.pdf" };
  const promptOption = { id: 101, max_input_files: 5, input_schema: [], simple_template_available: false };
  const rec = { prompt_id: 101, recommended_variant: "simple", file_mappings: [] };

  const hydrated = buildHydratedPromptState(rec, promptOption, [f1]);
  assert.equal(hydrated.customInputs, false);
  assert.deepEqual(hydrated.files, [f1]);
  assert.equal(hydrated.reportVariant, "detailed");
  assert.equal(hydrated.suggestedTitle, "홍길동_제안서");
});

test("formatRecommendationTier and formatRecommendCost return readable labels", () => {
  assert.equal(formatRecommendationTier("strong").label, "딱 맞아요");
  assert.equal(formatRecommendationTier("recommended").label, "추천");
  assert.equal(formatRecommendationTier("needs_more_input").label, "자료 추가 시 추천");
  assert.equal(formatRecommendCost({ estimated_cost_krw: 2.1, latency_ms: 1400 }), "분석 1.4초");
  assert.equal(formatRecommendCost(null), "");
});

test("resolveRecommendedCustomerSelection respects touched/existing selection", () => {
  const matchResult = {
    recommended_customer_id: 42,
    detected_customer_names: ["홍길동"],
    customer_matches: [{ customer_id: 42, name: "홍길동", confidence: 0.9 }],
  };
  assert.equal(
    resolveRecommendedCustomerSelection(matchResult, { currentCustomerId: null, customerTouched: false }).autoSelectedId,
    42,
  );
  assert.equal(
    resolveRecommendedCustomerSelection(matchResult, { currentCustomerId: 99, customerTouched: false }).autoSelectedId,
    null,
  );
  assert.equal(
    resolveRecommendedCustomerSelection(matchResult, { currentCustomerId: null, customerTouched: true }).autoSelectedId,
    null,
  );
  assert.equal(
    resolveRecommendedCustomerSelection({ recommended_customer_id: null, customer_matches: [] }).autoSelectedId,
    null,
  );
});

test("areAutoRecommendFilesDirty detects file or password changes", () => {
  assert.equal(areAutoRecommendFilesDirty(false, "a.pdf:10:1:", "b.pdf:20:2:"), false);
  assert.equal(areAutoRecommendFilesDirty(true, "", "a.pdf:10:1:"), false);
  assert.equal(areAutoRecommendFilesDirty(true, "a.pdf:10:1:", "a.pdf:10:1:"), false);
  assert.equal(areAutoRecommendFilesDirty(true, "a.pdf:10:1:", "a.pdf:10:1:|b.pdf:20:2:"), true);
  assert.equal(areAutoRecommendFilesDirty(true, "a.pdf:10:1:", "a.pdf:10:1:1234"), true);
});
