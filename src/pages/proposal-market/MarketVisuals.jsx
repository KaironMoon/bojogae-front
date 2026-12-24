/* eslint-disable react/prop-types */
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import {
  Box,
  Button,
  Chip,
  IconButton,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import { useMemo, useState } from "react";

function _fmtKrw(value) {
  if (value == null || !Number.isFinite(Number(value))) return "-";
  return `${Math.round(Number(value)).toLocaleString("ko-KR")}원`;
}

function _fmtRoughMan(value) {
  if (value == null || !Number.isFinite(Number(value))) return "-";
  const num = Number(value);
  if (num >= 100_000_000) {
    const eok = num / 100_000_000;
    return `${Number.isInteger(eok) ? eok : eok.toFixed(1)}억`;
  }
  if (num >= 10_000) {
    const man = num / 10_000;
    if (man >= 1000) return `${Math.round(man).toLocaleString("ko-KR")}만`;
    return `${Number.isInteger(man) ? man : man.toFixed(1)}만`;
  }
  return `${Math.round(num).toLocaleString("ko-KR")}원`;
}

function _fmtShortAxisWon(value) {
  if (value == null || !Number.isFinite(Number(value))) return "-";
  const n = Number(value);
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1)}억`;
  if (n >= 100_000) return `${Math.round(n / 10_000).toLocaleString("ko-KR")}만`;
  if (n >= 10_000) return `${(n / 10_000).toFixed(1)}만`;
  return `${Math.round(n).toLocaleString("ko-KR")}원`;
}

function _extractInsurerKey(entry) {
  if (!entry) return "";
  if (Array.isArray(entry.insurer_names) && entry.insurer_names.length) {
    return String(entry.insurer_names[0]);
  }
  if (entry.insurer_name) return String(entry.insurer_name);
  const raw = String(entry.insurer_summary_label || "");
  return raw.split(/[·,(]/)[0].trim();
}

const LANE_CONFIG = [
  {
    key: "GREEN",
    title: "바로 추천 · 우선 의뢰",
    badge: "인수 원활",
    dot: "#16A34A",
    border: "rgba(22, 163, 74, 0.35)",
    bg: "rgba(22, 163, 74, 0.04)",
    chipColor: "success",
  },
  {
    key: "AMBER",
    title: "조건부 · 분리심사",
    badge: "심사 확인",
    dot: "#D97706",
    border: "rgba(217, 119, 6, 0.35)",
    bg: "rgba(245, 158, 11, 0.05)",
    chipColor: "warning",
  },
  {
    key: "RED",
    title: "거절 · 인수 주의",
    badge: "제한·거절",
    dot: "#DC2626",
    border: "rgba(220, 38, 38, 0.32)",
    bg: "rgba(220, 38, 38, 0.04)",
    chipColor: "error",
  },
];

function _classifyLane(group) {
  const bucket = String(group?.bucket || "").toUpperCase();
  const sev = String(group?.severity || "").toLowerCase();
  if (bucket === "RECOMMENDED" || sev === "success") return "GREEN";
  if (bucket === "CAUTION" || sev === "error") return "RED";
  return "AMBER";
}

export function UwTrafficLightBoard({ guidance, policyGuidance, onFocusInsurer }) {
  const [selectedDetail, setSelectedDetail] = useState(null);

  const buckets = useMemo(() => {
    const map = { GREEN: [], AMBER: [], RED: [] };
    for (const grp of guidance?.groups || []) {
      const laneKey = _classifyLane(grp);
      for (const entry of grp.entries || []) {
        map[laneKey].push({
          ...entry,
          groupTitle: grp.title,
          laneKey,
          insurerKey: _extractInsurerKey(entry),
        });
      }
    }
    return map;
  }, [guidance]);

  const activeLanes = LANE_CONFIG.filter((l) => buckets[l.key].length > 0);
  const splitList = policyGuidance?.split_uw_recommended || [];
  const easingList = policyGuidance?.easing_uw_recommended || [];
  const hasBoard = activeLanes.length > 0;
  const hasPolicy = Boolean(policyGuidance?.has_policy_guidance && (splitList.length || easingList.length));

  if (!hasBoard && !hasPolicy) return null;

  const summaryText = guidance?.headline_summary || policyGuidance?.strategy_summary || "";

  const handleToggleEntry = (id, payload) => {
    setSelectedDetail((curr) => (curr?.id === id ? null : { id, ...payload }));
  };

  return (
    <Stack spacing={1.25} sx={{ mb: 1.5 }}>
      {summaryText && (
        <Box
          sx={{
            px: 1.5,
            py: 0.85,
            borderRadius: 2,
            bgcolor: "rgba(25, 118, 210, 0.05)",
            border: "1px solid",
            borderColor: "rgba(25, 118, 210, 0.18)",
          }}
        >
          <Typography variant="caption" fontWeight={700} color="primary.dark" sx={{ wordBreak: "keep-all" }}>
            {summaryText}
          </Typography>
        </Box>
      )}

      {hasBoard && (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              md: activeLanes.length >= 3 ? "repeat(3, minmax(0, 1fr))" : `repeat(${activeLanes.length}, minmax(0, 1fr))`,
            },
            gap: 1.25,
          }}
        >
          {activeLanes.map((lane) => {
            const entries = buckets[lane.key];
            return (
              <Paper
                key={lane.key}
                variant="outlined"
                sx={{
                  p: 1.25,
                  borderRadius: 2.5,
                  borderColor: lane.border,
                  bgcolor: lane.bg,
                  minWidth: 0,
                }}
              >
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                  <Stack direction="row" spacing={0.75} alignItems="center">
                    <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: lane.dot, flexShrink: 0 }} />
                    <Typography variant="caption" fontWeight={850} sx={{ color: "text.primary" }}>
                      {lane.title}
                    </Typography>
                  </Stack>
                  <Chip size="small" label={`${entries.length}건`} color={lane.chipColor} variant="outlined" sx={{ height: 20, fontSize: "0.68rem", fontWeight: 700 }} />
                </Stack>
                <Stack spacing={0.65}>
                  {entries.map((entry, idx) => {
                    const entryId = `uw-${lane.key}-${idx}`;
                    const active = selectedDetail?.id === entryId;
                    return (
                      <Box
                        key={entryId}
                        role="button"
                        tabIndex={0}
                        onClick={() =>
                          handleToggleEntry(entryId, {
                            title: entry.insurer_summary_label,
                            badge: entry.short_badge,
                            insurerKey: entry.insurerKey,
                            reason: entry.reason_summary,
                            docs: Array.isArray(entry.required_documents)
                              ? entry.required_documents.filter(Boolean).join(", ")
                              : String(entry.required_documents || "").trim(),
                            alt: entry.alternative_guidance,
                          })
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleToggleEntry(entryId, {
                              title: entry.insurer_summary_label,
                              badge: entry.short_badge,
                              insurerKey: entry.insurerKey,
                              reason: entry.reason_summary,
                              docs: Array.isArray(entry.required_documents)
                                ? entry.required_documents.filter(Boolean).join(", ")
                                : String(entry.required_documents || "").trim(),
                              alt: entry.alternative_guidance,
                            });
                          }
                        }}
                        sx={{
                          p: 0.9,
                          borderRadius: 1.75,
                          bgcolor: "background.paper",
                          border: "1px solid",
                          borderColor: active ? "primary.main" : "divider",
                          cursor: "pointer",
                          transition: "all 0.15s ease",
                          "&:hover": { borderColor: "primary.light", boxShadow: 1 },
                        }}
                      >
                        <Stack direction="row" justifyContent="space-between" alignItems="center" gap={0.5} flexWrap="wrap">
                          <Typography variant="caption" fontWeight={800} sx={{ wordBreak: "keep-all" }}>
                            {entry.insurer_summary_label}
                          </Typography>
                          <Stack direction="row" spacing={0.4} flexWrap="wrap" useFlexGap>
                            {entry.short_badge && (
                              <Chip size="small" label={entry.short_badge} color={lane.chipColor} variant="outlined" sx={{ height: 18, fontSize: "0.66rem", fontWeight: 700 }} />
                            )}
                            {entry.split_uw_applicable && entry.split_uw_level === "HIGH" && (
                              <Chip size="small" label={entry.split_uw_label || "분리심사"} color="info" variant="outlined" sx={{ height: 18, fontSize: "0.66rem" }} />
                            )}
                            {(entry.easing_badges || []).slice(0, 1).map((b) => (
                              <Chip key={b} size="small" label={b} color="success" variant="outlined" sx={{ height: 18, fontSize: "0.66rem" }} />
                            ))}
                          </Stack>
                        </Stack>
                      </Box>
                    );
                  })}
                </Stack>
              </Paper>
            );
          })}
        </Box>
      )}

      {hasPolicy && (
        <Paper
          variant="outlined"
          sx={{
            px: 1.5,
            py: 1,
            borderRadius: 2,
            borderColor: "rgba(2, 136, 209, 0.25)",
            bgcolor: "rgba(2, 136, 209, 0.03)",
          }}
        >
          <Stack spacing={0.75}>
            {splitList.length > 0 && (
              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="caption" fontWeight={800} color="primary.main" sx={{ minWidth: 86 }}>
                  분리심사 강점:
                </Typography>
                {splitList.map((s) => {
                  const id = `pol-split-${s.insurer_name}`;
                  const active = selectedDetail?.id === id;
                  return (
                    <Chip
                      key={id}
                      size="small"
                      clickable
                      color={active ? "primary" : "info"}
                      variant={active ? "filled" : "outlined"}
                      label={`${s.insurer_name} · ${s.label || "분리심사"}`}
                      onClick={() =>
                        handleToggleEntry(id, {
                          title: `${s.insurer_name} (${s.label || "분리심사"})`,
                          badge: s.product_hint,
                          insurerKey: s.insurer_name,
                          reason: s.reason,
                          notice: policyGuidance?.notice,
                        })
                      }
                      sx={{ fontWeight: 700 }}
                    />
                  );
                })}
              </Stack>
            )}
            {easingList.length > 0 && (
              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="caption" fontWeight={800} color="success.dark" sx={{ minWidth: 86 }}>
                  심사완화·할인:
                </Typography>
                {easingList.slice(0, 6).map((e) => {
                  const id = `pol-ease-${e.insurer_name}`;
                  const active = selectedDetail?.id === id;
                  const topBadge = (e.easing_badges || [])[0] || "심사완화";
                  return (
                    <Chip
                      key={id}
                      size="small"
                      clickable
                      color={active ? "success" : "default"}
                      variant={active ? "filled" : "outlined"}
                      label={`${e.insurer_name} · ${topBadge}`}
                      onClick={() =>
                        handleToggleEntry(id, {
                          title: `${e.insurer_name} (${topBadge})`,
                          badge: e.product_hint,
                          insurerKey: e.insurer_name,
                          reason: e.reason,
                          notice: policyGuidance?.notice,
                        })
                      }
                      sx={{ fontWeight: 650 }}
                    />
                  );
                })}
              </Stack>
            )}
          </Stack>
        </Paper>
      )}

      {selectedDetail ? (
        <Paper
          variant="outlined"
          sx={{
            p: 1.5,
            borderRadius: 2,
            borderColor: "primary.light",
            bgcolor: "background.paper",
          }}
        >
          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} sx={{ mb: 0.5 }}>
            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography variant="body2" fontWeight={800}>{selectedDetail.title}</Typography>
              {selectedDetail.badge && <Chip size="small" label={selectedDetail.badge} variant="outlined" color="primary" />}
            </Stack>
            <Stack direction="row" spacing={0.5} alignItems="center">
              {onFocusInsurer && selectedDetail.insurerKey && (
                <Button
                  size="small"
                  endIcon={<ArrowForwardRoundedIcon />}
                  onClick={() => onFocusInsurer(selectedDetail.insurerKey)}
                  sx={{ fontSize: "0.72rem", fontWeight: 700 }}
                >
                  비교 카드로 이동
                </Button>
              )}
              <IconButton size="small" onClick={() => setSelectedDetail(null)} aria-label="상세 닫기">
                <CloseRoundedIcon fontSize="small" />
              </IconButton>
            </Stack>
          </Stack>
          {selectedDetail.reason && (
            <Typography variant="caption" color="text.primary" sx={{ display: "block", lineHeight: 1.5, wordBreak: "keep-all" }}>
              {selectedDetail.reason}
            </Typography>
          )}
          {selectedDetail.docs && (
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.35 }}>
              필요 서류: {selectedDetail.docs}
            </Typography>
          )}
          {selectedDetail.alt && (
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.35 }}>
              대안: {selectedDetail.alt}
            </Typography>
          )}
          {selectedDetail.notice && (
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.35 }}>
              ※ {selectedDetail.notice}
            </Typography>
          )}
        </Paper>
      ) : (
        <Typography variant="caption" color="text.secondary">
          보험사를 누르면 상세 인수 사유·필요 서류가 아래에 표시됩니다.
        </Typography>
      )}
    </Stack>
  );
}

function _buildQuadrantPoints(items, mode) {
  const pts = [];
  for (const item of items || []) {
    const name = item.insurer_name;
    if (!name) continue;
    let xPrice = null;
    let yBenefit = null;
    let count = 0;
    let yLabel = "보장한도";
    let benefitText = "-";
    let priceText = "-";

    if (mode === "FULLSET") {
      xPrice = item.median_bundle_premium_krw;
      yBenefit =
        item.max_general_payout_krw
        ?? item.max_tertiary_payout_krw
        ?? (item.max_general_daily_krw ? item.max_general_daily_krw * (item.max_coverage_days || 180) : null);
      count = Number(item.quote_count || 0);
      yLabel = "최대 수령 한도";
      priceText = `월 ${_fmtKrw(xPrice)}`;
      benefitText = `최대 ${_fmtRoughMan(yBenefit)} (${item.max_coverage_days || 180}일)`;
    } else if (mode === "RIDER_BENCH") {
      xPrice = item.median_unit_premium_per_10m;
      yBenefit = item.max_coverage_amount_krw ?? item.median_coverage_amount_krw;
      count = Number(item.sample_count || 0);
      yLabel = "최대 가입금액";
      priceText = `월 ${_fmtKrw(xPrice)}`;
      benefitText = `최대 ${_fmtRoughMan(yBenefit)}`;
    } else if (mode === "REFUND_RATE") {
      xPrice = item.median_monthly_premium;
      yBenefit = item.refund_rates?.rate_10y ?? item.refund_rates?.rate_7y ?? item.refund_rates?.rate_5y;
      count = Number(item.quote_count || 0);
      yLabel = "10년 환급률(%)";
      priceText = _fmtKrw(xPrice);
      benefitText = yBenefit != null ? `${Number(yBenefit).toFixed(1)}%` : "-";
    } else {
      xPrice =
        item.standard_bundle_premium
        ?? item.primary_rider_unit_premium
        ?? item.median_theme_premium_krw;
      yBenefit = item.max_theme_coverage_krw ?? item.median_theme_coverage_krw;
      count = Number(item.quote_count || 0);
      yLabel = "최대 보장한도";
      priceText = `월 ${_fmtKrw(xPrice)}`;
      benefitText = `최대 ${_fmtRoughMan(yBenefit)}`;
    }

    const xNum = Number(xPrice);
    const yNum = Number(yBenefit);
    if (!Number.isFinite(xNum) || xNum <= 0 || !Number.isFinite(yNum) || yNum <= 0) continue;

    pts.push({
      id: name,
      name,
      xPrice: xNum,
      yBenefit: yNum,
      count,
      yLabel,
      priceText,
      benefitText,
      maturity: item.dominant_maturity || item.dominant_maturity_group || "",
      isDecline: item.uw_verdict?.verdict === "DECLINE_RISK",
      isPriority: item.uw_verdict?.verdict === "PRIORITY_ACCEPT",
    });
  }
  return pts;
}

export function ValueQuadrantChart({
  items = [],
  mode = "CANDIDATE",
  title = "가격 · 보장 4사분면 포지셔닝 맵",
  subtitle = "오른쪽으로 갈수록 저렴하고, 위로 갈수록 보장이 큽니다. 우상단 녹색 영역이 가성비 최적 구간입니다.",
  onSelectInsurer,
  selectedInsurer = "",
  valueWinnerName = "",
}) {
  const [hoveredName, setHoveredName] = useState("");

  const rawPoints = useMemo(() => _buildQuadrantPoints(items, mode), [items, mode]);

  const isFlatY = useMemo(() => {
    if (rawPoints.length < 2) return false;
    const distinctY = new Set(rawPoints.map((p) => Math.round(p.yBenefit)));
    return distinctY.size === 1;
  }, [rawPoints]);

  const flatBarData = useMemo(() => {
    if (!isFlatY) return null;
    const sorted = [...rawPoints].sort((a, b) => a.xPrice - b.xPrice);
    const minP = sorted[0]?.xPrice || 0;
    const maxP = sorted[sorted.length - 1]?.xPrice || 1;
    const winnerName = valueWinnerName || sorted.find((p) => !p.isDecline)?.name || sorted[0]?.name;
    return {
      rows: sorted,
      minP,
      maxP,
      sharedBenefitText: sorted[0]?.benefitText || "-",
      sharedYLabel: sorted[0]?.yLabel || "보장한도",
      winnerName,
      isRateMode: mode === "REFUND_RATE",
    };
  }, [isFlatY, rawPoints, valueWinnerName, mode]);

  const layout = useMemo(() => {
    if (rawPoints.length < 2 || isFlatY) return null;
    const xVals = rawPoints.map((p) => p.xPrice);
    const yVals = rawPoints.map((p) => p.yBenefit);
    const xMinRaw = Math.min(...xVals);
    const xMaxRaw = Math.max(...xVals);
    const yMinRaw = Math.min(...yVals);
    const yMaxRaw = Math.max(...yVals);
    if (xMaxRaw === xMinRaw && yMaxRaw === yMinRaw) return null;

    const xPad = Math.max((xMaxRaw - xMinRaw) * 0.14, xMinRaw * 0.08, 1);
    const yPad = Math.max((yMaxRaw - yMinRaw) * 0.18, yMinRaw * 0.08, 1);
    const xMin = Math.max(0, xMinRaw - xPad);
    const xMax = xMaxRaw + xPad;
    const yMin = Math.max(0, yMinRaw - yPad);
    const yMax = yMaxRaw + yPad;

    const sortedX = [...xVals].sort((a, b) => a - b);
    const sortedY = [...yVals].sort((a, b) => a - b);
    const mid = Math.floor(sortedX.length / 2);
    const medX = sortedX.length % 2 ? sortedX[mid] : (sortedX[mid - 1] + sortedX[mid]) / 2;
    const medY = sortedY.length % 2 ? sortedY[mid] : (sortedY[mid - 1] + sortedY[mid]) / 2;

    const svgW = 680;
    const svgH = 296;
    const x0 = 68;
    const y0 = 26;
    const plotW = 584;
    const plotH = 216;

    const toX = (val) => {
      const span = xMax - xMin || 1;
      // Right = cheaper (xMin), Left = costlier (xMax)
      const ratio = (xMax - val) / span;
      return x0 + Math.max(0, Math.min(1, ratio)) * plotW;
    };
    const toY = (val) => {
      if (yMaxRaw === yMinRaw) return y0 + plotH * 0.5;
      const span = yMax - yMin || 1;
      const ratio = (val - yMin) / span;
      return y0 + plotH - Math.max(0, Math.min(1, ratio)) * plotH;
    };

    const maxCnt = Math.max(1, ...rawPoints.map((p) => p.count || 1));
    const placed = rawPoints.map((p) => {
      const cx = toX(p.xPrice);
      const cy = toY(p.yBenefit);
      const r = 7.5 + Math.sqrt((p.count || 1) / maxCnt) * 7.5;
      const isValueWinner = Boolean(valueWinnerName && p.name === valueWinnerName);
      const inOptimalZone = isValueWinner || (!valueWinnerName && p.xPrice <= medX && p.yBenefit >= medY && !p.isDecline);
      const fill = p.isDecline
        ? "#DC2626"
        : isValueWinner
          ? "#059669"
          : p.xPrice <= medX && p.yBenefit >= medY
            ? "#059669"
            : p.isPriority
              ? "#0284C7"
              : "#2563EB";
      return {
        ...p,
        cx,
        cy,
        r,
        fill,
        isValueWinner,
        inOptimalZone,
        lx: cx,
        ly: cy - r - 6,
        anchor: "middle",
      };
    });

    // Multi-candidate collision avoidance for text labels
    const occupied = [];
    placed.sort((a, b) => Number(b.isValueWinner) - Number(a.isValueWinner) || a.cy - b.cy || a.cx - b.cx);
    for (const curr of placed) {
      const estW = Math.max(46, curr.name.length * 10.5);
      const candidates = [
        { lx: curr.cx, ly: curr.cy - curr.r - 6, anchor: "middle" },
        { lx: curr.cx, ly: curr.cy + curr.r + 13, anchor: "middle" },
        { lx: curr.cx + curr.r + 6, ly: curr.cy + 4, anchor: "start" },
        { lx: curr.cx - curr.r - 6, ly: curr.cy + 4, anchor: "end" },
        { lx: curr.cx, ly: curr.cy - curr.r - 20, anchor: "middle" },
        { lx: curr.cx, ly: curr.cy + curr.r + 27, anchor: "middle" },
      ];
      let chosen = candidates[0];
      for (const cand of candidates) {
        const clampedX = cand.anchor === "middle"
          ? Math.max(x0 + estW / 2, Math.min(x0 + plotW - estW / 2, cand.lx))
          : cand.anchor === "start"
            ? Math.min(x0 + plotW - estW, cand.lx)
            : Math.max(x0 + estW, cand.lx);
        const clampedY = Math.max(y0 + 13, Math.min(y0 + plotH - 6, cand.ly));
        const xLeft = cand.anchor === "middle" ? clampedX - estW / 2 : cand.anchor === "start" ? clampedX : clampedX - estW;
        const xRight = xLeft + estW;
        const yTop = clampedY - 12;
        const yBottom = clampedY + 2;
        const collides = occupied.some(
          (box) => xLeft < box.xRight + 4 && xRight > box.xLeft - 4 && yTop < box.yBottom + 2 && yBottom > box.yTop - 2,
        );
        if (!collides) {
          chosen = { lx: clampedX, ly: clampedY, anchor: cand.anchor, xLeft, xRight, yTop, yBottom };
          break;
        }
      }
      curr.lx = chosen.lx;
      curr.ly = chosen.ly;
      curr.anchor = chosen.anchor;
      occupied.push({
        xLeft: chosen.xLeft ?? (curr.lx - estW / 2),
        xRight: chosen.xRight ?? (curr.lx + estW / 2),
        yTop: chosen.yTop ?? (curr.ly - 12),
        yBottom: chosen.yBottom ?? (curr.ly + 2),
      });
    }

    return {
      svgW,
      svgH,
      x0,
      y0,
      plotW,
      plotH,
      cxMed: toX(medX),
      cyMed: toY(medY),
      xMinRaw,
      xMaxRaw,
      yMinRaw,
      yMaxRaw,
      medX,
      medY,
      yLabel: rawPoints[0].yLabel,
      isRateMode: mode === "REFUND_RATE",
      points: placed,
    };
  }, [rawPoints, isFlatY, mode, valueWinnerName]);

  if (flatBarData) {
    const activeRow =
      flatBarData.rows.find((r) => r.name === (hoveredName || selectedInsurer))
      || flatBarData.rows.find((r) => r.name === flatBarData.winnerName)
      || flatBarData.rows[0];
    return (
      <Paper
        variant="outlined"
        sx={{
          p: 1.5,
          mb: 1.75,
          borderRadius: 2.5,
          bgcolor: "#FAFBFD",
          borderColor: "divider",
        }}
      >
        <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={0.75} sx={{ mb: 1.25 }}>
          <Box>
            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography variant="body2" fontWeight={850}>{title}</Typography>
              <Chip
                size="small"
                color="info"
                variant="outlined"
                label={`전 보험사 ${flatBarData.sharedYLabel} 동일 (${flatBarData.sharedBenefitText})`}
                sx={{ height: 20, fontSize: "0.68rem", fontWeight: 700 }}
              />
            </Stack>
            <Typography variant="caption" color="text.secondary">
              최대 보장 한도가 모두 같아 한눈에 비교하기 쉬운 보험료 순위 막대 차트로 표시했습니다.
            </Typography>
          </Box>
          {activeRow && (
            <Chip
              size="small"
              icon={activeRow.name === flatBarData.winnerName ? <StarRoundedIcon /> : undefined}
              color={activeRow.name === flatBarData.winnerName ? "success" : "primary"}
              variant="outlined"
              label={`${activeRow.name} · ${activeRow.priceText} (${activeRow.count}건)`}
              sx={{ fontWeight: 750, alignSelf: { xs: "flex-start", sm: "center" } }}
            />
          )}
        </Stack>
        <Stack spacing={0.9}>
          {flatBarData.rows.map((row, idx) => {
            const widthPct = flatBarData.maxP > 0 ? Math.max(14, Math.round((row.xPrice * 100) / flatBarData.maxP)) : 50;
            const isWinner = row.name === flatBarData.winnerName;
            const isSelected = hoveredName === row.name || selectedInsurer === row.name;
            const diffWon = Math.round(row.xPrice - flatBarData.minP);
            return (
              <Box
                key={row.id}
                onMouseEnter={() => setHoveredName(row.name)}
                onMouseLeave={() => setHoveredName("")}
                onClick={() => onSelectInsurer && onSelectInsurer(row.name)}
                sx={{
                  cursor: onSelectInsurer ? "pointer" : "default",
                  p: 0.75,
                  borderRadius: 1.5,
                  bgcolor: isSelected ? "rgba(16, 185, 129, 0.08)" : "#FFFFFF",
                  border: "1px solid",
                  borderColor: isSelected ? "success.main" : "divider",
                }}
              >
                <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} sx={{ mb: 0.4 }}>
                  <Stack direction="row" spacing={0.6} alignItems="center" sx={{ minWidth: 0 }}>
                    <Chip
                      size="small"
                      label={isWinner ? "★ 1위" : `${idx + 1}위`}
                      color={isWinner ? "success" : "default"}
                      sx={{ height: 20, fontSize: "0.68rem", fontWeight: 800 }}
                    />
                    <Typography variant="body2" fontWeight={isWinner ? 850 : 700} noWrap>
                      {row.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {row.count}건
                    </Typography>
                  </Stack>
                  <Stack direction="row" spacing={0.75} alignItems="baseline" sx={{ flexShrink: 0 }}>
                    {diffWon > 0 && (
                      <Typography variant="caption" color="text.secondary">
                        최저가 대비 +{diffWon.toLocaleString("ko-KR")}원
                      </Typography>
                    )}
                    <Typography variant="body2" fontWeight={850} color={isWinner ? "success.dark" : "text.primary"}>
                      {row.priceText}
                    </Typography>
                  </Stack>
                </Stack>
                <Box sx={{ height: 8, borderRadius: 999, bgcolor: "rgba(15, 23, 42, 0.06)", overflow: "hidden" }}>
                  <Box
                    sx={{
                      width: `${widthPct}%`,
                      height: "100%",
                      borderRadius: 999,
                      bgcolor: isWinner ? "#059669" : "#3B82F6",
                      transition: "width 0.25s ease",
                    }}
                  />
                </Box>
              </Box>
            );
          })}
        </Stack>
      </Paper>
    );
  }

  if (!layout) return null;

  const activePoint =
    layout.points.find((p) => p.name === (hoveredName || selectedInsurer))
    || (valueWinnerName ? layout.points.find((p) => p.name === valueWinnerName) : null)
    || layout.points.find((p) => p.inOptimalZone)
    || layout.points[0];

  const fmtY = (val) => (layout.isRateMode ? `${Number(val).toFixed(0)}%` : _fmtShortAxisWon(val));
  const yMaxLabel = fmtY(layout.yMaxRaw);
  const yMinLabel = fmtY(layout.yMinRaw);
  const yMedLabel = fmtY(layout.medY);
  const showYMed =
    yMedLabel !== yMaxLabel
    && yMedLabel !== yMinLabel
    && Math.abs(layout.cyMed - (layout.y0 + 12)) > 22
    && Math.abs(layout.cyMed - (layout.y0 + layout.plotH - 2)) > 22;

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 1.5,
        mb: 1.75,
        borderRadius: 2.5,
        bgcolor: "#FAFBFD",
        borderColor: "divider",
      }}
    >
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={0.75} sx={{ mb: 1 }}>
        <Box>
          <Typography variant="body2" fontWeight={850}>{title}</Typography>
          <Typography variant="caption" color="text.secondary">{subtitle}</Typography>
        </Box>
        {activePoint && (
          <Chip
            size="small"
            icon={activePoint.inOptimalZone ? <StarRoundedIcon /> : undefined}
            color={activePoint.inOptimalZone ? "success" : "primary"}
            variant="outlined"
            label={`${activePoint.name} · ${activePoint.priceText} · ${activePoint.benefitText} (${activePoint.count}건)`}
            sx={{ fontWeight: 700, alignSelf: { xs: "flex-start", sm: "center" } }}
          />
        )}
      </Stack>

      <Box sx={{ width: "100%", overflowX: "auto" }}>
        <Box
          component="svg"
          viewBox={`0 0 ${layout.svgW} ${layout.svgH}`}
          sx={{ width: "100%", minWidth: 460, height: "auto", display: "block", userSelect: "none" }}
        >
          {/* Plot background */}
          <rect
            x={layout.x0}
            y={layout.y0}
            width={layout.plotW}
            height={layout.plotH}
            rx={8}
            fill="#FFFFFF"
            stroke="#E2E8F0"
          />

          {/* Top-right optimal quadrant shading */}
          <rect
            x={layout.cxMed}
            y={layout.y0}
            width={Math.max(0, layout.x0 + layout.plotW - layout.cxMed)}
            height={Math.max(0, layout.cyMed - layout.y0)}
            fill="rgba(16, 185, 129, 0.09)"
          />

          {/* Median crosshairs */}
          <line
            x1={layout.cxMed}
            y1={layout.y0}
            x2={layout.cxMed}
            y2={layout.y0 + layout.plotH}
            stroke="#94A3B8"
            strokeDasharray="4 4"
            strokeWidth={1}
          />
          <line
            x1={layout.x0}
            y1={layout.cyMed}
            x2={layout.x0 + layout.plotW}
            y2={layout.cyMed}
            stroke="#94A3B8"
            strokeDasharray="4 4"
            strokeWidth={1}
          />

          {/* Quadrant labels */}
          <text
            x={layout.x0 + layout.plotW - 8}
            y={layout.y0 + 16}
            textAnchor="end"
            fontSize="11"
            fontWeight="700"
            fill="#047857"
          >
            ★ 가성비 최적 (저렴 · 고보장)
          </text>
          <text
            x={layout.x0 + 8}
            y={layout.y0 + 16}
            textAnchor="start"
            fontSize="10"
            fill="#64748B"
          >
            고보장 · 고보험료
          </text>
          <text
            x={layout.x0 + layout.plotW - 8}
            y={layout.y0 + layout.plotH - 8}
            textAnchor="end"
            fontSize="10"
            fill="#64748B"
          >
            실속 저가형
          </text>

          {/* Y axis labels (deduplicated) */}
          <text x={layout.x0 - 8} y={layout.y0 + 12} textAnchor="end" fontSize="10" fill="#475569">
            {yMaxLabel}
          </text>
          {showYMed && (
            <text x={layout.x0 - 8} y={layout.cyMed + 4} textAnchor="end" fontSize="10" fill="#64748B">
              {yMedLabel}
            </text>
          )}
          <text x={layout.x0 - 8} y={layout.y0 + layout.plotH - 2} textAnchor="end" fontSize="10" fill="#475569">
            {yMinLabel}
          </text>
          <text
            x={16}
            y={layout.y0 + layout.plotH / 2}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="#475569"
            transform={`rotate(-90 16 ${layout.y0 + layout.plotH / 2})`}
          >
            {layout.yLabel} ↑
          </text>

          {/* X axis labels (left = costly, right = cheap) */}
          <text x={layout.x0} y={layout.y0 + layout.plotH + 17} textAnchor="start" fontSize="10" fill="#475569">
            {_fmtShortAxisWon(layout.xMaxRaw)} (높음)
          </text>
          <text x={layout.cxMed} y={layout.y0 + layout.plotH + 17} textAnchor="middle" fontSize="10" fill="#64748B">
            중위 {_fmtShortAxisWon(layout.medX)}
          </text>
          <text x={layout.x0 + layout.plotW} y={layout.y0 + layout.plotH + 17} textAnchor="end" fontSize="10" fontWeight="700" fill="#047857">
            {_fmtShortAxisWon(layout.xMinRaw)} (저렴 →)
          </text>

          {/* Bubbles */}
          {layout.points.map((pt) => {
            const isHovered = hoveredName === pt.name || selectedInsurer === pt.name;
            return (
              <g
                key={pt.id}
                style={{ cursor: onSelectInsurer ? "pointer" : "default" }}
                onMouseEnter={() => setHoveredName(pt.name)}
                onMouseLeave={() => setHoveredName("")}
                onClick={() => onSelectInsurer && onSelectInsurer(pt.name)}
              >
                {isHovered && (
                  <circle
                    cx={pt.cx}
                    cy={pt.cy}
                    r={pt.r + 5}
                    fill="none"
                    stroke={pt.fill}
                    strokeWidth={2}
                    strokeOpacity={0.45}
                  />
                )}
                <circle
                  cx={pt.cx}
                  cy={pt.cy}
                  r={isHovered ? pt.r + 1.5 : pt.r}
                  fill={pt.fill}
                  fillOpacity={isHovered ? 0.96 : 0.78}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
                <text
                  x={pt.lx}
                  y={pt.ly}
                  textAnchor={pt.anchor}
                  fontSize={isHovered ? "11.5" : "10.5"}
                  fontWeight={pt.inOptimalZone || isHovered ? "800" : "600"}
                  fill="#0F172A"
                  paintOrder="stroke"
                  stroke="#FFFFFF"
                  strokeWidth={3.5}
                >
                  {pt.name}
                </text>
              </g>
            );
          })}
        </Box>
      </Box>
      <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.75, px: 0.5 }}>
        <Stack direction="row" spacing={0.5} alignItems="center">
          <Box sx={{ width: 9, height: 9, borderRadius: "50%", bgcolor: "#059669" }} />
          <Typography variant="caption" color="text.secondary">가성비 최적 구간</Typography>
        </Stack>
        <Stack direction="row" spacing={0.5} alignItems="center">
          <Box sx={{ width: 9, height: 9, borderRadius: "50%", bgcolor: "#2563EB" }} />
          <Typography variant="caption" color="text.secondary">일반 비교군</Typography>
        </Stack>
        <Typography variant="caption" color="text.secondary">
          • 원 크기 = 설계 표본 수 (클수록 많음) · 클릭 시 해당 카드로 이동
        </Typography>
      </Stack>
    </Paper>
  );
}

export function PriceRangeLegend({ showGenderMarkers = false, sx = {} }) {
  return (
    <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap sx={{ ...sx }}>
      <Stack direction="row" spacing={0.5} alignItems="center">
        <Box sx={{ width: 16, height: 6, borderRadius: 999, bgcolor: "#1976D2", opacity: 0.35 }} />
        <Typography variant="caption" color="text.secondary">보통 구간 (25~75%)</Typography>
      </Stack>
      <Stack direction="row" spacing={0.5} alignItems="center">
        <Box sx={{ width: 9, height: 9, borderRadius: "50%", bgcolor: "#1976D2", border: "1.5px solid #FFFFFF", boxShadow: "0 0 0 1px rgba(0,0,0,0.12)" }} />
        <Typography variant="caption" color="text.secondary">대표 중위</Typography>
      </Stack>
      {showGenderMarkers && (
        <>
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Box sx={{ width: 8, height: 8, borderRadius: "2px", bgcolor: "#2563EB" }} />
            <Typography variant="caption" color="text.secondary">남성 중위</Typography>
          </Stack>
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Box sx={{ width: 8, height: 8, borderRadius: "2px", bgcolor: "#EC4899" }} />
            <Typography variant="caption" color="text.secondary">여성 중위</Typography>
          </Stack>
        </>
      )}
    </Stack>
  );
}

export function PriceRangeBar({
  minAll,
  maxAll,
  p25,
  median,
  p75,
  maleMedian,
  femaleMedian,
  showGenderMarkers = false,
  highlightColor = "#1976D2",
}) {
  if (median == null || !Number.isFinite(Number(median))) return null;
  const lo = Number.isFinite(Number(minAll)) ? Number(minAll) : Number(p25 ?? median);
  const hi = Number.isFinite(Number(maxAll)) ? Number(maxAll) : Number(p75 ?? median);
  const span = Math.max(hi - lo, 1);
  const pct = (v) => `${Math.max(2, Math.min(98, ((Number(v) - lo) * 100) / span))}%`;

  const p25Val = p25 != null && Number.isFinite(Number(p25)) ? Number(p25) : Number(median);
  const p75Val = p75 != null && Number.isFinite(Number(p75)) ? Number(p75) : Number(median);
  const leftNum = Math.max(2, Math.min(96, ((Math.min(p25Val, p75Val) - lo) * 100) / span));
  const rightNum = Math.max(leftNum, Math.min(98, ((Math.max(p25Val, p75Val) - lo) * 100) / span));
  const rangeWidth = Math.max(3, rightNum - leftNum);

  return (
    <Box sx={{ mt: 0.9, mb: 0.4, px: 0.5 }}>
      <Box
        sx={{
          position: "relative",
          height: 16,
          display: "flex",
          alignItems: "center",
        }}
      >
        <Box sx={{ width: "100%", height: 5, borderRadius: 999, bgcolor: "action.hover" }} />
        <Tooltip title={`보통 구간: ${_fmtKrw(p25Val)} ~ ${_fmtKrw(p75Val)}`}>
          <Box
            sx={{
              position: "absolute",
              left: `${leftNum}%`,
              width: `${rangeWidth}%`,
              height: 7,
              borderRadius: 999,
              bgcolor: highlightColor,
              opacity: 0.28,
            }}
          />
        </Tooltip>
        {showGenderMarkers && maleMedian != null && (
          <Tooltip title={`남성 중위: ${_fmtKrw(maleMedian)}`}>
            <Box
              sx={{
                position: "absolute",
                left: pct(maleMedian),
                transform: "translateX(-50%)",
                width: 8,
                height: 8,
                borderRadius: "2px",
                bgcolor: "#2563EB",
                border: "1.5px solid #FFFFFF",
                zIndex: 2,
              }}
            />
          </Tooltip>
        )}
        {showGenderMarkers && femaleMedian != null && (
          <Tooltip title={`여성 중위: ${_fmtKrw(femaleMedian)}`}>
            <Box
              sx={{
                position: "absolute",
                left: pct(femaleMedian),
                transform: "translateX(-50%)",
                width: 8,
                height: 8,
                borderRadius: "2px",
                bgcolor: "#EC4899",
                border: "1.5px solid #FFFFFF",
                zIndex: 2,
              }}
            />
          </Tooltip>
        )}
        <Tooltip title={`대표 중위: ${_fmtKrw(median)}`}>
          <Box
            sx={{
              position: "absolute",
              left: pct(median),
              transform: "translateX(-50%)",
              width: 11,
              height: 11,
              borderRadius: "50%",
              bgcolor: highlightColor,
              border: "2px solid #FFFFFF",
              boxShadow: "0 1px 3px rgba(0,0,0,0.28)",
              zIndex: 3,
            }}
          />
        </Tooltip>
      </Box>
    </Box>
  );
}

export function CaregiverCoverageBars({
  item,
  maxGeneralScale = 200000,
  maxYoyangScale = 100000,
  maxNursingScale = 100000,
}) {
  const gen = Number(item.max_general_daily_krw || 0);
  const tertAdd = Number(item.max_tertiary_add_daily_krw || 0);
  const yoy = Number(item.max_yoyang_daily_krw || 0);
  const nurs = Number(item.max_nursing_daily_krw || 0);
  const days = Number(item.max_coverage_days || 180);
  const is365 = Boolean(item.days_365_supported || days >= 365);

  const genBasePct = Math.min(100, (gen * 100) / Math.max(maxGeneralScale, gen + tertAdd, 1));
  const tertAddPct = Math.min(100 - genBasePct, (tertAdd * 100) / Math.max(maxGeneralScale, gen + tertAdd, 1));
  const yoyPct = Math.min(100, (yoy * 100) / Math.max(maxYoyangScale, yoy, 1));
  const nursPct = Math.min(100, (nurs * 100) / Math.max(maxNursingScale, nurs, 1));

  const rows = [
    {
      label: "일반병원",
      value: gen > 0 ? `${_fmtRoughMan(gen)}${tertAdd > 0 ? ` (+상급 ${_fmtRoughMan(tertAdd)})` : ""}` : "-",
      pct: genBasePct,
      extraPct: tertAddPct,
      color: "#1976D2",
      extraColor: "#0284C7",
      tickPct: (150000 * 100) / Math.max(maxGeneralScale, gen + tertAdd, 1),
    },
    {
      label: "요양병원",
      value: yoy > 0 ? _fmtRoughMan(yoy) : "-",
      pct: yoyPct,
      color: "#7C3AED",
      tickPct: (50000 * 100) / Math.max(maxYoyangScale, yoy, 1),
    },
    {
      label: "간호간병",
      value: nurs > 0 ? _fmtRoughMan(nurs) : "-",
      pct: nursPct,
      color: "#0D9488",
      tickPct: (70000 * 100) / Math.max(maxNursingScale, nurs, 1),
    },
    {
      label: "총 보장한도",
      value: item.max_general_payout_krw != null ? `최대 ${_fmtRoughMan(item.max_general_payout_krw)} · ${days}일` : `${days}일`,
      pct: is365 ? 100 : 50,
      color: is365 ? "#059669" : "#64748B",
      tickPct: null,
    },
  ];

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" },
        gap: 0.9,
        flex: 1,
        minWidth: 0,
      }}
    >
      {rows.map((r) => (
        <Box
          key={r.label}
          sx={{
            px: 1.1,
            py: 0.75,
            borderRadius: 1.75,
            bgcolor: "#F8FAFC",
            border: "1px solid",
            borderColor: "divider",
          }}
        >
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.45 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={700}>{r.label}</Typography>
            <Typography variant="caption" fontWeight={850} color="text.primary">{r.value}</Typography>
          </Stack>
          <Box sx={{ position: "relative", height: 7, borderRadius: 999, bgcolor: "rgba(15, 23, 42, 0.08)", overflow: "hidden" }}>
            <Box sx={{ width: `${r.pct}%`, height: "100%", bgcolor: r.color, borderRadius: 999 }} />
            {r.extraPct > 0 && (
              <Box
                sx={{
                  position: "absolute",
                  left: `${r.pct}%`,
                  top: 0,
                  width: `${r.extraPct}%`,
                  height: "100%",
                  bgcolor: r.extraColor,
                }}
              />
            )}
            {r.tickPct != null && r.tickPct > 0 && r.tickPct < 100 && (
              <Box
                sx={{
                  position: "absolute",
                  left: `${r.tickPct}%`,
                  top: 0,
                  bottom: 0,
                  width: 1.5,
                  bgcolor: "rgba(15, 23, 42, 0.45)",
                }}
              />
            )}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

const MAT_SHORT = {
  "100Y": "100세",
  "90Y": "90세",
  "95Y": "95세",
  "80Y": "80세",
  "70Y": "70세",
  WHOLE: "종신",
  TERM_20Y: "20년",
  TERM_15Y: "15년",
  TERM_10Y: "10년",
  TERM_SHORT: "단기",
};

export function ThemeBriefingVisuals({ briefing, gender, trendMaturity, onSelectMaturity }) {
  const insurers = (briefing?.top_insurers || []).slice(0, 3);
  const maxShare = Math.max(10, ...insurers.map((x) => Number(x.share_pct || 0)));
  const splits = briefing?.maturity_price_splits || [];
  const showMatSplits = trendMaturity === "ALL" && splits.length > 1;
  const maleOverall = briefing?.male_median_theme_premium;
  const femaleOverall = briefing?.female_median_theme_premium;
  const showGenderDumbbell = gender === "ALL" && maleOverall != null && femaleOverall != null;

  return (
    <Box>
      {insurers.length > 0 ? (
        <Stack spacing={0.85} sx={{ mb: 1.25 }}>
          {insurers.map((ins, i) => {
            const showSplit =
              gender === "ALL"
              && (ins.male_median_theme_premium != null || ins.female_median_theme_premium != null);
            const insMed = briefing.is_whole_policy_basis ? ins.median_monthly_premium : ins.median_theme_premium;
            const shareRatio = Math.max(8, Math.round((Number(ins.share_pct || 0) * 100) / maxShare));
            const matTag = trendMaturity === "ALL" ? MAT_SHORT[ins.dominant_maturity_group] : "";

            return (
              <Box key={ins.insurer_name}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} sx={{ mb: 0.3 }}>
                  <Stack direction="row" spacing={0.6} alignItems="center" sx={{ minWidth: 0 }}>
                    <Chip
                      size="small"
                      label={`${i + 1}위`}
                      color={i === 0 ? "primary" : "default"}
                      sx={{ height: 20, fontSize: "0.7rem", fontWeight: 800 }}
                    />
                    <Typography variant="body2" fontWeight={750} noWrap>{ins.insurer_name}</Typography>
                    <Typography variant="caption" color="text.secondary" noWrap>
                      {ins.quote_count}건 ({ins.share_pct}%{matTag ? ` · ${matTag}` : ""})
                    </Typography>
                  </Stack>
                  <Typography variant="caption" fontWeight={800} sx={{ flexShrink: 0, color: i === 0 ? "primary.main" : "text.primary" }}>
                    {showSplit
                      ? `남 ${_fmtRoughMan(ins.male_median_theme_premium)} · 여 ${_fmtRoughMan(ins.female_median_theme_premium)}`
                      : insMed != null
                        ? (briefing.is_unit_normalized ? `기준 ${_fmtKrw(insMed)}` : `월 ${_fmtKrw(insMed)}`)
                        : "-"}
                  </Typography>
                </Stack>
                <Box sx={{ height: 6, borderRadius: 999, bgcolor: "rgba(15, 23, 42, 0.06)", overflow: "hidden" }}>
                  <Box
                    sx={{
                      width: `${shareRatio}%`,
                      height: "100%",
                      borderRadius: 999,
                      bgcolor: i === 0 ? "#2563EB" : i === 1 ? "#60A5FA" : "#94A3B8",
                    }}
                  />
                </Box>
              </Box>
            );
          })}
        </Stack>
      ) : (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.25 }}>
          선택한 조건에 해당하는 설계가 아직 없습니다.
        </Typography>
      )}

      {showGenderDumbbell && (() => {
        const minG = Math.min(maleOverall, femaleOverall);
        const maxG = Math.max(maleOverall, femaleOverall);
        const spanG = Math.max(maxG - minG, maxG * 0.25, 1);
        const padLo = Math.max(0, minG - spanG * 0.2);
        const padHi = maxG + spanG * 0.2;
        const pos = (v) => `${Math.max(6, Math.min(94, ((v - padLo) * 100) / Math.max(padHi - padLo, 1)))}%`;
        const leftDot = Math.min(
          ((maleOverall - padLo) * 100) / Math.max(padHi - padLo, 1),
          ((femaleOverall - padLo) * 100) / Math.max(padHi - padLo, 1),
        );
        const widthDot = Math.abs(
          ((femaleOverall - maleOverall) * 100) / Math.max(padHi - padLo, 1),
        );
        return (
          <Box sx={{ mb: 1, px: 1, py: 0.6, borderRadius: 1.5, bgcolor: "#F8FAFC", border: "1px solid", borderColor: "divider" }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.35 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>남·여 시세 비교</Typography>
              <Typography variant="caption" fontWeight={750}>
                <Box component="span" sx={{ color: "#2563EB" }}>♂ 남 {_fmtRoughMan(maleOverall)}</Box>
                {" vs "}
                <Box component="span" sx={{ color: "#EC4899" }}>♀ 여 {_fmtRoughMan(femaleOverall)}</Box>
              </Typography>
            </Stack>
            <Box sx={{ position: "relative", height: 10, display: "flex", alignItems: "center" }}>
              <Box sx={{ width: "100%", height: 3, borderRadius: 999, bgcolor: "rgba(15, 23, 42, 0.08)" }} />
              <Box sx={{ position: "absolute", left: `${Math.max(4, leftDot)}%`, width: `${Math.max(2, widthDot)}%`, height: 3, bgcolor: "#94A3B8" }} />
              <Box sx={{ position: "absolute", left: pos(maleOverall), transform: "translateX(-50%)", width: 9, height: 9, borderRadius: "50%", bgcolor: "#2563EB", border: "1.5px solid #FFF" }} />
              <Box sx={{ position: "absolute", left: pos(femaleOverall), transform: "translateX(-50%)", width: 9, height: 9, borderRadius: "50%", bgcolor: "#EC4899", border: "1.5px solid #FFF" }} />
            </Box>
          </Box>
        );
      })()}

      {showMatSplits && (
        <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap alignItems="center" sx={{ mb: 1 }}>
          <Typography variant="caption" color="text.secondary" fontWeight={700}>만기별 시세:</Typography>
          {splits.map((sp) => {
            const spCode = sp.code || sp.maturity_group;
            const spMed = sp.median_premium ?? sp.median_premium_krw;
            const spCount = sp.count ?? sp.quote_count ?? 0;
            return (
              <Chip
                key={spCode}
                size="small"
                clickable={Boolean(onSelectMaturity)}
                onClick={onSelectMaturity ? () => onSelectMaturity(spCode) : undefined}
                variant="outlined"
                label={`${MAT_SHORT[spCode] || sp.label} 월 ${_fmtRoughMan(spMed)} (${spCount}건)`}
                sx={{ height: 21, fontSize: "0.69rem", fontWeight: 650 }}
              />
            );
          })}
        </Stack>
      )}
    </Box>
  );
}

export function InsurerThemeHeatmap({ insurerStrengths = [], themeBriefings = [], onJumpTheme }) {
  if (!insurerStrengths.length) {
    return (
      <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
        선택한 조건에 해당하는 설계 내역이 아직 없습니다.
      </Typography>
    );
  }

  const themes = themeBriefings.slice(0, 8);
  const cellMap = new Map();
  const maxPctByTheme = new Map();
  for (const b of themes) {
    let maxShare = 1;
    (b.top_insurers || []).forEach((ins, idx) => {
      const key = `${ins.insurer_name}::${b.theme_code}`;
      const share = Number(ins.share_pct || 0);
      if (share > maxShare) maxShare = share;
      cellMap.set(key, {
        count: ins.quote_count,
        share,
        rank: idx + 1,
        median: b.is_whole_policy_basis ? ins.median_monthly_premium : ins.median_theme_premium,
      });
    });
    maxPctByTheme.set(b.theme_code, maxShare);
  }

  return (
    <Box sx={{ overflowX: "auto", maxHeight: 540 }}>
      <Table size="small" stickyHeader sx={{ minWidth: 700 }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ fontWeight: 800, whiteSpace: "nowrap", position: "sticky", left: 0, zIndex: 3, bgcolor: "background.paper" }}>보험사</TableCell>
            {themes.map((b) => (
              <TableCell key={b.theme_code} align="center" sx={{ fontWeight: 750, fontSize: "0.74rem", px: 0.75, whiteSpace: "nowrap" }}>
                {b.short_label}
              </TableCell>
            ))}
            <TableCell align="right" sx={{ fontWeight: 800, whiteSpace: "nowrap" }}>전체 비중 · 중위</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {insurerStrengths.map((row) => (
            <TableRow key={row.insurer_name} hover>
              <TableCell sx={{ whiteSpace: "nowrap", position: "sticky", left: 0, zIndex: 1, bgcolor: "background.paper" }}>
                <Typography fontWeight={800} variant="body2">{row.insurer_name}</Typography>
                {row.delta_share_pct != null && Math.abs(row.delta_share_pct) >= 0.5 && (
                  <Typography
                    variant="caption"
                    sx={{
                      display: "block",
                      fontSize: "0.64rem",
                      fontWeight: 750,
                      color: row.delta_share_pct > 0 ? "success.dark" : "text.secondary",
                    }}
                  >
                    {row.delta_share_pct > 0 ? `▲ +${row.delta_share_pct}%p` : `▼ ${row.delta_share_pct}%p`}
                  </Typography>
                )}
              </TableCell>
              {themes.map((b) => {
                const cell = cellMap.get(`${row.insurer_name}::${b.theme_code}`);
                if (!cell) {
                  return (
                    <TableCell key={b.theme_code} align="center" sx={{ color: "text.disabled", px: 0.75 }}>
                      -
                    </TableCell>
                  );
                }
                const norm = Math.min(1, cell.share / (maxPctByTheme.get(b.theme_code) || 1));
                const alpha = 0.08 + norm * 0.24;
                const isFirst = cell.rank === 1;
                return (
                  <TableCell
                    key={b.theme_code}
                    align="center"
                    onClick={() => onJumpTheme && onJumpTheme(b.theme_code)}
                    sx={{
                      px: 0.6,
                      py: 0.75,
                      cursor: onJumpTheme ? "pointer" : "default",
                      bgcolor: isFirst
                        ? `rgba(16, 185, 129, ${Math.max(0.16, alpha)})`
                        : `rgba(37, 99, 235, ${alpha.toFixed(2)})`,
                      borderLeft: "2px solid #FFFFFF",
                      borderBottom: "2px solid #FFFFFF",
                      borderRadius: 1,
                      "&:hover": { opacity: 0.85 },
                    }}
                  >
                    <Tooltip
                      title={`${row.insurer_name} · ${b.short_label} ${cell.rank}위 (${cell.count}건 · ${cell.share}%)${cell.median ? ` · 월 ${_fmtKrw(cell.median)}` : ""}`}
                    >
                      <Box>
                        <Typography variant="caption" fontWeight={isFirst ? 900 : 750} sx={{ display: "block", lineHeight: 1.1, color: isFirst ? "#065F46" : "#1E3A8A" }}>
                          {cell.count}건{isFirst ? " ★" : ""}
                        </Typography>
                        <Typography variant="caption" sx={{ fontSize: "0.66rem", color: "text.secondary" }}>
                          {cell.share}%
                        </Typography>
                      </Box>
                    </Tooltip>
                  </TableCell>
                );
              })}
              <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                <Typography variant="caption" fontWeight={800} sx={{ display: "block" }}>
                  {row.total_quotes}건 ({row.share_pct}%)
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  월 {_fmtRoughMan(row.median_monthly_premium)}
                </Typography>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}
