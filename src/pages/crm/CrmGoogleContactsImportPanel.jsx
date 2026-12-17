/* eslint-disable react/prop-types */
import { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import CleaningServicesRoundedIcon from "@mui/icons-material/CleaningServicesRounded";
import {
  commitGoogleContactsImport,
  googleContactsError,
  previewGoogleContactsImport,
} from "@/services/google-contacts-service";

function statusLabel(status) {
  switch (status) {
    case "NEW":
      return "신규";
    case "LINKED":
      return "기존 연동됨";
    case "DUPLICATE_PHONE":
      return "전화번호 중복";
    case "DUPLICATE_ALIAS":
      return "대화명 중복";
    default:
      return status;
  }
}

function statusColor(status) {
  switch (status) {
    case "NEW":
      return "success";
    case "LINKED":
      return "info";
    case "DUPLICATE_PHONE":
    case "DUPLICATE_ALIAS":
      return "warning";
    default:
      return "default";
  }
}

function buildUniqueAlias(baseAlias, usedSet) {
  const clean = (baseAlias || "").trim();
  if (!clean) return "";
  if (!usedSet.has(clean)) return clean;
  for (let i = 2; i <= 999; i += 1) {
    const suffix = String(i);
    const candidate = `${clean.slice(0, Math.max(1, 20 - suffix.length))}${suffix}`;
    if (!usedSet.has(candidate)) return candidate;
  }
  return clean.slice(0, 20);
}

export default function CrmGoogleContactsImportPanel({ onImported, busyExternal = false }) {
  const [useAi, setUseAi] = useState(true);
  const [includeNoPhone, setIncludeNoPhone] = useState(false);
  const [importGroups, setImportGroups] = useState(true);
  const [groupFilter, setGroupFilter] = useState("");
  const [customerCategory, setCustomerCategory] = useState("");

  const [loadingPreview, setLoadingPreview] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);
  const [rows, setRows] = useState([]);
  const [filterTab, setFilterTab] = useState("ALL");
  const [search, setSearch] = useState("");
  const [commitResult, setCommitResult] = useState(null);

  const busy = loadingPreview || committing || busyExternal;

  async function handleLoadContacts() {
    if (busy) return;
    setLoadingPreview(true);
    setError("");
    setCommitResult(null);
    try {
      const data = await previewGoogleContactsImport({
        use_ai: useAi,
        include_no_phone: includeNoPhone,
        group_resource_name: groupFilter || null,
      });
      setPreview(data);
      const initialRows = (data.items || []).map((item) => ({
        ...item,
        selected: item.status === "NEW",
        mode: item.status === "NEW" ? "CREATE" : "UPDATE",
        alias: item.suggested_alias || "",
        name: item.extracted_name || item.suggested_alias || "이름 없음",
      }));
      setRows(initialRows);
      setFilterTab("ALL");
    } catch (e) {
      setError(googleContactsError(e));
    } finally {
      setLoadingPreview(false);
    }
  }

  function updateRow(resourceName, patch) {
    setRows((prev) =>
      prev.map((row) => (row.resource_name === resourceName ? { ...row, ...patch } : row)),
    );
  }

  const aliasCounts = useMemo(() => {
    const counts = new Map();
    for (const r of rows) {
      if (!r.selected) continue;
      const key = (r.alias || "").trim();
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (filterTab === "NEW" && row.status !== "NEW") return false;
      if (
        filterTab === "DUPLICATE" &&
        row.status !== "LINKED" &&
        row.status !== "DUPLICATE_PHONE" &&
        row.status !== "DUPLICATE_ALIAS"
      ) {
        return false;
      }
      if (filterTab === "SELECTED" && !row.selected) return false;
      if (!q) return true;
      const haystack = [
        row.google_name,
        row.alias,
        row.name,
        row.phone,
        row.existing_customer_name,
        ...(row.google_groups || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [rows, filterTab, search]);

  const selectedRows = useMemo(() => rows.filter((r) => r.selected), [rows]);

  function selectOnlyNew() {
    setRows((prev) =>
      prev.map((r) => ({
        ...r,
        selected: r.status === "NEW",
        mode: r.status === "NEW" ? "CREATE" : r.mode,
      })),
    );
  }

  function clearAll() {
    setRows((prev) => prev.map((r) => ({ ...r, selected: false })));
  }

  function deduplicateSelectedAliases() {
    const used = new Set();
    setRows((prev) =>
      prev.map((r) => {
        if (!r.selected) return r;
        const clean = (r.alias || "").trim();
        if (!clean) return r;
        const nextAlias = buildUniqueAlias(clean, used);
        used.add(nextAlias);
        return nextAlias === r.alias ? r : { ...r, alias: nextAlias };
      }),
    );
  }

  async function handleCommit() {
    if (!selectedRows.length || busy) return;
    const missingName = selectedRows.find((r) => !(r.name || "").trim());
    if (missingName) {
      setError(`보조개 이름(호칭)이 비어 있는 연락처가 있습니다: ${missingName.google_name || missingName.phone}`);
      return;
    }

    setCommitting(true);
    setError("");
    setCommitResult(null);
    try {
      const payload = {
        items: selectedRows.map((r) => ({
          resource_name: r.resource_name,
          etag: r.etag || null,
          name: (r.name || "").trim(),
          alias: (r.alias || "").trim().slice(0, 20),
          phone: r.phone || "",
          birth_raw: r.birthday || "",
          address: r.address || "",
          memo: r.memo || "",
          google_groups: r.google_groups || [],
          mode: r.existing_customer_id && r.mode === "UPDATE" ? "UPDATE" : "CREATE",
          existing_customer_id: r.existing_customer_id || null,
        })),
        import_groups: importGroups,
        customer_category: customerCategory.trim(),
      };
      const res = await commitGoogleContactsImport(payload);
      setCommitResult(res);
      onImported?.(res);
      await handleLoadContacts();
    } catch (e) {
      setError(googleContactsError(e));
    } finally {
      setCommitting(false);
    }
  }

  return (
    <Stack spacing={2}>
      <section className="crm-google-card">
        <div className="crm-google-card-head">
          <div>
            <Typography variant="subtitle2" fontWeight={900}>
              구글 연락처 → 보조개 한번에 내려받기
            </Typography>
            <Typography variant="caption" color="text.secondary">
              구글 연락처 이름은 <strong>카톡대화명</strong>(최대 20자)으로, AI가 추출한 실제 이름은{" "}
              <strong>보조개 이름(호칭)</strong>으로 자동 매핑됩니다.
            </Typography>
          </div>
          <Button
            variant="contained"
            className="crm-customer-primary"
            startIcon={
              loadingPreview ? <CircularProgress size={16} color="inherit" /> : <DownloadRoundedIcon />
            }
            aria-busy={busy} disabled={busy}
            onClick={handleLoadContacts}
          >
            {loadingPreview
              ? "불러오는 중…"
              : preview
                ? "구글 연락처 다시 불러오기"
                : "구글 연락처 불러오기"}
          </Button>
        </div>

        <div className="crm-google-import-options">
          <FormControlLabel
            control={
              <Checkbox
                size="small"
                checked={useAi}
                disabled={busy}
                onChange={(e) => setUseAi(e.target.checked)}
              />
            }
            label={
              <span className="crm-google-import-ai-label">
                <AutoAwesomeRoundedIcon fontSize="inherit" />
                AI 이름(호칭) 자동 추출 사용
              </span>
            }
          />
          <FormControlLabel
            control={
              <Checkbox
                size="small"
                checked={includeNoPhone}
                disabled={busy}
                onChange={(e) => setIncludeNoPhone(e.target.checked)}
              />
            }
            label="전화번호 없는 연락처도 포함"
          />
          <FormControlLabel
            control={
              <Checkbox
                size="small"
                checked={importGroups}
                disabled={busy}
                onChange={(e) => setImportGroups(e.target.checked)}
              />
            }
            label="구글 라벨을 고객 그룹으로 가져오기"
          />
        </div>

        {preview?.groups?.length > 0 && (
          <Box sx={{ mt: 1.5, display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
            <TextField
              select
              size="small"
              label="구글 라벨 필터"
              value={groupFilter}
              disabled={busy}
              onChange={(e) => setGroupFilter(e.target.value)}
              sx={{ minWidth: 210 }}
            >
              <MenuItem value="">전체 연락처</MenuItem>
              {preview.groups.map((g) => (
                <MenuItem key={g.resource_name} value={g.resource_name}>
                  {g.name} ({g.count})
                </MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              label="가져올 기본 고객 구분 (선택)"
              placeholder="예: 지인, 기존고객"
              value={customerCategory}
              disabled={busy}
              onChange={(e) => setCustomerCategory(e.target.value)}
              inputProps={{ maxLength: 40 }}
              sx={{ minWidth: 210 }}
            />
          </Box>
        )}
      </section>

      {error && (
        <Alert severity="error" onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      {commitResult && (
        <Alert
          severity={commitResult.summary?.failed > 0 ? "warning" : "success"}
          onClose={() => setCommitResult(null)}
        >
          구글 연락처 내려받기 완료 — 신규 <strong>{commitResult.summary?.created || 0}명</strong> ·
          업데이트 <strong>{commitResult.summary?.updated || 0}명</strong>
          {commitResult.summary?.groups_updated > 0
            ? ` · 그룹 ${commitResult.summary.groups_updated}개 반영`
            : ""}
          {commitResult.summary?.failed > 0 ? ` · 실패 ${commitResult.summary.failed}건` : ""}
          {commitResult.results?.some((r) => r.status === "FAILED") && (
            <ul className="crm-google-failure-list" style={{ marginTop: 6 }}>
              {commitResult.results
                .filter((r) => r.status === "FAILED")
                .slice(0, 10)
                .map((r) => (
                  <li key={r.resource_name}>
                    <strong>{r.name}</strong> ({r.alias || "대화명 없음"}): {r.message || r.error}
                  </li>
                ))}
            </ul>
          )}
        </Alert>
      )}

      {preview && (
        <section className="crm-google-card">
          <div className="crm-google-import-summary">
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
              <Chip
                size="small"
                color={preview.ai_used ? "success" : "default"}
                icon={<AutoAwesomeRoundedIcon />}
                label={preview.ai_used ? "AI 이름 추출 완료" : "기본 이름 추출 적용"}
              />
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                총 {preview.summary.total}명 (신규 {preview.summary.new_count} · 기존연동{" "}
                {preview.summary.linked_count} · 번호중복 {preview.summary.duplicate_phone_count} ·
                대화명중복 {preview.summary.duplicate_alias_count}
                {preview.summary.filtered_out_no_phone > 0
                  ? ` · 번호없음 제외 ${preview.summary.filtered_out_no_phone}`
                  : ""}
                )
              </Typography>
            </Stack>
            {preview.ai_fallback_reason && (
              <Typography variant="caption" color="warning.main" display="block" sx={{ mt: 0.5 }}>
                일부 또는 전체 항목에 기본 이름 추출 규칙이 적용되었습니다 ({preview.ai_fallback_reason}).
                필요 시 아래 표에서 호칭을 직접 수정해 주세요.
              </Typography>
            )}
          </div>

          <div className="crm-google-preview-toolbar">
            <div className="crm-google-filter-pills">
              <Button
                size="small"
                variant={filterTab === "ALL" ? "contained" : "outlined"}
                onClick={() => setFilterTab("ALL")}
              >
                전체 {rows.length}
              </Button>
              <Button
                size="small"
                variant={filterTab === "NEW" ? "contained" : "outlined"}
                color="success"
                onClick={() => setFilterTab("NEW")}
              >
                신규 {rows.filter((r) => r.status === "NEW").length}
              </Button>
              <Button
                size="small"
                variant={filterTab === "DUPLICATE" ? "contained" : "outlined"}
                color="warning"
                onClick={() => setFilterTab("DUPLICATE")}
              >
                기존·중복 {rows.filter((r) => r.status !== "NEW").length}
              </Button>
              <Button
                size="small"
                variant={filterTab === "SELECTED" ? "contained" : "outlined"}
                onClick={() => setFilterTab("SELECTED")}
              >
                선택됨 {selectedRows.length}
              </Button>
            </div>

            <div className="crm-google-bulk-actions">
              <TextField
                size="small"
                placeholder="이름·대화명·전화번호 검색"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{ minWidth: 190 }}
              />
              <Button size="small" variant="outlined" onClick={selectOnlyNew}>
                신규 전체 선택
              </Button>
              <Button size="small" variant="outlined" onClick={clearAll}>
                선택 해제
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<CleaningServicesRoundedIcon />}
                onClick={deduplicateSelectedAliases}
                data-disabled-reason="처리할 항목을 한 개 이상 선택해 주세요."
                disabled={selectedRows.length === 0}
              >
                중복 대화명 자동 정리
              </Button>
            </div>
          </div>

          {filteredRows.length === 0 ? (
            <Alert severity="info">조건에 맞는 구글 연락처가 없습니다.</Alert>
          ) : (
            <div className="crm-google-import-list">
              {filteredRows.map((row) => {
                const aliasTrim = (row.alias || "").trim();
                const isAliasDupInBatch = row.selected && aliasTrim && (aliasCounts.get(aliasTrim) || 0) > 1;
                return (
                  <div
                    key={row.resource_name}
                    className={`crm-google-import-row${row.selected ? " is-selected" : ""}${row.status !== "NEW" ? " is-existing" : ""}`}
                  >
                    <div className="crm-google-import-row-head">
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Checkbox
                          size="small"
                          checked={Boolean(row.selected)}
                          onChange={(e) =>
                            updateRow(row.resource_name, { selected: e.target.checked })
                          }
                        />
                        <Chip
                          size="small"
                          label={statusLabel(row.status)}
                          color={statusColor(row.status)}
                        />
                        <strong className="crm-google-import-rawname">
                          {row.google_name || "(이름 없음)"}
                        </strong>
                        {row.phone && <span className="crm-google-phone">{row.phone}</span>}
                        {row.google_groups?.map((g) => (
                          <Chip key={g} size="small" variant="outlined" label={g} />
                        ))}
                      </Stack>

                      {row.existing_customer_id && (
                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                          <Typography variant="caption" color="text.secondary" fontWeight={700}>
                            기존 고객: {row.existing_customer_name}
                            {row.existing_customer_alias ? ` (${row.existing_customer_alias})` : ""}
                          </Typography>
                          {row.selected && (
                            <ToggleButtonGroup
                              exclusive
                              size="small"
                              value={row.mode}
                              onChange={(_, val) => {
                                if (val) updateRow(row.resource_name, { mode: val });
                              }}
                            >
                              <ToggleButton value="UPDATE">기존 업데이트</ToggleButton>
                              <ToggleButton value="CREATE">새로 추가</ToggleButton>
                            </ToggleButtonGroup>
                          )}
                        </Stack>
                      )}
                    </div>

                    <div className="crm-google-import-fields">
                      <TextField
                        size="small"
                        label="카톡대화명 (구글 연락처 이름)"
                        value={row.alias}
                        disabled={!row.selected || busy}
                        onChange={(e) =>
                          updateRow(row.resource_name, { alias: e.target.value })
                        }
                        inputProps={{ maxLength: 20 }}
                        error={Boolean(isAliasDupInBatch)}
                        helperText={
                          isAliasDupInBatch
                            ? "선택 목록 내 대화명 중복 (자동 정리 권장)"
                            : row.alias_truncated
                              ? "20자 초과로 앞 20자 적용 (수정 가능)"
                              : `${(row.alias || "").length}/20자`
                        }
                      />
                      <TextField
                        size="small"
                        label="보조개 이름(호칭 · AI 추출)"
                        value={row.name}
                        disabled={!row.selected || busy}
                        onChange={(e) =>
                          updateRow(row.resource_name, { name: e.target.value })
                        }
                        inputProps={{ maxLength: 100 }}
                        error={Boolean(row.selected && !(row.name || "").trim())}
                        helperText={
                          row.selected && !(row.name || "").trim()
                            ? "이름(호칭)은 필수입니다."
                            : row.google_nickname
                              ? `구글 닉네임: ${row.google_nickname}`
                              : "필요 시 직접 수정 가능"
                        }
                      />
                    </div>

                    {(row.birthday || row.address || row.memo) && (
                      <div className="crm-google-new-extras">
                        {[
                          row.birthday ? `생일 ${row.birthday}` : "",
                          row.address ? `주소 ${row.address}` : "",
                          row.memo ? `메모 ${row.memo.slice(0, 60)}` : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <Box
            sx={{
              mt: 2,
              pt: 1.5,
              borderTop: "1px solid var(--cr-line)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1.5,
              flexWrap: "wrap",
            }}
          >
            <Typography variant="caption" color="text.secondary" fontWeight={800}>
              선택 {selectedRows.length}명 · 신규{" "}
              {selectedRows.filter((r) => !r.existing_customer_id || r.mode === "CREATE").length}명 ·
              기존 업데이트{" "}
              {selectedRows.filter((r) => r.existing_customer_id && r.mode === "UPDATE").length}명
            </Typography>
            <Button
              variant="contained"
              className="crm-customer-primary"
              startIcon={
                committing ? <CircularProgress size={16} color="inherit" /> : <DownloadRoundedIcon />
              }
              aria-busy={Boolean(busy)} data-disabled-reason="처리할 항목을 한 개 이상 선택해 주세요."
              disabled={busy || selectedRows.length === 0}
              onClick={handleCommit}
            >
              {committing
                ? "내려받는 중…"
                : `선택한 ${selectedRows.length}명 보조개에 내려받기`}
            </Button>
          </Box>
        </section>
      )}
    </Stack>
  );
}
