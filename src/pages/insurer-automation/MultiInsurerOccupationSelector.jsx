/* eslint-disable react/prop-types */
import { useEffect, useMemo, useState } from "react";
import ClearIcon from "@mui/icons-material/Clear";
import LockOpenOutlinedIcon from "@mui/icons-material/LockOpenOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import TuneOutlinedIcon from "@mui/icons-material/TuneOutlined";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import {
  extractAutomationError,
  getOccupationGradeColor,
  insurerAutomationApi,
} from "@/services/insurer-automation-service";
import InsurerLogoBadge from "./InsurerLogoBadge";

const QUICK_OCCUPATION_CHIPS = [
  { label: "회사 사무직 종사자", query: "사무직" },
  { label: "전업주부", query: "전업주부" },
  { label: "미취학 아동", query: "미취학" },
  { label: "초·중·고등학생", query: "초·중·고등학생" },
  { label: "대학생", query: "대학생" },
  { label: "소규모 상점 경영자(1급)", query: "소규모 상점" },
  { label: "음식점 경영자(2급)", query: "음식점" },
  { label: "무직·은퇴자", query: "무직" },
];

export default function MultiInsurerOccupationSelector({
  selectedInsurers,
  insurers,
  directoryByCode,
  jobMappingsByInsurer,
  optionalOccupationCodes = null,
  sharedQuery,
  onSharedQueryChange,
  crmOccupationHint = "",
  busy = false,
  onLockOccupation,
  onUnlockOccupation,
  onUnlockAll,
  onOpenDetailDialog,
}) {
  const [debouncedQuery, setDebouncedQuery] = useState(String(sharedQuery || "").trim());
  const [searchNonce, setSearchNonce] = useState(0);
  const [resultsByCode, setResultsByCode] = useState({});

  const isOptionalInsurer = (code) =>
    Boolean(optionalOccupationCodes && optionalOccupationCodes.has(code));

  useEffect(() => {
    const trimmed = String(sharedQuery || "").trim();
    const timer = setTimeout(() => {
      setDebouncedQuery(trimmed);
    }, 200);
    return () => clearTimeout(timer);
  }, [sharedQuery]);

  const unlockedCodes = useMemo(
    () =>
      selectedInsurers.filter(
        (code) =>
          !(optionalOccupationCodes && optionalOccupationCodes.has(code)) &&
          !jobMappingsByInsurer[code]?.locked
      ),
    [selectedInsurers, jobMappingsByInsurer, optionalOccupationCodes]
  );

  const unlockedKey = unlockedCodes.join(",");

  useEffect(() => {
    const codesToFetch = unlockedKey ? unlockedKey.split(",").filter(Boolean) : [];
    if (codesToFetch.length === 0 || !debouncedQuery) return undefined;

    let cancelled = false;
    setResultsByCode((prev) => {
      const next = { ...prev };
      for (const code of codesToFetch) {
        next[code] = {
          ...(next[code] || { items: [], total: 0, source: "CATALOG" }),
          loading: true,
          error: "",
        };
      }
      return next;
    });

    Promise.all(
      codesToFetch.map(async (code) => {
        try {
          const res = await insurerAutomationApi.searchOccupations(code, {
            q: debouncedQuery || undefined,
            limit: 50,
          });
          return {
            code,
            loading: false,
            error: "",
            source: res?.source || "CATALOG",
            total: Number(res?.total || 0),
            items: Array.isArray(res?.items) ? res.items : [],
          };
        } catch (err) {
          return {
            code,
            loading: false,
            error: extractAutomationError(err),
            source: "CATALOG",
            total: 0,
            items: [],
          };
        }
      })
    ).then((entries) => {
      if (cancelled) return;
      setResultsByCode((prev) => {
        const next = { ...prev };
        for (const entry of entries) {
          next[entry.code] = {
            loading: false,
            error: entry.error,
            source: entry.source,
            total: entry.total,
            items: entry.items,
          };
        }
        return next;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [unlockedKey, debouncedQuery, searchNonce]);

  if (selectedInsurers.length === 0) {
    return <Alert severity="info">위에서 자동화할 보험사를 1개 이상 선택해 주세요.</Alert>;
  }

  const confirmedCount = selectedInsurers.filter((code) => {
    if (isOptionalInsurer(code)) return true;
    const m = jobMappingsByInsurer[code];
    return Boolean(m?.locked && String(m?.insurer_job_code || "").trim());
  }).length;
  const lockedManualCount = selectedInsurers.filter((code) => {
    const m = jobMappingsByInsurer[code];
    return Boolean(m?.locked && String(m?.insurer_job_code || "").trim());
  }).length;
  const allSelectedOptional = selectedInsurers.every((code) => isOptionalInsurer(code));
  const searchDisabledReason = allSelectedOptional
    ? "선택한 보험사는 별도 직업코드 입력이 필요하지 않습니다."
    : "수정할 수 있는 보험사가 없습니다.";
  const hasQuery = Boolean(debouncedQuery);

  const triggerImmediateSearch = (rawValue = sharedQuery) => {
    const trimmed = String(rawValue || "").trim();
    setDebouncedQuery(trimmed);
    setSearchNonce((n) => n + 1);
  };

  return (
    <Stack spacing={2}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", sm: "center" }}
        spacing={1}
      >
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <Typography variant="subtitle1" fontWeight={800}>
            선택한 보험사별 직업 통합 조회 ({selectedInsurers.length}개사)
          </Typography>
          <Chip
            size="small"
            icon={<LockOutlinedIcon fontSize="small" />}
            color={confirmedCount === selectedInsurers.length ? "success" : "warning"}
            variant={confirmedCount === selectedInsurers.length ? "filled" : "outlined"}
            label={`${confirmedCount}/${selectedInsurers.length} 직업 확정`}
            sx={{ fontWeight: 700 }}
          />
        </Stack>
        {lockedManualCount > 0 && (
          <Button
            size="small"
            color="inherit"
            startIcon={<LockOpenOutlinedIcon fontSize="small" />}
            onClick={onUnlockAll}
            aria-busy={busy} disabled={busy}
          >
            전체 고정 해제
          </Button>
        )}
      </Stack>

      <Typography variant="body2" color="text.secondary">
        {allSelectedOptional
          ? "선택한 보험사는 성명·생년월일·성별만으로 고객등록이 진행되어 별도 직업코드 선택이 필요하지 않습니다. 필요한 경우 각 카드의 '참고 조회'로 직업코드를 확인할 수 있습니다."
          : "공통 직업 키워드를 검색하면 아직 고정되지 않은 모든 보험사의 직업 코드·상해급수 후보가 동시에 표시됩니다. 한 보험사 직업을 클릭해 고정한 뒤, 다른 키워드로 나머지 보험사도 차례대로 선택할 수 있습니다."}
      </Typography>

      {/* Shared keyword search */}
      <Stack direction="row" spacing={1} alignItems="center">
        <TextField
          fullWidth
          size="small"
          label="공통 직업 키워드 검색"
          placeholder="키워드 입력 (예: 사무직, 대학생, 자영업, 간호사)"
          value={sharedQuery}
          onChange={(e) => onSharedQueryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.stopPropagation();
              triggerImmediateSearch(e.target.value);
              e.target.blur();
            }
          }}
          disabled={busy || unlockedCodes.length === 0}
          inputProps={{ enterKeyHint: "search" }}
          InputProps={{
            startAdornment: <SearchOutlinedIcon fontSize="small" color="action" sx={{ mr: 1 }} />,
            endAdornment: sharedQuery ? (
              <IconButton
                size="small"
                aria-label="검색어 지우기"
                onClick={() => {
                  onSharedQueryChange("");
                  setDebouncedQuery("");
                }}
              >
                <ClearIcon fontSize="small" />
              </IconButton>
            ) : null,
          }}
          sx={{ bgcolor: "#fff" }}
        />
        <Button
          type="button"
          variant="contained"
          color="primary"
          aria-busy={Boolean(busy)} data-disabled-reason={searchDisabledReason}
          disabled={busy || unlockedCodes.length === 0}
          onClick={() => triggerImmediateSearch(sharedQuery)}
          sx={{ whiteSpace: "nowrap", height: 40, px: 2, fontWeight: 700, flexShrink: 0 }}
        >
          검색
        </Button>
      </Stack>

      {/* Quick select chips */}
      <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
        <Typography variant="caption" color="text.secondary" sx={{ mr: 0.5, fontWeight: 700 }}>
          빠른 선택:
        </Typography>
        {QUICK_OCCUPATION_CHIPS.map((chip) => {
          const isActive = String(sharedQuery || "").trim() === chip.query;
          return (
            <Chip
              key={chip.label}
              clickable
              size="small"
              label={chip.label}
              color={isActive ? "primary" : "default"}
              variant={isActive ? "filled" : "outlined"}
              aria-busy={Boolean(busy)} data-disabled-reason={searchDisabledReason}
              disabled={busy || unlockedCodes.length === 0}
              onClick={() => {
                onSharedQueryChange(chip.query);
                triggerImmediateSearch(chip.query);
              }}
            />
          );
        })}
        {crmOccupationHint && (
          <Chip
            clickable
            size="small"
            color="info"
            variant={String(sharedQuery || "").trim() === crmOccupationHint ? "filled" : "outlined"}
            icon={<SearchOutlinedIcon />}
            label={`CRM 직업 "${crmOccupationHint}"`}
            aria-busy={Boolean(busy)} data-disabled-reason={searchDisabledReason}
            disabled={busy || unlockedCodes.length === 0}
            onClick={() => {
              onSharedQueryChange(crmOccupationHint);
              triggerImmediateSearch(crmOccupationHint);
            }}
          />
        )}
      </Stack>

      {/* Side-by-side columns per selected insurer */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            md: `repeat(${Math.min(3, Math.max(1, selectedInsurers.length))}, minmax(0, 1fr))`,
          },
          gap: 2,
        }}
      >
        {selectedInsurers.map((code) => {
          const ins = insurers.find((i) => i.code === code);
          const dirItem = directoryByCode[code];
          const mapping = jobMappingsByInsurer[code] || {};
          const hasJobCode = Boolean(String(mapping.insurer_job_code || "").trim());
          const isLocked = Boolean(mapping.locked && hasJobCode);
          const isOptional = isOptionalInsurer(code);
          const isSatisfied = isLocked || isOptional;
          const resState = resultsByCode[code] || {
            loading: false,
            error: "",
            source: "CATALOG",
            total: 0,
            items: [],
          };

          return (
            <Paper
              key={code}
              variant="outlined"
              sx={{
                p: { xs: 1.5, sm: 2 },
                height: "100%",
                minWidth: 0,
                borderRadius: 2.5,
                bgcolor: isSatisfied ? "#F0FDF4" : "#F8FAFC",
                borderColor: isSatisfied ? "success.main" : "divider",
                borderWidth: isSatisfied ? 2 : 1,
                display: "flex",
                flexDirection: "column",
                gap: 1.25,
              }}
            >
                {/* Card Header */}
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  spacing={1}
                  flexWrap="wrap"
                  useFlexGap
                >
                  <Stack direction="row" spacing={1} alignItems="center">
                    <InsurerLogoBadge
                      logo={dirItem?.logo}
                      insurer={ins}
                      code={code}
                      size="sm"
                    />
                    <Typography variant="subtitle2" fontWeight={800}>
                      {ins?.name || code}
                    </Typography>
                  </Stack>

                  {isLocked ? (
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      <Chip
                        size="small"
                        color="success"
                        icon={<LockOutlinedIcon />}
                        label="선택 고정됨"
                        sx={{ fontWeight: 700, height: 24 }}
                      />
                      <Button
                        size="small"
                        variant="outlined"
                        color="inherit"
                        startIcon={<LockOpenOutlinedIcon fontSize="small" />}
                        onClick={() => onUnlockOccupation(code)}
                        aria-busy={busy} disabled={busy}
                        sx={{ minWidth: "auto", px: 1, height: 26, fontSize: "0.75rem", bgcolor: "#fff" }}
                      >
                        변경
                      </Button>
                    </Stack>
                  ) : isOptional ? (
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      <Chip
                        size="small"
                        color="success"
                        variant="outlined"
                        label="직업 입력 불필요"
                        sx={{ fontWeight: 700, height: 24, bgcolor: "#fff" }}
                      />
                      <Button
                        size="small"
                        variant="text"
                        startIcon={<TuneOutlinedIcon fontSize="small" />}
                        onClick={() => onOpenDetailDialog(code)}
                        aria-busy={busy} disabled={busy}
                        sx={{ px: 0.75, height: 26, fontSize: "0.75rem" }}
                      >
                        참고 조회
                      </Button>
                    </Stack>
                  ) : (
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      <Chip
                        size="small"
                        color="warning"
                        variant="outlined"
                        label="직업 확정 필요"
                        sx={{ height: 24, fontSize: "0.72rem", fontWeight: 700, bgcolor: "#fff" }}
                      />
                      <Button
                        size="small"
                        variant="text"
                        startIcon={<TuneOutlinedIcon fontSize="small" />}
                        onClick={() => onOpenDetailDialog(code)}
                        aria-busy={busy} disabled={busy}
                        sx={{ px: 0.75, height: 26, fontSize: "0.75rem" }}
                      >
                        상세·직접입력
                      </Button>
                    </Stack>
                  )}
                </Stack>

                {/* Locked / Optional State Body */}
                {isLocked ? (
                  <Paper
                    variant="outlined"
                    sx={{ p: 1.75, borderRadius: 2, bgcolor: "#fff", borderColor: "success.light" }}
                  >
                    <Stack spacing={1}>
                      <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                        {mapping.insurer_job_code && (
                          <Chip
                            size="small"
                            label={mapping.insurer_job_code}
                            variant="outlined"
                            sx={{ fontFamily: "monospace", fontWeight: 800, height: 22 }}
                          />
                        )}
                        {mapping.injury_grade && (
                          <Chip
                            size="small"
                            label={mapping.injury_grade}
                            color={getOccupationGradeColor(mapping.injury_grade)}
                            sx={{ fontWeight: 700, height: 22 }}
                          />
                        )}
                        {mapping.category_major && (
                          <Typography variant="caption" color="text.secondary">
                            {mapping.category_major}
                          </Typography>
                        )}
                      </Stack>
                      <Typography variant="subtitle1" fontWeight={800}>
                        {mapping.insurer_job_name || mapping.insurer_job_code}
                      </Typography>
                      {mapping.insurer_job_search_keyword && (
                        <Typography variant="caption" color="text.secondary">
                          전산 검색어: &quot;{mapping.insurer_job_search_keyword}&quot;
                        </Typography>
                      )}
                    </Stack>
                  </Paper>
                ) : isOptional ? (
                  <Paper
                    variant="outlined"
                    sx={{ p: 1.75, borderRadius: 2, bgcolor: "#fff", borderColor: "success.light" }}
                  >
                    <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55 }}>
                      성명·생년월일·성별만으로 고객등록이 진행되어 별도 직업코드 선택이 필요하지 않습니다. (필요 시 우측 &apos;참고 조회&apos;로 확인 가능)
                    </Typography>
                  </Paper>
                ) : (
                  <>
                    {/* Optional current pre-selected fallback indicator */}
                    {mapping.insurer_job_name && (
                      <Paper
                        variant="outlined"
                        sx={{
                          px: 1.25,
                          py: 0.75,
                          borderRadius: 1.5,
                          bgcolor: "#fff",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 1,
                        }}
                      >
                        <Typography variant="caption" color="text.secondary" noWrap>
                          기본 설정: {hasJobCode ? `[${mapping.insurer_job_code}] ` : ""}
                          <strong>{mapping.insurer_job_name}</strong>
                          {mapping.injury_grade ? ` (${mapping.injury_grade})` : ""}
                          {!hasJobCode ? " · 코드 미지정" : ""}
                        </Typography>
                        {hasJobCode ? (
                          <Button
                            size="small"
                            variant="text"
                            sx={{ py: 0, px: 0.75, fontSize: "0.72rem", whiteSpace: "nowrap" }}
                            onClick={() =>
                              onLockOccupation(code, {
                                preset_key: mapping.job_preset || null,
                                job_code: mapping.insurer_job_code || "",
                                job_name: mapping.insurer_job_name || "",
                                search_keyword:
                                  mapping.insurer_job_search_keyword || mapping.insurer_job_name || "",
                                injury_grade: mapping.injury_grade || "",
                                category_major: mapping.category_major || "",
                              })
                            }
                          >
                            이대로 고정
                          </Button>
                        ) : (
                          <Button
                            size="small"
                            variant="text"
                            color="warning"
                            sx={{ py: 0, px: 0.75, fontSize: "0.72rem", whiteSpace: "nowrap", fontWeight: 700 }}
                            onClick={() => onOpenDetailDialog(code)}
                          >
                            직업 조회
                          </Button>
                        )}
                      </Paper>
                    )}

                    {/* Live Search Candidates (shown only when a keyword is entered) */}
                    {hasQuery ? (
                      <Box
                        sx={{
                          border: "1px solid",
                          borderColor: "divider",
                          borderRadius: 2,
                          bgcolor: "#fff",
                          maxHeight: { xs: 220, sm: 260 },
                          overflowY: "auto",
                          flexGrow: 1,
                        }}
                      >
                        {resState.loading ? (
                          <Stack alignItems="center" justifyContent="center" sx={{ py: 5 }}>
                            <CircularProgress size={22} />
                          </Stack>
                        ) : resState.error ? (
                          <Box sx={{ p: 2 }}>
                            <Alert severity="error">{resState.error}</Alert>
                          </Box>
                        ) : resState.items.length === 0 ? (
                          <Box sx={{ p: 2.5, textAlign: "center" }}>
                            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                              &quot;{debouncedQuery}&quot; 일치 항목 없음
                            </Typography>
                            <Button
                              size="small"
                              variant="outlined"
                              onClick={() => onOpenDetailDialog(code)}
                            >
                              직접 입력 열기
                            </Button>
                          </Box>
                        ) : (
                          <List disablePadding dense>
                            {resState.items.map((item) => (
                              <ListItemButton
                                key={item.job_code}
                                divider
                                onClick={() => onLockOccupation(code, item)}
                                sx={{ py: 1, px: 1.5 }}
                              >
                                <ListItemText
                                  primary={
                                    <Stack
                                      direction="row"
                                      spacing={0.75}
                                      alignItems="center"
                                      flexWrap="wrap"
                                      useFlexGap
                                    >
                                      <Chip
                                        size="small"
                                        label={item.job_code}
                                        variant="outlined"
                                        sx={{
                                          fontFamily: "monospace",
                                          fontWeight: 700,
                                          height: 20,
                                          fontSize: "0.72rem",
                                        }}
                                      />
                                      <Typography variant="body2" fontWeight={800}>
                                        {item.job_name}
                                      </Typography>
                                      {item.injury_grade && (
                                        <Chip
                                          size="small"
                                          label={item.injury_grade}
                                          color={getOccupationGradeColor(item.injury_grade)}
                                          sx={{ height: 20, fontWeight: 700, fontSize: "0.7rem" }}
                                        />
                                      )}
                                    </Stack>
                                  }
                                  secondary={
                                    item.category_major
                                      ? `${item.category_major}${item.description ? ` · ${item.description}` : ""}`
                                      : item.description || null
                                  }
                                  secondaryTypographyProps={{
                                    noWrap: true,
                                    fontSize: "0.73rem",
                                  }}
                                />
                              </ListItemButton>
                            ))}
                          </List>
                        )}
                      </Box>
                    ) : (
                      <Typography variant="caption" color="text.secondary" sx={{ px: 0.5 }}>
                        위에서 직업 키워드를 검색하거나 빠른 선택을 누르면 조회 결과가 표시됩니다.
                      </Typography>
                    )}
                  </>
                )}
            </Paper>
          );
        })}
      </Box>
    </Stack>
  );
}
