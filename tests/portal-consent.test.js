import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { validateConsentSubmission } from "../src/pages/portal/portal-consent-utils.js";

test("validateConsentSubmission validates required checkboxes, signer name, and signature in order", () => {
  assert.deepEqual(
    validateConsentSubmission({ allRequiredChecked: false, signerName: "", signature: "" }),
    { ok: false, message: "필수 동의 항목을 모두 체크해 주세요." },
  );
  assert.deepEqual(
    validateConsentSubmission({ allRequiredChecked: true, signerName: "   ", signature: "" }),
    { ok: false, message: "동의자 성명을 입력해 주세요." },
  );
  assert.deepEqual(
    validateConsentSubmission({ allRequiredChecked: true, signerName: "홍길동", signature: "" }),
    { ok: false, message: "하단 서명란에 손가락으로 자필 서명을 남겨 주세요." },
  );
  assert.deepEqual(
    validateConsentSubmission({
      allRequiredChecked: true,
      signerName: "홍길동",
      signature: "data:image/png;base64,abc",
    }),
    { ok: true },
  );
});

test("PortalConsentDialog guards against 20s poll resets and submits directly via onClick", () => {
  const source = readFileSync(
    fileURLToPath(new URL("../src/pages/portal/PortalConsentDialog.jsx", import.meta.url)),
    "utf8",
  );
  // Init effect must only depend on [open, token] so parent polling does not wipe user input.
  assert.match(source, /\}, \[open, token\]\);/);
  assert.doesNotMatch(source, /\}, \[open, token, customerName, initialConsent\]\);/);
  // Submit button must invoke handleSubmit directly instead of relying on external form="...".
  assert.doesNotMatch(source, /form="portal-consent-form"/);
  assert.match(source, /onClick=\{handleSubmit\}/);
});
