export const INSURER_PALETTE = [
  "#03C75A",
  "#6B38FB",
  "#F59E0B",
  "#0EA5E9",
  "#F04452",
  "#14B8A6",
  "#EC4899",
  "#6366F1",
];

export const OTHER_INSURER_COLOR = "#94A3B8";

export function buildInsurerColorMap(byInsurer = []) {
  const map = {};
  (byInsurer || []).forEach((item, index) => {
    const name = item?.insurer;
    if (!name || name in map) return;
    map[name] = INSURER_PALETTE[index % INSURER_PALETTE.length];
  });
  return map;
}

export function monthDateRange(ym) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(ym || "").trim());
  if (!match) return { dateFrom: "", dateTo: "" };
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isInteger(year) || month < 1 || month > 12) {
    return { dateFrom: "", dateTo: "" };
  }
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mm = String(month).padStart(2, "0");
  const dd = String(lastDay).padStart(2, "0");
  return {
    dateFrom: `${year}-${mm}-01`,
    dateTo: `${year}-${mm}-${dd}`,
  };
}

export function formatMonthLabel(ym, full = false) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(ym || "").trim());
  if (!match) return String(ym || "");
  const year = match[1];
  const month = Number(match[2]);
  return full ? `${year}년 ${month}월` : `${month}월`;
}

export function formatCompactWon(amount, integerOnly = false) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num) || num <= 0) return "0";
  if (num < 1000) return `${Math.round(num)}원`;
  if (num < 10000) return `${Math.round(num / 1000)}천`;
  const man = num / 10000;
  if (integerOnly || man >= 100) {
    return `${Math.round(man).toLocaleString("ko-KR")}만`;
  }
  return `${man.toFixed(1).replace(/\.0$/, "")}만`;
}

export function computeNiceAxisMax(maxValue) {
  const safe = Math.max(0, Number(maxValue || 0));
  if (safe <= 0) {
    return { max: 400000, ticks: [0, 100000, 200000, 300000, 400000] };
  }
  const target = safe * 1.16;
  const steps = [
    100000,
    200000,
    400000,
    500000,
    800000,
    1000000,
    2000000,
    4000000,
    5000000,
    8000000,
    10000000,
    20000000,
    40000000,
    50000000,
    100000000,
  ];
  let step = steps[steps.length - 1];
  for (const candidate of steps) {
    if (target <= candidate * 4) {
      step = candidate;
      break;
    }
  }
  const quarter = Math.ceil(target / 4 / step) * step;
  const max = Math.max(quarter * 4, step);
  return {
    max,
    ticks: [0, max * 0.25, max * 0.5, max * 0.75, max],
  };
}

export function computeChartSeries(byInsurer = [], colorMap = {}, maxTop = 5) {
  const list = Array.isArray(byInsurer) ? byInsurer : [];
  const topItems = list.slice(0, maxTop);
  const topNames = topItems.map((item) => item.insurer);
  const hasOther = list.length > maxTop;
  const series = topItems.map((item, idx) => ({
    name: item.insurer,
    color: colorMap[item.insurer] || INSURER_PALETTE[idx % INSURER_PALETTE.length],
    isOther: false,
  }));
  if (hasOther) {
    series.push({
      name: "기타",
      color: OTHER_INSURER_COLOR,
      isOther: true,
    });
  }
  return { series, topNames, hasOther };
}

export function computeDashboardMetrics(summary, selectedMonth = null) {
  const monthly = Array.isArray(summary?.monthly) ? summary.monthly : [];
  const byInsurer = Array.isArray(summary?.by_insurer) ? summary.by_insurer : [];
  const totalAmount = Number(summary?.totals?.premium_monthly || 0);
  const totalCount = Number(summary?.totals?.contract_count || 0);
  const pricedCount = Number(summary?.totals?.priced_count || 0);
  const monthCount = monthly.length || 1;
  const avgMonthly = totalAmount / monthCount;
  const avgPerContract = pricedCount > 0 ? totalAmount / pricedCount : totalCount > 0 ? totalAmount / totalCount : 0;
  const topInsurer = byInsurer[0] || null;
  const topSharePct = topInsurer ? Number(topInsurer.share_pct ?? (totalAmount > 0 ? (topInsurer.premium_monthly * 100) / totalAmount : 0)) : 0;

  let focusIdx = -1;
  if (selectedMonth) {
    focusIdx = monthly.findIndex((item) => item.month === selectedMonth);
  }
  if (focusIdx < 0 && monthly.length > 0) {
    focusIdx = monthly.length - 1;
  }
  const focusBucket = focusIdx >= 0 ? monthly[focusIdx] : null;
  const focusMonth = focusBucket?.month || selectedMonth || "";
  const focusAmount = Number(focusBucket?.premium_monthly || 0);
  const focusCount = Number(focusBucket?.contract_count || 0);
  const prevBase =
    focusIdx > 0
      ? Number(monthly[focusIdx - 1]?.premium_monthly || 0)
      : focusIdx === 0
        ? Number(summary?.totals?.previous_month_premium || 0)
        : 0;
  const deltaPct = prevBase > 0 ? Math.round(((focusAmount - prevBase) / prevBase) * 1000) / 10 : null;

  const activeInsurerRanking =
    selectedMonth && focusBucket && focusBucket.month === selectedMonth
      ? Array.isArray(focusBucket.by_insurer)
        ? focusBucket.by_insurer
        : []
      : byInsurer;

  return {
    totalAmount,
    totalCount,
    pricedCount,
    monthCount: monthly.length,
    avgMonthly,
    avgPerContract,
    topInsurer,
    topSharePct,
    focusMonth,
    focusAmount,
    focusCount,
    deltaPct,
    activeInsurerRanking,
  };
}
