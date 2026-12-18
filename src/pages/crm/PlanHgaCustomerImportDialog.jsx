/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import ContactsOutlinedIcon from "@mui/icons-material/ContactsOutlined";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import { formatPhone } from "./crm-utils";
import { PlanHgaBetaBadge, PlanHgaTwoFactorPanel } from "./PlanHgaDialogs";
import {
  PLANHGA_ALIAS_TOKENS,
  buildBatchPlanHgaAliases,
  fetchPlanHgaDistributedCustomers,
  importPlanHgaCustomers,
  planhgaError,
  startPlanHgaAuth,
} from "@/services/planhga-service";

function kstDateOffset(daysAgo = 0) {
  const now = new Date();
  const kstMs = now.getTime() + 9 * 60 * 60 * 1000 - daysAgo * 24 * 60 * 60 * 1000;
  return new Date(kstMs).toISOString().slice(0, 10);
}

const GENDER_OPTIONS = [
  { value: "UNKNOWN", label: "미확인" },
  { value: "FEMALE", label: "여성" },
  { value: "MALE", label: "남성" },
];

const QUICK_RANGES = [
  { label: "최근 2일", days: 2 },
  { label: "최근 7일", days: 7 },
  { label: "최근 30일", days: 30 },
];

function toEditableRow(item) {
  return {
    customer_seq: item.customer_seq,
    custno: item.custno || "",
    withdraw_gbn: item.withdraw_gbn || "",
    withdraw_gbn_nm: item.withdraw_gbn_nm || "",
    new_db_ymd: item.new_db_ymd || "",
    business_status_nm: item.business_status_nm || "",
    already_registered: Boolean(item.already_registered),
    existing_customer_id: item.existing_customer_id || null,
    existing_customer_name: item.existing_customer_name || "",
    match_reason: item.match_reason || null,
    is_redistributed: Boolean(item.is_redistributed),
    first_memo_emp_nm: item.first_memo_emp_nm || "",
    first_memo_dtm: item.first_memo_dtm || "",
    name: item.name || "",
    phone: formatPhone(item.phone || ""),
    phone_masked: item.phone_masked || "",
    birth_raw: item.birth_raw || "",
    birth_year: item.birth_year || "",
    gender: item.gender || "UNKNOWN",
    address: item.address || "",
    area_nm: item.area_nm || "",
    region: item.region || "",
    source: item.source || "",
    source_short: item.source_short || "",
    campaign_no: item.campaign_no || "",
    campaign_nm: item.campaign_nm || "",
    received_raw: item.received_raw || item.new_db_ymd || "",
    stage: item.stage || "UNCONTACTED",
    memo: item.memo || "",
    memo_count: item.memo_count || 0,
    alias: item.suggested_alias || "",
  };
}

function formatRegisteredLabel(row) {
  const suffix = row.existing_customer_name ? ` · ${row.existing_customer_name}` : "";
  if (row.match_reason === "linked") return `기존 연동됨${suffix}`;
  if (row.match_reason === "phone") return `연락처 일치${suffix}`;
  if (row.match_reason === "name_birth") return `이름·생년월일 일치${suffix}`;
  return `등록됨${suffix}`;
}

export default function PlanHgaCustomerImportDialog({
  open,
  status,
  googleConnected = false,
  onClose,
  onStatusChange,
  onOpenSetup,
  onImported,
  onOpenGoogleContacts,
}) {
  const mobile = useMediaQuery("(max-width: 900px)");
  const [startDate, setStartDate] = useState(() => kstDateOffset(2));
  const [endDate, setEndDate] = useState(() => kstDateOffset(0));
  const [query, setQuery] = useState("");
  const [activeDays, setActiveDays] = useState(2);
  const [redistributedOnly, setRedistributedOnly] = useState(false);
  const [includeRegistered, setIncludeRegistered] = useState(false);

  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [needs2FA, setNeeds2FA] = useState(false);
  const [startingAuth, setStartingAuth] = useState(false);
  const [verifyingAuth, setVerifyingAuth] = useState(false);
  const [pendingInfo, setPendingInfo] = useState(null);

  const [rows, setRows] = useState([]);
  const [selectedSeqs, setSelectedSeqs] = useState([]);
  const [existingAliases, setExistingAliases] = useState([]);
  const [aliasPattern, setAliasPattern] = useState(null);
  const [aliasTemplate, setAliasTemplate] = useState("{이름} {유입처} {출생2자리} {지역}");
  const [importMemos, setImportMemos] = useState(true);
  const [listMeta, setListMeta] = useState({
    fetchedTotal: 0,
    alreadyRegisteredCount: 0,
    allSynced: false,
    myName: "",
  });

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [importResult, setImportResult] = useState(null);

  const loadList = useCallback(
    async ({ sDate, eDate, searchQuery, nextRedistributedOnly, nextIncludeRegistered } = {}) => {
      const resolvedRedistributed =
        typeof nextRedistributedOnly === "boolean" ? nextRedistributedOnly : redistributedOnly;
      const resolvedIncludeRegistered =
        typeof nextIncludeRegistered === "boolean" ? nextIncludeRegistered : includeRegistered;
      setRedistributedOnly(resolvedRedistributed);
      setIncludeRegistered(resolvedIncludeRegistered);
      setLoading(true);
      setError("");
      setNotice("");
      setNeeds2FA(false);
      setImportResult(null);
      try {
        const res = await fetchPlanHgaDistributedCustomers({
          start_date: sDate || startDate,
          end_date: eDate || endDate,
          query: searchQuery ?? query,
          include_details: true,
          redistributed_only: resolvedRedistributed,
          exclude_registered: !resolvedIncludeRegistered,
        });
        const seenSeqs = new Set();
        const dedupedItems = [];
        for (const item of res.items || []) {
          const seq = String(item?.customer_seq || "").trim();
          if (seq) {
            if (seenSeqs.has(seq)) continue;
            seenSeqs.add(seq);
          }
          dedupedItems.push(item);
        }
        const editable = dedupedItems.map(toEditableRow);
        setRows(editable);
        setSelectedSeqs(editable.filter((r) => !r.already_registered).map((r) => r.customer_seq));
        setExistingAliases(res.existing_aliases || []);
        setAliasPattern(res.alias_pattern || null);
        setListMeta({
          fetchedTotal: res.fetched_total ?? editable.length,
          alreadyRegisteredCount: res.already_registered_count ?? 0,
          allSynced: Boolean(res.all_synced),
          myName: res.my_name || "",
        });
        if (res.alias_pattern?.template) {
          setAliasTemplate(res.alias_pattern.template);
        }
        if (res.connection) {
          onStatusChange?.(res.connection);
        }
      } catch (err) {
        const detail = err?.response?.data?.detail;
        if (detail === "planhga_session_expired" || detail === "planhga_not_configured") {
          setNeeds2FA(true);
        } else {
          setError(planhgaError(err));
        }
      } finally {
        setLoading(false);
      }
    },
    [endDate, includeRegistered, onStatusChange, query, redistributedOnly, startDate],
  );

  useEffect(() => {
    if (!open) return;
    const s = kstDateOffset(2);
    const e = kstDateOffset(0);
    setStartDate(s);
    setEndDate(e);
    setActiveDays(2);
    setRedistributedOnly(false);
    setIncludeRegistered(false);
    setQuery("");
    setRows([]);
    setSelectedSeqs([]);
    setListMeta({ fetchedTotal: 0, alreadyRegisteredCount: 0, allSynced: false, myName: "" });
    setPendingInfo(null);
    setImportResult(null);
    setNotice("");
    setError("");
    if (status?.configured) {
      loadList({
        sDate: s,
        eDate: e,
        searchQuery: "",
        nextRedistributedOnly: false,
        nextIncludeRegistered: false,
      });
    } else {
      setNeeds2FA(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, status?.configured]);

  async function handleStartAuth() {
    setStartingAuth(true);
    setError("");
    try {
      const res = await startPlanHgaAuth();
      if (res.connection) onStatusChange?.(res.connection);
      if (res.status === "PENDING_2FA") {
        setPendingInfo(res);
      } else {
        setPendingInfo(null);
        setNeeds2FA(false);
        await loadList({ sDate: startDate, eDate: endDate, searchQuery: query });
      }
    } catch (err) {
      setError(planhgaError(err));
    } finally {
      setStartingAuth(false);
    }
  }

  function handleQuickRange(days) {
    const s = kstDateOffset(days);
    const e = kstDateOffset(0);
    setActiveDays(days);
    setStartDate(s);
    setEndDate(e);
    loadList({ sDate: s, eDate: e, searchQuery: query });
  }

  function updateRow(seq, key, value) {
    setRows((prev) =>
      prev.map((row) => (row.customer_seq === seq ? { ...row, [key]: value } : row)),
    );
  }

  function toggleRow(seq) {
    setSelectedSeqs((prev) =>
      prev.includes(seq) ? prev.filter((id) => id !== seq) : [...prev, seq],
    );
  }

  const selectedSet = useMemo(() => new Set(selectedSeqs), [selectedSeqs]);
  const selectedRows = useMemo(
    () => rows.filter((r) => selectedSet.has(r.customer_seq)),
    [rows, selectedSet],
  );

  const existingAliasSet = useMemo(
    () =>
      new Set(
        existingAliases.map((a) => String(a || "").trim().replace(/\s+/g, " ").toLowerCase()),
      ),
    [existingAliases],
  );

  const selectedAliasCounts = useMemo(() => {
    const counts = {};
    for (const row of selectedRows) {
      const key = String(row.alias || "").trim().replace(/\s+/g, " ").toLowerCase();
      if (!key) continue;
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [selectedRows]);

  function getAliasConflict(row) {
    const key = String(row.alias || "").trim().replace(/\s+/g, " ").toLowerCase();
    if (!key) return "";
    if ((!row.already_registered || selectedSet.has(row.customer_seq)) && existingAliasSet.has(key)) {
      return "이미 등록된 대화명과 중복됩니다.";
    }
    if (selectedSet.has(row.customer_seq) && (selectedAliasCounts[key] || 0) > 1) {
      return "선택된 목록 내 대화명이 중복됩니다.";
    }
    return "";
  }

  function handleApplyBatchAlias() {
    if (!selectedRows.length) {
      setError("대화명을 일괄 생성할 고객을 먼저 선택해 주세요.");
      return;
    }
    const updates = buildBatchPlanHgaAliases(aliasTemplate, rows, selectedSeqs, existingAliases);
    setRows((prev) =>
      prev.map((r) =>
        Object.hasOwn(updates, r.customer_seq) ? { ...r, alias: updates[r.customer_seq] } : r,
      ),
    );
    setNotice(`선택한 ${selectedRows.length}명의 카카오톡 대화명을 패턴에 맞춰 생성했습니다.`);
    setError("");
  }

  function handleInsertToken(token) {
    setAliasTemplate((prev) => (prev ? `${prev.trimEnd()} ${token}` : token));
  }

  async function handleImport() {
    if (!selectedRows.length || importing) return;
    const emptyName = selectedRows.find((r) => !String(r.name || "").trim());
    if (emptyName) {
      setError("고객명이 비어 있는 행이 있습니다.");
      return;
    }
    setImporting(true);
    setError("");
    setNotice("");
    try {
      const payload = selectedRows.map((r) => ({
        customer_seq: r.customer_seq,
        custno: r.custno,
        withdraw_gbn: r.withdraw_gbn,
        withdraw_gbn_nm: r.withdraw_gbn_nm,
        name: r.name.trim(),
        alias: r.alias.trim().slice(0, 20),
        phone: String(r.phone || "").replace(/\D/g, ""),
        birth_raw: r.birth_raw.trim(),
        gender: r.gender || "UNKNOWN",
        address: r.address.trim(),
        region: r.region.trim(),
        source: r.source.trim(),
        received_raw: r.received_raw.trim(),
        stage: r.stage || "UNCONTACTED",
        memo: r.memo.trim(),
        tags: r.source_short ? ["PlanHGA", r.source_short] : ["PlanHGA"],
        import_memos: Boolean(importMemos),
        campaign_no: r.campaign_no || "",
        campaign_nm: r.campaign_nm || "",
      }));
      const res = await importPlanHgaCustomers(payload);
      setImportResult(res);
      if (res.created_count > 0) {
        const createdSeqSet = new Set();
        for (const item of selectedRows) {
          const failed = (res.errors || []).some((e) => e.customer_seq === item.customer_seq);
          if (!failed) createdSeqSet.add(item.customer_seq);
        }
        const newlyRegisteredCount = rows.filter(
          (r) => createdSeqSet.has(r.customer_seq) && !r.already_registered,
        ).length;
        const remainingRows = rows.filter((r) => !createdSeqSet.has(r.customer_seq));
        setRows(remainingRows);
        setSelectedSeqs((prev) => prev.filter((seq) => !createdSeqSet.has(seq)));
        setListMeta((prev) => {
          const nextAlready = prev.alreadyRegisteredCount + newlyRegisteredCount;
          return {
            ...prev,
            alreadyRegisteredCount: nextAlready,
            allSynced: Boolean(!includeRegistered && prev.fetchedTotal > 0 && remainingRows.length === 0),
          };
        });
        setExistingAliases((prev) => [
          ...prev,
          ...(res.created || []).map((c) => c.alias).filter(Boolean),
        ]);
        onImported?.(res);
      }
    } catch (err) {
      const detail = err?.response?.data?.detail;
      if (detail === "planhga_session_expired") {
        setNeeds2FA(true);
      } else {
        setError(planhgaError(err));
      }
    } finally {
      setImporting(false);
    }
  }

  return (
    <Dialog open={open} onClose={importing ? undefined : onClose} fullWidth maxWidth="xl">
      <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
          <Typography component="span" variant="h6" fontWeight={850}>
            PlanHGA 분배 고객 일괄 불러오기
          </Typography>
          <PlanHgaBetaBadge />
          <Chip size="small" color="primary" variant="outlined" label={`${startDate} ~ ${endDate}`} />
        </Stack>
        <IconButton size="small" aria-label="닫기" onClick={onClose} data-disabled-reason="가져오기가 진행 중입니다. 완료 후 다시 시도해 주세요." disabled={importing}>
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <Stack spacing={2}>
          {!status?.configured ? (
            <Alert
              severity="info"
              action={
                <Button
                  size="small"
                  variant="contained"
                  onClick={() => {
                    onClose?.();
                    onOpenSetup?.();
                  }}
                >
                  계정 설정
                </Button>
              }
            >
              먼저 PlanHGA 계정을 설정해 주세요.
            </Alert>
          ) : needs2FA ? (
            <PlanHgaTwoFactorPanel
              pendingInfo={pendingInfo}
              onStartAuth={handleStartAuth}
              onAuthenticated={async (res) => {
                if (res.connection) onStatusChange?.(res.connection);
                setPendingInfo(null);
                setNeeds2FA(false);
                await loadList({ sDate: startDate, eDate: endDate, searchQuery: query });
              }}
              starting={startingAuth}
              verifying={verifyingAuth}
              setVerifying={setVerifyingAuth}
              error={error}
              setError={setError}
            />
          ) : null}

          {status?.configured && !needs2FA && (
            <>
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                <Stack spacing={1.5}>
                  <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                    <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ mr: 0.5 }}>
                      분배 기간
                    </Typography>
                    {QUICK_RANGES.map((preset) => (
                      <Chip
                        key={preset.days}
                        size="small"
                        label={preset.label}
                        color={activeDays === preset.days ? "primary" : "default"}
                        variant={activeDays === preset.days ? "filled" : "outlined"}
                        onClick={() => handleQuickRange(preset.days)}
                      />
                    ))}
                    <Typography variant="caption" color="text.secondary" sx={{ ml: "auto" }}>
                      PlanHGA 정책상 최근 120일 이내만 조회됩니다.
                    </Typography>
                  </Stack>

                  <Stack direction={{ xs: "column", md: "row" }} spacing={1.25} alignItems={{ md: "center" }}>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} sx={{ flexShrink: 0 }}>
                      <TextField
                        size="small"
                        type="date"
                        label="시작일"
                        value={startDate}
                        InputLabelProps={{ shrink: true }}
                        sx={{
                          width: { xs: "100%", sm: 172 },
                          minWidth: { sm: 172 },
                          flexShrink: 0,
                          "& input": { fontVariantNumeric: "tabular-nums" },
                        }}
                        onChange={(e) => {
                          setActiveDays(null);
                          setStartDate(e.target.value);
                        }}
                      />
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ display: { xs: "none", sm: "block" }, px: 0.25, flexShrink: 0 }}
                      >
                        ~
                      </Typography>
                      <TextField
                        size="small"
                        type="date"
                        label="종료일"
                        value={endDate}
                        InputLabelProps={{ shrink: true }}
                        sx={{
                          width: { xs: "100%", sm: 172 },
                          minWidth: { sm: 172 },
                          flexShrink: 0,
                          "& input": { fontVariantNumeric: "tabular-nums" },
                        }}
                        onChange={(e) => {
                          setActiveDays(null);
                          setEndDate(e.target.value);
                        }}
                      />
                    </Stack>
                    <TextField
                      size="small"
                      fullWidth
                      label="고객명 / 전화번호 필터 (선택)"
                      placeholder="예: 홍길동 또는 1368"
                      value={query}
                      sx={{ flex: 1, minWidth: { xs: "100%", md: 200 } }}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          loadList({ sDate: startDate, eDate: endDate, searchQuery: query });
                        }
                      }}
                    />
                    <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }} flexWrap="wrap" useFlexGap>
                      <Button
                        variant={redistributedOnly ? "outlined" : "contained"}
                        data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={loading || importing}
                        startIcon={loading && !redistributedOnly ? <CircularProgress size={16} color="inherit" /> : <SearchRoundedIcon />}
                        onClick={() =>
                          loadList({ sDate: startDate, eDate: endDate, searchQuery: query, nextRedistributedOnly: false })
                        }
                        sx={{ flexShrink: 0, minWidth: 92, height: 40 }}
                      >
                        {loading && !redistributedOnly ? "불러오는 중..." : "전체 조회"}
                      </Button>
                      <Button
                        variant={redistributedOnly ? "contained" : "outlined"}
                        color="secondary"
                        data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={loading || importing}
                        startIcon={loading && redistributedOnly ? <CircularProgress size={16} color="inherit" /> : null}
                        onClick={() =>
                          loadList({ sDate: startDate, eDate: endDate, searchQuery: query, nextRedistributedOnly: true })
                        }
                        sx={{ flexShrink: 0, height: 40, fontWeight: 700 }}
                      >
                        {loading && redistributedOnly ? "불러오는 중..." : "재분배 고객만 불러오기"}
                      </Button>
                    </Stack>
                  </Stack>
                </Stack>
              </Paper>

              <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, bgcolor: "#F8FAFC", borderColor: "#E2E8F0" }}>
                <Stack spacing={1.5}>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} justifyContent="space-between">
                    <Stack direction="row" spacing={0.75} alignItems="center">
                      <AutoAwesomeRoundedIcon color="primary" fontSize="small" />
                      <Typography variant="subtitle2" fontWeight={800}>
                        카카오톡 대화명 일괄 만들기
                      </Typography>
                    </Stack>
                    {aliasPattern?.detected && (
                      <Chip
                        size="small"
                        label={`내 패턴 감지 · ${aliasPattern.matched_count}/${aliasPattern.sample_count}명 일치`}
                        sx={{
                          alignSelf: { xs: "flex-start", sm: "center" },
                          bgcolor: "#ECFDF5",
                          color: "#065F46",
                          fontWeight: 700,
                          border: "1px solid #A7F3D0",
                        }}
                      />
                    )}
                  </Stack>

                  {aliasPattern?.examples?.length > 0 && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                      기존 예시: {aliasPattern.examples.join(" · ")}
                    </Typography>
                  )}

                  <Stack direction={{ xs: "column", md: "row" }} spacing={1.25} alignItems={{ md: "flex-start" }}>
                    <TextField
                      size="small"
                      fullWidth
                      label="대화명 패턴 템플릿"
                      helperText="최대 20자 자동 맞춤 · 기존 대화명 중복 시 자동 회피"
                      value={aliasTemplate}
                      sx={{ "& .MuiOutlinedInput-root": { bgcolor: "#FFFFFF" } }}
                      onChange={(e) => setAliasTemplate(e.target.value)}
                    />
                    <Button
                      variant="outlined"
                      aria-busy={Boolean(loading || importing)} data-disabled-reason={importing || loading ? '고객 정보를 처리하고 있습니다.' : "처리할 항목을 한 개 이상 선택해 주세요."}
                      disabled={!selectedRows.length || loading || importing}
                      onClick={handleApplyBatchAlias}
                      sx={{ flexShrink: 0, height: 40, fontWeight: 700, bgcolor: "#FFFFFF" }}
                    >
                      선택 {selectedRows.length}명 일괄 적용
                    </Button>
                  </Stack>

                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: { xs: "1fr", sm: "72px 1fr" },
                      alignItems: "center",
                      rowGap: 1,
                      columnGap: 1.5,
                    }}
                  >
                    <Typography variant="caption" fontWeight={700} color="text.secondary">
                      변수 추가
                    </Typography>
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                      {PLANHGA_ALIAS_TOKENS.map((tok) => (
                        <Chip
                          key={tok}
                          size="small"
                          label={tok}
                          onClick={() => handleInsertToken(tok)}
                          sx={{
                            cursor: "pointer",
                            bgcolor: "#FFFFFF",
                            border: "1px solid #CBD5E1",
                            color: "#334155",
                            borderRadius: 1.5,
                            fontFamily: "monospace",
                          }}
                        />
                      ))}
                    </Stack>

                    {aliasPattern?.presets?.length > 0 && (
                      <>
                        <Typography variant="caption" fontWeight={700} color="text.secondary">
                          추천 형식
                        </Typography>
                        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                          {aliasPattern.presets.map((preset) => (
                            <Chip
                              key={preset}
                              size="small"
                              label={preset}
                              color={aliasTemplate === preset ? "primary" : "default"}
                              variant={aliasTemplate === preset ? "filled" : "outlined"}
                              onClick={() => setAliasTemplate(preset)}
                              sx={{
                                cursor: "pointer",
                                ...(aliasTemplate === preset ? {} : { bgcolor: "#FFFFFF" }),
                              }}
                            />
                          ))}
                        </Stack>
                      </>
                    )}
                  </Box>
                </Stack>
              </Paper>

              {notice && <Alert severity="success">{notice}</Alert>}
              {error && <Alert severity="error">{error}</Alert>}

              {importResult && (
                <Alert
                  severity={importResult.failed_count ? "warning" : "success"}
                  icon={<CheckCircleOutlineRoundedIcon />}
                >
                  <Stack spacing={1}>
                    <Typography variant="body2" fontWeight={700}>
                      고객 일괄 등록 결과: 성공 {importResult.created_count}명
                      {importResult.failed_count > 0 ? ` · 실패 ${importResult.failed_count}명` : ""}
                    </Typography>
                    {importResult.errors?.length > 0 && (
                      <Typography variant="caption" component="div">
                        {importResult.errors.map((e) => `${e.name}: ${e.message}`).join(" / ")}
                      </Typography>
                    )}
                    {importResult.created?.length > 0 && googleConnected && (
                      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }}>
                        <Typography variant="body2">
                          구글 연락처가 연동되어 있습니다. 방금 등록한 {importResult.created.length}명을 구글 연락처에도 등록할까요?
                        </Typography>
                        <Button
                          size="small"
                          variant="contained"
                          startIcon={<ContactsOutlinedIcon />}
                          onClick={() => onOpenGoogleContacts?.(importResult.created)}
                          sx={{ alignSelf: "flex-start" }}
                        >
                          구글 연락처에 등록하기
                        </Button>
                      </Stack>
                    )}
                  </Stack>
                </Alert>
              )}

              <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} spacing={1}>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                  <Typography variant="subtitle2" fontWeight={800}>
                    {includeRegistered
                      ? `분배 고객 ${rows.length}명 (신규 ${rows.filter((r) => !r.already_registered).length}명)`
                      : `신규 분배 고객 ${rows.length}명`}
                  </Typography>
                  {listMeta.alreadyRegisteredCount > 0 && (
                    <Chip
                      size="small"
                      color={includeRegistered ? "primary" : "default"}
                      variant={includeRegistered ? "filled" : "outlined"}
                      clickable={!loading && !importing}
                      data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={loading || importing}
                      label={
                        includeRegistered
                          ? `이미 등록된 ${listMeta.alreadyRegisteredCount}명 포함 중 · 숨기기`
                          : `이미 등록된 ${listMeta.alreadyRegisteredCount}명 제외됨 · 포함 보기`
                      }
                      onClick={() =>
                        loadList({
                          sDate: startDate,
                          eDate: endDate,
                          searchQuery: query,
                          nextIncludeRegistered: !includeRegistered,
                        })
                      }
                    />
                  )}
                  {redistributedOnly && (
                    <Chip
                      size="small"
                      color="secondary"
                      variant="outlined"
                      label={`재분배 필터 (최초 상담자 ≠ ${listMeta.myName || "본인"})`}
                    />
                  )}
                  {rows.length > 0 && (
                    <>
                      <Chip size="small" label={`선택됨 ${selectedSeqs.length}명`} color="primary" />
                      <Button size="small" onClick={() => setSelectedSeqs(rows.map((r) => r.customer_seq))}>
                        전체 선택
                      </Button>
                      <Button size="small" color="inherit" onClick={() => setSelectedSeqs([])}>
                        선택 해제
                      </Button>
                    </>
                  )}
                </Stack>
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={importMemos}
                      onChange={(e) => setImportMemos(e.target.checked)}
                    />
                  }
                  label={<Typography variant="caption">기존 PlanHGA 상담 이력도 함께 가져오기</Typography>}
                />
              </Stack>

              {loading && !rows.length ? (
                <Stack alignItems="center" spacing={1} py={5}>
                  <CircularProgress size={28} />
                  <Typography variant="body2" color="text.secondary">
                    {redistributedOnly
                      ? "PlanHGA에서 최초 상담자가 다른 재분배 고객을 조회하는 중입니다..."
                      : "PlanHGA에서 분배 고객 및 상세 정보를 불러오는 중입니다..."}
                  </Typography>
                </Stack>
              ) : listMeta.allSynced && !rows.length ? (
                <Alert
                  severity="success"
                  icon={<CheckCircleOutlineRoundedIcon />}
                  sx={{ py: 2 }}
                  action={
                    <Button
                      size="small"
                      color="inherit"
                      variant="outlined"
                      data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={loading || importing}
                      onClick={() =>
                        loadList({
                          sDate: startDate,
                          eDate: endDate,
                          searchQuery: query,
                          nextIncludeRegistered: true,
                        })
                      }
                      sx={{ whiteSpace: "nowrap", fontWeight: 700 }}
                    >
                      제외된 {listMeta.alreadyRegisteredCount}명 확인 / 다시 가져오기
                    </Button>
                  }
                >
                  <Typography variant="subtitle2" fontWeight={800}>
                    이미 다 동기화되어 있습니다.
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    선택한 기간의 {redistributedOnly ? "재분배 " : ""}분배 고객 {listMeta.fetchedTotal}명이 모두 내 고객 리스트에 등록되어 있습니다.
                    (같은 연락처·이름의 기존 고객이 남아 있으면 제외되며, 우측 버튼으로 확인 후 다시 가져올 수 있습니다.)
                  </Typography>
                </Alert>
              ) : !rows.length ? (
                <Paper variant="outlined" sx={{ p: 4, textAlign: "center", borderRadius: 2 }}>
                  <Typography variant="body2" color="text.secondary">
                    {redistributedOnly
                      ? "해당 기간에 최초 상담 이력이 다른 담당자인 재분배 고객이 없습니다."
                      : "해당 기간에 새로 불러올 분배 고객이 없습니다. 상단에서 기간을 변경해 다시 조회해 주세요."}
                  </Typography>
                </Paper>
              ) : mobile ? (
                <Stack spacing={1.5} sx={{ maxHeight: 480, overflowY: "auto", pr: 0.5 }}>
                  {rows.map((row) => {
                    const checked = selectedSet.has(row.customer_seq);
                    const conflictMsg = getAliasConflict(row);
                    return (
                      <Paper
                        key={row.customer_seq}
                        variant="outlined"
                        sx={{
                          p: 1.5,
                          borderRadius: 2,
                          borderColor: checked ? "primary.main" : "divider",
                          bgcolor: checked ? "#F0FDF4" : "background.paper",
                        }}
                      >
                        <Stack spacing={1.25}>
                          <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                            <Stack direction="row" alignItems="center" spacing={0.5}>
                              <Checkbox
                                size="small"
                                checked={checked}
                                onChange={() => toggleRow(row.customer_seq)}
                              />
                              <Typography variant="subtitle2" fontWeight={800}>
                                {row.name || "(이름 없음)"}
                              </Typography>
                              {row.is_redistributed && (
                                <Chip
                                  size="small"
                                  color="secondary"
                                  variant="outlined"
                                  label={`재분배 · 최초 ${row.first_memo_emp_nm}`}
                                />
                              )}
                              {row.already_registered && (
                                <Chip size="small" color="warning" label={formatRegisteredLabel(row)} />
                              )}
                            </Stack>
                            <Typography variant="caption" color="text.secondary">
                              {row.new_db_ymd} {row.business_status_nm ? `· ${row.business_status_nm}` : ""}
                            </Typography>
                          </Stack>

                          <Divider />

                          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
                            <TextField
                              size="small"
                              label="고객명"
                              value={row.name}
                              onChange={(e) => updateRow(row.customer_seq, "name", e.target.value)}
                            />
                            <TextField
                              size="small"
                              select
                              label="성별"
                              value={row.gender}
                              onChange={(e) => updateRow(row.customer_seq, "gender", e.target.value)}
                            >
                              {GENDER_OPTIONS.map((opt) => (
                                <MenuItem key={opt.value} value={opt.value}>
                                  {opt.label}
                                </MenuItem>
                              ))}
                            </TextField>
                            <TextField
                              size="small"
                              label="연락처"
                              placeholder={row.phone_masked || "010-0000-0000"}
                              value={row.phone}
                              onChange={(e) =>
                                updateRow(row.customer_seq, "phone", formatPhone(e.target.value))
                              }
                            />
                            <TextField
                              size="small"
                              label="생년월일"
                              placeholder="YYYYMMDD"
                              value={row.birth_raw}
                              onChange={(e) => updateRow(row.customer_seq, "birth_raw", e.target.value)}
                            />
                            <TextField
                              size="small"
                              label={`카톡대화명 (${row.alias.length}/20)`}
                              value={row.alias}
                              error={Boolean(conflictMsg)}
                              helperText={conflictMsg}
                              inputProps={{ maxLength: 20 }}
                              onChange={(e) => updateRow(row.customer_seq, "alias", e.target.value)}
                              sx={{ gridColumn: "1 / -1" }}
                            />
                            <TextField
                              size="small"
                              label="지역"
                              value={row.region}
                              onChange={(e) => updateRow(row.customer_seq, "region", e.target.value)}
                            />
                            <TextField
                              size="small"
                              label="유입경로"
                              value={row.source}
                              onChange={(e) => updateRow(row.customer_seq, "source", e.target.value)}
                            />
                            <TextField
                              size="small"
                              label="주소"
                              value={row.address}
                              onChange={(e) => updateRow(row.customer_seq, "address", e.target.value)}
                              sx={{ gridColumn: "1 / -1" }}
                            />
                            <TextField
                              size="small"
                              label="퍼미션/고객 메모"
                              value={row.memo}
                              onChange={(e) => updateRow(row.customer_seq, "memo", e.target.value)}
                              sx={{ gridColumn: "1 / -1" }}
                            />
                          </Box>
                        </Stack>
                      </Paper>
                    );
                  })}
                </Stack>
              ) : (
                <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 460 }}>
                  <Table size="small" stickyHeader>
                    <TableHead>
                      <TableRow>
                        <TableCell padding="checkbox">
                          <Checkbox
                            size="small"
                            checked={rows.length > 0 && selectedSeqs.length === rows.length}
                            indeterminate={selectedSeqs.length > 0 && selectedSeqs.length < rows.length}
                            onChange={(e) =>
                              setSelectedSeqs(
                                e.target.checked ? rows.map((r) => r.customer_seq) : [],
                              )
                            }
                          />
                        </TableCell>
                        <TableCell sx={{ minWidth: 118 }}>분배일 · 상태</TableCell>
                        <TableCell sx={{ minWidth: 170 }}>고객명 · 성별</TableCell>
                        <TableCell sx={{ minWidth: 138 }}>연락처</TableCell>
                        <TableCell sx={{ minWidth: 108 }}>생년월일</TableCell>
                        <TableCell sx={{ minWidth: 210 }}>카톡대화명 (20자)</TableCell>
                        <TableCell sx={{ minWidth: 190 }}>지역 · 주소</TableCell>
                        <TableCell sx={{ minWidth: 210 }}>유입경로 · 메모</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {rows.map((row) => {
                        const checked = selectedSet.has(row.customer_seq);
                        const conflictMsg = getAliasConflict(row);
                        return (
                          <TableRow
                            key={row.customer_seq}
                            selected={checked}
                            hover
                            sx={{ "& td": { verticalAlign: "top", py: 1 } }}
                          >
                            <TableCell padding="checkbox">
                              <Checkbox
                                size="small"
                                checked={checked}
                                onChange={() => toggleRow(row.customer_seq)}
                              />
                            </TableCell>
                            <TableCell>
                              <Stack spacing={0.5}>
                                <Typography variant="caption" fontWeight={700}>
                                  {row.new_db_ymd || "-"}
                                </Typography>
                                {row.business_status_nm && (
                                  <Chip size="small" variant="outlined" label={row.business_status_nm} />
                                )}
                                {row.is_redistributed && (
                                  <Chip
                                    size="small"
                                    color="secondary"
                                    variant="outlined"
                                    label={`재분배 · 최초 ${row.first_memo_emp_nm}`}
                                  />
                                )}
                                {row.already_registered && (
                                  <Chip
                                    size="small"
                                    color="warning"
                                    label={formatRegisteredLabel(row)}
                                  />
                                )}
                              </Stack>
                            </TableCell>
                            <TableCell>
                              <Stack spacing={0.75}>
                                <TextField
                                  size="small"
                                  value={row.name}
                                  placeholder="고객명"
                                  onChange={(e) => updateRow(row.customer_seq, "name", e.target.value)}
                                />
                                <TextField
                                  size="small"
                                  select
                                  value={row.gender}
                                  onChange={(e) => updateRow(row.customer_seq, "gender", e.target.value)}
                                >
                                  {GENDER_OPTIONS.map((opt) => (
                                    <MenuItem key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </MenuItem>
                                  ))}
                                </TextField>
                              </Stack>
                            </TableCell>
                            <TableCell>
                              <TextField
                                size="small"
                                fullWidth
                                placeholder={row.phone_masked || "010-0000-0000"}
                                value={row.phone}
                                helperText={!row.phone && row.phone_masked ? `마스킹: ${row.phone_masked}` : ""}
                                onChange={(e) =>
                                  updateRow(row.customer_seq, "phone", formatPhone(e.target.value))
                                }
                              />
                            </TableCell>
                            <TableCell>
                              <TextField
                                size="small"
                                fullWidth
                                placeholder="YYYYMMDD"
                                value={row.birth_raw}
                                onChange={(e) => updateRow(row.customer_seq, "birth_raw", e.target.value)}
                              />
                            </TableCell>
                            <TableCell>
                              <TextField
                                size="small"
                                fullWidth
                                value={row.alias}
                                error={Boolean(conflictMsg)}
                                helperText={conflictMsg || `${row.alias.length}/20`}
                                inputProps={{ maxLength: 20 }}
                                onChange={(e) => updateRow(row.customer_seq, "alias", e.target.value)}
                              />
                            </TableCell>
                            <TableCell>
                              <Stack spacing={0.75}>
                                <TextField
                                  size="small"
                                  placeholder="지역"
                                  value={row.region}
                                  onChange={(e) => updateRow(row.customer_seq, "region", e.target.value)}
                                />
                                <TextField
                                  size="small"
                                  placeholder="주소"
                                  value={row.address}
                                  onChange={(e) => updateRow(row.customer_seq, "address", e.target.value)}
                                />
                              </Stack>
                            </TableCell>
                            <TableCell>
                              <Stack spacing={0.75}>
                                <TextField
                                  size="small"
                                  placeholder="유입경로"
                                  value={row.source}
                                  onChange={(e) => updateRow(row.customer_seq, "source", e.target.value)}
                                />
                                <TextField
                                  size="small"
                                  placeholder="퍼미션/고객 메모"
                                  value={row.memo}
                                  onChange={(e) => updateRow(row.customer_seq, "memo", e.target.value)}
                                />
                              </Stack>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </>
          )}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}>
        <Typography variant="caption" color="text.secondary">
          이미 보조개에 등록된 고객은 기본적으로 선택 해제되어 있습니다.
        </Typography>
        <Stack direction="row" spacing={1}>
          <Button onClick={onClose} data-disabled-reason="가져오기가 진행 중입니다. 완료 후 다시 시도해 주세요." disabled={importing}>
            닫기
          </Button>
          {status?.configured && !needs2FA && (
            <Button
              variant="contained"
              aria-busy={Boolean(importing || loading)} data-disabled-reason={importing || loading ? '고객 정보를 처리하고 있습니다.' : "처리할 항목을 한 개 이상 선택해 주세요."}
              disabled={!selectedRows.length || importing || loading}
              startIcon={importing ? <CircularProgress size={16} color="inherit" /> : null}
              onClick={handleImport}
            >
              {importing ? "등록 중..." : `선택한 ${selectedRows.length}명 일괄 등록`}
            </Button>
          )}
        </Stack>
      </DialogActions>
    </Dialog>
  );
}
