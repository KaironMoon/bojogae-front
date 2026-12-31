/* eslint-disable react/prop-types */
import Autocomplete from "@mui/material/Autocomplete";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CloudDownloadRoundedIcon from "@mui/icons-material/CloudDownloadRounded";
import DescriptionRoundedIcon from "@mui/icons-material/DescriptionRounded";
import ImageRoundedIcon from "@mui/icons-material/ImageRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";

function formatShortDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function formatSize(bytes) {
  const n = Number(bytes || 0);
  if (!n) return "";
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))}KB`;
  return `${(n / (1024 * 1024)).toFixed(1)}MB`;
}

function activeJobStatusLabel(status) {
  switch (String(status || "").toUpperCase()) {
    case "QUEUED":
      return "수집 대기중";
    case "CLAIMED":
      return "준비중";
    case "RUNNING":
      return "KB에서 자동 수집중";
    case "WAITING_OTP":
      return "인증번호 입력 필요";
    default:
      return "수집 진행중";
  }
}

export default function ProposalKbDocsPicker({
  policy,
  kbData,
  loading = false,
  error = "",
  selectedCustomerKey = null,
  attachedVaultDocs = [],
  disabled = false,
  onSelectCustomer = () => {},
  onClearCustomer = () => {},
  onRemoveVaultDoc = () => {},
  onReattachVaultDoc = () => {},
  onRefresh = () => {},
  onStartAutoCollect = () => {},
  collectingState = {},
  onOpenOtpDialog = () => {},
  uploadFieldHidden = false,
}) {
  const items = kbData?.items || [];
  if (!policy || (!loading && items.length === 0)) {
    return null;
  }

  const canAutoCollect = Boolean(kbData?.can_auto_collect && kbData?.has_kb_account);
  const selectedCustomer = items.find((item) => item.customer_key === selectedCustomerKey) || null;
  const attachedIds = new Set((attachedVaultDocs || []).map((d) => d.id));
  const quickChips = items.slice(0, 5);

  const covCollecting = collectingState?.coverage || null;
  const covActiveJobId = covCollecting?.jobId || selectedCustomer?.active_coverage_job_id || null;
  const covActiveStatus = covCollecting?.status || selectedCustomer?.active_coverage_status || null;

  const claimCollecting = collectingState?.claim_history || null;
  const claimActiveJobId = claimCollecting?.jobId || selectedCustomer?.active_claim_history_job_id || null;
  const claimActiveStatus = claimCollecting?.status || selectedCustomer?.active_claim_history_status || null;

  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 1.4, sm: 1.75 },
        mb: 2,
        borderRadius: "14px",
        borderColor: selectedCustomer ? "#10B981" : "#FCD34D",
        bgcolor: selectedCustomer ? "#F0FDF4" : "#FFFBEB",
      }}
    >
      <Stack spacing={1.25}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
              <Chip
                size="small"
                label="KB 자동 불러오기"
                sx={{
                  height: 22,
                  fontSize: 11,
                  fontWeight: 900,
                  bgcolor: "#D97706",
                  color: "#FFFFFF",
                }}
              />
              <Typography variant="body2" fontWeight={850} sx={{ color: "#1E293B" }}>
                최근 KB손해보험 고객등록 자료 자동 불러오기
              </Typography>
              <Chip
                size="small"
                variant="outlined"
                label={policy.label}
                sx={{ height: 20, fontSize: 10.5, fontWeight: 700, borderColor: "#CBD5E1", bgcolor: "#FFFFFF" }}
              />
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.35 }}>
              고객을 선택하면 KB에 저장된 최신 보장분석 PDF{policy.includeClaimHistory ? "와 업계보상력 이미지" : ""}를 서버에서 바로 첨부합니다.
            </Typography>
          </Box>
          <Tooltip title="KB 고객등록 목록 새로고침">
            <span>
              <IconButton
                size="small"
                disabled={disabled || loading}
                onClick={onRefresh}
                aria-label="KB 고객등록 목록 새로고침"
                sx={{ bgcolor: "#FFFFFF", border: "1px solid #E2E8F0" }}
              >
                {loading ? <CircularProgress size={15} /> : <RefreshRoundedIcon fontSize="small" />}
              </IconButton>
            </span>
          </Tooltip>
        </Stack>

        {error && (
          <Alert severity="warning" sx={{ py: 0.25, borderRadius: 2 }}>
            {error}
          </Alert>
        )}

        {items.length > 0 && (
          <Stack spacing={1}>
            {quickChips.length > 0 && (
              <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap alignItems="center">
                <Typography variant="caption" color="text.secondary" fontWeight={750} sx={{ mr: 0.25 }}>
                  최근 고객:
                </Typography>
                {quickChips.map((item) => {
                  const active = item.customer_key === selectedCustomerKey;
                  const claimCount = item.claim_history_docs?.length || 0;
                  const badgeParts = [item.customer_name];
                  badgeParts.push(item.coverage_doc ? "보장✓" : "보장없음");
                  if (policy.includeClaimHistory) {
                    badgeParts.push(claimCount ? `보상력${claimCount}` : "보상력없음");
                  }
                  return (
                    <Chip
                      key={item.customer_key}
                      size="small"
                      clickable
                      disabled={disabled}
                      onClick={() => (active ? onClearCustomer() : onSelectCustomer(item))}
                      label={badgeParts.join(" · ")}
                      sx={{
                        fontWeight: active ? 850 : 700,
                        fontSize: 11.5,
                        bgcolor: active ? "#059669" : "#FFFFFF",
                        color: active ? "#FFFFFF" : "#334155",
                        border: "1px solid",
                        borderColor: active ? "#047857" : "#CBD5E1",
                        "&:hover": {
                          bgcolor: active ? "#047857" : "#F8FAFC",
                        },
                      }}
                    />
                  );
                })}
              </Stack>
            )}

            <Autocomplete
              size="small"
              options={items}
              value={selectedCustomer}
              disabled={disabled}
              getOptionLabel={(opt) => {
                if (!opt) return "";
                const parts = [opt.customer_name];
                if (opt.customer_rrn_masked) parts.push(opt.customer_rrn_masked);
                const dateText = formatShortDate(opt.registered_at);
                if (dateText) parts.push(`등록 ${dateText}`);
                return parts.join(" · ");
              }}
              isOptionEqualToValue={(a, b) => a?.customer_key === b?.customer_key}
              onChange={(_, next) => {
                if (!next) onClearCustomer();
                else onSelectCustomer(next);
              }}
              renderOption={(props, option) => {
                const claimCount = option.claim_history_docs?.length || 0;
                return (
                  <Box component="li" {...props} key={option.customer_key}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ width: "100%", gap: 1 }}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" fontWeight={800} noWrap>
                          {option.customer_name}
                          {option.customer_rrn_masked ? ` (${option.customer_rrn_masked})` : ""}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          등록 {formatShortDate(option.registered_at) || "-"}
                        </Typography>
                      </Box>
                      <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
                        <Chip
                          size="small"
                          label={option.coverage_doc ? "보장분석 ✓" : "보장분석 없음"}
                          color={option.coverage_doc ? "success" : "default"}
                          variant={option.coverage_doc ? "filled" : "outlined"}
                          sx={{ height: 20, fontSize: 10.5 }}
                        />
                        {policy.includeClaimHistory && (
                          <Chip
                            size="small"
                            label={claimCount ? `보상력 ${claimCount}건` : "보상력 없음"}
                            color={claimCount ? "info" : "default"}
                            variant={claimCount ? "filled" : "outlined"}
                            sx={{ height: 20, fontSize: 10.5 }}
                          />
                        )}
                      </Stack>
                    </Stack>
                  </Box>
                );
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  placeholder="KB 고객등록 고객 이름 검색 및 선택..."
                  sx={{ bgcolor: "#FFFFFF", borderRadius: 1 }}
                />
              )}
            />
          </Stack>
        )}

        {selectedCustomer && (
          <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2, bgcolor: "#FFFFFF", borderColor: "#A7F3D0" }}>
            <Stack spacing={1}>
              {/* 1) KB 보장분석 PDF 행 */}
              <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "flex-start", sm: "center" }} gap={0.75}>
                <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap sx={{ minWidth: 0, flex: 1 }}>
                  <DescriptionRoundedIcon fontSize="small" color={selectedCustomer.coverage_doc ? "success" : "disabled"} />
                  <Typography variant="caption" fontWeight={850} sx={{ flexShrink: 0 }}>
                    보장분석 PDF
                  </Typography>
                  {selectedCustomer.coverage_doc ? (
                    attachedIds.has(selectedCustomer.coverage_doc.id) ? (
                      <Chip
                        size="small"
                        color="success"
                        icon={<CheckCircleRoundedIcon />}
                        label={`${selectedCustomer.coverage_doc.original_filename || selectedCustomer.coverage_doc.title} · ${formatShortDate(selectedCustomer.coverage_doc.created_at)} · ${formatSize(selectedCustomer.coverage_doc.file_size)}`}
                        onDelete={disabled ? undefined : () => onRemoveVaultDoc(selectedCustomer.coverage_doc.id)}
                        deleteIcon={<CloseRoundedIcon />}
                        sx={{ maxWidth: "100%", height: 24, fontSize: 11, fontWeight: 700 }}
                      />
                    ) : (
                      <Button
                        size="small"
                        variant="outlined"
                        disabled={disabled}
                        onClick={() => onReattachVaultDoc(selectedCustomer.coverage_doc)}
                        sx={{ py: 0.15, fontSize: 11 }}
                      >
                        다시 첨부 ({formatShortDate(selectedCustomer.coverage_doc.created_at)})
                      </Button>
                    )
                  ) : (
                    <Typography variant="caption" color="text.secondary">
                      미수집
                    </Typography>
                  )}
                  {selectedCustomer.coverage_doc?.is_stale && (
                    <Chip
                      size="small"
                      color="warning"
                      icon={<WarningAmberRoundedIcon />}
                      label={`${selectedCustomer.coverage_doc.age_days}일 전 수집`}
                      sx={{ height: 22, fontSize: 10.5, fontWeight: 750 }}
                    />
                  )}
                </Stack>

                <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexShrink: 0 }}>
                  {covActiveJobId ? (
                    <>
                      <Chip
                        size="small"
                        color={covActiveStatus === "WAITING_OTP" ? "warning" : "info"}
                        icon={covActiveStatus === "WAITING_OTP" ? <WarningAmberRoundedIcon /> : <CircularProgress size={12} color="inherit" />}
                        label={activeJobStatusLabel(covActiveStatus)}
                        sx={{ height: 24, fontSize: 11, fontWeight: 750 }}
                      />
                      {covActiveStatus === "WAITING_OTP" && (
                        <Button size="small" variant="contained" color="warning" onClick={() => onOpenOtpDialog(covActiveJobId)}>
                          인증번호 입력
                        </Button>
                      )}
                    </>
                  ) : canAutoCollect && (!selectedCustomer.coverage_doc || selectedCustomer.coverage_doc.is_stale) ? (
                    <Button
                      size="small"
                      variant={selectedCustomer.coverage_doc ? "outlined" : "contained"}
                      color={selectedCustomer.coverage_doc ? "warning" : "primary"}
                      startIcon={<CloudDownloadRoundedIcon fontSize="small" />}
                      disabled={disabled}
                      onClick={() => onStartAutoCollect("coverage")}
                      sx={{ fontSize: 11.5, fontWeight: 800, whiteSpace: "nowrap" }}
                    >
                      {selectedCustomer.coverage_doc ? "최신본 다시 받기" : "보장분석 PDF 지금 자동 수집"}
                    </Button>
                  ) : null}
                </Stack>
              </Stack>
              {covCollecting?.error && (
                <Alert severity="error" sx={{ py: 0.1, fontSize: 11.5 }}>
                  {covCollecting.error}
                </Alert>
              )}

              {/* 2) KB 업계보상력 이미지 행 */}
              {policy.includeClaimHistory && (
                <>
                  <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "flex-start", sm: "center" }} gap={0.75}>
                    <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap sx={{ minWidth: 0, flex: 1 }}>
                      <ImageRoundedIcon fontSize="small" color={selectedCustomer.claim_history_docs?.length ? "info" : "disabled"} />
                      <Typography variant="caption" fontWeight={850} sx={{ flexShrink: 0 }}>
                        업계보상력
                      </Typography>
                      {selectedCustomer.claim_history_docs?.length ? (
                        selectedCustomer.claim_history_docs.map((doc) => (
                          attachedIds.has(doc.id) ? (
                            <Chip
                              key={doc.id}
                              size="small"
                              color="info"
                              icon={<CheckCircleRoundedIcon />}
                              label={`${doc.original_filename || doc.title} · ${formatShortDate(doc.created_at)}`}
                              onDelete={disabled ? undefined : () => onRemoveVaultDoc(doc.id)}
                              deleteIcon={<CloseRoundedIcon />}
                              sx={{ maxWidth: "100%", height: 24, fontSize: 11, fontWeight: 700 }}
                            />
                          ) : (
                            <Button
                              key={doc.id}
                              size="small"
                              variant="outlined"
                              disabled={disabled}
                              onClick={() => onReattachVaultDoc(doc)}
                              sx={{ py: 0.15, fontSize: 11 }}
                            >
                              다시 첨부 ({doc.original_filename || doc.title})
                            </Button>
                          )
                        ))
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          미수집
                        </Typography>
                      )}
                      {selectedCustomer.claim_history_docs?.some((d) => d.is_stale) && (
                        <Chip
                          size="small"
                          color="warning"
                          icon={<WarningAmberRoundedIcon />}
                          label={`${Math.max(...selectedCustomer.claim_history_docs.map((d) => d.age_days || 0))}일 전 수집`}
                          sx={{ height: 22, fontSize: 10.5, fontWeight: 750 }}
                        />
                      )}
                    </Stack>

                    <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexShrink: 0 }}>
                      {claimActiveJobId ? (
                        <>
                          <Chip
                            size="small"
                            color={claimActiveStatus === "WAITING_OTP" ? "warning" : "info"}
                            icon={claimActiveStatus === "WAITING_OTP" ? <WarningAmberRoundedIcon /> : <CircularProgress size={12} color="inherit" />}
                            label={activeJobStatusLabel(claimActiveStatus)}
                            sx={{ height: 24, fontSize: 11, fontWeight: 750 }}
                          />
                          {claimActiveStatus === "WAITING_OTP" && (
                            <Button size="small" variant="contained" color="warning" onClick={() => onOpenOtpDialog(claimActiveJobId)}>
                              인증번호 입력
                            </Button>
                          )}
                        </>
                      ) : canAutoCollect && (
                        !selectedCustomer.claim_history_docs?.length
                        || selectedCustomer.claim_history_docs.some((d) => d.is_stale)
                      ) ? (
                        <Button
                          size="small"
                          variant={selectedCustomer.claim_history_docs?.length ? "outlined" : "contained"}
                          color={selectedCustomer.claim_history_docs?.length ? "warning" : "info"}
                          startIcon={<CloudDownloadRoundedIcon fontSize="small" />}
                          disabled={disabled}
                          onClick={() => onStartAutoCollect("claim_history")}
                          sx={{ fontSize: 11.5, fontWeight: 800, whiteSpace: "nowrap" }}
                        >
                          {selectedCustomer.claim_history_docs?.length ? "최신본 다시 받기" : "업계보상력 지금 자동 수집"}
                        </Button>
                      ) : null}
                    </Stack>
                  </Stack>
                  {claimCollecting?.error && (
                    <Alert severity="error" sx={{ py: 0.1, fontSize: 11.5 }}>
                      {claimCollecting.error}
                    </Alert>
                  )}
                </>
              )}

              {(policy.helperText || (uploadFieldHidden && selectedCustomer.coverage_doc && attachedIds.has(selectedCustomer.coverage_doc.id))) && (
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  alignItems={{ xs: "flex-start", sm: "center" }}
                  justifyContent="space-between"
                  gap={0.75}
                  sx={{ pt: 0.5, borderTop: "1px dashed #D1FAE5" }}
                >
                  {policy.helperText && (
                    <Typography variant="caption" sx={{ color: "#047857", fontWeight: 750 }}>
                      {policy.helperText}
                    </Typography>
                  )}
                  {uploadFieldHidden && selectedCustomer.coverage_doc && attachedIds.has(selectedCustomer.coverage_doc.id) && (
                    <Button
                      size="small"
                      variant="outlined"
                      color="inherit"
                      disabled={disabled}
                      onClick={() => onRemoveVaultDoc(selectedCustomer.coverage_doc.id)}
                      sx={{
                        flexShrink: 0,
                        py: 0.2,
                        px: 1,
                        fontSize: 11,
                        fontWeight: 750,
                        borderColor: "#CBD5E1",
                        color: "#334155",
                        bgcolor: "#FFFFFF",
                        whiteSpace: "nowrap",
                      }}
                    >
                      다른 PDF 직접 업로드
                    </Button>
                  )}
                </Stack>
              )}
            </Stack>
          </Paper>
        )}
      </Stack>
    </Paper>
  );
}
