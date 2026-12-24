/* eslint-disable react/prop-types */
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import PersonSearchRoundedIcon from "@mui/icons-material/PersonSearchRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import SwapHorizRoundedIcon from "@mui/icons-material/SwapHorizRounded";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItem,
  ListItemText,
  Pagination,
  Paper,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";

import { crmError, crmGet } from "@/services/crm-service";
import { formatKoreanPhone } from "@/services/insurer-automation-service";
import {
  QUICK_SCENARIO_PRESETS,
  parseBirthAndGender,
} from "./customer-profile-utils";

export function TrendCustomerPickerDialog({ open, onClose, onSelect }) {
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  const [text, setText] = useState("");
  const [search, setSearch] = useState({ q: "", page: 1 });
  const [result, setResult] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [selectingId, setSelectingId] = useState(null);
  const [error, setError] = useState("");
  const detailReqRef = useRef(null);

  useEffect(() => () => detailReqRef.current?.abort(), []);

  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    crmGet(
      "/customers",
      { ...search, archived: false, page_size: 10 },
      { signal: controller.signal },
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult({ items: data?.items || [], total: Number(data?.total || 0) });
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(crmError(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [open, search]);

  const handleSearch = () => {
    const query = text.trim();
    const q = /^[0-9\s()-]+$/.test(query) ? query.replace(/\D/g, "") : query;
    setSearch({ q, page: 1 });
  };

  const handlePick = async (customer) => {
    detailReqRef.current?.abort();
    const controller = new AbortController();
    detailReqRef.current = controller;
    setSelectingId(customer.id);
    setError("");
    try {
      const detail = await crmGet(
        `/customers/${customer.id}`,
        {},
        { signal: controller.signal },
      );
      if (!controller.signal.aborted) {
        onSelect(detail);
      }
    } catch (err) {
      if (!controller.signal.aborted) setError(crmError(err));
    } finally {
      if (!controller.signal.aborted) setSelectingId(null);
    }
  };

  const busy = selectingId !== null;

  return (
    <Dialog open={open} fullWidth maxWidth="sm" fullScreen={isMobile} onClose={() => !busy && onClose()}>
      <DialogTitle fontWeight={850}>내 고객 선택해서 맞춤 트렌드 보기</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary" sx={{ wordBreak: "keep-all" }}>
            CRM에 등록된 고객을 선택하면 출생연도·성별·고당지·과거 병력·기존 계약이 3개 탭 전체에 자동 반영됩니다.
          </Typography>
          <Stack direction="row" spacing={1}>
            <TextField
              autoFocus
              fullWidth
              size="small"
              label="고객 이름 또는 연락처 검색"
              value={text}
              disabled={busy}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSearch();
                }
              }}
            />
            <Button
              variant="contained"
              onClick={handleSearch}
              disabled={busy}
              startIcon={<SearchOutlinedIcon />}
              sx={{ whiteSpace: "nowrap" }}
            >
              검색
            </Button>
          </Stack>

          {error && <Alert severity="error">{error}</Alert>}

          {loading ? (
            <Stack alignItems="center" sx={{ py: 4 }}>
              <CircularProgress size={26} />
            </Stack>
          ) : result.items.length === 0 ? (
            <Typography color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
              검색된 등록 고객이 없습니다.
            </Typography>
          ) : (
            <>
              <List disablePadding>
                {result.items.map((customer) => {
                  const { age, gender } = parseBirthAndGender(customer);
                  const phoneText = formatKoreanPhone(customer.phone) || "연락처 미등록";
                  const meds = customer.medical_medications || {};
                  const medBadges = [
                    meds.hypertension ? "고혈압" : null,
                    meds.hyperlipidemia ? "고지혈" : null,
                    meds.diabetes ? "당뇨" : null,
                  ].filter(Boolean);
                  const hasHistoryText = Boolean(String(customer.medical_history || "").trim());
                  const genderText = gender === "F" ? "여성" : gender === "M" ? "남성" : "";
                  const meta = [
                    age != null ? `${age}세` : null,
                    genderText || null,
                    phoneText,
                    customer.occupation || null,
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <ListItem
                      key={customer.id}
                      divider
                      disableGutters
                      secondaryAction={
                        <Button
                          size="small"
                          variant="contained"
                          disabled={busy}
                          onClick={() => handlePick(customer)}
                          sx={{ fontWeight: 700, whiteSpace: "nowrap" }}
                        >
                          {selectingId === customer.id ? "불러오는 중…" : "적용하기"}
                        </Button>
                      }
                    >
                      <ListItemText
                        sx={{ pr: 11 }}
                        primary={
                          <Stack direction="row" spacing={0.6} alignItems="center" flexWrap="wrap" useFlexGap>
                            <Typography variant="subtitle2" fontWeight={800}>
                              {customer.name}
                            </Typography>
                            {medBadges.map((m) => (
                              <Chip key={m} size="small" label={m} color="warning" variant="outlined" sx={{ height: 19, fontSize: "0.66rem" }} />
                            ))}
                            {hasHistoryText && (
                              <Chip size="small" label="병력 메모" color="info" variant="outlined" sx={{ height: 19, fontSize: "0.66rem" }} />
                            )}
                          </Stack>
                        }
                        secondary={meta}
                      />
                    </ListItem>
                  );
                })}
              </List>

              {result.total > 10 && (
                <Stack alignItems="center" sx={{ pt: 1 }}>
                  <Pagination
                    size="small"
                    count={Math.ceil(result.total / 10)}
                    page={search.page}
                    disabled={busy}
                    onChange={(_e, page) => setSearch((prev) => ({ ...prev, page }))}
                  />
                </Stack>
              )}
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>
          닫기
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function TrendCustomerBar({
  customerProfile,
  onOpenPicker,
  onClearCustomer,
  onApplyPreset,
  onJumpSuggestedTheme,
  filterDrifted = false,
  onReapplyCustomerFilters,
}) {
  if (!customerProfile) {
    return (
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 1.5, md: 1.75 },
          mb: 2,
          borderRadius: 3,
          borderColor: "rgba(5, 150, 105, 0.35)",
          bgcolor: "rgba(5, 150, 105, 0.04)",
        }}
      >
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1.25}
          alignItems={{ xs: "stretch", md: "center" }}
          justifyContent="space-between"
        >
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} alignItems={{ sm: "center" }} sx={{ minWidth: 0 }}>
            <Button
              variant="contained"
              color="primary"
              startIcon={<PersonSearchRoundedIcon />}
              onClick={onOpenPicker}
              sx={{ fontWeight: 800, borderRadius: 2, whiteSpace: "nowrap", flexShrink: 0 }}
            >
              내 고객 선택해서 맞춤 보기
            </Button>
            <Typography variant="caption" color="text.secondary" sx={{ wordBreak: "keep-all" }}>
              보유 고객의 <b>나이·성별·고당지·과거 병력·기존 계약</b>을 불러와 3개 탭 전체에 자동 반영합니다.
            </Typography>
          </Stack>
          <Stack direction="row" spacing={0.6} alignItems="center" flexWrap="wrap" useFlexGap>
            <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ mr: 0.25 }}>
              빠른 시나리오:
            </Typography>
            {QUICK_SCENARIO_PRESETS.map((preset) => (
              <Chip
                key={preset.id}
                size="small"
                clickable
                variant="outlined"
                color="primary"
                label={preset.label}
                onClick={() => onApplyPreset(preset)}
                sx={{ fontWeight: 700, bgcolor: "background.paper" }}
              />
            ))}
          </Stack>
        </Stack>
      </Paper>
    );
  }

  const cs = customerProfile.contractsSummary || {};
  const profileParts = [
    customerProfile.age != null ? `만 ${customerProfile.age}세 (${customerProfile.ageBandLabel})` : null,
    customerProfile.genderLabel,
    customerProfile.occupation || null,
  ].filter(Boolean);

  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 1.5, md: 2 },
        mb: 2,
        borderRadius: 3,
        borderWidth: 1.5,
        borderColor: "primary.main",
        background: "linear-gradient(135deg, rgba(5, 150, 105, 0.06) 0%, rgba(239, 246, 255, 0.85) 100%)",
      }}
    >
      <Stack spacing={1.1}>
        <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ md: "center" }} gap={1}>
          <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
            <Chip size="small" color="primary" label="내 고객 기준 분석 중" sx={{ fontWeight: 800 }} />
            <Typography variant="subtitle1" fontWeight={850}>{customerProfile.name}</Typography>
            {profileParts.length > 0 && (
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                {profileParts.join(" · ")}
              </Typography>
            )}
            {customerProfile.chronicLabels.length > 0 ? (
              <Chip
                size="small"
                color="warning"
                variant="outlined"
                label={`만성질환: ${customerProfile.chronicLabels.join("·")}`}
                sx={{ height: 22, fontWeight: 700 }}
              />
            ) : (
              <Chip
                size="small"
                color="success"
                variant="outlined"
                label="고·당·지 없음 (할인 우대)"
                sx={{ height: 22, fontWeight: 700 }}
              />
            )}
            {customerProfile.medicalHistories.length > 0 && (
              <Chip
                size="small"
                color="info"
                variant="outlined"
                label={`병력 ${customerProfile.medicalHistories.length}건 자동 반영`}
                sx={{ height: 22, fontWeight: 700 }}
              />
            )}
            {cs.activeCount > 0 && (
              <Chip
                size="small"
                variant="outlined"
                label={`기존 계약 ${cs.activeCount}건${cs.monthlyTotal ? ` · 월 ${cs.monthlyTotal.toLocaleString("ko-KR")}원` : ""}`}
                sx={{ height: 22, fontWeight: 650, bgcolor: "background.paper" }}
              />
            )}
          </Stack>
          <Stack direction="row" spacing={0.75} alignItems="center" sx={{ flexShrink: 0 }}>
            {filterDrifted && onReapplyCustomerFilters && (
              <Button
                size="small"
                variant="contained"
                color="warning"
                startIcon={<RefreshRoundedIcon />}
                onClick={onReapplyCustomerFilters}
                sx={{ fontWeight: 750, whiteSpace: "nowrap" }}
              >
                고객 조건 다시 맞추기
              </Button>
            )}
            <Button
              size="small"
              variant="outlined"
              startIcon={<SwapHorizRoundedIcon />}
              onClick={onOpenPicker}
              sx={{ fontWeight: 700, whiteSpace: "nowrap", bgcolor: "background.paper" }}
            >
              고객 변경
            </Button>
            <Button
              size="small"
              variant="text"
              color="inherit"
              startIcon={<CloseRoundedIcon />}
              onClick={onClearCustomer}
              sx={{ fontWeight: 650, whiteSpace: "nowrap" }}
            >
              해제
            </Button>
          </Stack>
        </Stack>

        {(cs.suggestedThemes?.length > 0 || customerProfile.rawMedicalHistory) && (
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} justifyContent="space-between" flexWrap="wrap">
            {cs.suggestedThemes?.length > 0 && (
              <Stack direction="row" spacing={0.6} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="caption" color="primary.dark" fontWeight={800}>
                  기존 계약 기반 추천 점검:
                </Typography>
                {cs.suggestedThemes.map((st) => (
                  <Chip
                    key={st.code}
                    size="small"
                    clickable
                    color="primary"
                    variant="outlined"
                    label={st.label}
                    onClick={() => onJumpSuggestedTheme(st.code)}
                    sx={{ height: 22, fontWeight: 700, bgcolor: "background.paper" }}
                  />
                ))}
              </Stack>
            )}
            {customerProfile.rawMedicalHistory && (
              <Box sx={{ minWidth: 0, maxWidth: { xs: "100%", md: 420 } }}>
                <Typography variant="caption" color="text.secondary" noWrap title={customerProfile.rawMedicalHistory}>
                  CRM 병력 메모: {customerProfile.rawMedicalHistory}
                </Typography>
              </Box>
            )}
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}
