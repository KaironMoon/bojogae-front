/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import ExpandLessRoundedIcon from "@mui/icons-material/ExpandLessRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import RouteOutlinedIcon from "@mui/icons-material/RouteOutlined";
import {
  Alert,
  Box,
  Button,
  Chip,
  Collapse,
  Grid,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import {
  formatKoreanWonSummary,
  REVENUE_PRESETS,
  resolveRevenueTier,
} from "./tax-revenue-guide";

export default function TaxRevenueGuidePanel({
  primaryProfile,
  profiles = [],
  maxPrevYearRevenue = 0,
  currentYearIncome = 0,
  filingTier = null,
  activeTab = 0,
  saving = false,
  onSavePrevRevenue,
  onGoTab,
}) {
  const savedRevenue = Math.max(
    Number(primaryProfile?.prev_year_revenue || 0),
    Number(maxPrevYearRevenue || 0),
  );
  const [draftRevenue, setDraftRevenue] = useState(() => String(savedRevenue));
  const [expanded, setExpanded] = useState(true);

  useEffect(() => {
    setDraftRevenue(String(savedRevenue));
  }, [savedRevenue]);

  const draftNumeric = Math.max(0, Math.floor(Number(draftRevenue || 0)));
  const hasUnsavedChange = draftNumeric !== savedRevenue;
  const guide = resolveRevenueTier(draftNumeric, currentYearIncome);

  const handleApply = () => {
    if (!primaryProfile || !onSavePrevRevenue || saving) return;
    onSavePrevRevenue(draftNumeric);
  };

  const handleSelectPreset = (amount) => {
    setDraftRevenue(String(amount));
    if (primaryProfile && onSavePrevRevenue && !saving) {
      onSavePrevRevenue(amount);
    }
  };

  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 2, sm: 2.5 },
        mb: 2.5,
        borderRadius: 3,
        bgcolor: "#fff",
        borderColor: "#CBD5E1",
      }}
    >
      <Stack spacing={1.75}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          justifyContent="space-between"
          alignItems={{ xs: "flex-start", sm: "center" }}
        >
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <RouteOutlinedIcon color="success" />
            <Typography variant="subtitle1" fontWeight={850} color="#0F172A">
              내 신고 유형 진단 · 직전연도 세전 총수입금액 기준
            </Typography>
            <Chip
              size="small"
              color={guide.badgeColor}
              label={guide.label}
              sx={{ fontWeight: 800 }}
            />
            {hasUnsavedChange && (
              <Chip
                size="small"
                variant="outlined"
                color="warning"
                label="미저장 미리보기 · '구간 적용'을 누르세요"
                sx={{ fontWeight: 700 }}
              />
            )}
          </Stack>

          <Button
            size="small"
            variant="outlined"
            endIcon={expanded ? <ExpandLessRoundedIcon /> : <ExpandMoreRoundedIcon />}
            onClick={() => setExpanded((prev) => !prev)}
            sx={{ flexShrink: 0 }}
          >
            {expanded ? "맞춤 절차 접기" : "맞춤 절차 보기"}
          </Button>
        </Stack>

        <Typography variant="caption" color="#475569" sx={{ lineHeight: 1.5 }}>
          장부·신고 의무는 경비를 뺀 <strong>소득금액</strong>이 아니라, 작년 1년간 받은{" "}
          <strong>세전 총수입금액(3.3% 공제 전 수당 합계 · 원천징수영수증 ‘지급총액’)</strong>을 기준으로 판별합니다.
        </Typography>

        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1.5}
          alignItems={{ xs: "stretch", md: "flex-start" }}
          justifyContent="space-between"
        >
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ xs: "stretch", sm: "flex-start" }}>
            <TextField
              size="small"
              type="number"
              label="직전연도 세전 총수입금액 (원)"
              value={draftRevenue}
              onChange={(e) => setDraftRevenue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && hasUnsavedChange) {
                  handleApply();
                }
              }}
              inputProps={{ min: 0, step: 1000000 }}
              InputProps={{
                endAdornment: <InputAdornment position="end">원</InputAdornment>,
              }}
              helperText={`입력값: ${formatKoreanWonSummary(draftNumeric)} · ${guide.rangeLabel}`}
              sx={{ minWidth: { xs: "100%", sm: 290 } }}
            />
            <Button
              variant="contained"
              aria-busy={Boolean(saving)} data-disabled-reason={!primaryProfile ? '기본 프로필을 먼저 등록해 주세요.' : '변경된 내용이 없습니다.'}
              disabled={saving || !primaryProfile || !hasUnsavedChange}
              onClick={handleApply}
              sx={{
                height: 40,
                bgcolor: "#03C75A",
                "&:hover": { bgcolor: "#008A60" },
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {saving ? "반영 중..." : "구간 적용"}
            </Button>
          </Stack>

          <Stack spacing={0.75} alignItems={{ xs: "flex-start", md: "flex-end" }}>
            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
              {REVENUE_PRESETS.map((preset) => {
                const selected = guide.tier === preset.key;
                return (
                  <Chip
                    key={preset.key}
                    size="small"
                    clickable
                    aria-busy={saving} disabled={saving}
                    label={preset.label}
                    onClick={() => handleSelectPreset(preset.amount)}
                    sx={{
                      bgcolor: selected ? "#03C75A" : "#F8FAFC",
                      color: selected ? "#fff" : "#334155",
                      fontWeight: 700,
                      border: "1px solid",
                      borderColor: selected ? "#03C75A" : "#CBD5E1",
                      "&:hover": { bgcolor: selected ? "#008A60" : "#E2E8F0" },
                    }}
                  />
                );
              })}
            </Stack>
            {profiles.length > 1 && onGoTab && (
              <Button size="small" variant="text" onClick={() => onGoTab(3)} sx={{ p: 0, fontWeight: 700 }}>
                사업장 {profiles.length}곳 합산 기준 확인 (4번 탭) →
              </Button>
            )}
          </Stack>
        </Stack>

        <Alert severity={guide.severity} sx={{ borderRadius: 2.5 }}>
          <strong>{guide.label}:</strong> {guide.summary}
          {!hasUnsavedChange && filingTier?.cost_saving_tip ? ` (${filingTier.cost_saving_tip})` : ""}
          {guide.sincereFilingNotice && (
            <Box component="span" sx={{ display: "block", mt: 0.5, fontWeight: 700 }}>
              ※ 수입금액이 5억 원 이상(서비스업 기준)에 해당하는 경우 6월 말 성실신고확인서 제출 대상 여부를 반드시 세무사와 확인하세요.
            </Box>
          )}{" "}
          <Box component="span" sx={{ display: "block", mt: 0.5 }}>
            최종 장부·조정 의무 유형은 국세청 홈택스 신고안내문을 반드시 확인하세요.
          </Box>
        </Alert>

        <Collapse in={expanded}>
          <Grid container spacing={1.25}>
            {guide.steps.map((item) => {
              const isCurrentTab = activeTab === item.tabIndex;
              return (
                <Grid item xs={12} sm={6} md={3} key={item.step}>
                  <Paper
                    variant="outlined"
                    sx={{
                      p: 1.75,
                      borderRadius: 2.5,
                      height: "100%",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      bgcolor: isCurrentTab ? "#F0FDF4" : "#F8FAFC",
                      borderColor: isCurrentTab ? "#03C75A" : "#E2E8F0",
                      borderWidth: isCurrentTab ? 1.5 : 1,
                    }}
                  >
                    <Stack spacing={0.75}>
                      <Typography variant="caption" fontWeight={900} color="#006E43">
                        {`STEP ${item.step}`}
                      </Typography>
                      <Typography variant="subtitle2" fontWeight={800} color="#0F172A">
                        {item.title}
                      </Typography>
                      <Typography variant="caption" color="#475569" sx={{ lineHeight: 1.5 }}>
                        {item.detail}
                      </Typography>
                    </Stack>
                    {onGoTab && (
                      <Box sx={{ mt: 1.5 }}>
                        <Button
                          size="small"
                          variant={isCurrentTab ? "contained" : "outlined"}
                          endIcon={<ArrowForwardRoundedIcon sx={{ fontSize: 14 }} />}
                          onClick={() => onGoTab(item.tabIndex)}
                          sx={
                            isCurrentTab
                              ? { bgcolor: "#03C75A", "&:hover": { bgcolor: "#008A60" }, fontWeight: 700 }
                              : { bgcolor: "#fff", fontWeight: 700 }
                          }
                        >
                          {item.actionLabel}
                        </Button>
                      </Box>
                    )}
                  </Paper>
                </Grid>
              );
            })}
          </Grid>
        </Collapse>
      </Stack>
    </Paper>
  );
}
