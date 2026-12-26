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
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import PersonSearchRoundedIcon from "@mui/icons-material/PersonSearchRounded";
import { crmError, crmGet } from "@/services/crm-service";
import {
  fetchPlanHgaContracts,
  importPlanHgaContracts,
  planhgaError,
  startPlanHgaAuth,
} from "@/services/planhga-service";
import { CYCLES, MAINTENANCE, formatPhone, money } from "./crm-utils";
import { PlanHgaBetaBadge, PlanHgaTwoFactorPanel } from "./PlanHgaDialogs";

function kstToday() {
  const now = new Date();
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function kstMonthStart() {
  return `${kstToday().slice(0, 7)}-01`;
}

function kstDaysAgo(days) {
  const now = new Date();
  return new Date(now.getTime() + 9 * 60 * 60 * 1000 - days * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

const QUICK_RANGES = [
  { key: "this_month", label: "이번 달", range: () => [kstMonthStart(), kstToday()] },
  { key: "1m", label: "최근 1개월", range: () => [kstDaysAgo(30), kstToday()] },
  { key: "3m", label: "최근 3개월", range: () => [kstDaysAgo(90), kstToday()] },
  { key: "6m", label: "최근 6개월", range: () => [kstDaysAgo(180), kstToday()] },
  { key: "1y", label: "최근 1년", range: () => [kstDaysAgo(365), kstToday()] },
];

const STATUS_FILTER_OPTIONS = [
  { value: "", label: "전체" },
  { value: "정상", label: "정상" },
  { value: "실효", label: "실효" },
  { value: "해지", label: "해지" },
  { value: "만기", label: "만기" },
];

const ROW_STATUS_META = {
  READY: { label: "등록 가능", color: "success" },
  AMBIGUOUS: { label: "고객 선택 필요", color: "warning" },
  DUPLICATE: { label: "중복 제외", color: "default" },
  UNMATCHED: { label: "미매칭", color: "error" },
};

const MATCH_TYPE_LABEL = {
  EXACT_PHONE: "이름·전체번호 일치",
  NAME_PHONE_LAST4: "이름·뒷4자리 일치",
  NAME_PHONE_LAST4_BIRTH: "이름·뒷4자리·생일 일치",
  NAME_PHONE_LAST4_GENDER: "이름·뒷4자리·성별 일치",
  NAME_BIRTH: "이름·생년월일 일치",
  NAME_BIRTH_PHONE_DIFF: "생일 일치 (번호 상이)",
};

function resolvedCustomerForParty(party, overrideCustomer) {
  if (overrideCustomer) return overrideCustomer;
  if (party?.customer) return party.customer;
  return null;
}

function isRowSelectable(item, overrides) {
  if (!item || item.status === "DUPLICATE") return false;
  const ov = overrides[item.planhga_contract_seq] || {};
  const holderCust = resolvedCustomerForParty(item.holder, ov.holder);
  const insuredCust = item.same_as_holder
    ? holderCust
    : resolvedCustomerForParty(item.insured, ov.insured);
  return Boolean(holderCust || insuredCust);
}

function InlineCustomerPicker({
  roleLabel,
  defaultQuery,
  disabled,
  onSelect,
  onCancel,
}) {
  const [searchText, setSearchText] = useState(defaultQuery || "");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  async function doSearch(qVal = searchText) {
    const trimmed = String(qVal || "").trim();
    if (!trimmed) return;
    setSearching(true);
    setSearchError("");
    try {
      const res = await crmGet("/customers", { q: trimmed, page_size: 10 });
      setResults(res.items || []);
    } catch (err) {
      setSearchError(crmError(err));
    } finally {
      setSearching(false);
    }
  }

  useEffect(() => {
    if (defaultQuery) {
      doSearch(defaultQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultQuery]);

  return (
    <Box
      sx={{
        mt: 0.75,
        p: 1,
        borderRadius: 1.5,
        border: "1px solid #CBD5E1",
        bgcolor: "#F8FAFC",
      }}
    >
      <Stack direction="row" spacing={0.5} alignItems="center">
        <TextField
          size="small"
          fullWidth
          placeholder={`${roleLabel} 고객 검색 (이름/전화)`}
          value={searchText}
          disabled={disabled || searching}
          onChange={(e) => setSearchText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              doSearch();
            }
          }}
          sx={{ "& .MuiInputBase-input": { py: 0.5, fontSize: 12 } }}
        />
        <Button
          size="small"
          variant="outlined"
          disabled={disabled || searching || !searchText.trim()}
          onClick={() => doSearch()}
          sx={{ minWidth: 50, py: 0.35, fontSize: 12, flexShrink: 0 }}
        >
          {searching ? "…" : "검색"}
        </Button>
        <Button
          size="small"
          color="inherit"
          onClick={onCancel}
          sx={{ minWidth: 40, py: 0.35, fontSize: 12, flexShrink: 0 }}
        >
          닫기
        </Button>
      </Stack>
      {searchError && (
        <Typography variant="caption" color="error" sx={{ display: "block", mt: 0.5 }}>
          {searchError}
        </Typography>
      )}
      {!searching && results.length > 0 && (
        <Stack spacing={0.4} sx={{ mt: 0.75, maxHeight: 150, overflowY: "auto" }}>
          {results.map((cust) => (
            <Button
              key={cust.id}
              size="small"
              variant="text"
              onClick={() =>
                onSelect({
                  id: cust.id,
                  name: cust.name || "",
                  phone: cust.phone || "",
                  alias: cust.alias || "",
                  birth_display: cust.birth_display || cust.birth_raw || "",
                })
              }
              sx={{
                justifyContent: "flex-start",
                textAlign: "left",
                px: 0.75,
                py: 0.4,
                fontSize: 12,
                bgcolor: "#FFFFFF",
                border: "1px solid #E2E8F0",
                textTransform: "none",
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <strong>{cust.name}</strong>
                {cust.phone ? ` · ${formatPhone(cust.phone)}` : ""}
                {cust.alias ? ` (${cust.alias})` : ""}
              </Box>
            </Button>
          ))}
        </Stack>
      )}
      {!searching && results.length === 0 && !searchError && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
          일치하는 고객이 없습니다.
        </Typography>
      )}
    </Box>
  );
}

function PartyCell({
  role,
  party,
  sameAsHolder = false,
  seq,
  overrideCustomer,
  disabled,
  pickerOpen,
  onTogglePicker,
  onSelectCustomer,
  onClearOverride,
}) {
  const roleLabel = role === "HOLDER" ? "계약자" : "피보험자";

  if (role === "INSURED" && sameAsHolder) {
    return (
      <Stack spacing={0.25}>
        <Chip size="small" label="계약자와 동일" variant="outlined" sx={{ alignSelf: "flex-start", height: 22, fontSize: 11 }} />
        {party?.raw_name && (
          <Typography variant="caption" color="text.secondary">
            {party.raw_name}
            {party.raw_phone ? ` · ${party.raw_phone}` : ""}
          </Typography>
        )}
      </Stack>
    );
  }

  if (!party?.raw_name && !party?.customer && !overrideCustomer) {
    return <Typography variant="caption" color="text.disabled">—</Typography>;
  }

  const effectiveCustomer = resolvedCustomerForParty(party, overrideCustomer);

  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="body2" fontWeight={700} sx={{ lineHeight: 1.3 }}>
        {party?.raw_name || "—"}
        {party?.raw_phone && (
          <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 0.5 }}>
            {party.raw_phone}
          </Typography>
        )}
      </Typography>
      {party?.raw_birth && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
          생일 {party.raw_birth}
        </Typography>
      )}

      {effectiveCustomer && (party?.status === "MATCHED" || overrideCustomer) && (
        <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
          <Chip
            size="small"
            color="success"
            variant="outlined"
            label={`${effectiveCustomer.name} (${formatPhone(effectiveCustomer.phone) || "연락처 없음"})`}
            sx={{ height: 22, fontSize: 11, fontWeight: 700, maxWidth: "100%" }}
          />
          {!overrideCustomer && party?.match_type && (
            <Typography variant="caption" color="success.main" sx={{ fontSize: 11 }}>
              {MATCH_TYPE_LABEL[party.match_type] || "자동 매칭"}
            </Typography>
          )}
          {overrideCustomer && (
            <Button
              size="small"
              color="inherit"
              disabled={disabled}
              onClick={onClearOverride}
              sx={{ minWidth: 0, p: 0, px: 0.5, fontSize: 11 }}
            >
              변경
            </Button>
          )}
        </Stack>
      )}

      {!overrideCustomer && party?.status === "AMBIGUOUS" && (
        <Stack spacing={0.5} sx={{ mt: 0.5 }}>
          <TextField
            select
            size="small"
            fullWidth
            label={`${roleLabel} 고객 선택`}
            value=""
            disabled={disabled}
            onChange={(e) => {
              const targetId = Number(e.target.value);
              const found = (party.candidates || []).find((c) => c.id === targetId);
              if (found) onSelectCustomer(found);
            }}
            SelectProps={{ displayEmpty: true }}
            sx={{
              minWidth: 180,
              "& .MuiInputBase-input": { py: 0.6, fontSize: 12 },
            }}
          >
            <MenuItem value="" disabled>
              후보 {(party.candidates || []).length}명 중 선택...
            </MenuItem>
            {(party.candidates || []).map((cand) => {
              const meta = [
                formatPhone(cand.phone) || "연락처 없음",
                cand.alias,
                cand.birth_display,
              ].filter(Boolean).join(" · ");
              return (
                <MenuItem key={cand.id} value={cand.id} sx={{ fontSize: 12 }}>
                  {cand.name} ({meta})
                </MenuItem>
              );
            })}
          </TextField>
          {party?.match_type && (
            <Typography variant="caption" color="warning.main" sx={{ fontSize: 11 }}>
              {MATCH_TYPE_LABEL[party.match_type] || "후보 확인 필요"}
            </Typography>
          )}
        </Stack>
      )}

      {!overrideCustomer && party?.status === "UNMATCHED" && (
        <Stack spacing={0.4} sx={{ mt: 0.5, alignItems: "flex-start" }}>
          <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap>
            <Chip size="small" color="error" variant="outlined" label="내 고객 미매칭" sx={{ height: 22, fontSize: 11 }} />
            <Button
              size="small"
              variant="text"
              startIcon={<PersonSearchRoundedIcon sx={{ fontSize: 14 }} />}
              disabled={disabled}
              onClick={onTogglePicker}
              sx={{ py: 0, px: 0.5, minHeight: 22, fontSize: 11, fontWeight: 700 }}
            >
              내 고객 검색
            </Button>
          </Stack>
          {pickerOpen && (
            <Box sx={{ width: "100%", minWidth: 220 }}>
              <InlineCustomerPicker
                key={`${seq}-${role}`}
                roleLabel={roleLabel}
                defaultQuery={party?.raw_name || ""}
                disabled={disabled}
                onSelect={onSelectCustomer}
                onCancel={onTogglePicker}
              />
            </Box>
          )}
        </Stack>
      )}
    </Box>
  );
}

export default function PlanHgaContractImportDialog({
  open,
  status,
  onClose,
  onStatusChange,
  onOpenSetup,
  onImported,
}) {
  const mobile = useMediaQuery("(max-width: 900px)");
  const [activeRange, setActiveRange] = useState("1m");
  const [startDate, setStartDate] = useState(() => kstDaysAgo(30));
  const [endDate, setEndDate] = useState(() => kstToday());
  const [contStatus, setContStatus] = useState("");
  const [query, setQuery] = useState("");

  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [needs2FA, setNeeds2FA] = useState(false);
  const [startingAuth, setStartingAuth] = useState(false);
  const [verifyingAuth, setVerifyingAuth] = useState(false);
  const [pendingInfo, setPendingInfo] = useState(null);

  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({
    fetchedTotal: 0,
    portalTotal: 0,
    truncated: false,
    excludedOther: 0,
    myEmpCd: "",
    myName: "",
  });
  const [tab, setTab] = useState("READY");
  const [selectedSeqs, setSelectedSeqs] = useState([]);
  const [overrides, setOverrides] = useState({});
  const [openPickerKey, setOpenPickerKey] = useState("");
  const [error, setError] = useState("");
  const [importResult, setImportResult] = useState(null);

  const loadContracts = useCallback(
    async ({ sDate, eDate, statusFilter, searchQuery } = {}) => {
      setLoading(true);
      setError("");
      setNeeds2FA(false);
      setImportResult(null);
      setOpenPickerKey("");
      try {
        const res = await fetchPlanHgaContracts({
          start_date: sDate || startDate,
          end_date: eDate || endDate,
          cont_status: statusFilter ?? contStatus,
          query: searchQuery ?? query,
        });
        const nextItems = res.items || [];
        setItems(nextItems);
        setOverrides({});
        setSelectedSeqs(
          nextItems
            .filter((item) => item.status === "READY")
            .map((item) => item.planhga_contract_seq),
        );
        setMeta({
          fetchedTotal: res.fetched_total ?? nextItems.length,
          portalTotal: res.portal_total ?? nextItems.length,
          truncated: Boolean(res.truncated),
          excludedOther: res.excluded_other_planner_count ?? 0,
          myEmpCd: res.my_emp_cd || "",
          myName: res.my_name || "",
        });
        const summary = res.summary || {};
        if ((summary.ready || 0) > 0) setTab("READY");
        else if ((summary.ambiguous || 0) > 0) setTab("AMBIGUOUS");
        else if ((summary.unmatched || 0) > 0) setTab("UNMATCHED");
        else setTab("ALL");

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
    [contStatus, endDate, onStatusChange, query, startDate],
  );

  useEffect(() => {
    if (!open) return;
    const s = kstDaysAgo(30);
    const e = kstToday();
    setActiveRange("1m");
    setStartDate(s);
    setEndDate(e);
    setContStatus("");
    setQuery("");
    setItems([]);
    setSelectedSeqs([]);
    setOverrides({});
    setOpenPickerKey("");
    setImportResult(null);
    setPendingInfo(null);
    setError("");
    if (status?.configured) {
      loadContracts({ sDate: s, eDate: e, statusFilter: "", searchQuery: "" });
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
        await loadContracts({ sDate: startDate, eDate: endDate, statusFilter: contStatus, searchQuery: query });
      }
    } catch (err) {
      setError(planhgaError(err));
    } finally {
      setStartingAuth(false);
    }
  }

  function handleQuickRange(preset) {
    const [s, e] = preset.range();
    setActiveRange(preset.key);
    setStartDate(s);
    setEndDate(e);
    loadContracts({ sDate: s, eDate: e, statusFilter: contStatus, searchQuery: query });
  }

  const effectiveSummary = useMemo(() => {
    const counts = { total: items.length, ready: 0, ambiguous: 0, duplicate: 0, unmatched: 0 };
    for (const item of items) {
      if (item.status === "DUPLICATE") counts.duplicate += 1;
      else if (isRowSelectable(item, overrides)) counts.ready += 1;
      else if (item.status === "AMBIGUOUS") counts.ambiguous += 1;
      else counts.unmatched += 1;
    }
    return counts;
  }, [items, overrides]);

  const selectableSeqs = useMemo(
    () => items.filter((item) => isRowSelectable(item, overrides)).map((item) => item.planhga_contract_seq),
    [items, overrides],
  );
  const selectedSet = useMemo(() => new Set(selectedSeqs), [selectedSeqs]);
  const validSelectedSeqs = useMemo(
    () => selectableSeqs.filter((seq) => selectedSet.has(seq)),
    [selectableSeqs, selectedSet],
  );

  const filteredItems = useMemo(() => {
    if (tab === "ALL") return items;
    if (tab === "DUPLICATE") return items.filter((item) => item.status === "DUPLICATE");
    if (tab === "READY") return items.filter((item) => item.status !== "DUPLICATE" && isRowSelectable(item, overrides));
    if (tab === "AMBIGUOUS") return items.filter((item) => item.status === "AMBIGUOUS" && !isRowSelectable(item, overrides));
    if (tab === "UNMATCHED") return items.filter((item) => item.status === "UNMATCHED" && !isRowSelectable(item, overrides));
    return items;
  }, [items, overrides, tab]);

  function handleSelectPartyCustomer(item, roleKey, customerObj) {
    const seq = item.planhga_contract_seq;
    const nextOverrides = {
      ...overrides,
      [seq]: {
        ...(overrides[seq] || {}),
        [roleKey]: customerObj,
      },
    };
    setOverrides(nextOverrides);
    setOpenPickerKey("");
    if (isRowSelectable(item, nextOverrides)) {
      setSelectedSeqs((prev) => (prev.includes(seq) ? prev : [...prev, seq]));
    }
  }

  function handleClearPartyOverride(item, roleKey) {
    const seq = item.planhga_contract_seq;
    const entry = { ...(overrides[seq] || {}) };
    delete entry[roleKey];
    const nextOverrides = { ...overrides, [seq]: entry };
    setOverrides(nextOverrides);
    if (!isRowSelectable(item, nextOverrides)) {
      setSelectedSeqs((prev) => prev.filter((id) => id !== seq));
    }
  }

  function toggleRow(seq) {
    setSelectedSeqs((prev) =>
      prev.includes(seq) ? prev.filter((id) => id !== seq) : [...prev, seq],
    );
  }

  async function handleImport() {
    if (!validSelectedSeqs.length || importing) return;
    setImporting(true);
    setError("");
    setImportResult(null);
    try {
      const targetItems = items.filter((item) => validSelectedSeqs.includes(item.planhga_contract_seq));
      const payload = targetItems.map((item) => {
        const seq = item.planhga_contract_seq;
        const ov = overrides[seq] || {};
        const holderCust = resolvedCustomerForParty(item.holder, ov.holder);
        const insuredCust = item.same_as_holder
          ? holderCust
          : resolvedCustomerForParty(item.insured, ov.insured);
        const c = item.contract || {};
        return {
          planhga_contract_seq: seq,
          insurer: c.insurer || "",
          product: c.product || "",
          category: c.category || "",
          policy_number: c.policy_number || "",
          premium: c.premium != null ? String(c.premium) : null,
          payment_cycle: c.payment_cycle || "UNKNOWN",
          establishment_date: c.establishment_date || null,
          coverage_start: c.coverage_start || null,
          coverage_end: c.coverage_end || null,
          payment_period: c.payment_period || "",
          period_note: c.period_note || "",
          maintenance: c.maintenance || "ACTIVE",
          holder_customer_id: holderCust?.id || null,
          holder_name: holderCust?.name || item.holder?.raw_name || "",
          holder_phone: item.holder?.raw_phone || "",
          holder_resident_number: item.holder?.raw_resident_number || "",
          insured_customer_id: insuredCust?.id || null,
          insured_name: insuredCust?.name || item.insured?.raw_name || "",
          insured_phone: item.insured?.raw_phone || "",
          insured_resident_number: item.insured?.raw_resident_number || "",
          same_as_holder: Boolean(item.same_as_holder),
        };
      });
      const res = await importPlanHgaContracts(payload);
      setImportResult(res);

      const doneSeqs = new Set([
        ...(res.created || []).map((x) => x.planhga_contract_seq),
        ...(res.skipped || []).map((x) => x.planhga_contract_seq),
      ]);
      if (doneSeqs.size > 0) {
        setItems((prev) =>
          prev.map((item) =>
            doneSeqs.has(item.planhga_contract_seq)
              ? {
                  ...item,
                  status: "DUPLICATE",
                  duplicate: {
                    reason: (res.skipped || []).some((s) => s.planhga_contract_seq === item.planhga_contract_seq)
                      ? "EXISTING"
                      : "PLANHGA_SEQ",
                    product: item.contract?.product || "",
                  },
                }
              : item,
          ),
        );
        setSelectedSeqs((prev) => prev.filter((seq) => !doneSeqs.has(seq)));
      }
      if ((res.created_count || 0) > 0) {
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

  const allSelectableChecked =
    selectableSeqs.length > 0 && validSelectedSeqs.length === selectableSeqs.length;

  return (
    <Dialog open={open} onClose={importing ? undefined : onClose} fullWidth maxWidth="xl">
      <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <Typography component="span" variant="h6" fontWeight={850}>
            PlanH 계약 가져오기
          </Typography>
          <PlanHgaBetaBadge />
          <Chip size="small" color="primary" variant="outlined" label={`${startDate} ~ ${endDate}`} />
        </Stack>
        <IconButton size="small" aria-label="닫기" onClick={onClose} disabled={importing}>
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
                await loadContracts({ sDate: startDate, eDate: endDate, statusFilter: contStatus, searchQuery: query });
              }}
              starting={startingAuth}
              verifying={verifyingAuth}
              setVerifying={setVerifyingAuth}
              error={error}
              setError={setError}
            />
          ) : (
            <>
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                <Stack spacing={1.5}>
                  <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                    <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ mr: 0.5 }}>
                      계약 기간
                    </Typography>
                    {QUICK_RANGES.map((preset) => (
                      <Chip
                        key={preset.key}
                        size="small"
                        label={preset.label}
                        color={activeRange === preset.key ? "primary" : "default"}
                        variant={activeRange === preset.key ? "filled" : "outlined"}
                        onClick={() => handleQuickRange(preset)}
                      />
                    ))}
                    <Typography variant="caption" color="text.secondary" sx={{ ml: "auto" }}>
                      계약관리 &gt; 신계약 전체 기준 (최대 5년)
                    </Typography>
                  </Stack>

                  <Stack direction={{ xs: "column", md: "row" }} spacing={1.25} alignItems={{ md: "center" }}>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} sx={{ flexShrink: 0 }}>
                      <TextField
                        size="small"
                        type="date"
                        label="계약일 시작"
                        value={startDate}
                        InputLabelProps={{ shrink: true }}
                        sx={{ width: { xs: "100%", sm: 168 }, flexShrink: 0 }}
                        onChange={(e) => {
                          setActiveRange("");
                          setStartDate(e.target.value);
                        }}
                      />
                      <Typography variant="body2" color="text.secondary" sx={{ display: { xs: "none", sm: "block" } }}>
                        ~
                      </Typography>
                      <TextField
                        size="small"
                        type="date"
                        label="계약일 종료"
                        value={endDate}
                        InputLabelProps={{ shrink: true }}
                        sx={{ width: { xs: "100%", sm: 168 }, flexShrink: 0 }}
                        onChange={(e) => {
                          setActiveRange("");
                          setEndDate(e.target.value);
                        }}
                      />
                    </Stack>
                    <TextField
                      select
                      size="small"
                      label="계약상태"
                      value={contStatus}
                      sx={{ width: { xs: "100%", md: 120 }, flexShrink: 0 }}
                      onChange={(e) => setContStatus(e.target.value)}
                    >
                      {STATUS_FILTER_OPTIONS.map((opt) => (
                        <MenuItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </MenuItem>
                      ))}
                    </TextField>
                    <TextField
                      size="small"
                      fullWidth
                      label="증권번호 / 계약자 / 피보험자 / 전화번호"
                      placeholder="선택 입력"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          loadContracts({ sDate: startDate, eDate: endDate, statusFilter: contStatus, searchQuery: query });
                        }
                      }}
                    />
                    <Button
                      variant="contained"
                      disabled={loading || importing}
                      startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <SearchRoundedIcon />}
                      onClick={() =>
                        loadContracts({ sDate: startDate, eDate: endDate, statusFilter: contStatus, searchQuery: query })
                      }
                      sx={{ flexShrink: 0, minWidth: 108, height: 40 }}
                    >
                      {loading ? "조회 중..." : "계약 조회"}
                    </Button>
                  </Stack>
                </Stack>
              </Paper>

              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Chip
                  size="small"
                  color="success"
                  variant="outlined"
                  label={`본인 모집 계약만 조회 (${[meta.myName, meta.myEmpCd].filter(Boolean).join(" · ") || "본인"})`}
                />
                {meta.excludedOther > 0 && (
                  <Chip
                    size="small"
                    color="warning"
                    variant="outlined"
                    label={`타 설계사 ${meta.excludedOther}건 제외됨`}
                  />
                )}
                {meta.truncated && (
                  <Alert severity="warning" sx={{ py: 0.25, px: 1.5 }}>
                    조회 결과가 많아 상위 {meta.fetchedTotal}건만 표시했습니다. 기간을 좁혀서 다시 조회해 주세요.
                  </Alert>
                )}
              </Stack>

              {error && <Alert severity="error">{error}</Alert>}

              {importResult && (
                <Alert
                  severity={importResult.failed_count ? "warning" : "success"}
                  icon={<CheckCircleOutlineRoundedIcon />}
                >
                  <Typography variant="body2" fontWeight={700}>
                    계약 가져오기 완료: 등록 {importResult.created_count}건
                    {importResult.skipped_duplicates > 0 ? ` · 중복 패스 ${importResult.skipped_duplicates}건` : ""}
                    {importResult.failed_count > 0 ? ` · 실패 ${importResult.failed_count}건` : ""}
                  </Typography>
                  {importResult.errors?.length > 0 && (
                    <Typography variant="caption" component="div" sx={{ mt: 0.5 }}>
                      {importResult.errors.map((e) => `${e.product || e.planhga_contract_seq}: ${e.message}`).join(" / ")}
                    </Typography>
                  )}
                </Alert>
              )}

              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap role="tablist" aria-label="계약 매칭 상태">
                {[
                  ["READY", `등록 가능 (${effectiveSummary.ready})`, "success"],
                  ["AMBIGUOUS", `고객 선택 필요 (${effectiveSummary.ambiguous})`, "warning"],
                  ["DUPLICATE", `중복 제외 (${effectiveSummary.duplicate})`, "default"],
                  ["UNMATCHED", `미매칭 (${effectiveSummary.unmatched})`, "error"],
                  ["ALL", `전체 (${effectiveSummary.total})`, "primary"],
                ].map(([key, label, color]) => (
                  <Chip
                    key={key}
                    role="tab"
                    aria-selected={tab === key}
                    label={label}
                    color={tab === key ? color : "default"}
                    variant={tab === key ? "filled" : "outlined"}
                    onClick={() => setTab(key)}
                    sx={{ fontWeight: 700 }}
                  />
                ))}
              </Stack>

              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Checkbox
                  size="small"
                  checked={allSelectableChecked}
                  indeterminate={validSelectedSeqs.length > 0 && !allSelectableChecked}
                  disabled={loading || importing || !selectableSeqs.length}
                  inputProps={{ "aria-label": "등록 가능 계약 전체 선택" }}
                  onChange={(e) => setSelectedSeqs(e.target.checked ? selectableSeqs : [])}
                />
                <Typography variant="body2" fontWeight={700}>
                  선택 {validSelectedSeqs.length}건 / 등록 가능 {selectableSeqs.length}건
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  (중복 계약은 자동으로 제외·패스됩니다)
                </Typography>
              </Stack>

              {loading && !items.length ? (
                <Stack alignItems="center" spacing={1} py={5}>
                  <CircularProgress size={28} />
                  <Typography variant="body2" color="text.secondary">
                    PlanHGA에서 본인 모집 계약을 불러오고 내 고객과 매칭하는 중입니다...
                  </Typography>
                </Stack>
              ) : filteredItems.length === 0 ? (
                <Paper variant="outlined" sx={{ p: 4, textAlign: "center", borderRadius: 2 }}>
                  <Typography variant="body2" color="text.secondary">
                    표시할 계약 내역이 없습니다.
                  </Typography>
                </Paper>
              ) : mobile ? (
                <Stack spacing={1.25}>
                  {filteredItems.map((item) => {
                    const seq = item.planhga_contract_seq;
                    const c = item.contract || {};
                    const ov = overrides[seq] || {};
                    const selectable = isRowSelectable(item, overrides);
                    const checked = selectable && selectedSet.has(seq);
                    const displayStatus = item.status === "DUPLICATE"
                      ? "DUPLICATE"
                      : selectable
                        ? "READY"
                        : item.status;
                    const metaInfo = ROW_STATUS_META[displayStatus] || ROW_STATUS_META.UNMATCHED;
                    return (
                      <Paper key={seq} variant="outlined" sx={{ p: 1.5, borderRadius: 2, borderColor: checked ? "primary.main" : "divider" }}>
                        <Stack spacing={1}>
                          <Stack direction="row" spacing={1} alignItems="flex-start">
                            <Checkbox
                              size="small"
                              checked={checked}
                              disabled={importing || !selectable}
                              inputProps={{ "aria-label": `${c.product || seq} 선택` }}
                              onChange={() => toggleRow(seq)}
                              sx={{ p: 0.25 }}
                            />
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                              <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap>
                                <Chip size="small" color={metaInfo.color} label={metaInfo.label} sx={{ height: 20, fontSize: 11, fontWeight: 700 }} />
                                <Typography variant="caption" fontWeight={700} color="text.secondary">
                                  {c.insurer || "—"}
                                </Typography>
                              </Stack>
                              <Typography variant="body2" fontWeight={800} sx={{ mt: 0.25 }}>
                                {c.product || "—"}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {c.policy_number || "증권번호 없음"} · {c.establishment_date || "계약일 미상"} · {c.premium != null ? `${money(c.premium)}원` : "보험료 미상"}
                              </Typography>
                              {item.duplicate && (
                                <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                  {item.duplicate.reason === "PLANHGA_SEQ"
                                    ? "이미 PlanH에서 가져온 계약"
                                    : "이미 내 계약에 등록됨"}
                                </Typography>
                              )}
                            </Box>
                          </Stack>
                          <Box sx={{ pl: 3.5 }}>
                            <Typography variant="caption" color="text.secondary" fontWeight={700}>계약자</Typography>
                            <PartyCell
                              role="HOLDER"
                              party={item.holder}
                              seq={seq}
                              overrideCustomer={ov.holder}
                              disabled={importing || item.status === "DUPLICATE"}
                              pickerOpen={openPickerKey === `${seq}:HOLDER`}
                              onTogglePicker={() => setOpenPickerKey((prev) => (prev === `${seq}:HOLDER` ? "" : `${seq}:HOLDER`))}
                              onSelectCustomer={(cust) => handleSelectPartyCustomer(item, "holder", cust)}
                              onClearOverride={() => handleClearPartyOverride(item, "holder")}
                            />
                          </Box>
                          <Box sx={{ pl: 3.5 }}>
                            <Typography variant="caption" color="text.secondary" fontWeight={700}>피보험자</Typography>
                            <PartyCell
                              role="INSURED"
                              party={item.insured}
                              sameAsHolder={item.same_as_holder}
                              seq={seq}
                              overrideCustomer={ov.insured}
                              disabled={importing || item.status === "DUPLICATE"}
                              pickerOpen={openPickerKey === `${seq}:INSURED`}
                              onTogglePicker={() => setOpenPickerKey((prev) => (prev === `${seq}:INSURED` ? "" : `${seq}:INSURED`))}
                              onSelectCustomer={(cust) => handleSelectPartyCustomer(item, "insured", cust)}
                              onClearOverride={() => handleClearPartyOverride(item, "insured")}
                            />
                          </Box>
                        </Stack>
                      </Paper>
                    );
                  })}
                </Stack>
              ) : (
                <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2, maxHeight: 480 }}>
                  <Table stickyHeader size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell padding="checkbox">선택</TableCell>
                        <TableCell sx={{ minWidth: 96 }}>상태</TableCell>
                        <TableCell sx={{ minWidth: 220 }}>보험사 · 상품명 · 증권번호</TableCell>
                        <TableCell sx={{ minWidth: 220 }}>계약자 매칭</TableCell>
                        <TableCell sx={{ minWidth: 220 }}>피보험자 매칭</TableCell>
                        <TableCell sx={{ minWidth: 150 }}>계약일 · 보험료 · 상태</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {filteredItems.map((item) => {
                        const seq = item.planhga_contract_seq;
                        const c = item.contract || {};
                        const ov = overrides[seq] || {};
                        const selectable = isRowSelectable(item, overrides);
                        const checked = selectable && selectedSet.has(seq);
                        const displayStatus = item.status === "DUPLICATE"
                          ? "DUPLICATE"
                          : selectable
                            ? "READY"
                            : item.status;
                        const metaInfo = ROW_STATUS_META[displayStatus] || ROW_STATUS_META.UNMATCHED;
                        return (
                          <TableRow key={seq} hover selected={checked}>
                            <TableCell padding="checkbox">
                              <Checkbox
                                size="small"
                                checked={checked}
                                disabled={importing || !selectable}
                                inputProps={{ "aria-label": `${c.product || seq} 선택` }}
                                onChange={() => toggleRow(seq)}
                              />
                            </TableCell>
                            <TableCell>
                              <Chip size="small" color={metaInfo.color} label={metaInfo.label} sx={{ height: 22, fontSize: 11, fontWeight: 700 }} />
                            </TableCell>
                            <TableCell>
                              <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ display: "block" }}>
                                {c.insurer || "—"}
                              </Typography>
                              <Typography variant="body2" fontWeight={800}>
                                {c.product || "—"}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" sx={{ fontFamily: "monospace" }}>
                                {c.policy_number || "증권번호 없음"}
                              </Typography>
                              {item.duplicate && (
                                <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                  {item.duplicate.reason === "PLANHGA_SEQ"
                                    ? "이미 PlanH에서 가져온 계약"
                                    : "이미 내 계약에 등록됨"}
                                </Typography>
                              )}
                            </TableCell>
                            <TableCell>
                              <PartyCell
                                role="HOLDER"
                                party={item.holder}
                                seq={seq}
                                overrideCustomer={ov.holder}
                                disabled={importing || item.status === "DUPLICATE"}
                                pickerOpen={openPickerKey === `${seq}:HOLDER`}
                                onTogglePicker={() => setOpenPickerKey((prev) => (prev === `${seq}:HOLDER` ? "" : `${seq}:HOLDER`))}
                                onSelectCustomer={(cust) => handleSelectPartyCustomer(item, "holder", cust)}
                                onClearOverride={() => handleClearPartyOverride(item, "holder")}
                              />
                            </TableCell>
                            <TableCell>
                              <PartyCell
                                role="INSURED"
                                party={item.insured}
                                sameAsHolder={item.same_as_holder}
                                seq={seq}
                                overrideCustomer={ov.insured}
                                disabled={importing || item.status === "DUPLICATE"}
                                pickerOpen={openPickerKey === `${seq}:INSURED`}
                                onTogglePicker={() => setOpenPickerKey((prev) => (prev === `${seq}:INSURED` ? "" : `${seq}:INSURED`))}
                                onSelectCustomer={(cust) => handleSelectPartyCustomer(item, "insured", cust)}
                                onClearOverride={() => handleClearPartyOverride(item, "insured")}
                              />
                            </TableCell>
                            <TableCell>
                              <Typography variant="caption" sx={{ display: "block", fontVariantNumeric: "tabular-nums" }}>
                                {c.establishment_date || "계약일 미상"}
                              </Typography>
                              <Typography variant="body2" fontWeight={800}>
                                {c.premium != null ? `${money(c.premium)}원` : "—"}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                {[
                                  CYCLES[c.payment_cycle] || "",
                                  c.payment_period,
                                  MAINTENANCE[c.maintenance] || item.cont_status_label || "",
                                ].filter(Boolean).join(" · ")}
                              </Typography>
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

      <DialogActions sx={{ px: 3, py: 2, gap: 1, flexWrap: "wrap" }}>
        <Typography variant="caption" color="text.secondary" sx={{ mr: "auto" }}>
          선택한 {validSelectedSeqs.length}건이 기존 가입 보험으로 내 계약에 등록됩니다.
        </Typography>
        <Button onClick={onClose} disabled={importing}>
          닫기
        </Button>
        <Button
          variant="contained"
          disabled={importing || loading || !validSelectedSeqs.length}
          startIcon={importing ? <CircularProgress size={16} color="inherit" /> : null}
          onClick={handleImport}
        >
          {importing ? "등록 중..." : `선택 ${validSelectedSeqs.length}건 내 계약에 등록`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
