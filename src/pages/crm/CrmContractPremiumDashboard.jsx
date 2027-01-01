/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Button, CircularProgress } from "@mui/material";
import { crmError, crmGet } from "@/services/crm-service";
import { money } from "./crm-utils";
import {
  OTHER_INSURER_COLOR,
  buildInsurerColorMap,
  computeChartSeries,
  computeDashboardMetrics,
  computeNiceAxisMax,
  formatCompactWon,
  formatMonthLabel,
} from "./contract-premium-dashboard-utils";

const VIEW_STORAGE_KEY = "bojogae:crm:contract-dashboard:view";
const COLLAPSED_STORAGE_KEY = "bojogae:crm:contract-dashboard:collapsed";

function readStorage(key, fallback) {
  try {
    const val = window.localStorage.getItem(key);
    return val === null ? fallback : val;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* ignore storage errors */
  }
}

export default function CrmContractPremiumDashboard({
  archived = "false",
  customerId = null,
  refreshKey = 0,
  selectedMonth = null,
  selectedInsurer = "",
  onSelectFilter,
  onClearFilter,
}) {
  const [period, setPeriod] = useState("6m");
  const [year, setYear] = useState(null);
  const [origin, setOrigin] = useState("");
  const [statusScope, setStatusScope] = useState("ACTIVE_LIKE");
  const [view, setView] = useState(() =>
    readStorage(VIEW_STORAGE_KEY, "chart") === "matrix" ? "matrix" : "chart",
  );
  const [collapsed, setCollapsed] = useState(
    () => readStorage(COLLAPSED_STORAGE_KEY, "false") === "true",
  );
  const [showCellCount, setShowCellCount] = useState(true);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reloadNonce, setReloadNonce] = useState(0);
  const [hoverInfo, setHoverInfo] = useState(null);

  const generation = useRef(0);
  const chartCardRef = useRef(null);

  useEffect(() => {
    const requestId = ++generation.current;
    setLoading(true);
    setError("");
    const params = {
      period,
      year: period === "year" ? year || undefined : undefined,
      origin: origin || undefined,
      status_scope: statusScope,
      archived,
      customer_id: customerId || undefined,
    };
    crmGet("/contracts/premium-summary", params)
      .then((data) => {
        if (requestId !== generation.current) return;
        setSummary(data);
        if (period === "year" && !year && data?.year) {
          setYear(data.year);
        }
      })
      .catch((err) => {
        if (requestId !== generation.current) return;
        setError(crmError(err));
      })
      .finally(() => {
        if (requestId === generation.current) setLoading(false);
      });
    return () => {
      generation.current += 1;
    };
  }, [period, year, origin, statusScope, archived, customerId, refreshKey, reloadNonce]);

  useEffect(() => {
    if (!summary || !selectedMonth) return;
    if (!Array.isArray(summary.months) || !summary.months.includes(selectedMonth)) {
      onSelectFilter?.({ month: null, insurer: selectedInsurer || "" });
    }
  }, [summary, selectedMonth, selectedInsurer, onSelectFilter]);

  const byInsurer = useMemo(() => summary?.by_insurer || [], [summary]);
  const monthly = useMemo(() => summary?.monthly || [], [summary]);
  const months = useMemo(() => summary?.months || [], [summary]);
  const availableYears = useMemo(() => summary?.available_years || [], [summary]);

  const colorMap = useMemo(() => buildInsurerColorMap(byInsurer), [byInsurer]);
  const { series: chartSeries, topNames } = useMemo(
    () => computeChartSeries(byInsurer, colorMap, 5),
    [byInsurer, colorMap],
  );
  const metrics = useMemo(
    () => computeDashboardMetrics(summary, selectedMonth),
    [summary, selectedMonth],
  );

  const periodLabel = useMemo(() => {
    if (period === "year") return `${year || summary?.year || ""}년`;
    if (period === "12m") return "최근 12개월";
    return "최근 6개월";
  }, [period, year, summary]);

  const matrixData = useMemo(() => {
    const cellMap = {};
    const monthTotals = {};
    let maxCell = 0;
    for (const m of months) {
      monthTotals[m] = { amount: 0, count: 0 };
    }
    for (const cell of summary?.cells || []) {
      const ins = cell.insurer;
      const m = cell.month;
      cellMap[ins] = cellMap[ins] || {};
      cellMap[ins][m] = cell;
      if (monthTotals[m]) {
        monthTotals[m].amount += Number(cell.premium_monthly || 0);
        monthTotals[m].count += Number(cell.contract_count || 0);
      }
      if (Number(cell.premium_monthly || 0) > maxCell) {
        maxCell = Number(cell.premium_monthly || 0);
      }
    }
    return { cellMap, monthTotals, maxCell };
  }, [summary, months]);

  const linkedSummary = useMemo(() => {
    if (!selectedMonth && !selectedInsurer) return null;
    if (selectedMonth && selectedInsurer) {
      const hit = (summary?.cells || []).find(
        (c) => c.month === selectedMonth && c.insurer === selectedInsurer,
      );
      return {
        count: Number(hit?.contract_count || 0),
        amount: Number(hit?.premium_monthly || 0),
      };
    }
    if (selectedMonth) {
      const bucket = monthly.find((m) => m.month === selectedMonth);
      return {
        count: Number(bucket?.contract_count || 0),
        amount: Number(bucket?.premium_monthly || 0),
      };
    }
    const insRow = byInsurer.find((r) => r.insurer === selectedInsurer);
    return {
      count: Number(insRow?.contract_count || 0),
      amount: Number(insRow?.premium_monthly || 0),
    };
  }, [selectedMonth, selectedInsurer, summary, monthly, byInsurer]);

  function handleToggleView(nextView) {
    setView(nextView);
    writeStorage(VIEW_STORAGE_KEY, nextView);
    setHoverInfo(null);
  }

  function handleToggleCollapse() {
    const next = !collapsed;
    setCollapsed(next);
    writeStorage(COLLAPSED_STORAGE_KEY, String(next));
    setHoverInfo(null);
  }

  function toggleMonth(ym) {
    const nextMonth = selectedMonth === ym ? null : ym;
    onSelectFilter?.({ month: nextMonth, insurer: selectedInsurer || "" });
  }

  function toggleInsurer(insName) {
    if (!insName || insName === "기타") return;
    const nextInsurer = selectedInsurer === insName ? "" : insName;
    onSelectFilter?.({ month: selectedMonth || null, insurer: nextInsurer });
  }

  function toggleCell(ym, insName) {
    if (selectedMonth === ym && selectedInsurer === insName) {
      onSelectFilter?.({ month: null, insurer: "" });
    } else {
      onSelectFilter?.({ month: ym, insurer: insName });
    }
  }

  const excludedParts = [];
  if (summary?.excluded?.missing_date_count > 0) {
    excludedParts.push(`성립일 미입력 ${summary.excluded.missing_date_count}건 별도`);
  }
  if (summary?.excluded?.missing_premium_count > 0) {
    excludedParts.push(`보험료 미확인 ${summary.excluded.missing_premium_count}건`);
  }

  const hasCrossFilter = Boolean(selectedMonth || selectedInsurer);

  // SVG layout math
  const is12m = monthly.length > 6;
  const svgW = is12m ? 760 : 560;
  const svgH = 265;
  const padL = 54;
  const padR = 14;
  const padT = 26;
  const padB = 34;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;
  const barMaxRaw = Math.max(
    0,
    ...monthly.map((m) => {
      if (selectedInsurer) {
        const hit = (m.by_insurer || []).find((x) => x.insurer === selectedInsurer);
        return Number(hit?.premium_monthly || 0);
      }
      return Number(m.premium_monthly || 0);
    }),
  );
  const { max: axisMax, ticks: axisTicks } = computeNiceAxisMax(barMaxRaw);
  const slotW = innerW / Math.max(1, monthly.length);
  const barW = Math.max(18, Math.min(44, slotW * 0.56));
  const yFor = (val) => padT + innerH - (Math.max(0, val) / axisMax) * innerH;

  const rankingTotal = metrics.activeInsurerRanking.reduce(
    (acc, item) => acc + Number(item.premium_monthly || 0),
    0,
  );
  const rankingMax = Number(metrics.activeInsurerRanking[0]?.premium_monthly || 1) || 1;

  return (
    <section
      className="crm-premium-dash"
      aria-label="월별 보험사별 계약 보험료 대시보드"
      data-collapsed={collapsed || undefined}
    >
      <header className="crm-premium-dash-head">
        <div className="crm-premium-dash-title-wrap">
          <span className="crm-premium-dash-icon" aria-hidden="true">₩</span>
          <div className="crm-premium-dash-title-copy">
            <div className="crm-premium-dash-title-row">
              <h2>월별 · 보험사별 계약 보험료 대시보드</h2>
              <span className="crm-premium-dash-pill">월납 환산 기준</span>
              {loading && summary && <CircularProgress size={14} thickness={5} />}
            </div>
            {collapsed && summary && (
              <p className="crm-premium-dash-collapsed-summary">
                {periodLabel} 총 월 {money(metrics.totalAmount)}원 ({metrics.totalCount}건)
                {metrics.topInsurer
                  ? ` · 1위 ${metrics.topInsurer.insurer} ${metrics.topSharePct.toFixed(1)}%`
                  : ""}
              </p>
            )}
          </div>
        </div>
        <div className="crm-premium-dash-head-actions">
          {!collapsed && (
            <div className="crm-premium-dash-tabs" role="tablist" aria-label="대시보드 보기 전환">
              <button
                type="button"
                role="tab"
                aria-selected={view === "chart"}
                className={view === "chart" ? "is-active" : undefined}
                onClick={() => handleToggleView("chart")}
              >
                차트 · 보험사 순위
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === "matrix"}
                className={view === "matrix" ? "is-active" : undefined}
                onClick={() => handleToggleView("matrix")}
              >
                월별 × 보험사 표
              </button>
            </div>
          )}
          <button
            type="button"
            className="crm-premium-dash-collapse"
            aria-expanded={!collapsed}
            onClick={handleToggleCollapse}
          >
            {collapsed ? "펼치기 ▼" : "접기 ▲"}
          </button>
        </div>
      </header>

      {!collapsed && (
        <div className="crm-premium-dash-body" data-loading={loading || undefined}>
          {/* Filter bar */}
          <div className="crm-premium-dash-filters">
            <div className="crm-premium-dash-filter-controls">
              <div className="crm-premium-dash-periods" role="group" aria-label="조회 기간">
                <button
                  type="button"
                  className={period === "6m" ? "is-active" : undefined}
                  aria-pressed={period === "6m"}
                  onClick={() => {
                    setPeriod("6m");
                    setHoverInfo(null);
                  }}
                >
                  최근 6개월
                </button>
                <button
                  type="button"
                  className={period === "12m" ? "is-active" : undefined}
                  aria-pressed={period === "12m"}
                  onClick={() => {
                    setPeriod("12m");
                    setHoverInfo(null);
                  }}
                >
                  최근 12개월
                </button>
              </div>
              {availableYears.length > 0 && (
                <select
                  aria-label="연도별 조회"
                  className={period === "year" ? "is-active" : undefined}
                  value={period === "year" ? String(year || summary?.year || availableYears[0]) : ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val) {
                      setPeriod("6m");
                    } else {
                      setYear(Number(val));
                      setPeriod("year");
                    }
                    setHoverInfo(null);
                  }}
                >
                  <option value="">연도 선택</option>
                  {availableYears.map((y) => (
                    <option key={y} value={String(y)}>
                      {y}년 (1~12월)
                    </option>
                  ))}
                </select>
              )}
              <select
                aria-label="대시보드 등록 구분"
                value={origin}
                onChange={(e) => {
                  setOrigin(e.target.value);
                  setHoverInfo(null);
                }}
              >
                <option value="">구분: 전체 계약</option>
                <option value="NEW">구분: 신규 진행만</option>
                <option value="EXISTING">구분: 기존 가입만</option>
              </select>
              <select
                aria-label="대시보드 유지 상태"
                value={statusScope}
                onChange={(e) => {
                  setStatusScope(e.target.value);
                  setHoverInfo(null);
                }}
              >
                <option value="ACTIVE_LIKE">상태: 정상 유지 기준</option>
                <option value="ACTIVE">상태: 정상 유지 확정만</option>
                <option value="ALL">상태: 해지·실효 포함 전체</option>
              </select>
            </div>
            <div className="crm-premium-dash-meta">
              <span>성립일 기준</span>
              {excludedParts.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{excludedParts.join(" · ")}</span>
                </>
              )}
            </div>
          </div>

          {error && (
            <Alert
              severity="warning"
              action={
                <Button color="inherit" size="small" onClick={() => setReloadNonce((n) => n + 1)}>
                  다시 시도
                </Button>
              }
            >
              {error}
            </Alert>
          )}

          {!summary && loading && (
            <div className="crm-premium-dash-loading">
              <CircularProgress size={22} />
              <span>월별·보험사별 보험료를 집계하고 있습니다.</span>
            </div>
          )}

          {summary && (
            <>
              {/* 4 KPI Cards */}
              <div className="crm-premium-dash-kpis">
                <div className="crm-premium-kpi crm-premium-kpi--accent">
                  <div className="crm-premium-kpi-top">
                    <span>{periodLabel} 총 월보험료</span>
                    <em className="crm-premium-kpi-badge crm-premium-kpi-badge--green">
                      {metrics.totalCount.toLocaleString("ko-KR")}건
                    </em>
                  </div>
                  <strong>{money(metrics.totalAmount)}원</strong>
                  <small>월납 환산 합계</small>
                </div>

                <div className="crm-premium-kpi">
                  <div className="crm-premium-kpi-top">
                    <span>
                      {selectedMonth
                        ? `${formatMonthLabel(metrics.focusMonth, true)} 보험료`
                        : `최근 월(${formatMonthLabel(metrics.focusMonth)}) 보험료`}
                    </span>
                    {metrics.deltaPct === null ? (
                      <em className="crm-premium-kpi-badge crm-premium-kpi-badge--muted">
                        전월 비교 없음
                      </em>
                    ) : (
                      <em
                        className={`crm-premium-kpi-badge ${
                          metrics.deltaPct >= 0
                            ? "crm-premium-kpi-badge--green"
                            : "crm-premium-kpi-badge--rose"
                        }`}
                      >
                        전월 대비 {metrics.deltaPct >= 0 ? "+" : ""}
                        {metrics.deltaPct}%
                      </em>
                    )}
                  </div>
                  <strong>{money(metrics.focusAmount)}원</strong>
                  <small>
                    {metrics.focusCount.toLocaleString("ko-KR")}건 ·{" "}
                    {formatMonthLabel(metrics.focusMonth, true)}
                  </small>
                </div>

                <div className="crm-premium-kpi">
                  <div className="crm-premium-kpi-top">
                    <span>월평균 보험료</span>
                    <small>{metrics.monthCount}개월 평균</small>
                  </div>
                  <strong>{money(Math.round(metrics.avgMonthly))}원</strong>
                  <small>건당 평균 {money(Math.round(metrics.avgPerContract))}원</small>
                </div>

                <div className="crm-premium-kpi">
                  <div className="crm-premium-kpi-top">
                    <span>최다 보험사</span>
                    <em className="crm-premium-kpi-badge crm-premium-kpi-badge--violet">
                      {metrics.topSharePct.toFixed(1)}%
                    </em>
                  </div>
                  <strong title={metrics.topInsurer?.insurer || ""}>
                    {metrics.topInsurer ? metrics.topInsurer.insurer : "데이터 없음"}
                  </strong>
                  <small>
                    {metrics.topInsurer
                      ? `${money(metrics.topInsurer.premium_monthly)}원 · ${metrics.topInsurer.contract_count}건`
                      : "—"}
                  </small>
                </div>
              </div>

              {/* Active Cross-Filter Banner */}
              {hasCrossFilter && (
                <div className="crm-premium-dash-active-filter">
                  <div className="crm-premium-dash-active-filter-copy">
                    <strong>하단 계약 목록 연동 필터:</strong>
                    {selectedMonth && (
                      <span className="crm-premium-filter-chip is-month">
                        {formatMonthLabel(selectedMonth, true)}
                      </span>
                    )}
                    {selectedInsurer && (
                      <span className="crm-premium-filter-chip is-insurer">
                        {selectedInsurer}
                      </span>
                    )}
                    {linkedSummary && (
                      <span className="crm-premium-filter-summary">
                        → {linkedSummary.count.toLocaleString("ko-KR")}건 · 월{" "}
                        {money(linkedSummary.amount)}원
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="crm-premium-filter-clear"
                    onClick={() => onClearFilter?.()}
                  >
                    필터 해제 ✕
                  </button>
                </div>
              )}

              {/* View 1: Stacked Bar Chart + Insurer Ranking */}
              {view === "chart" ? (
                <div className="crm-premium-dash-grid">
                  <div className="crm-premium-dash-card crm-premium-dash-chart-card" ref={chartCardRef}>
                    <div className="crm-premium-dash-card-head">
                      <div>
                        <h3>월별 계약 보험료 추이 (보험사별 누적)</h3>
                        <p>막대를 클릭하면 해당 월의 보험사 구성과 하단 목록이 바로 필터링됩니다.</p>
                      </div>
                    </div>

                    {chartSeries.length > 0 && (
                      <div className="crm-premium-dash-legend">
                        {chartSeries.map((s) => {
                          const isSel = !s.isOther && selectedInsurer === s.name;
                          return (
                            <button
                              key={s.name}
                              type="button"
                              disabled={s.isOther}
                              className={isSel ? "is-selected" : undefined}
                              onClick={() => toggleInsurer(s.name)}
                            >
                              <span
                                className="crm-premium-dot"
                                style={{ background: s.color }}
                                aria-hidden="true"
                              />
                              <span>{s.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="crm-premium-dash-svg-wrap">
                      <svg
                        viewBox={`0 0 ${svgW} ${svgH}`}
                        className="crm-premium-dash-svg"
                        style={{ minWidth: is12m ? 640 : 420 }}
                        role="img"
                        aria-label="월별 보험사별 계약 보험료 누적 막대 차트"
                        onMouseLeave={() => setHoverInfo(null)}
                      >
                        {axisTicks.map((t) => {
                          const y = yFor(t);
                          return (
                            <g key={t}>
                              <line
                                x1={padL}
                                y1={y}
                                x2={svgW - padR}
                                y2={y}
                                stroke="#e6eaee"
                                strokeDasharray={t === 0 ? undefined : "3 3"}
                              />
                              <text
                                x={padL - 8}
                                y={y + 4}
                                textAnchor="end"
                                fontSize="12"
                                fontWeight="600"
                                fill="#64748b"
                              >
                                {formatCompactWon(t)}
                              </text>
                            </g>
                          );
                        })}

                        {monthly.map((m, idx) => {
                          const cx = padL + slotW * idx + slotW / 2;
                          const x = cx - barW / 2;
                          const isMonthSel = selectedMonth === m.month;
                          const dimmed = Boolean(selectedMonth && !isMonthSel);
                          const insMap = Object.fromEntries(
                            (m.by_insurer || []).map((row) => [
                              row.insurer,
                              Number(row.premium_monthly || 0),
                            ]),
                          );

                          let displayTotal = 0;
                          const segments = [];

                          if (selectedInsurer) {
                            const val = insMap[selectedInsurer] || 0;
                            displayTotal = val;
                            if (val > 0) {
                              const h = Math.max(2, (val / axisMax) * innerH);
                              segments.push({
                                key: selectedInsurer,
                                y: padT + innerH - h,
                                h,
                                rx: 5,
                                fill: colorMap[selectedInsurer] || "#03C75A",
                              });
                            }
                          } else {
                            displayTotal = Number(m.premium_monthly || 0);
                            const nonZero = [];
                            for (const s of chartSeries) {
                              const val = s.isOther
                                ? (m.by_insurer || [])
                                    .filter((row) => !topNames.includes(row.insurer))
                                    .reduce(
                                      (acc, row) => acc + Number(row.premium_monthly || 0),
                                      0,
                                    )
                                : insMap[s.name] || 0;
                              if (val > 0) nonZero.push({ ...s, val });
                            }
                            let acc = 0;
                            nonZero.forEach((seg, sIdx) => {
                              const yBottom = yFor(acc);
                              acc += seg.val;
                              const yTop = yFor(acc);
                              segments.push({
                                key: seg.name,
                                y: yTop,
                                h: Math.max(1.5, yBottom - yTop),
                                rx: sIdx === nonZero.length - 1 ? 4 : 0,
                                fill: seg.color,
                              });
                            });
                          }

                          const topY = yFor(displayTotal);
                          return (
                            <g
                              key={m.month}
                              className="crm-premium-bar-group"
                              opacity={dimmed ? 0.42 : 1}
                              role="button"
                              tabIndex={0}
                              aria-label={`${formatMonthLabel(m.month, true)} ${money(displayTotal)}원`}
                              onClick={() => toggleMonth(m.month)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  toggleMonth(m.month);
                                }
                              }}
                              onMouseEnter={(e) => {
                                const cardRect = chartCardRef.current?.getBoundingClientRect();
                                const barRect = e.currentTarget.getBoundingClientRect();
                                const left = cardRect
                                  ? Math.min(
                                      Math.max(12, cardRect.width - 220),
                                      Math.max(12, barRect.left - cardRect.left + barRect.width / 2 - 102),
                                    )
                                  : 12;
                                setHoverInfo({ month: m, left });
                              }}
                            >
                              {isMonthSel && (
                                <rect
                                  x={x - 6}
                                  y={padT - 8}
                                  width={barW + 12}
                                  height={innerH + 10}
                                  rx="8"
                                  fill="#03C75A"
                                  fillOpacity="0.10"
                                  stroke="#03C75A"
                                  strokeOpacity="0.55"
                                  strokeWidth="1.5"
                                />
                              )}
                              <rect
                                x={cx - slotW / 2}
                                y={padT}
                                width={slotW}
                                height={innerH + padB}
                                fill="transparent"
                              />
                              {segments.map((seg) => (
                                <rect
                                  key={seg.key}
                                  x={x}
                                  y={seg.y}
                                  width={barW}
                                  height={seg.h}
                                  rx={seg.rx}
                                  fill={seg.fill}
                                />
                              ))}
                              <text
                                x={cx}
                                y={Math.max(14, topY - 7)}
                                textAnchor="middle"
                                fontSize="12"
                                fontWeight="800"
                                fill="#121314"
                              >
                                {displayTotal > 0 ? formatCompactWon(displayTotal, is12m) : "-"}
                              </text>
                              <text
                                x={cx}
                                y={svgH - 10}
                                textAnchor="middle"
                                fontSize="12"
                                fontWeight={isMonthSel ? "800" : "600"}
                                fill={isMonthSel ? "#00883e" : "#64748b"}
                              >
                                {formatMonthLabel(m.month)}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>

                    {hoverInfo && (
                      <div
                        className="crm-premium-dash-tooltip"
                        style={{ left: hoverInfo.left }}
                      >
                        <div className="crm-premium-dash-tooltip-head">
                          <strong>{formatMonthLabel(hoverInfo.month.month, true)}</strong>
                          <span>{money(hoverInfo.month.premium_monthly)}원</span>
                        </div>
                        {(hoverInfo.month.by_insurer || []).length === 0 ? (
                          <p>해당 월 계약 없음</p>
                        ) : (
                          (hoverInfo.month.by_insurer || []).slice(0, 7).map((row) => (
                            <div key={row.insurer} className="crm-premium-dash-tooltip-row">
                              <span>
                                <em
                                  className="crm-premium-dot"
                                  style={{ background: colorMap[row.insurer] || OTHER_INSURER_COLOR }}
                                />
                                {row.insurer} ({row.contract_count}건)
                              </span>
                              <strong>{money(row.premium_monthly)}원</strong>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  <div className="crm-premium-dash-card crm-premium-dash-rank-card">
                    <div className="crm-premium-dash-card-head">
                      <div>
                        <h3>
                          {selectedMonth
                            ? `보험사별 합계 (${formatMonthLabel(selectedMonth, true)})`
                            : `보험사별 보험료 총계 (${periodLabel})`}
                        </h3>
                        <p>보험사를 클릭해 월별 추이와 계약 목록을 좁혀 보세요.</p>
                      </div>
                      <span className="crm-premium-dash-count-badge">
                        {metrics.activeInsurerRanking.length}개사
                      </span>
                    </div>

                    {metrics.activeInsurerRanking.length === 0 ? (
                      <div className="crm-premium-dash-empty">조건에 해당하는 계약이 없습니다.</div>
                    ) : (
                      <div className="crm-premium-dash-rank-list">
                        {metrics.activeInsurerRanking.map((row) => {
                          const amt = Number(row.premium_monthly || 0);
                          const share = rankingTotal > 0 ? (amt * 100) / rankingTotal : 0;
                          const pct = Math.max(4, Math.round((amt / rankingMax) * 100));
                          const color = colorMap[row.insurer] || OTHER_INSURER_COLOR;
                          const isSel = selectedInsurer === row.insurer;
                          return (
                            <button
                              key={row.insurer}
                              type="button"
                              className={`crm-premium-rank-item${isSel ? " is-selected" : ""}`}
                              onClick={() => toggleInsurer(row.insurer)}
                            >
                              <div className="crm-premium-rank-row">
                                <span className="crm-premium-rank-name">
                                  <em
                                    className="crm-premium-dot"
                                    style={{ background: color }}
                                    aria-hidden="true"
                                  />
                                  <strong title={row.insurer}>{row.insurer}</strong>
                                  <small>{row.contract_count}건</small>
                                </span>
                                <span className="crm-premium-rank-val">
                                  <strong>{money(amt)}원</strong>
                                  <small>{share.toFixed(1)}%</small>
                                </span>
                              </div>
                              <div className="crm-premium-rank-track">
                                <div
                                  className="crm-premium-rank-fill"
                                  style={{ width: `${amt > 0 ? pct : 0}%`, background: color }}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="crm-premium-dash-matrix-wrap">
                  <div className="crm-premium-dash-matrix-bar">
                    <span>
                      보험사별 · 월별 월납 환산 보험료 총계 (원) — 셀을 클릭하면 해당 월·보험사 계약만 하단에 표시됩니다.
                    </span>
                    <label>
                      <input
                        type="checkbox"
                        checked={showCellCount}
                        onChange={(e) => setShowCellCount(e.target.checked)}
                      />
                      셀에 계약 건수 함께 표시
                    </label>
                  </div>
                  <div className="crm-premium-dash-table-scroll">
                    <table className="crm-premium-dash-table">
                      <thead>
                        <tr>
                          <th className="is-sticky-left">보험사</th>
                          {months.map((m) => (
                            <th
                              key={m}
                              className={selectedMonth === m ? "is-month-active" : undefined}
                              onClick={() => toggleMonth(m)}
                            >
                              {formatMonthLabel(m)}
                            </th>
                          ))}
                          <th className="is-sticky-right">합계 (비중)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {byInsurer.length === 0 ? (
                          <tr>
                            <td colSpan={months.length + 2} className="crm-premium-dash-empty-cell">
                              조건에 해당하는 계약이 없습니다.
                            </td>
                          </tr>
                        ) : (
                          byInsurer.map((insRow) => {
                            const ins = insRow.insurer;
                            const color = colorMap[ins] || OTHER_INSURER_COLOR;
                            const isRowSel = selectedInsurer === ins;
                            return (
                              <tr key={ins} className={isRowSel ? "is-row-active" : undefined}>
                                <th
                                  className="is-sticky-left"
                                  onClick={() => toggleInsurer(ins)}
                                >
                                  <span className="crm-premium-matrix-insurer">
                                    <em
                                      className="crm-premium-dot"
                                      style={{ background: color }}
                                      aria-hidden="true"
                                    />
                                    <span>{ins}</span>
                                  </span>
                                </th>
                                {months.map((m) => {
                                  const cell = matrixData.cellMap[ins]?.[m];
                                  const amt = Number(cell?.premium_monthly || 0);
                                  const cnt = Number(cell?.contract_count || 0);
                                  const alpha =
                                    matrixData.maxCell > 0 && amt > 0
                                      ? (0.06 + (amt / matrixData.maxCell) * 0.2).toFixed(2)
                                      : null;
                                  const isCellSel = selectedMonth === m && selectedInsurer === ins;
                                  return (
                                    <td
                                      key={m}
                                      className={`crm-premium-matrix-cell${isCellSel ? " is-selected" : ""}`}
                                      style={alpha ? { background: `rgba(3, 199, 90, ${alpha})` } : undefined}
                                      onClick={() => toggleCell(m, ins)}
                                    >
                                      {cnt > 0 ? (
                                        <>
                                          <div className="crm-premium-cell-amt">{money(amt)}</div>
                                          {showCellCount && (
                                            <div className="crm-premium-cell-cnt">{cnt}건</div>
                                          )}
                                        </>
                                      ) : (
                                        <span className="crm-premium-cell-empty">—</span>
                                      )}
                                    </td>
                                  );
                                })}
                                <td className="is-sticky-right is-row-total">
                                  <div className="crm-premium-cell-amt">
                                    {money(insRow.premium_monthly)}원
                                  </div>
                                  <div className="crm-premium-cell-cnt">
                                    {insRow.contract_count}건 · {Number(insRow.share_pct || 0).toFixed(1)}%
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                      {byInsurer.length > 0 && (
                        <tfoot>
                          <tr>
                            <td className="is-sticky-left">월별 총계</td>
                            {months.map((m) => {
                              const tot = matrixData.monthTotals[m] || { amount: 0, count: 0 };
                              return (
                                <td
                                  key={m}
                                  className="is-col-total"
                                  onClick={() => toggleMonth(m)}
                                >
                                  <div>{tot.amount > 0 ? money(tot.amount) : "—"}</div>
                                  {showCellCount && tot.count > 0 && (
                                    <div className="crm-premium-cell-cnt">{tot.count}건</div>
                                  )}
                                </td>
                              );
                            })}
                            <td className="is-sticky-right is-grand-total">
                              <div>{money(metrics.totalAmount)}원</div>
                              <div className="crm-premium-cell-cnt">
                                {metrics.totalCount}건 · 100%
                              </div>
                            </td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
