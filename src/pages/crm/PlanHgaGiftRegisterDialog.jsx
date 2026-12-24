/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useState } from "react";
import CardGiftcardRoundedIcon from "@mui/icons-material/CardGiftcardRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import SyncRoundedIcon from "@mui/icons-material/SyncRounded";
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
  FormControlLabel,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import AddressSearchDialog from "@/pages/insurer-automation/AddressSearchDialog";
import {
  getCustomerPlanHgaGiftForm,
  getPlanHgaGiftImageUrl,
  planhgaError,
  registerCustomerPlanHgaGift,
} from "@/services/planhga-service";

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, idx) => String(idx).padStart(2, "0"));
const MINUTE_OPTIONS = Array.from({ length: 60 }, (_, idx) => String(idx).padStart(2, "0"));
const PRESET_VISIT_PLACES = ["자택", "카페", "직장"];

const EMPTY_FORM = {
  cust_nm: "",
  masked_mob_phn: "",
  meting_yn: true,
  visitdate: "",
  visittime1: "14",
  visittime2: "00",
  visitplace: "",
  campaign_gift_no: "",
  reciver: "",
  zipcd: "",
  addr1: "",
  addr2: "",
};

export default function PlanHgaGiftRegisterDialog({
  open,
  customer,
  onClose,
  onSaved,
  onOpenSetup,
}) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [formData, setFormData] = useState(null);
  const [fields, setFields] = useState(EMPTY_FORM);
  const [addressSearchOpen, setAddressSearchOpen] = useState(false);

  const loadForm = useCallback(async () => {
    if (!customer?.id) return;
    setLoading(true);
    setError("");
    try {
      const data = await getCustomerPlanHgaGiftForm(customer.id);
      setFormData(data);
      if (data?.form) {
        setFields({
          cust_nm: data.form.cust_nm || customer.name || "",
          masked_mob_phn: data.form.masked_mob_phn || "",
          meting_yn: Boolean(data.form.meting_yn),
          visitdate: data.form.visitdate || "",
          visittime1: data.form.visittime1 || "14",
          visittime2: data.form.visittime2 || "00",
          visitplace: data.form.visitplace || "",
          campaign_gift_no: data.form.campaign_gift_no || "",
          reciver: data.form.reciver || customer.name || "",
          zipcd: data.form.zipcd || "",
          addr1: data.form.addr1 || customer?.location?.address || "",
          addr2: data.form.addr2 || customer?.address_detail || "",
        });
      }
    } catch (err) {
      setError(planhgaError(err));
    } finally {
      setLoading(false);
    }
  }, [customer?.id, customer?.name, customer?.location?.address, customer?.address_detail]);

  useEffect(() => {
    if (!open || !customer) return;
    setError("");
    setFormData(null);
    setFields({
      ...EMPTY_FORM,
      reciver: customer.name || "",
      cust_nm: customer.name || "",
      addr1: customer?.location?.address || "",
      addr2: customer?.address_detail || "",
    });
    setAddressSearchOpen(false);
    loadForm();
  }, [open, customer?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const lookupStatus = formData?.lookup_status || "";
  const giftOptions = useMemo(
    () => (Array.isArray(formData?.gift_options) ? formData.gift_options : []),
    [formData],
  );
  const suggestedVisitplaces = useMemo(() => {
    const dynamic = Array.isArray(formData?.suggested_visitplaces) ? formData.suggested_visitplaces : [];
    const seen = new Set();
    const out = [];
    for (const raw of [...PRESET_VISIT_PLACES, ...dynamic]) {
      const value = String(raw || "").trim();
      if (!value || seen.has(value)) continue;
      seen.add(value);
      out.push(value);
    }
    return out;
  }, [formData]);

  const isRegistered = Boolean(formData?.is_registered);
  const isApproved = Boolean(formData?.is_approved);
  const existing = formData?.existing || null;

  const setField = (key, value) => {
    setFields((prev) => ({ ...prev, [key]: value }));
  };

  const handleSelectAddress = ({ postal_code, address_base, building_name }) => {
    setAddressSearchOpen(false);
    setFields((prev) => ({
      ...prev,
      zipcd: postal_code || prev.zipcd,
      addr1: address_base || prev.addr1,
      addr2: prev.addr2 || building_name || "",
    }));
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (saving || loading || lookupStatus !== "READY" || !customer?.id) return;
    setError("");

    const t1 = String(fields.visittime1 || "").padStart(2, "0");
    const t2 = String(fields.visittime2 || "").padStart(2, "0");
    if (t1 + t2 === "0000") {
      setError("방문시간은 필수입력값입니다. (00:00은 선택할 수 없습니다.)");
      return;
    }
    if (!fields.campaign_gift_no) {
      setError("사은품을 선택해 주세요.");
      return;
    }
    if (!fields.visitdate) {
      setError("방문일자를 입력해 주세요.");
      return;
    }
    if (!fields.visitplace.trim()) {
      setError("미팅장소(방문장소)를 입력해 주세요.");
      return;
    }
    if (!fields.reciver.trim()) {
      setError("받는 분 이름을 입력해 주세요.");
      return;
    }
    const cleanZip = String(fields.zipcd || "").replace(/\D/g, "");
    if (!/^\d{5}$/.test(cleanZip)) {
      setError("우편번호 5자리를 입력하거나 [우편번호 검색]으로 선택해 주세요.");
      return;
    }
    if (!fields.addr1.trim() || !fields.addr2.trim()) {
      setError("기본주소와 상세주소를 모두 입력해 주세요.");
      return;
    }

    const selectedOpt = giftOptions.find((opt) => opt.value === fields.campaign_gift_no);
    setSaving(true);
    try {
      const res = await registerCustomerPlanHgaGift(customer.id, {
        customer_seq: formData?.customer_seq || "",
        campaign_no: formData?.campaign_no || "",
        meting_yn: Boolean(fields.meting_yn),
        visitdate: fields.visitdate,
        visittime1: t1,
        visittime2: t2,
        visitplace: fields.visitplace.trim(),
        campaign_gift_no: fields.campaign_gift_no,
        campaign_gift_nm: selectedOpt?.text || "",
        reciver: fields.reciver.trim(),
        zipcd: cleanZip,
        addr1: fields.addr1.trim(),
        addr2: fields.addr2.trim(),
      });
      onSaved?.(res);
      onClose?.();
    } catch (err) {
      setError(planhgaError(err));
    } finally {
      setSaving(false);
    }
  };

  if (!open || !customer) return null;

  const canOpenAuth =
    typeof onOpenSetup === "function" &&
    (lookupStatus === "NEEDS_AUTH" ||
      error.includes("세션") ||
      error.includes("로그인") ||
      error.includes("아이디와 비밀번호"));

  return (
    <>
      <Dialog
        open={open}
        onClose={saving ? undefined : onClose}
        fullWidth
        maxWidth="md"
        aria-labelledby="planhga-gift-register-title"
        slotProps={{
          paper: {
            component: "form",
            onSubmit: handleSubmit,
            sx: {
              borderRadius: 3,
              overflow: "hidden",
              maxHeight: "90vh",
            },
          },
        }}
      >
        <DialogTitle
          id="planhga-gift-register-title"
          sx={{
            bgcolor: "#121314",
            color: "#FFFFFF",
            px: 3,
            py: 2,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
          }}
        >
          <Stack direction="row" alignItems="center" spacing={1.25} sx={{ minWidth: 0 }}>
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: "10px",
                bgcolor: "#F59E0B",
                color: "#FFFFFF",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <CardGiftcardRoundedIcon fontSize="small" />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle1" fontWeight={900} noWrap>
                PlanH 사은품 등록 · {customer.name}
                {customer.alias ? ` (${customer.alias})` : ""}
              </Typography>
              <Typography variant="caption" sx={{ color: "#94A3B8", display: "block" }}>
                이름·주소가 자동 입력되며 미팅장소와 사은품만 선택해 PlanH에 바로 등록합니다.
              </Typography>
            </Box>
          </Stack>
          <IconButton
            aria-label="닫기"
            onClick={onClose}
            disabled={saving}
            sx={{ color: "#94A3B8", "&:hover": { color: "#FFFFFF" } }}
          >
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ p: 2.5, bgcolor: "#F8FAFC", overflowY: "auto" }}>
            <Stack spacing={2}>
              {/* Context bar */}
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: 2,
                  bgcolor: "#FFFFFF",
                  border: "1px solid #E2E8F0",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 1,
                }}
              >
                <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
                  <Chip
                    size="small"
                    label={customer.source ? `유입처 · ${customer.source}` : "유입처 미등록"}
                    color={customer.source ? "success" : "default"}
                    variant={customer.source ? "filled" : "outlined"}
                    sx={{ fontWeight: 800 }}
                  />
                  {formData?.campaign_nm && (
                    <Chip
                      size="small"
                      label={`캠페인 · ${formData.campaign_nm}`}
                      color="primary"
                      variant="outlined"
                      sx={{ fontWeight: 800 }}
                    />
                  )}
                  {isRegistered && (
                    <Chip
                      size="small"
                      label={`등록 상태 · ${existing?.approval_gbn_nm || (isApproved ? "승인" : "승인 전")}`}
                      color={isApproved ? "success" : "warning"}
                      sx={{ fontWeight: 800 }}
                    />
                  )}
                </Stack>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={loading ? <CircularProgress size={14} /> : <SyncRoundedIcon fontSize="small" />}
                  disabled={loading || saving}
                  onClick={loadForm}
                  sx={{ fontWeight: 800, borderRadius: 2 }}
                >
                  다시 조회
                </Button>
              </Box>

              {existing && (existing.delivery_status || existing.courier_name || existing.invoice_no || existing.refusal_reason) && (
                <Alert severity={existing.refusal_reason ? "warning" : "info"} sx={{ fontWeight: 700 }}>
                  {existing.gift_nm ? `등록 사은품: ${existing.gift_nm}` : ""}
                  {existing.delivery_status ? ` · 배송현황: ${existing.delivery_status}` : ""}
                  {existing.courier_name ? ` · 택배사: ${existing.courier_name}` : ""}
                  {existing.invoice_no ? ` · 송장번호: ${existing.invoice_no}` : ""}
                  {existing.refusal_reason ? ` · 반려사유: ${existing.refusal_reason}` : ""}
                </Alert>
              )}

              {error && (
                <Alert
                  severity="error"
                  action={
                    canOpenAuth ? (
                      <Button color="inherit" size="small" onClick={onOpenSetup} sx={{ fontWeight: 800 }}>
                        PlanHGA 연결
                      </Button>
                    ) : undefined
                  }
                >
                  {error}
                </Alert>
              )}

              {loading ? (
                <Stack alignItems="center" justifyContent="center" py={6} spacing={1.5}>
                  <CircularProgress size={28} />
                  <Typography variant="body2" color="text.secondary" fontWeight={700}>
                    PlanH 사은품 등록 정보와 방송 사은품 목록을 불러오는 중입니다…
                  </Typography>
                </Stack>
              ) : lookupStatus === "NEEDS_AUTH" ? (
                <Box
                  sx={{
                    py: 4,
                    px: 2,
                    textAlign: "center",
                    border: "1px dashed #CBD5E1",
                    borderRadius: 2,
                    bgcolor: "#FFFFFF",
                  }}
                >
                  <Typography variant="body2" fontWeight={800} gutterBottom>
                    PlanH 사은품을 등록하려면 PlanHGA 로그인이 필요합니다.
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                    세션을 연결하면 고객의 방송 사은품 목록과 기존 등록 여부를 자동으로 불러옵니다.
                  </Typography>
                  {typeof onOpenSetup === "function" && (
                    <Button
                      size="small"
                      variant="contained"
                      onClick={onOpenSetup}
                      sx={{ bgcolor: "#03C75A", fontWeight: 800, "&:hover": { bgcolor: "#00A84B" } }}
                    >
                      PlanHGA 연결하기
                    </Button>
                  )}
                </Box>
              ) : lookupStatus === "CUSTOMER_NOT_FOUND" ? (
                <Box
                  sx={{
                    py: 4,
                    px: 2,
                    textAlign: "center",
                    border: "1px dashed #CBD5E1",
                    borderRadius: 2,
                    bgcolor: "#FFFFFF",
                  }}
                >
                  <Typography variant="body2" fontWeight={800} gutterBottom>
                    PlanHGA 분배DB(최근 120일)에서 이 고객을 찾지 못했습니다.
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block">
                    이름 또는 연락처가 PlanHGA 정보와 일치하는지 확인해 주세요.
                  </Typography>
                </Box>
              ) : lookupStatus === "NO_CAMPAIGN" ? (
                <Box
                  sx={{
                    py: 4,
                    px: 2,
                    textAlign: "center",
                    border: "1px dashed #CBD5E1",
                    borderRadius: 2,
                    bgcolor: "#FFFFFF",
                  }}
                >
                  <Typography variant="body2" fontWeight={800} gutterBottom>
                    이 고객의 방송 캠페인에 등록 가능한 사은품 목록이 없습니다.
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block">
                    PlanHGA 분배DB에서 캠페인 정보를 확인해 주세요.
                  </Typography>
                </Box>
              ) : lookupStatus === "READY" ? (
                <>
                  {/* 1. 사은품 선택 */}
                  <Box sx={{ p: 2, borderRadius: 2, bgcolor: "#FFFFFF", border: "1px solid #E2E8F0" }}>
                    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }} gap={1}>
                      <Typography variant="subtitle2" fontWeight={900}>
                        1. 사은품 선택
                      </Typography>
                      {isApproved && (
                        <Chip size="small" label="승인 완료 · 사은품 변경 불가" color="success" variant="outlined" sx={{ fontWeight: 700 }} />
                      )}
                    </Stack>

                    <Box
                      sx={{
                        display: "grid",
                        gridTemplateColumns: {
                          xs: "repeat(2, minmax(0, 1fr))",
                          sm: "repeat(3, minmax(0, 1fr))",
                        },
                        gap: 1.25,
                        mb: 1.5,
                      }}
                    >
                      {giftOptions.map((opt) => {
                        const selected = fields.campaign_gift_no === opt.value;
                        return (
                          <Box
                            key={opt.value}
                            role="button"
                            tabIndex={isApproved ? -1 : 0}
                            aria-pressed={selected}
                            aria-disabled={isApproved || undefined}
                            onClick={() => {
                              if (!isApproved) setField("campaign_gift_no", opt.value);
                            }}
                            onKeyDown={(e) => {
                              if (!isApproved && (e.key === "Enter" || e.key === " ")) {
                                e.preventDefault();
                                setField("campaign_gift_no", opt.value);
                              }
                            }}
                            sx={{
                              borderRadius: 2,
                              overflow: "hidden",
                              border: selected ? "2px solid #F59E0B" : "1px solid #CBD5E1",
                              bgcolor: selected ? "#FFFBEB" : "#FFFFFF",
                              cursor: isApproved ? "not-allowed" : "pointer",
                              opacity: isApproved && !selected ? 0.55 : 1,
                              position: "relative",
                              transition: "border-color 0.14s, box-shadow 0.14s",
                              boxShadow: selected ? "0 4px 12px rgba(245, 158, 11, 0.2)" : "none",
                            }}
                          >
                            {opt.matched_asset_id && (
                              <Box sx={{ position: "relative", width: "100%", pt: "56%", bgcolor: "#F1F5F9" }}>
                                <Box
                                  component="img"
                                  src={getPlanHgaGiftImageUrl(opt.matched_asset_id)}
                                  alt={opt.text}
                                  loading="lazy"
                                  sx={{
                                    position: "absolute",
                                    inset: 0,
                                    width: "100%",
                                    height: "100%",
                                    objectFit: "cover",
                                  }}
                                />
                              </Box>
                            )}
                            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ p: 1 }} spacing={0.5}>
                              <Typography variant="caption" fontWeight={selected ? 900 : 700} sx={{ lineHeight: 1.3 }}>
                                {opt.text}
                              </Typography>
                              {selected && <CheckCircleRoundedIcon sx={{ fontSize: 16, color: "#D97706", flexShrink: 0 }} />}
                            </Stack>
                          </Box>
                        );
                      })}
                    </Box>

                    <TextField
                      select
                      fullWidth
                      size="small"
                      label="사은품 목록"
                      required
                      disabled={isApproved || saving}
                      value={
                        giftOptions.some((opt) => opt.value === fields.campaign_gift_no)
                          ? fields.campaign_gift_no
                          : ""
                      }
                      onChange={(e) => setField("campaign_gift_no", e.target.value)}
                    >
                      <MenuItem value="">사은품을 선택하세요</MenuItem>
                      {giftOptions.map((opt) => (
                        <MenuItem key={opt.value} value={opt.value}>
                          {opt.text}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Box>

                  {/* 2. 미팅 정보 */}
                  <Box sx={{ p: 2, borderRadius: 2, bgcolor: "#FFFFFF", border: "1px solid #E2E8F0" }}>
                    <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} sx={{ mb: 1.25 }}>
                      <Typography variant="subtitle2" fontWeight={900}>
                        2. 미팅 정보
                      </Typography>
                      <FormControlLabel
                        sx={{ m: 0 }}
                        control={
                          <Checkbox
                            size="small"
                            checked={Boolean(fields.meting_yn)}
                            disabled={saving}
                            onChange={(e) => setField("meting_yn", e.target.checked)}
                          />
                        }
                        label={<Typography variant="caption" fontWeight={800}>대면/방문 완료</Typography>}
                      />
                    </Stack>

                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1.25 }}>
                      {suggestedVisitplaces.map((place) => (
                        <Chip
                          key={place}
                          size="small"
                          label={place.length > 26 ? `${place.slice(0, 26)}…` : place}
                          title={place}
                          color={fields.visitplace === place ? "warning" : "default"}
                          variant={fields.visitplace === place ? "filled" : "outlined"}
                          onClick={() => setField("visitplace", place)}
                          sx={{ fontWeight: 700, cursor: "pointer" }}
                        />
                      ))}
                    </Stack>

                    <Stack spacing={1.5}>
                      <TextField
                        fullWidth
                        size="small"
                        label="미팅장소 (방문장소)"
                        required
                        placeholder="예: 자택, 강남역 스타벅스 등"
                        value={fields.visitplace}
                        disabled={saving}
                        inputProps={{ maxLength: 300 }}
                        onChange={(e) => setField("visitplace", e.target.value)}
                      />

                      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25}>
                        <TextField
                          size="small"
                          type="date"
                          label="방문일자"
                          required
                          fullWidth
                          value={fields.visitdate}
                          disabled={saving}
                          InputLabelProps={{ shrink: true }}
                          onChange={(e) => setField("visitdate", e.target.value)}
                        />
                        <TextField
                          select
                          size="small"
                          label="방문시간 (시)"
                          required
                          sx={{ minWidth: 110 }}
                          value={fields.visittime1}
                          disabled={saving}
                          onChange={(e) => setField("visittime1", e.target.value)}
                        >
                          {HOUR_OPTIONS.map((h) => (
                            <MenuItem key={h} value={h}>{h}시</MenuItem>
                          ))}
                        </TextField>
                        <TextField
                          select
                          size="small"
                          label="방문시간 (분)"
                          required
                          sx={{ minWidth: 110 }}
                          value={fields.visittime2}
                          disabled={saving}
                          onChange={(e) => setField("visittime2", e.target.value)}
                        >
                          {MINUTE_OPTIONS.map((m) => (
                            <MenuItem key={m} value={m}>{m}분</MenuItem>
                          ))}
                        </TextField>
                      </Stack>
                    </Stack>
                  </Box>

                  {/* 3. 받는 분 · 배송 주소 (자동 입력) */}
                  <Box sx={{ p: 2, borderRadius: 2, bgcolor: "#FFFFFF", border: "1px solid #E2E8F0" }}>
                    <Typography variant="subtitle2" fontWeight={900} sx={{ mb: 1.5 }}>
                      3. 받는 분 · 배송 주소 (자동 입력됨)
                    </Typography>
                    <Stack spacing={1.5}>
                      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25}>
                        <TextField
                          size="small"
                          label="PlanH 고객명"
                          fullWidth
                          value={fields.cust_nm}
                          InputProps={{ readOnly: true }}
                          sx={{ bgcolor: "#F8FAFC" }}
                        />
                        <TextField
                          size="small"
                          label="PlanH 전화번호"
                          fullWidth
                          value={fields.masked_mob_phn}
                          InputProps={{ readOnly: true }}
                          sx={{ bgcolor: "#F8FAFC" }}
                        />
                      </Stack>

                      <TextField
                        size="small"
                        label="받는 분"
                        required
                        fullWidth
                        placeholder="(모객비회원의 경우 실명 기입 필수)"
                        value={fields.reciver}
                        disabled={saving}
                        inputProps={{ maxLength: 100 }}
                        onChange={(e) => setField("reciver", e.target.value)}
                      />

                      <Stack direction="row" spacing={1} alignItems="flex-start">
                        <TextField
                          size="small"
                          label="우편번호"
                          required
                          sx={{ width: 150 }}
                          placeholder="5자리"
                          value={fields.zipcd}
                          disabled={saving}
                          inputProps={{ maxLength: 5, inputMode: "numeric" }}
                          onChange={(e) => setField("zipcd", e.target.value.replace(/\D/g, "").slice(0, 5))}
                        />
                        <Button
                          variant="outlined"
                          size="medium"
                          startIcon={<SearchRoundedIcon />}
                          disabled={saving}
                          onClick={() => setAddressSearchOpen(true)}
                          sx={{ fontWeight: 800, whiteSpace: "nowrap", height: 40 }}
                        >
                          우편번호 검색
                        </Button>
                      </Stack>

                      <TextField
                        size="small"
                        label="기본주소"
                        required
                        fullWidth
                        value={fields.addr1}
                        disabled={saving}
                        inputProps={{ maxLength: 300 }}
                        onChange={(e) => setField("addr1", e.target.value)}
                      />

                      <TextField
                        size="small"
                        label="상세주소"
                        required
                        fullWidth
                        placeholder="(동, 호수, 단독주택 여부)"
                        value={fields.addr2}
                        disabled={saving}
                        inputProps={{ maxLength: 300 }}
                        onChange={(e) => setField("addr2", e.target.value)}
                      />
                    </Stack>
                  </Box>
                </>
              ) : null}
            </Stack>
          </DialogContent>

          <DialogActions sx={{ px: 2.5, py: 1.75, bgcolor: "#FFFFFF", borderTop: "1px solid #E2E8F0" }}>
            <Button onClick={onClose} disabled={saving} sx={{ fontWeight: 700 }}>
              취소
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={saving || loading || lookupStatus !== "READY"}
              startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <CardGiftcardRoundedIcon />}
              sx={{
                bgcolor: "#D97706",
                fontWeight: 900,
                px: 2.5,
                "&:hover": { bgcolor: "#B45309" },
              }}
            >
              {saving ? "등록 중…" : isRegistered ? "PlanH 사은품 정보 수정" : "PlanH 사은품 등록"}
            </Button>
          </DialogActions>
      </Dialog>

      <AddressSearchDialog
        open={addressSearchOpen}
        onClose={() => setAddressSearchOpen(false)}
        onSelect={handleSelectAddress}
      />
    </>
  );
}
