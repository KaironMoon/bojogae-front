/* eslint-disable react/prop-types */
import { useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Pagination,
  Stack,
  Typography,
} from "@mui/material";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import ErrorNoticeDialog from "@/components/ErrorNoticeDialog";
import { crmDownloadUnmatchedContracts, crmError, crmPost } from "@/services/crm-service";
import ContractDesignIcon from "./ContractDesignIcon";
import { Field } from "./CrmShared";
import { CYCLES, MAINTENANCE, formatPhone, money } from "./crm-utils";
import {
  CONTRACT_IMPORT_FIELDS,
  filterPreviewRows,
  hasRequiredContractMapping,
  isRowSelectable,
} from "./crm-contract-import-utils";

const PAGE_SIZE = 50;

const STATUS_META = {
  READY: { label: "등록 가능", className: "is-ready" },
  AMBIGUOUS: { label: "고객 선택 필요", className: "is-ambiguous" },
  DUPLICATE: { label: "중복 제외", className: "is-duplicate" },
  UNMATCHED: { label: "미매칭", className: "is-unmatched" },
  INVALID: { label: "오류", className: "is-invalid" },
};

function PartyMatchCell({
  role,
  party,
  sameAsHolder = false,
  rowIndex,
  overrideCustomerId,
  disabled,
  onSelectCandidate,
}) {
  if (role === "INSURED" && sameAsHolder) {
    return (
      <div className="crm-contract-import-party">
        <span className="crm-contract-import-party-badge is-same">계약자와 동일</span>
        {party?.raw_name && (
          <small>
            {party.raw_name}
            {party.raw_phone ? ` · ${party.raw_phone}` : ""}
          </small>
        )}
      </div>
    );
  }

  if (!party?.raw_name && !party?.customer) {
    return <span className="crm-contract-import-muted">—</span>;
  }

  return (
    <div className="crm-contract-import-party">
      <div className="crm-contract-import-party-raw">
        <strong>{party.raw_name || "—"}</strong>
        {party.raw_phone && <span>{party.raw_phone}</span>}
      </div>
      {party.status === "MATCHED" && party.customer && (
        <span className="crm-contract-import-party-badge is-matched">
          매칭: {party.customer.name} ({formatPhone(party.customer.phone) || "연락처 없음"})
        </span>
      )}
      {party.status === "AMBIGUOUS" && (
        <select
          className="crm-contract-import-candidate-select"
          aria-label={`${rowIndex + 1}행 ${role === "HOLDER" ? "계약자" : "피보험자"} 고객 선택`}
          value={overrideCustomerId || ""}
          disabled={disabled}
          onChange={(event) => onSelectCandidate(event.target.value ? Number(event.target.value) : null)}
        >
          <option value="">동명이인 선택 ({party.candidates.length}명)...</option>
          {party.candidates.map((candidate) => {
            const details = [
              formatPhone(candidate.phone) || "연락처 없음",
              candidate.alias,
              candidate.birth_display,
            ].filter(Boolean).join(" · ");
            return (
              <option key={candidate.id} value={candidate.id}>
                {candidate.name} ({details})
              </option>
            );
          })}
        </select>
      )}
      {party.status === "UNMATCHED" && (
        <span className="crm-contract-import-party-badge is-unmatched">내 고객 미매칭</span>
      )}
    </div>
  );
}

export default function CrmContractImport({ onClose, onDone }) {
  const fileInput = useRef(null);
  const inFlight = useRef(false);
  const [sourceFile, setSourceFile] = useState(null);
  const [parsed, setParsed] = useState(null);
  const [mapping, setMapping] = useState({});
  const [useTransform, setUseTransform] = useState(false);
  const [mappingOpen, setMappingOpen] = useState(false);
  const [job, setJob] = useState(null);
  const [tab, setTab] = useState("READY");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState([]);
  const [partyOverrides, setPartyOverrides] = useState({});
  const [busy, setBusy] = useState(false);
  const [downloadingUnmatched, setDownloadingUnmatched] = useState(false);
  const [error, setError] = useState("");

  async function run(action) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(crmError(err));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function requestPreview(nextParsed, nextMapping, applyTransform = useTransform) {
    const preview = await crmPost("/contract-imports", {
      text: nextParsed.text,
      format: nextParsed.format,
      mapping: nextMapping,
      filename: nextParsed.filename || "",
      ...(applyTransform && nextParsed.transform_source ? {
        transform_source: nextParsed.transform_source,
        transform_row_width: nextParsed.transform_row_width,
      } : {}),
    }, { timeout: 300000 });
    const summary = preview.summary || {};
    const defaultTab = summary.ready > 0
      ? "READY"
      : summary.ambiguous > 0
        ? "AMBIGUOUS"
        : "ALL";
    setJob(preview);
    setTab(defaultTab);
    setQuery("");
    setPage(1);
    setPartyOverrides({});
    setSelected(
      (preview.rows || [])
        .filter((row) => row.status === "READY")
        .map((row) => row.index),
    );
    setMappingOpen(false);
  }

  function parseFile(file, options = null) {
    return run(async () => {
      const form = new FormData();
      form.append("file", file);
      if (options?.sheetName) form.append("sheet_name", options.sheetName);
      if (options?.headerRow !== undefined && options?.headerRow !== null) {
        form.append("header_row", String(options.headerRow));
      }
      if (options?.contractLines !== undefined && options?.contractLines !== null) {
        form.append("contract_lines", String(options.contractLines));
      }
      if (options?.dataStart !== undefined && options?.dataStart !== null) {
        form.append("data_start", String(options.dataStart));
      }
      if (options?.useAi) form.append("use_ai", "true");
      const result = await crmPost("/contract-imports/parse-file", form, { timeout: 150000 });
      const nextApplyTransform = Boolean(result.transform_source);
      setSourceFile(file);
      setParsed(result);
      setMapping(result.mapping || {});
      setUseTransform(nextApplyTransform);
      if (!options && hasRequiredContractMapping(result.mapping, result)) {
        await requestPreview(result, result.mapping || {}, nextApplyTransform);
      } else {
        setMappingOpen(true);
      }
    });
  }

  function acceptFiles(files) {
    if (busy || inFlight.current || !files.length) return;
    const file = files[0];
    if (files.length !== 1 || !/\.(xlsx|xls|csv|tsv|html|htm)$/i.test(file.name)) {
      setError("엑셀(.xlsx, .xls), CSV/TSV 또는 HTML 파일을 한 번에 하나씩 올려 주세요.");
      return;
    }
    if (file.size > 10_000_000) {
      setError("10MB 이하의 엑셀 또는 CSV 파일을 선택해 주세요.");
      return;
    }
    void parseFile(file);
  }

  const duplicateMappings = useMemo(() => {
    const counts = {};
    Object.values(mapping).forEach((value) => {
      if (value && value !== "__ignore__") {
        counts[value] = (counts[value] || 0) + 1;
      }
    });
    return Object.entries(counts)
      .filter(([, count]) => count > 1)
      .map(([field]) => CONTRACT_IMPORT_FIELDS[field] || field);
  }, [mapping]);

  const selectableIndices = useMemo(() => {
    if (!job?.rows) return [];
    return job.rows
      .filter((row) => isRowSelectable(row, partyOverrides))
      .map((row) => row.index);
  }, [job, partyOverrides]);

  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const validSelectedIndices = useMemo(
    () => selectableIndices.filter((idx) => selectedSet.has(idx)),
    [selectableIndices, selectedSet],
  );

  const filteredRows = useMemo(
    () => filterPreviewRows(job?.rows || [], { tab, query }),
    [job, tab, query],
  );
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(
    () => filteredRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredRows, safePage],
  );

  function handleCandidateChange(row, fieldKey, customerId) {
    const nextOverrides = {
      ...partyOverrides,
      [row.index]: {
        ...(partyOverrides[row.index] || {}),
        [fieldKey]: customerId,
      },
    };
    setPartyOverrides(nextOverrides);
    const selectable = isRowSelectable(row, nextOverrides);
    setSelected((old) => {
      if (selectable) {
        return old.includes(row.index) ? old : [...old, row.index];
      }
      return old.filter((id) => id !== row.index);
    });
  }

  function handleCommit() {
    if (!job || !validSelectedIndices.length) return;
    const relevantOverrides = {};
    validSelectedIndices.forEach((idx) => {
      const entry = partyOverrides[idx];
      if (entry && (entry.holder_customer_id || entry.insured_customer_id)) {
        relevantOverrides[idx] = {
          ...(entry.holder_customer_id ? { holder_customer_id: entry.holder_customer_id } : {}),
          ...(entry.insured_customer_id ? { insured_customer_id: entry.insured_customer_id } : {}),
        };
      }
    });
    return run(async () => {
      const result = await crmPost(`/contract-imports/${job.id}/commit`, {
        indices: validSelectedIndices,
        party_overrides: relevantOverrides,
        reviewed: true,
      }, { timeout: 300000 });
      onDone(result);
    });
  }

  async function handleDownloadUnmatched() {
    if (!job || busy || downloadingUnmatched) return;
    setDownloadingUnmatched(true);
    setError("");
    try {
      const stem = (parsed?.filename || "").replace(/\.[^.]+$/, "").trim();
      const fallbackName = stem ? `${stem}_미매칭.xlsx` : "보조개_계약_미매칭.xlsx";
      await crmDownloadUnmatchedContracts(job.id, fallbackName);
    } catch (err) {
      setError(crmError(err));
    } finally {
      setDownloadingUnmatched(false);
    }
  }

  const step = job && !mappingOpen ? "preview" : mappingOpen && parsed ? "mapping" : "upload";
  const maxWidth = step === "preview" ? "lg" : step === "mapping" ? "md" : "sm";
  const summary = job?.summary || {};
  const allSelectableChecked = selectableIndices.length > 0
    && validSelectedIndices.length === selectableIndices.length;

  return (
    <>
      <ErrorNoticeDialog message={error} onClose={() => setError("")} />
      <Dialog
        open
        onClose={busy ? undefined : onClose}
        aria-labelledby="contract-import-title"
        fullWidth
        maxWidth={maxWidth}
        slotProps={{ paper: { className: "crm-contract-dialog crm-contract-import-dialog" } }}
      >
        <div className="crm-contract-dialog-header">
          <span className="crm-contract-dialog-icon"><ContractDesignIcon name="sheet" /></span>
          <div>
            <div className="crm-contract-dialog-heading">
              <DialogTitle id="contract-import-title">
                {step === "preview"
                  ? "엑셀 계약 매칭 결과 검토"
                  : step === "mapping"
                    ? "계약 엑셀 열 연결 확인"
                    : "엑셀 계약 가져오기"}
              </DialogTitle>
              <span>내 고객 자동 매칭</span>
            </div>
            <Typography variant="caption">
              {step === "preview"
                ? `${parsed?.filename || "업로드 파일"} · 총 ${summary.total || 0}건 분석 완료`
                : "계약자 또는 피보험자 이름과 전화번호(앞 3자리·뒤 4자리 포함)가 내 고객과 일치하는 계약을 찾아 등록합니다."}
            </Typography>
          </div>
          <IconButton aria-label="닫기" aria-busy={busy} disabled={busy} onClick={onClose}>
            <ContractDesignIcon name="close" />
          </IconButton>
        </div>

        <DialogContent>
          {step === "upload" && (
            <Stack gap={2}>
              <Alert severity="info">
                등록되는 계약은 <strong>기존 가입 보험 · 정상 유지</strong>(엑셀 상태값 반영)로 저장되며,
                이미 내 계약에 있는 <strong>동일 보험사·증권번호</strong>는 중복으로 자동 제외됩니다.
              </Alert>
              <button
                type="button"
                className="crm-contract-import-dropzone"
                aria-busy={busy} disabled={busy}
                onClick={() => fileInput.current?.click()}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  acceptFiles(Array.from(event.dataTransfer.files));
                }}
              >
                <ContractDesignIcon name="upload" />
                <strong>{busy ? "계약 엑셀 파일을 분석하는 중…" : "엑셀 · CSV · HTML 파일 업로드"}</strong>
                <p>파일을 끌어다 놓거나 클릭해서 선택하세요. 다양한 GA·보험사 양식을 자동으로 조율합니다. (.xlsx, .xls, .csv, .tsv, .html · 최대 10MB)</p>
              </button>
              <input
                ref={fileInput}
                type="file"
                hidden
                disabled={busy}
                accept=".xlsx,.xls,.csv,.tsv,.html,.htm"
                onChange={(event) => {
                  const files = Array.from(event.target.files || []);
                  event.target.value = "";
                  acceptFiles(files);
                }}
              />
            </Stack>
          )}

          {step === "mapping" && parsed && (
            <Stack gap={2}>
              <Alert severity="info">
                자동 연결된 열과 행 구성을 확인해 주세요. <strong>보험사</strong>, <strong>상품명</strong>과{" "}
                <strong>계약자명 또는 피보험자명</strong>이 연결되거나 AI 자동 변환이 활성화되어야 고객 매칭을 진행할 수 있습니다.
              </Alert>
              {parsed.ai_warning && (
                <Alert severity="warning">{parsed.ai_warning}</Alert>
              )}
              {duplicateMappings.length > 0 && !(useTransform && parsed.transform_source) && (
                <Alert severity="warning">
                  같은 저장 항목에 여러 열이 연결되었습니다: {duplicateMappings.join(", ")}
                </Alert>
              )}
              <div className="crm-contract-import-layout-grid">
                {parsed.sheet_options?.length > 1 && (
                  <Field
                    label="시트 선택"
                    value={parsed.sheet_name || parsed.sheet_options[0]}
                    disabled={busy}
                    options={Object.fromEntries(parsed.sheet_options.map((name) => [name, name]))}
                    onChange={(value) => parseFile(sourceFile, { sheetName: value })}
                  />
                )}
                <Field
                  label="제목 행"
                  value={String(parsed.header_row ?? 0)}
                  disabled={busy}
                  options={Object.fromEntries(
                    (parsed.header_options || []).map((option) => [String(option.value), option.label]),
                  )}
                  onChange={(value) => parseFile(sourceFile, {
                    sheetName: parsed.sheet_name || undefined,
                    headerRow: Number(value),
                    contractLines: parsed.contract_lines ?? 1,
                  })}
                />
                <Field
                  label="계약당 행 수"
                  value={String(parsed.contract_lines ?? 1)}
                  disabled={busy}
                  options={Object.fromEntries(
                    Array.from({ length: 10 }, (_, idx) => [String(idx + 1), `${idx + 1}행`]),
                  )}
                  onChange={(value) => parseFile(sourceFile, {
                    sheetName: parsed.sheet_name || undefined,
                    headerRow: parsed.header_row ?? 0,
                    contractLines: Number(value),
                  })}
                />
                <Field
                  label="첫 계약 행"
                  value={String(parsed.data_start ?? 1)}
                  disabled={busy}
                  options={Object.fromEntries(
                    (parsed.data_start_options || [1]).map((idx) => [String(idx), `${idx + 1}행`]),
                  )}
                  onChange={(value) => parseFile(sourceFile, {
                    sheetName: parsed.sheet_name || undefined,
                    headerRow: parsed.header_row ?? 0,
                    contractLines: parsed.contract_lines ?? 1,
                    dataStart: Number(value),
                  })}
                />
              </div>
              <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
                <Button
                  type="button"
                  variant="outlined"
                  size="small"
                  aria-busy={busy} disabled={busy}
                  startIcon={<ContractDesignIcon name="sparkles" />}
                  onClick={() => parseFile(sourceFile, {
                    sheetName: parsed.sheet_name || undefined,
                    headerRow: parsed.header_row ?? 0,
                    contractLines: parsed.contract_lines ?? 1,
                    dataStart: parsed.data_start,
                    useAi: true,
                  })}
                >
                  루나(AI)로 양식 자동 분석
                </Button>
                {parsed.transform_source && (
                  <FormControlLabel
                    label="AI 자동 변환 적용"
                    control={(
                      <Checkbox
                        size="small"
                        checked={useTransform}
                        disabled={busy}
                        onChange={(event) => setUseTransform(event.target.checked)}
                      />
                    )}
                  />
                )}
              </Stack>
              {parsed.transform_source && (
                <Alert severity="success">
                  AI(루나)가 이 파일의 양식을 분석해 자동 변환 규칙을 생성했습니다.
                  {parsed.transform_samples?.length > 0 && (
                    <details style={{ marginTop: 6 }}>
                      <summary>변환 샘플 확인 ({parsed.transform_samples.length}건)</summary>
                      <Stack gap={0.75} mt={1}>
                        {parsed.transform_samples.map((sample) => (
                          <div key={sample.index} style={{ fontSize: 12 }}>
                            <div><strong>원본 {sample.index + 1}:</strong> {(sample.input || []).filter(Boolean).join(" / ")}</div>
                            <div>
                              <strong>변환 결과:</strong>{" "}
                              {Object.entries(sample.output || {}).map(([field, val]) => `${CONTRACT_IMPORT_FIELDS[field] || field}: ${val}`).join(" · ") || "추출 항목 없음"}
                            </div>
                          </div>
                        ))}
                      </Stack>
                    </details>
                  )}
                </Alert>
              )}
              <div className="crm-contract-import-mapping-grid">
                {(parsed.headers || []).map((header, index) => (
                  <Field
                    key={`${index}:${header}`}
                    label={`${header} → 저장 항목`}
                    value={mapping[header] || "__ignore__"}
                    options={{ __ignore__: "가져오지 않음", ...CONTRACT_IMPORT_FIELDS }}
                    helperText={`샘플: ${(parsed.samples || []).map((row) => row[index] || "(빈칸)").join(" / ")}`}
                    disabled={busy}
                    onChange={(value) => setMapping((old) => ({ ...old, [header]: value }))}
                  />
                ))}
              </div>
            </Stack>
          )}

          {step === "preview" && job && (
            <Stack gap={1.5}>
              <div className="crm-contract-import-summary" role="tablist" aria-label="매칭 상태 필터">
                {[
                  ["READY", `등록 가능 (${summary.ready || 0})`, "is-ready"],
                  ["AMBIGUOUS", `고객 선택 필요 (${summary.ambiguous || 0})`, "is-ambiguous"],
                  ["DUPLICATE", `중복 제외 (${summary.duplicate || 0})`, "is-duplicate"],
                  ["UNMATCHED", `미매칭 (${summary.unmatched || 0})`, "is-unmatched"],
                  ["INVALID", `오류 (${summary.invalid || 0})`, "is-invalid"],
                  ["ALL", `전체 (${summary.total || 0})`, "is-all"],
                ].map(([key, label, cls]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={tab === key}
                    className={`crm-contract-import-tab ${cls}${tab === key ? " is-active" : ""}`}
                    onClick={() => { setTab(key); setPage(1); }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="crm-contract-import-toolbar">
                <div className="crm-contract-import-toolbar-left">
                  <FormControlLabel
                    label="등록 가능 계약 모두 선택"
                    control={(
                      <Checkbox
                        size="small"
                        checked={allSelectableChecked}
                        indeterminate={validSelectedIndices.length > 0 && !allSelectableChecked}
                        disabled={busy || !selectableIndices.length}
                        onChange={(event) => setSelected(event.target.checked ? selectableIndices : [])}
                      />
                    )}
                  />
                  <span className="crm-contract-batch-count">
                    선택 {validSelectedIndices.length}건 / 등록 가능 {selectableIndices.length}건
                  </span>
                  {(summary.unmatched || 0) > 0 && (
                    <Button
                      type="button"
                      variant="outlined"
                      size="small"
                      data-disabled-reason="파일을 준비하고 있습니다. 완료 후 다시 시도해 주세요." disabled={busy || downloadingUnmatched}
                      startIcon={<DownloadRoundedIcon />}
                      onClick={handleDownloadUnmatched}
                    >
                      {downloadingUnmatched ? "다운로드 중…" : `미매칭 엑셀 다운로드 (${summary.unmatched}건)`}
                    </Button>
                  )}
                </div>
                <div className="crm-contract-import-search">
                  <ContractDesignIcon name="search" />
                  <input
                    value={query}
                    aria-label="매칭 결과 검색"
                    placeholder="보험사·상품명·증권번호·고객명·연락처 검색"
                    onChange={(event) => { setQuery(event.target.value); setPage(1); }}
                  />
                </div>
              </div>

              {parsed?.ai_adapted && useTransform && (
                <Alert severity="info">
                  AI 양식 자동 조율 적용됨
                  {parsed.sheet_name ? ` · 시트: ${parsed.sheet_name}` : ""}
                  {parsed.contract_lines > 1 ? ` · 계약당 ${parsed.contract_lines}행 병합` : ""}
                </Alert>
              )}
              {summary.ambiguous > 0 && tab === "READY" && (
                <Alert severity="info">
                  동명이인 등으로 고객 확인이 필요한 계약이 <strong>{summary.ambiguous}건</strong> 있습니다.
                  상단 <strong>고객 선택 필요</strong> 탭에서 고객을 선택하면 함께 등록할 수 있습니다.
                </Alert>
              )}

              <div className="crm-contract-import-table-wrap">
                <table className="crm-contract-import-table">
                  <thead>
                    <tr>
                      <th style={{ width: 42 }}>선택</th>
                      <th style={{ width: 96 }}>행 · 상태</th>
                      <th>보험사 · 상품명 · 증권번호</th>
                      <th>계약자 매칭</th>
                      <th>피보험자 매칭</th>
                      <th>계약일 · 보험료 · 상태</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="crm-contract-import-empty-cell">
                          표시할 계약 내역이 없습니다.
                        </td>
                      </tr>
                    ) : (
                      pagedRows.map((row) => {
                        const selectable = isRowSelectable(row, partyOverrides);
                        const checked = selectable && selectedSet.has(row.index);
                        const meta = STATUS_META[row.status] || STATUS_META.UNMATCHED;
                        const contract = row.contract || {};
                        const override = partyOverrides[row.index] || {};
                        return (
                          <tr key={row.index} data-selected={checked ? "true" : "false"}>
                            <td>
                              <Checkbox
                                size="small"
                                checked={checked}
                                disabled={busy || !selectable}
                                inputProps={{ "aria-label": `${row.row_number}행 선택` }}
                                onChange={(event) => {
                                  const isChecked = event.target.checked;
                                  setSelected((old) => (
                                    isChecked
                                      ? (old.includes(row.index) ? old : [...old, row.index])
                                      : old.filter((id) => id !== row.index)
                                  ));
                                }}
                              />
                            </td>
                            <td>
                              <div className="crm-contract-import-status-cell">
                                <span className="crm-contract-import-rownum">{row.row_number}행</span>
                                <span className={`crm-contract-import-status ${meta.className}`}>{meta.label}</span>
                              </div>
                            </td>
                            <td>
                              <div className="crm-contract-import-product">
                                <span className="crm-contract-import-insurer">{contract.insurer || "—"}</span>
                                <strong>{contract.product || "—"}</strong>
                                <small>{contract.policy_number || "증권번호 없음"}</small>
                                {row.duplicate && (
                                  <span className="crm-contract-import-dup-note">
                                    {row.duplicate.reason === "EXISTING"
                                      ? "이미 내 계약에 등록됨"
                                      : `파일 내 ${row.duplicate.first_row_index + 2}행과 중복`}
                                  </span>
                                )}
                                {row.errors?.length > 0 && (
                                  <span className="crm-contract-import-error-note">{row.errors.join(" · ")}</span>
                                )}
                              </div>
                            </td>
                            <td>
                              <PartyMatchCell
                                role="HOLDER"
                                party={row.holder}
                                rowIndex={row.index}
                                overrideCustomerId={override.holder_customer_id}
                                disabled={busy}
                                onSelectCandidate={(customerId) => handleCandidateChange(row, "holder_customer_id", customerId)}
                              />
                            </td>
                            <td>
                              <PartyMatchCell
                                role="INSURED"
                                party={row.insured}
                                sameAsHolder={row.same_as_holder}
                                rowIndex={row.index}
                                overrideCustomerId={override.insured_customer_id}
                                disabled={busy}
                                onSelectCandidate={(customerId) => handleCandidateChange(row, "insured_customer_id", customerId)}
                              />
                            </td>
                            <td>
                              <div className="crm-contract-import-meta">
                                <span>{contract.establishment_date || "계약일 미상"}</span>
                                <strong>
                                  {contract.premium != null ? `${money(contract.premium)}원` : "—"}
                                </strong>
                                <small>
                                  {[
                                    CYCLES[contract.payment_cycle] || "",
                                    contract.payment_period,
                                    MAINTENANCE[contract.maintenance] || "",
                                  ].filter(Boolean).join(" · ")}
                                </small>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <Stack direction="row" justifyContent="center" pt={1}>
                  <Pagination
                    count={totalPages}
                    page={safePage}
                    onChange={(_, nextPage) => setPage(nextPage)}
                    size="small"
                  />
                </Stack>
              )}
            </Stack>
          )}
        </DialogContent>

        <DialogActions>
          {step === "mapping" && (
            <>
              <Button aria-busy={busy} disabled={busy} onClick={() => { setParsed(null); setMappingOpen(false); }}>
                다른 파일 선택
              </Button>
              <Button
                variant="contained"
                aria-busy={Boolean(busy)} data-disabled-reason={duplicateMappings.length ? '같은 열이 중복 연결되었습니다. 열 연결을 수정해 주세요.' : '계약 등록에 필요한 필수 열을 연결해 주세요.'}
                disabled={busy || (!(useTransform && parsed?.transform_source) && (duplicateMappings.length > 0 || !hasRequiredContractMapping(mapping)))}
                onClick={() => run(() => requestPreview(parsed, mapping, useTransform))}
              >
                {busy ? "매칭 분석 중…" : "매칭 결과 미리보기"}
              </Button>
            </>
          )}
          {step === "preview" && (
            <>
              <span className="crm-contract-dialog-footer-note">
                선택한 {validSelectedIndices.length}건이 기존 가입 보험으로 등록됩니다.
              </span>
              <Button aria-busy={busy} disabled={busy} onClick={() => setMappingOpen(true)}>
                열 매핑 수정
              </Button>
              <Button aria-busy={busy} disabled={busy} onClick={() => { setJob(null); setParsed(null); setMappingOpen(false); }}>
                다른 파일 선택
              </Button>
              <Button aria-busy={busy} disabled={busy} onClick={onClose}>
                닫기
              </Button>
              <Button
                variant="contained"
                aria-busy={Boolean(busy)} data-disabled-reason="처리할 항목을 한 개 이상 선택해 주세요."
                disabled={busy || !validSelectedIndices.length}
                onClick={handleCommit}
              >
                {busy ? "등록 중…" : `선택한 계약 ${validSelectedIndices.length}건 등록`}
              </Button>
            </>
          )}
          {step === "upload" && (
            <Button aria-busy={busy} disabled={busy} onClick={onClose}>닫기</Button>
          )}
        </DialogActions>
      </Dialog>
    </>
  );
}
