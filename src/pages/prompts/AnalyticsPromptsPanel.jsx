/* eslint-disable react/prop-types */
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import AnalyticsOutlinedIcon from "@mui/icons-material/AnalyticsOutlined";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import InputAdornment from "@mui/material/InputAdornment";
import { useCallback, useEffect, useMemo, useState } from "react";

import { getPrompts, setPromptAnalyticsMode } from "@/services/prompt-service";
import {
  autoEnableAnalyticsPrompts,
  createAdminUwRule,
  deleteAdminUwRule,
  getAdminBackfillStatus,
  getAdminMarketStatus,
  getAdminUnmappedRiders,
  getAdminUwRules,
  getAdminUwSyncStatus,
  reclassifyAdminMarketRiders,
  runAdminBackfill,
  triggerAdminLocalUwSync,
  triggerAdminMarketRollup,
} from "@/services/proposal-market-service";

const MODE_LABELS = {
  NONE: "수집 꺼짐",
  SINGLE_QUOTE: "단일 제안서",
  MULTI_QUOTE: "비교 제안서",
};

const MODE_COLORS = {
  NONE: "default",
  SINGLE_QUOTE: "primary",
  MULTI_QUOTE: "secondary",
};

async function getAllPrompts() {
  const firstPage = await getPrompts(false, 1, 100);
  const rows = [...firstPage.items];
  for (let page = 2; page <= firstPage.total_pages; page += 1) {
    const nextPage = await getPrompts(false, page, 100);
    rows.push(...nextPage.items);
  }
  return rows;
}

export default function AnalyticsPromptsPanel({ onPromptModeChanged }) {
  const [prompts, setPrompts] = useState([]);
  const [statusData, setStatusData] = useState(null);
  const [backfillStatus, setBackfillStatus] = useState(null);
  const [uwRules, setUwRules] = useState([]);
  const [uwSyncStatus, setUwSyncStatus] = useState(null);
  const [uwSchemaReady, setUwSchemaReady] = useState(true);
  const [unmapped, setUnmapped] = useState([]);
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [autoEnabling, setAutoEnabling] = useState(false);
  const [rollingUp, setRollingUp] = useState(false);
  const [reclassifying, setReclassifying] = useState(false);
  const [backfilling, setBackfilling] = useState(false);
  const [uwSaving, setUwSaving] = useState(false);
  const [uwSyncing, setUwSyncing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Quick UW rule form
  const [ruleForm, setRuleForm] = useState({
    insurer_name: "",
    effective_month: "2026-12",
    disease_name_ko: "",
    kcd_pattern: "",
    rule_type: "CONDITIONAL_ACCEPT_DOCS",
    min_months_since_last_treatment: "36",
    applies_to_tier_codes: "STANDARD,3.3.5",
    condition_summary_ko: "",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [promptRows, marketStatus, unmappedData, bfStatus, uwRes, syncStatusRes] = await Promise.all([
        getAllPrompts(),
        getAdminMarketStatus(),
        getAdminUnmappedRiders({ limit: 20, window_days: 30 }),
        getAdminBackfillStatus(),
        getAdminUwRules(),
        getAdminUwSyncStatus().catch(() => null),
      ]);
      setPrompts(promptRows);
      setStatusData(marketStatus);
      setUnmapped(unmappedData?.items || []);
      setBackfillStatus(bfStatus);
      setUwSchemaReady(uwRes?.schema_ready !== false);
      setUwRules(uwRes?.items || []);
      setUwSyncStatus(syncStatusRes);
    } catch {
      setError("제안서 데이터 수집 상태를 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeCount = prompts.filter(
    (item) => (item.analytics_extraction_mode || "NONE") !== "NONE",
  ).length;

  const visiblePrompts = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase("ko-KR");
    return prompts.filter((prompt) => {
      const mode = prompt.analytics_extraction_mode || "NONE";
      if (modeFilter === "ENABLED" && mode === "NONE") return false;
      if (modeFilter === "NONE" && mode !== "NONE") return false;
      if (!keyword) return true;
      return prompt.title.toLocaleLowerCase("ko-KR").includes(keyword)
        || (prompt.report_folder || "").toLocaleLowerCase("ko-KR").includes(keyword)
        || (prompt.categories || []).some((category) => (
          category.name.toLocaleLowerCase("ko-KR").includes(keyword)
          || category.parent_name.toLocaleLowerCase("ko-KR").includes(keyword)
        ));
    });
  }, [modeFilter, prompts, search]);

  const handleModeChange = async (prompt, nextMode) => {
    setSavingId(prompt.id);
    setError("");
    setNotice("");
    try {
      await setPromptAnalyticsMode(prompt.id, nextMode);
      setPrompts((current) => current.map((item) => (
        item.id === prompt.id ? { ...item, analytics_extraction_mode: nextMode } : item
      )));
      onPromptModeChanged?.(prompt.id, nextMode);
      setNotice(`"${prompt.title}" 수집 모드를 "${MODE_LABELS[nextMode] || nextMode}"(으)로 변경했습니다.`);
    } catch (requestError) {
      setError(
        requestError.response?.data?.detail === "proposal_market_analytics_schema_required"
          ? "DB 마이그레이션(docs/sql/134_proposal_market_analytics.sql) 적용이 필요합니다."
          : "프롬프트 데이터 수집 모드를 변경하지 못했습니다.",
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleAutoEnableAll = async () => {
    setAutoEnabling(true);
    setError("");
    setNotice("");
    try {
      const result = await autoEnableAnalyticsPrompts(false);
      if (!result?.schema_ready) {
        setError("DB 마이그레이션(docs/sql/134_proposal_market_analytics.sql) 적용이 필요합니다.");
      } else {
        setNotice(
          `분석 가능한 제안서 일괄 ON 완료: 신규 활성 ${result.updated_count ?? 0}종 (단일 ${result.single_count ?? 0} · 비교 ${result.multi_count ?? 0}, 비설계 제외 ${result.skipped_non_quote_count ?? 0})`,
        );
        await loadAll();
      }
    } catch {
      setError("분석 가능한 제안서 일괄 활성화에 실패했습니다.");
    } finally {
      setAutoEnabling(false);
    }
  };

  const handleUwSyncNow = async () => {
    setUwSyncing(true);
    setError("");
    setNotice("");
    try {
      const res = await triggerAdminLocalUwSync();
      if (res?.status === "SCHEMA_REQUIRED") {
        setError("SQL 136 (docs/sql/136_uw_matcher_sync.sql) 적용이 필요합니다.");
      } else if (res?.status === "SKIPPED") {
        setNotice("로컬 UW 매처 DB/JSON 경로(UW_MATCHER_DB_PATH)가 설정되어 있지 않아 API 푸시 방식으로 대기 중입니다.");
      } else {
        setNotice(
          `UW 매처 동기화 완료(${res?.effective_month || "-"}): 신규 ${res?.inserted_count ?? 0} · 갱신 ${res?.updated_count ?? 0} · 만료비활성 ${res?.deactivated_count ?? 0} (검수대기 보류 ${res?.drafts_held ?? 0}건)`,
        );
      }
      const [uwRes, syncStatusRes] = await Promise.all([
        getAdminUwRules(),
        getAdminUwSyncStatus().catch(() => null),
      ]);
      setUwRules(uwRes?.items || []);
      setUwSyncStatus(syncStatusRes);
    } catch {
      setError("UW 매처 동기화를 실행하지 못했습니다.");
    } finally {
      setUwSyncing(false);
    }
  };

  const handleManualRollup = async () => {
    setRollingUp(true);
    setError("");
    setNotice("");
    try {
      const result = await triggerAdminMarketRollup();
      if (result.skipped) {
        setNotice(`집계를 건너뛰었습니다 (${result.reason || "진행 중"}).`);
      } else {
        setNotice(`집계 완료: 90일 설계안 ${result.snapshot_count_90d ?? 0}건 (${result.duration_ms ?? 0}ms)`);
      }
      setStatusData(await getAdminMarketStatus());
    } catch {
      setError("시장 트렌드 집계를 실행하지 못했습니다.");
    } finally {
      setRollingUp(false);
    }
  };

  const handleReclassifyRiders = async (dryRun) => {
    setReclassifying(true);
    setError("");
    setNotice("");
    try {
      const res = await reclassifyAdminMarketRiders({ dryRun, autoRollup: !dryRun });
      if (!res?.schema_ready) {
        setError("DB 마이그레이션(docs/sql/134_proposal_market_analytics.sql) 적용이 필요합니다.");
      } else if (dryRun) {
        setNotice(
          `재분류 미리보기: 전체 특약 ${res.scanned_riders ?? 0}건 중 변경 대상 ${res.updated_riders ?? 0}건 (코드 재분류 ${res.reclassified_count ?? 0}건 · 단가 재계산 ${res.unit_recalculated_count ?? 0}건 · 이상치 제외 ${res.outliers_cleared_count ?? 0}건)`,
        );
      } else {
        setNotice(
          `기존 특약 재분류 완료: 수정 ${res.updated_riders ?? 0}건 (코드 재분류 ${res.reclassified_count ?? 0}건 · 단가 재계산 ${res.unit_recalculated_count ?? 0}건 · 이상치 제외 ${res.outliers_cleared_count ?? 0}건)`,
        );
        setStatusData(await getAdminMarketStatus());
      }
    } catch {
      setError("기존 특약 재분류·재계산을 실행하지 못했습니다.");
    } finally {
      setReclassifying(false);
    }
  };

  const handleBackfill = async ({ sourceMode, limit, dryRun }) => {
    setBackfilling(true);
    setError("");
    setNotice("");
    try {
      const res = await runAdminBackfill({
        source_mode: sourceMode,
        limit,
        concurrency: 2,
        dry_run: dryRun,
      });
      if (!res.schema_ready) {
        setError("백필 테이블(docs/sql/135_proposal_market_recommendation.sql) 적용이 필요합니다.");
      } else if (dryRun) {
        setNotice(`미리보기(최대 ${limit}건): 총 대상 ${res.candidates}건 중 설계안 ${res.quote_candidates}건, 비설계(자동제외) ${res.auto_skip_non_quote}건`);
      } else {
        setNotice(
          `백필 완료(${res.source_mode}): 저장 ${res.quotes_saved}건 · 성공 ${res.done}건 · 제외 ${res.skipped}건 · 실패 ${res.failed}건 (입력 ${res.input_tokens ?? 0} / 출력 ${res.output_tokens ?? 0} tok)`,
        );
        const [nextStatus, nextBf] = await Promise.all([getAdminMarketStatus(), getAdminBackfillStatus()]);
        setStatusData(nextStatus);
        setBackfillStatus(nextBf);
      }
    } catch {
      setError("과거 제안서 백필 실행 중 오류가 발생했습니다.");
    } finally {
      setBackfilling(false);
    }
  };

  const handleCreateUwRule = async () => {
    if (!ruleForm.insurer_name.trim() || !ruleForm.disease_name_ko.trim()) {
      setError("보험사명과 질환명을 입력해 주세요.");
      return;
    }
    setUwSaving(true);
    setError("");
    setNotice("");
    try {
      await createAdminUwRule({
        insurer_name: ruleForm.insurer_name.trim(),
        effective_month: ruleForm.effective_month.trim(),
        disease_name_ko: ruleForm.disease_name_ko.trim(),
        kcd_pattern: ruleForm.kcd_pattern.trim(),
        rule_type: ruleForm.rule_type,
        min_months_since_last_treatment: ruleForm.min_months_since_last_treatment === ""
          ? null
          : Number(ruleForm.min_months_since_last_treatment),
        applies_to_tier_codes: ruleForm.applies_to_tier_codes
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        condition_summary_ko: ruleForm.condition_summary_ko.trim(),
      });
      setRuleForm((curr) => ({ ...curr, disease_name_ko: "", kcd_pattern: "", condition_summary_ko: "" }));
      const uwRes = await getAdminUwRules();
      setUwRules(uwRes?.items || []);
      setNotice("원수사 예외질환 인수지침을 등록했습니다.");
    } catch {
      setError("예외질환 지침을 저장하지 못했습니다. SQL 135 적용 여부를 확인하세요.");
    } finally {
      setUwSaving(false);
    }
  };

  const handleDeleteUwRule = async (ruleId) => {
    setError("");
    try {
      await deleteAdminUwRule(ruleId);
      setUwRules((curr) => curr.filter((item) => item.id !== ruleId));
    } catch {
      setError("예외질환 지침을 삭제하지 못했습니다.");
    }
  };

  const counts = statusData?.counts || {};
  const canaryByBucket = useMemo(() => {
    const map = {};
    for (const row of statusData?.canary_telemetry || []) {
      map[row.bucket] = row;
    }
    return map;
  }, [statusData]);

  return (
    <Stack spacing={2}>
      <Paper variant="outlined" sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 3 }}>
        <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ md: "center" }} gap={1.5}>
          <Box>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
              <AnalyticsOutlinedIcon color="primary" />
              <Typography variant="h6" fontWeight={800}>1-Pass 제안서 시장 데이터 수집 (카나리 제어)</Typography>
              <Chip label={`수집 활성 ${activeCount} / ${prompts.length}종`} size="small" color={activeCount > 0 ? "primary" : "default"} />
              {statusData?.schema_ready === false && (
                <Chip label="SQL 134 미적용" size="small" color="warning" />
              )}
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              신규·비교 제안서 프롬프트에만 수집 모드를 켜면, 기존 HTML·계약 자동 입력에 영향 없이 비식별 설계 통계만 분리 저장됩니다.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} flexShrink={0} flexWrap="wrap" useFlexGap>
            <Button
              variant="outlined"
              size="small"
              onClick={handleAutoEnableAll}
              aria-busy={Boolean(loading)} data-disabled-reason={autoEnabling ? '분석 작업을 처리하고 있습니다.' : '분석에 필요한 서버 데이터 구조가 준비되지 않았습니다. 관리자에게 문의해 주세요.'}
              disabled={autoEnabling || loading || statusData?.schema_ready === false}
            >
              {autoEnabling ? "일괄 설정 중…" : "분석 가능 제안서 일괄 ON"}
            </Button>
            <Button
              variant="outlined"
              size="small"
              startIcon={<RefreshRoundedIcon />}
              onClick={loadAll}
              aria-busy={loading} disabled={loading}
            >
              새로고침
            </Button>
            <Button
              variant="outlined"
              size="small"
              onClick={() => handleReclassifyRiders(true)}
              aria-busy={Boolean(reclassifying)} data-disabled-reason={reclassifying ? '분석 작업을 처리하고 있습니다.' : '분석에 필요한 서버 데이터 구조가 준비되지 않았습니다. 관리자에게 문의해 주세요.'}
              disabled={reclassifying || statusData?.schema_ready === false}
            >
              재분류 미리보기
            </Button>
            <Button
              variant="outlined"
              size="small"
              color="secondary"
              onClick={() => handleReclassifyRiders(false)}
              aria-busy={Boolean(reclassifying)} data-disabled-reason={reclassifying ? '분석 작업을 처리하고 있습니다.' : '분석에 필요한 서버 데이터 구조가 준비되지 않았습니다. 관리자에게 문의해 주세요.'}
              disabled={reclassifying || statusData?.schema_ready === false}
            >
              {reclassifying ? "재분류 중…" : "기존 특약 재분류·재계산"}
            </Button>
            <Button
              variant="contained"
              size="small"
              onClick={handleManualRollup}
              data-disabled-reason={rollingUp ? '분석 작업을 처리하고 있습니다.' : '분석에 필요한 서버 데이터 구조가 준비되지 않았습니다. 관리자에게 문의해 주세요.'}
              disabled={rollingUp || statusData?.schema_ready === false}
            >
              {rollingUp ? "집계 중…" : "지금 집계 실행"}
            </Button>
          </Stack>
        </Stack>

        {statusData?.schema_ready === false && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            아직 <code>docs/sql/134_proposal_market_analytics.sql</code>이 DB에 적용되지 않았습니다. 기존 제안서 생성에는 영향이 없으며, SQL 적용 후 수집 모드를 켜실 수 있습니다.
          </Alert>
        )}

        {statusData?.schema_ready && (
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 2 }}>
            <Chip label={`비중복 설계안 ${counts.unique_snapshots ?? 0}건`} size="small" variant="outlined" />
            <Chip label={`중복 제외 ${counts.duplicate_snapshots ?? 0}건`} size="small" variant="outlined" />
            <Chip label={`보험사 ${counts.insurer_count ?? 0}개사`} size="small" variant="outlined" />
            <Chip label={`특약 ${counts.total_riders ?? 0}건 (표준매핑 ${counts.mapping_rate_pct ?? 0}%)`} size="small" variant="outlined" />
            <Chip label={`단가 산출 ${counts.priced_riders ?? 0}건`} size="small" variant="outlined" />
            {canaryByBucket.ENABLED && (
              <Chip
                color="info"
                size="small"
                variant="outlined"
                label={`카나리 14일(수집ON ${canaryByBucket.ENABLED.call_count}건): 평균 ${canaryByBucket.ENABLED.avg_stream_ms ?? "-"}ms · 출력 ${canaryByBucket.ENABLED.avg_output_tokens ?? "-"} tok`}
              />
            )}
            {canaryByBucket.DISABLED && (
              <Chip
                size="small"
                variant="outlined"
                label={`기준 14일(수집OFF ${canaryByBucket.DISABLED.call_count}건): 평균 ${canaryByBucket.DISABLED.avg_stream_ms ?? "-"}ms · 출력 ${canaryByBucket.DISABLED.avg_output_tokens ?? "-"} tok`}
              />
            )}
          </Stack>
        )}

        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ xs: "stretch", sm: "center" }} sx={{ mt: 2 }}>
          <TextField
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="프롬프트, 동기화 폴더 또는 카테고리 검색"
            size="small"
            fullWidth
            InputProps={{
              startAdornment: <InputAdornment position="start"><SearchRoundedIcon fontSize="small" /></InputAdornment>,
            }}
          />
          <ToggleButtonGroup
            size="small"
            exclusive
            value={modeFilter}
            onChange={(_, val) => { if (val) setModeFilter(val); }}
            sx={{ flexShrink: 0 }}
          >
            <ToggleButton value="ALL">전체</ToggleButton>
            <ToggleButton value="ENABLED">수집 중</ToggleButton>
            <ToggleButton value="NONE">꺼짐</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
      </Paper>

      <Paper variant="outlined" sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 3 }}>
        <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ md: "center" }} gap={1.5}>
          <Box>
            <Typography variant="subtitle1" fontWeight={800}>과거 제안서 일괄 DB화 (백필)</Typography>
            <Typography variant="body2" color="text.secondary">
              기존 완료된 제안서에서 기초 시장 데이터를 추출합니다. 대량 전수 처리는 서버 CLI(<code>python -m tools.backfill_proposal_market --mode llm_pdf --all</code>)를 권장합니다.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button size="small" variant="outlined" aria-busy={Boolean(backfilling)} data-disabled-reason={backfilling ? '분석 작업을 처리하고 있습니다.' : '분석에 필요한 서버 데이터 구조가 준비되지 않았습니다. 관리자에게 문의해 주세요.'} disabled={backfilling || !backfillStatus?.schema_ready} onClick={() => handleBackfill({ sourceMode: "LLM_PDF", limit: 50, dryRun: true })}>
              대상 미리보기
            </Button>
            <Button size="small" variant="outlined" aria-busy={Boolean(backfilling)} data-disabled-reason={backfilling ? '분석 작업을 처리하고 있습니다.' : '분석에 필요한 서버 데이터 구조가 준비되지 않았습니다. 관리자에게 문의해 주세요.'} disabled={backfilling || !backfillStatus?.schema_ready} onClick={() => handleBackfill({ sourceMode: "HTML_FAST", limit: 50, dryRun: false })}>
              빠른 HTML 백필 (50건)
            </Button>
            <Button size="small" variant="contained" aria-busy={Boolean(backfilling)} data-disabled-reason={backfilling ? '분석 작업을 처리하고 있습니다.' : '분석에 필요한 서버 데이터 구조가 준비되지 않았습니다. 관리자에게 문의해 주세요.'} disabled={backfilling || !backfillStatus?.schema_ready} onClick={() => handleBackfill({ sourceMode: "LLM_PDF", limit: 20, dryRun: false })}>
              {backfilling ? "처리 중…" : "LLM PDF 백필 (20건)"}
            </Button>
          </Stack>
        </Stack>
        {backfillStatus && (
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 1.5 }}>
            {!backfillStatus.schema_ready && <Chip size="small" color="warning" label="SQL 135 적용 필요" />}
            <Chip size="small" variant="outlined" label={`완료 제안서 ${backfillStatus.total_completed_proposals ?? 0}건`} />
            <Chip size="small" variant="outlined" label={`백필 대기 ${backfillStatus.pending_count ?? 0}건`} />
            <Chip size="small" variant="outlined" label={`성공 ${backfillStatus.done_count ?? 0} · 제외 ${backfillStatus.skipped_count ?? 0} · 실패 ${backfillStatus.failed_count ?? 0}`} />
            <Chip size="small" variant="outlined" label={`누적 저장 설계안 ${backfillStatus.total_quotes_saved ?? 0}건`} />
          </Stack>
        )}
      </Paper>

      {notice && <Alert severity="success" onClose={() => setNotice("")}>{notice}</Alert>}
      {error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}

      {loading ? (
        <Box sx={{ py: 8, display: "grid", placeItems: "center" }}><CircularProgress /></Box>
      ) : (
        <Stack spacing={1}>
          {visiblePrompts.map((prompt) => {
            const mode = prompt.analytics_extraction_mode || "NONE";
            return (
              <Paper
                key={prompt.id}
                variant="outlined"
                sx={{
                  p: { xs: 1.5, md: 2 },
                  borderRadius: 2.5,
                  borderColor: mode !== "NONE" ? "primary.light" : "divider",
                }}
              >
                <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={1.5}>
                  <Box sx={{ minWidth: 0 }}>
                    <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" sx={{ minWidth: 0 }}>
                      <Typography fontWeight={750} noWrap title={prompt.title} sx={{ minWidth: 0 }}>
                        {prompt.title}
                      </Typography>
                      <Chip
                        label={MODE_LABELS[mode] || mode}
                        size="small"
                        color={MODE_COLORS[mode] || "default"}
                        variant={mode === "NONE" ? "outlined" : "filled"}
                      />
                      {prompt.report_folder && (
                        <Chip label={prompt.report_folder} size="small" variant="outlined" />
                      )}
                    </Stack>
                    <Stack direction="row" gap={0.5} flexWrap="wrap" sx={{ mt: 0.75 }}>
                      {(prompt.categories || []).map((category) => (
                        <Chip key={category.id} label={`${category.parent_name} · ${category.name}`} size="small" />
                      ))}
                    </Stack>
                  </Box>
                  <Select
                    size="small"
                    value={mode}
                    disabled={savingId !== null}
                    onChange={(event) => handleModeChange(prompt, event.target.value)}
                    sx={{ minWidth: 160, flexShrink: 0 }}
                    inputProps={{ "aria-label": `${prompt.title} 데이터 수집 모드` }}
                  >
                    <MenuItem value="NONE">수집 꺼짐 (NONE)</MenuItem>
                    <MenuItem value="SINGLE_QUOTE">단일 제안서 (SINGLE)</MenuItem>
                    <MenuItem value="MULTI_QUOTE">비교 제안서 (MULTI)</MenuItem>
                  </Select>
                </Stack>
              </Paper>
            );
          })}
          {!visiblePrompts.length && (
            <Paper variant="outlined" sx={{ p: 4, borderRadius: 3, textAlign: "center" }}>
              <Typography color="text.secondary">조건에 맞는 프롬프트가 없습니다.</Typography>
            </Paper>
          )}
        </Stack>
      )}

      <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
        <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ md: "center" }} gap={1} sx={{ mb: 1.5 }}>
          <Box>
            <Typography variant="subtitle1" fontWeight={800}>
              원수사 예외질환 인수지침 (UW 룰)
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>
              <Chip
                size="small"
                color={uwSyncStatus?.local_source_configured ? "success" : "default"}
                variant="outlined"
                label={
                  uwSyncStatus?.local_source_configured
                    ? `매일 새벽 ${String(uwSyncStatus?.nightly_hour_kst ?? 3).padStart(2, "0")}:00 KST 자동동기화 ON`
                    : "API 푸시 / 로컬경로 미설정"
                }
              />
              {uwSyncStatus?.schema_ready === false && (
                <Chip size="small" color="warning" label="SQL 136 미적용" />
              )}
              {uwSyncStatus?.active_rule_counts && (
                <Chip
                  size="small"
                  variant="outlined"
                  label={`UW자동 ${uwSyncStatus.active_rule_counts.UW_MATCHER ?? 0}건 · 수동 ${uwSyncStatus.active_rule_counts.MANUAL ?? 0}건`}
                />
              )}
              {uwSyncStatus?.recent_runs?.[0] && (
                <Chip
                  size="small"
                  color={uwSyncStatus.recent_runs[0].status === "COMPLETED" ? "info" : "warning"}
                  variant="outlined"
                  label={`최근동기화: ${uwSyncStatus.recent_runs[0].status} (${uwSyncStatus.recent_runs[0].effective_month || "-"}, 검수대기보류 ${uwSyncStatus.recent_runs[0].drafts_held ?? 0}건)`}
                />
              )}
            </Stack>
          </Box>
          <Button
            size="small"
            variant="outlined"
            onClick={handleUwSyncNow}
            data-disabled-reason={uwSyncing ? '분석 작업을 처리하고 있습니다.' : '분석에 필요한 서버 데이터 구조가 준비되지 않았습니다. 관리자에게 문의해 주세요.'}
            disabled={uwSyncing || !uwSchemaReady}
            sx={{ flexShrink: 0 }}
          >
            {uwSyncing ? "동기화 중…" : "UW 매처 지금 동기화"}
          </Button>
        </Stack>
        {!uwSchemaReady && (
          <Alert severity="warning" sx={{ mb: 1.5 }}>
            <code>docs/sql/135_proposal_market_recommendation.sql</code> 적용 후 원수사 예외질환 지침을 등록할 수 있습니다.
          </Alert>
        )}
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
          <TextField size="small" label="보험사" value={ruleForm.insurer_name} onChange={(e) => setRuleForm((c) => ({ ...c, insurer_name: e.target.value }))} sx={{ width: 130 }} />
          <TextField size="small" label="적용월" value={ruleForm.effective_month} onChange={(e) => setRuleForm((c) => ({ ...c, effective_month: e.target.value }))} sx={{ width: 105 }} />
          <TextField size="small" label="질환명" value={ruleForm.disease_name_ko} onChange={(e) => setRuleForm((c) => ({ ...c, disease_name_ko: e.target.value }))} sx={{ width: 150 }} />
          <TextField size="small" label="KCD(선택)" value={ruleForm.kcd_pattern} onChange={(e) => setRuleForm((c) => ({ ...c, kcd_pattern: e.target.value }))} sx={{ width: 105 }} />
          <Select size="small" value={ruleForm.rule_type} onChange={(e) => setRuleForm((c) => ({ ...c, rule_type: e.target.value }))} sx={{ minWidth: 165 }}>
            <MenuItem value="DISCLOSURE_EXEMPT">고지제외(예외)</MenuItem>
            <MenuItem value="INSTANT_ACCEPT_NO_EXCLUSION">무부담보 즉시인수</MenuItem>
            <MenuItem value="CONDITIONAL_ACCEPT_DOCS">서류 조건부 인수</MenuItem>
            <MenuItem value="EXCLUSION_PERIOD">부담보 인수</MenuItem>
            <MenuItem value="DECLINE">인수 제한</MenuItem>
          </Select>
          <TextField size="small" label="최소 경과월" type="number" value={ruleForm.min_months_since_last_treatment} onChange={(e) => setRuleForm((c) => ({ ...c, min_months_since_last_treatment: e.target.value }))} sx={{ width: 110 }} />
          <TextField size="small" label="적용 심사유형(쉼표구분)" value={ruleForm.applies_to_tier_codes} onChange={(e) => setRuleForm((c) => ({ ...c, applies_to_tier_codes: e.target.value }))} sx={{ width: 165 }} />
          <TextField size="small" label="지침 요약" value={ruleForm.condition_summary_ko} onChange={(e) => setRuleForm((c) => ({ ...c, condition_summary_ko: e.target.value }))} sx={{ minWidth: 200, flexGrow: 1 }} />
          <Button variant="contained" size="small" data-disabled-reason={uwSaving ? '분석 작업을 처리하고 있습니다.' : '분석에 필요한 서버 데이터 구조가 준비되지 않았습니다. 관리자에게 문의해 주세요.'} disabled={uwSaving || !uwSchemaReady} onClick={handleCreateUwRule}>
            지침 추가
          </Button>
        </Stack>
        {uwRules.length > 0 && (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>보험사(월)</TableCell>
                <TableCell>질환(KCD)</TableCell>
                <TableCell>판정</TableCell>
                <TableCell>요약</TableCell>
                <TableCell align="right">삭제</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {uwRules.map((rule) => (
                <TableRow key={rule.id}>
                  <TableCell>
                    {rule.insurer_name} ({rule.effective_month}){" "}
                    <Chip
                      size="small"
                      variant="outlined"
                      color={rule.source_origin === "UW_MATCHER" ? "info" : "default"}
                      label={rule.source_origin === "UW_MATCHER" ? "UW자동" : "수동"}
                    />
                  </TableCell>
                  <TableCell>{rule.disease_name_ko} {rule.kcd_pattern ? `[${rule.kcd_pattern}]` : ""}</TableCell>
                  <TableCell><Chip size="small" label={rule.rule_type} /></TableCell>
                  <TableCell>{rule.condition_summary_ko || "-"}</TableCell>
                  <TableCell align="right">
                    <IconButton size="small" onClick={() => handleDeleteUwRule(rule.id)} aria-label="지침 삭제">
                      <DeleteOutlineRoundedIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Paper>

      {unmapped.length > 0 && (
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
          <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1 }}>
            미분류(UNMAPPED) 원문 특약 TOP {unmapped.length} (최근 30일)
          </Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>원문 특약명</TableCell>
                <TableCell>보험사 예시</TableCell>
                <TableCell align="right">건수</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {unmapped.map((row) => (
                <TableRow key={row.raw_name}>
                  <TableCell>{row.raw_name}</TableCell>
                  <TableCell>{(row.insurers || []).slice(0, 4).join(", ")}</TableCell>
                  <TableCell align="right">{row.occurrences}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}
    </Stack>
  );
}
