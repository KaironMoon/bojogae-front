export const CONTRACT_IMPORT_FIELDS = {
  insurer: "보험사 (필수)",
  product: "상품명 (필수)",
  policy_number: "증권번호",
  holder_name: "계약자명",
  holder_phone: "계약자연락처",
  holder_birth: "계약자생년월일",
  insured_name: "피보험자명",
  insured_phone: "피보험자연락처",
  insured_birth: "피보험자생년월일",
  establishment_date: "계약일(성립일)",
  maintenance: "계약상태",
  premium: "보험료",
  payment_cycle: "납입방법",
  payment_period: "납입기간",
  category: "보험종류",
  application_date: "청약일",
  coverage_start: "보장개시일",
  coverage_end: "보장종료일",
  payment_end: "납입종료일",
  period_note: "메모/비고",
  coverage_note: "보장내용",
  information_source: "정보출처",
};

export function hasRequiredContractMapping(mapping, parsed = null) {
  if (parsed?.transform_source) return true;
  if (!mapping || typeof mapping !== "object") return false;
  const targets = new Set(Object.values(mapping).filter((v) => v && v !== "__ignore__"));
  return targets.has("insurer")
    && targets.has("product")
    && (targets.has("holder_name") || targets.has("insured_name"));
}

export function isRowSelectable(row, partyOverrides = {}) {
  if (!row) return false;
  if (row.status === "READY") return true;
  if (row.status !== "AMBIGUOUS") return false;

  const override = partyOverrides[row.index] || {};
  const holderAmbiguous = row.holder?.status === "AMBIGUOUS";
  const insuredAmbiguous = !row.same_as_holder && row.insured?.status === "AMBIGUOUS";

  if (holderAmbiguous && !override.holder_customer_id) return false;
  if (insuredAmbiguous && !override.insured_customer_id) return false;

  return Boolean(
    override.holder_customer_id
    || row.holder?.customer?.id
    || (!row.same_as_holder && (override.insured_customer_id || row.insured?.customer?.id)),
  );
}

export function filterPreviewRows(rows, { tab = "ALL", query = "" } = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const q = String(query || "").trim().toLowerCase();
  return list.filter((row) => {
    if (tab && tab !== "ALL" && row.status !== tab) return false;
    if (!q) return true;
    const haystacks = [
      row.contract?.insurer,
      row.contract?.product,
      row.contract?.policy_number,
      row.holder?.raw_name,
      row.holder?.raw_phone,
      row.holder?.customer?.name,
      row.holder?.customer?.phone,
      row.insured?.raw_name,
      row.insured?.raw_phone,
      row.insured?.customer?.name,
      row.insured?.customer?.phone,
      ...(row.holder?.candidates || []).map((c) => `${c.name} ${c.phone}`),
      ...(row.insured?.candidates || []).map((c) => `${c.name} ${c.phone}`),
    ];
    return haystacks.some((value) => String(value || "").toLowerCase().includes(q));
  });
}

export function formatContractImportResult(result) {
  const count = Number(result?.count || 0);
  const skipped = Number(result?.skipped_duplicates || 0);
  const parts = [`엑셀에서 계약 ${count}건을 내 계약에 등록했습니다.`];
  if (skipped > 0) parts.push(`중복 제외 ${skipped}건`);
  return parts.join(" · ");
}
