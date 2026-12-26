/* eslint-disable react/prop-types */
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import CloudUploadRoundedIcon from "@mui/icons-material/CloudUploadRounded";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SummarizeOutlinedIcon from "@mui/icons-material/SummarizeOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import KkomakIcon from "@/pages/components/KkomakIcon";
import PdfPasswordInput from "@/pages/components/PdfPasswordInput";
import { fileAccept, fileTypeLabel } from "@/services/prompt-input-utils";
import {
  formatRecommendCost,
  formatRecommendationTier,
} from "@/services/prompt-auto-recommend-utils";

const MAX_AUTO_FILES = 10;

function formatBytes(value) {
  if (!value) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  return `${(value / 1024 ** index).toFixed(index ? 1 : 0)} ${units[index]}`;
}

function fileBadgeLabel(file) {
  const name = String(file?.name || "").toLowerCase();
  if (/\.(jpe?g|png|webp)$/.test(name)) return "이미지";
  if (/\.html?$/.test(name)) return "HTML";
  if (/\.xlsx?$/.test(name)) return "엑셀";
  return "PDF";
}

function AutoPreviewIconButton({ variant = "detailed", title, ariaLabel, disabled, onClick }) {
  const isSimple = variant === "simple";
  return (
    <Tooltip title={title} arrow placement="top" enterDelay={0} disableInteractive>
      <span style={{ display: "inline-flex" }}>
        <IconButton
          size="small"
          aria-label={ariaLabel}
          disabled={disabled}
          onClick={onClick}
          sx={{
            width: 30,
            height: 30,
            border: 1,
            borderRadius: "8px",
            ...(isSimple
              ? {
                  color: "success.main",
                  borderColor: "rgba(22, 163, 74, 0.4)",
                  bgcolor: "rgba(236, 253, 245, 0.75)",
                  "&:hover": { bgcolor: "#D1FAE5" },
                }
              : {
                  color: "text.primary",
                  borderColor: "divider",
                  bgcolor: "background.paper",
                  "&:hover": { bgcolor: "action.hover" },
                }),
          }}
        >
          {isSimple ? (
            <SummarizeOutlinedIcon sx={{ fontSize: 18 }} />
          ) : (
            <VisibilityOutlinedIcon sx={{ fontSize: 18 }} />
          )}
        </IconButton>
      </span>
    </Tooltip>
  );
}

export default function PromptAutoRecommendPanel({
  stage = "upload",
  files = [],
  pdfPasswords,
  loading = false,
  error = "",
  result = null,
  promptOptions = [],
  disabled = false,
  onAddFiles,
  onRemoveFile,
  onAnalyze,
  onSelectRecommendation,
  onSwitchToManual,
  onOpenPreview,
  filesDirty = false,
  selectedCustomerId = null,
  onSelectCustomer = null,
  onQuickSelectPrompt = null,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleFileInput = (fileList) => {
    if (disabled || loading) return;
    setDragging(false);
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;
    onAddFiles(incoming);
  };

  const hasResult = stage === "results" && Boolean(result);
  const recommendations = hasResult ? (result.recommendations || []) : [];
  const rawOptionalRecommendations = recommendations.filter(
    (rec) => (rec.reason_tags || []).includes("기존 보험 비교 옵션"),
  );
  const rawPrimaryRecommendations = recommendations.filter(
    (rec) => !(rec.reason_tags || []).includes("기존 보험 비교 옵션"),
  );
  const primaryRecommendations =
    rawPrimaryRecommendations.length > 0 ? rawPrimaryRecommendations : recommendations;
  const optionalRecommendations =
    rawPrimaryRecommendations.length > 0 ? rawOptionalRecommendations : [];
  const warnings = hasResult ? (result.warnings || []) : [];
  const customerMatches = hasResult ? (result.customer_matches || []) : [];
  const detectedCustomerNames = hasResult ? (result.detected_customer_names || []) : [];
  const hasAutoRecommendedCustomer = hasResult && Number.isInteger(result.recommended_customer_id);
  const costMeta = hasResult ? formatRecommendCost(result.usage) : "";
  const promptById = new Map(promptOptions.map((option) => [option.id, option]));
  const filelessPrompts = promptOptions.filter((option) => {
    const schema = option?.input_schema || [];
    const groups = new Set();
    const hasTextGroup = schema.some((f) => f.type === "text" && f.required_group);
    const hasFileGroup = schema.some((f) => f.type === "file" && f.required_group);
    if (hasTextGroup && hasFileGroup) {
      schema.forEach((f) => {
        if (f.required_group) groups.add(f.required_group);
      });
      return groups.size > 0;
    }
    return false;
  });
  const showEmptyFallback = hasResult && !recommendations.length;

  const isPrimaryGreen = !hasResult || filesDirty;
  const primaryLabel = loading
    ? "AI가 파일을 분석해 추천 중..."
    : hasResult && filesDirty
      ? "변경된 파일로 다시 분석"
      : hasResult
        ? "다시 분석하기"
        : "AI로 딱 맞는 보고서 추천받기";

  return (
    <Stack spacing={2}>
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 2, sm: 3 },
          borderRadius: "18px",
          borderWidth: hasResult && filesDirty ? 2 : 1,
          borderColor: hasResult && filesDirty ? "#F59E0B" : "divider",
          boxShadow: "0 1px 3px rgba(15, 23, 42, 0.05)",
          bgcolor: "#FFFFFF",
          transition: "border-color 140ms ease",
        }}
      >
        <Stack spacing={2}>
          <Box>
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.5 }}>
              <Chip
                label="STEP 1"
                size="small"
                sx={{ bgcolor: "#D1FAE5", color: "#00452B", fontWeight: 900, height: 22, fontSize: 11 }}
              />
              <Typography variant="h6" fontWeight={900} sx={{ fontSize: { xs: 17, sm: 19 } }}>
                분석할 파일만 먼저 올려주세요
              </Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary">
              제안서·보장분석표·보험증권·진료기록 등을 1개 이상 올리면 AI가 내용을 빠르게 살펴보고 딱 맞는 보고서와 입력 화면을 준비해 드립니다. (추천 분석 무료)
            </Typography>
          </Box>

          <Paper
            component="label"
            variant="outlined"
            role="button"
            tabIndex={disabled || loading ? -1 : 0}
            aria-label="자동 추천용 파일 선택 또는 드래그앤드롭"
            onDragEnter={(event) => {
              event.preventDefault();
              if (!disabled && !loading) setDragging(true);
            }}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = disabled || loading ? "none" : "copy";
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              handleFileInput(event.dataTransfer.files);
            }}
            onKeyDown={(event) => {
              if (!disabled && !loading && (event.key === "Enter" || event.key === " ")) {
                event.preventDefault();
                inputRef.current?.click();
              }
            }}
            sx={{
              minHeight: { xs: 132, sm: 156 },
              p: { xs: 2.5, sm: 3 },
              display: "grid",
              placeItems: "center",
              textAlign: "center",
              borderWidth: 2,
              borderStyle: "dashed",
              borderColor: dragging ? "primary.main" : files.length ? "success.main" : "#CBD5E1",
              borderRadius: "16px",
              bgcolor: dragging ? "rgba(3, 199, 90, 0.08)" : files.length ? "rgba(22, 163, 74, 0.05)" : "#F8FAFC",
              cursor: disabled || loading ? "not-allowed" : "pointer",
              opacity: disabled || loading ? 0.65 : 1,
              transition: "border-color 140ms ease, background-color 140ms ease",
              "&:hover": { borderColor: "#03C75A", bgcolor: "rgba(3, 199, 90, 0.06)" },
              "&:focus-visible": { outline: "3px solid", outlineColor: "primary.light", outlineOffset: 2 },
            }}
          >
            <input
              ref={inputRef}
              hidden
              type="file"
              accept={fileAccept({})}
              multiple
              disabled={disabled || loading}
              onChange={(event) => {
                handleFileInput(event.target.files);
                event.target.value = "";
              }}
            />
            <Stack spacing={0.75} alignItems="center">
              {files.length ? (
                <InsertDriveFileOutlinedIcon sx={{ fontSize: 34, color: "success.main" }} />
              ) : (
                <CloudUploadRoundedIcon sx={{ fontSize: 36, color: dragging ? "primary.main" : "#006E43" }} />
              )}
              <Typography variant="subtitle1" fontWeight={850} sx={{ fontSize: { xs: 15, sm: 16 } }}>
                {dragging
                  ? "여기에 파일을 놓으세요"
                  : files.length
                    ? `${files.length}개 파일이 준비되었어요 (추가 클릭 또는 드래그)`
                    : `${fileTypeLabel({})} 선택 또는 파일 드래그`}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                1~{MAX_AUTO_FILES}개 · 파일당 최대 100MB · 암호가 걸린 PDF는 아래에서 바로 입력할 수 있어요
              </Typography>
            </Stack>
          </Paper>

          {files.length > 0 && (
            <Stack spacing={0.85}>
              {files.map((file, index) => (
                <Stack key={`${file.name}-${file.lastModified}-${index}`} spacing={0.75}>
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    spacing={1}
                    sx={{ px: 1.5, py: 0.9, borderRadius: 2, bgcolor: "#F1F5F9" }}
                  >
                    <Typography variant="caption" noWrap sx={{ minWidth: 0, flex: 1, fontWeight: 650 }}>
                      <Chip
                        label={fileBadgeLabel(file)}
                        size="small"
                        sx={{ height: 18, fontSize: 10, fontWeight: 900, mr: 0.75 }}
                      />
                      {file.name} · {formatBytes(file.size)}
                    </Typography>
                    <Button
                      size="small"
                      color="error"
                      disabled={loading || disabled}
                      onClick={() => onRemoveFile(index)}
                      sx={{ minWidth: "auto", px: 1, fontWeight: 750 }}
                    >
                      삭제
                    </Button>
                  </Stack>
                  {pdfPasswords && (
                    <PdfPasswordInput
                      file={file}
                      state={pdfPasswords.stateFor(file)}
                      onChange={pdfPasswords.setPassword}
                      disabled={loading || disabled}
                    />
                  )}
                </Stack>
              ))}
            </Stack>
          )}

          {hasResult && filesDirty && (
            <Alert severity="warning" sx={{ py: 0.5, borderRadius: 2.5 }}>
              파일 구성이 변경되었어요. 다시 분석하면 변경된 조합에 맞는 보고서를 추천해 드려요.
            </Alert>
          )}

          {error && <Alert severity="error">{error}</Alert>}

          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems="stretch">
            <Button
              fullWidth
              variant={isPrimaryGreen ? "contained" : "outlined"}
              size="large"
              disabled={disabled || loading || !files.length}
              startIcon={
                loading
                  ? <CircularProgress size={18} color="inherit" />
                  : hasResult && !filesDirty
                    ? <RefreshRoundedIcon />
                    : <AutoAwesomeRoundedIcon />
              }
              onClick={onAnalyze}
              sx={{
                minHeight: 50,
                borderRadius: "14px",
                fontSize: 15.5,
                fontWeight: 900,
                ...(isPrimaryGreen && {
                  bgcolor: "#03C75A",
                  "&:hover": { bgcolor: "#02B14F" },
                }),
              }}
            >
              {primaryLabel}
            </Button>
            <Button
              variant="outlined"
              size="large"
              startIcon={<TuneRoundedIcon />}
              disabled={loading}
              onClick={onSwitchToManual}
              sx={{ minHeight: 50, borderRadius: "14px", fontWeight: 800, flexShrink: 0 }}
            >
              직접 선택
            </Button>
          </Stack>
          {onQuickSelectPrompt && filelessPrompts.length > 0 && (
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1}
              alignItems={{ xs: "flex-start", sm: "center" }}
              sx={{
                pt: 1.25,
                borderTop: "1px dashed",
                borderColor: "divider",
              }}
            >
              <Typography variant="caption" fontWeight={850} color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
                파일 없이 1분 만에 바로 만들기:
              </Typography>
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ width: { xs: "100%", sm: "auto" } }}>
                {filelessPrompts.map((option) => (
                  <Button
                    key={option.id}
                    size="small"
                    variant="outlined"
                    disabled={disabled || loading}
                    startIcon={<AutoAwesomeRoundedIcon sx={{ fontSize: 15 }} />}
                    onClick={() => onQuickSelectPrompt(option)}
                    sx={{
                      borderRadius: { xs: "12px", sm: "999px" },
                      width: { xs: "100%", sm: "auto" },
                      justifyContent: { xs: "flex-start", sm: "center" },
                      textAlign: "left",
                      whiteSpace: "normal",
                      lineHeight: 1.35,
                      py: 0.65,
                      fontSize: 12,
                      fontWeight: 850,
                      borderColor: "#6EE7B7",
                      color: "#047857",
                      bgcolor: "#ECFDF5",
                      "&:hover": { bgcolor: "#D1FAE5", borderColor: "#10B981" },
                    }}
                  >
                    {option.title.replace(/^\[개발자전용\]\s*/, "")} · 무료 퀵 진단
                  </Button>
                ))}
              </Stack>
            </Stack>
          )}
        </Stack>
      </Paper>

      {hasResult && (
        <>
          <Paper
            variant="outlined"
            sx={{
              p: { xs: 1.75, sm: 2.25 },
              borderRadius: "16px",
              bgcolor: "#F8FAFC",
              borderColor: "divider",
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                <AutoAwesomeRoundedIcon sx={{ color: "#006E43", fontSize: 20 }} />
                <Typography variant="subtitle1" fontWeight={900}>
                  {result.status === "matched"
                    ? primaryRecommendations.length === 1
                      ? "딱 맞는 보고서 1건을 찾았어요"
                      : `어울리는 보고서 ${primaryRecommendations.length}건을 추천해요`
                    : result.status === "ambiguous"
                      ? "확신도가 낮아 후보 보고서를 추려 보았어요"
                      : "자동으로 딱 맞는 보고서를 찾지 못했어요"}
                </Typography>
                {costMeta && (
                  <Chip
                    label={costMeta}
                    size="small"
                    variant="outlined"
                    sx={{ height: 22, fontSize: 11, fontWeight: 700 }}
                  />
                )}
                {filesDirty && (
                  <Chip
                    label="이전 파일 기준 결과"
                    size="small"
                    color="warning"
                    sx={{ height: 22, fontSize: 11, fontWeight: 850 }}
                  />
                )}
              </Stack>
              <Stack direction="row" gap={0.6} flexWrap="wrap" sx={{ mt: 1 }}>
                {(result.summary_tags || []).map((tag, index) => (
                  <Chip
                    key={`${tag}-${index}`}
                    label={tag}
                    size="small"
                    sx={{
                      bgcolor: "#ECFDF5",
                      color: "#006E43",
                      fontWeight: 800,
                      border: "1px solid #A7F3D0",
                    }}
                  />
                ))}
              </Stack>
            </Box>
          </Paper>

          {warnings.length > 0 && (
            <Stack spacing={1}>
              {warnings.map((warning, index) => (
                <Alert
                  key={`${warning.code}-${index}`}
                  severity={warning.severity === "error" ? "error" : warning.severity === "warning" ? "warning" : "info"}
                  action={
                    warning.action_route ? (
                      <Button
                        component={Link}
                        to={warning.action_route}
                        color="inherit"
                        size="small"
                        sx={{ fontWeight: 800, whiteSpace: "nowrap" }}
                      >
                        {warning.action_label || "이동"}
                      </Button>
                    ) : null
                  }
                >
                  {warning.message}
                </Alert>
              ))}
            </Stack>
          )}

          {(customerMatches.length > 0 || detectedCustomerNames.length > 0) && (
            <Paper
              variant="outlined"
              sx={{
                p: { xs: 1.5, sm: 1.75 },
                borderRadius: "16px",
                bgcolor: customerMatches.length > 0 ? "#F0FDF4" : "#F8FAFC",
                borderColor: customerMatches.length > 0 ? "rgba(3, 199, 90, 0.35)" : "divider",
              }}
            >
              <Stack spacing={1}>
                <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                  <PersonOutlineRoundedIcon
                    sx={{ fontSize: 18, color: customerMatches.length > 0 ? "#006E43" : "text.secondary" }}
                  />
                  <Typography variant="subtitle2" fontWeight={850} sx={{ color: customerMatches.length > 0 ? "#064E3B" : "text.primary" }}>
                    문서 속 내 고객 자동 매칭
                  </Typography>
                  {customerMatches.length > 1 && !hasAutoRecommendedCustomer && (
                    <Typography variant="caption" sx={{ color: "#92400E", fontWeight: 700 }}>
                      동명이인 또는 후보가 여러 명이에요. 연결할 고객을 선택해 주세요.
                    </Typography>
                  )}
                </Stack>
                {customerMatches.length > 0 ? (
                  <Stack direction="row" gap={0.85} flexWrap="wrap" useFlexGap>
                    {customerMatches.map((match) => {
                      const isSelected = selectedCustomerId === match.customer_id;
                      const displayLabel = match.alias ? `${match.name} (${match.alias})` : match.name;
                      const meta = [match.birth_display, match.phone].filter(Boolean).join(" · ");
                      const reasonText = (match.match_reasons || []).join(" · ");
                      return (
                        <Paper
                          key={match.customer_id}
                          component="button"
                          type="button"
                          variant="outlined"
                          aria-pressed={isSelected}
                          onClick={() => onSelectCustomer?.(isSelected ? null : match.customer_id, match)}
                          sx={{
                            px: 1.25,
                            py: 0.75,
                            borderRadius: "12px",
                            borderWidth: isSelected ? 2 : 1,
                            borderColor: isSelected ? "#03C75A" : "rgba(15, 23, 42, 0.14)",
                            bgcolor: isSelected ? "#DCFCE7" : "#FFFFFF",
                            color: isSelected ? "#064E3B" : "text.primary",
                            textAlign: "left",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 0.75,
                            font: "inherit",
                            transition: "border-color 140ms ease, background-color 140ms ease",
                            "&:hover": { borderColor: "#03C75A", bgcolor: isSelected ? "#DCFCE7" : "#ECFDF5" },
                          }}
                        >
                          {isSelected && (
                            <CheckCircleOutlineRoundedIcon sx={{ fontSize: 16, color: "#006E43", flexShrink: 0 }} />
                          )}
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="caption" sx={{ display: "block", fontWeight: 900, fontSize: 12.5, lineHeight: 1.3 }}>
                              {displayLabel}
                              {isSelected ? " · 연결 예정" : ""}
                            </Typography>
                            {(meta || reasonText) && (
                              <Typography variant="caption" color="text.secondary" sx={{ display: "block", fontSize: 11, lineHeight: 1.3 }}>
                                {[meta, reasonText].filter(Boolean).join(" · ")}
                              </Typography>
                            )}
                          </Box>
                        </Paper>
                      );
                    })}
                  </Stack>
                ) : (
                  <Typography variant="caption" color="text.secondary">
                    문서에서 감지된 고객명({detectedCustomerNames.join(", ")})과 일치하는 내 고객을 찾지 못했어요.
                  </Typography>
                )}
              </Stack>
            </Paper>
          )}

          {showEmptyFallback ? (
            <Paper
              variant="outlined"
              sx={{ p: 3, borderRadius: "16px", textAlign: "center", bgcolor: "#FFFFFF" }}
            >
              <Typography variant="subtitle1" fontWeight={850} sx={{ mb: 0.75 }}>
                수동 선택 모드에서 원하는 보고서를 직접 골라주세요
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                첨부하신 파일에 가장 잘 맞는 보고서를 확실하게 판별하지 못했습니다. 위 영역에서 파일을 보완하거나 수동으로 선택할 수 있습니다.
              </Typography>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1} justifyContent="center">
                <Button
                  variant="contained"
                  startIcon={<TuneRoundedIcon />}
                  onClick={onSwitchToManual}
                  sx={{ borderRadius: 2.5, fontWeight: 850 }}
                >
                  수동 선택 모드로 전환
                </Button>
              </Stack>
            </Paper>
          ) : (
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns:
                  primaryRecommendations.length === 1
                    ? "1fr"
                    : { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" },
                gap: 1.5,
                opacity: filesDirty ? 0.6 : 1,
                transition: "opacity 160ms ease",
              }}
            >
              {primaryRecommendations.map((rec, index) => {
                const tierMeta = formatRecommendationTier(rec.tier);
                const promptOption = promptById.get(rec.prompt_id) || null;
                const isPrimary = index === 0 && rec.tier === "strong";
                return (
                  <Paper
                    key={rec.prompt_id}
                    variant="outlined"
                    sx={{
                      p: { xs: 1.75, sm: 2.25 },
                      borderRadius: "18px",
                      borderWidth: isPrimary ? 2 : 1,
                      borderColor: isPrimary ? tierMeta.border : "divider",
                      bgcolor: isPrimary ? tierMeta.bg : "#FFFFFF",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      gap: 1.5,
                      transition: "border-color 140ms ease, box-shadow 140ms ease",
                      "&:hover": {
                        borderColor: tierMeta.border,
                        boxShadow: "0 4px 16px rgba(15, 23, 42, 0.08)",
                      },
                    }}
                  >
                    <Stack spacing={1.1}>
                      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                        <Stack spacing={0.6} sx={{ minWidth: 0, flex: 1 }}>
                          <Stack direction="row" gap={0.6} alignItems="center" flexWrap="wrap">
                            <Chip
                              label={tierMeta.label}
                              size="small"
                              color={tierMeta.color}
                              sx={{ height: 22, fontSize: 11, fontWeight: 900, borderRadius: "6px" }}
                            />
                            <Chip
                              label={`일치도 ${rec.match_percent}%`}
                              size="small"
                              variant="outlined"
                              sx={{ height: 22, fontSize: 11, fontWeight: 800, bgcolor: "#FFFFFF" }}
                            />
                            <Chip
                              icon={<KkomakIcon size={15} />}
                              label={`${Number(rec.point_cost || 0).toLocaleString()}꼬막`}
                              size="small"
                              color="warning"
                              variant="outlined"
                              sx={{ height: 22, fontSize: 11, fontWeight: 800, bgcolor: "#FFFFFF" }}
                            />
                          </Stack>
                          <Typography variant="subtitle1" fontWeight={900} sx={{ lineHeight: 1.35, overflowWrap: "anywhere" }}>
                            {rec.title}
                          </Typography>
                        </Stack>
                        {promptOption && (
                          <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
                            <AutoPreviewIconButton
                              variant="detailed"
                              title={promptOption.preview_image_available ? "결과 미리보기" : "미리보기 없음"}
                              ariaLabel={`${rec.title} 결과 미리보기`}
                              disabled={!promptOption.preview_image_available}
                              onClick={() => onOpenPreview?.(promptOption, "detailed")}
                            />
                            {promptOption.simple_template_available && (
                              <AutoPreviewIconButton
                                variant="simple"
                                title={(promptOption.simple_preview_image_available || promptOption.simple_preview_html_available)
                                  ? "간소화 미리보기"
                                  : "간소화 미리보기 없음"}
                                ariaLabel={`${rec.title} 간소화 미리보기`}
                                disabled={!promptOption.simple_preview_image_available && !promptOption.simple_preview_html_available}
                                onClick={() => onOpenPreview?.(promptOption, "simple")}
                              />
                            )}
                          </Stack>
                        )}
                      </Stack>

                      {rec.description && (
                        <Typography variant="body2" color="text.secondary" sx={{ fontSize: 13, lineHeight: 1.5, whiteSpace: "pre-line" }}>
                          {rec.description}
                        </Typography>
                      )}

                      <Stack direction="row" gap={0.6} flexWrap="wrap">
                        {(rec.reason_tags || []).map((tag, tagIdx) => (
                          <Chip
                            key={`${tag}-${tagIdx}`}
                            label={tag}
                            size="small"
                            variant="outlined"
                            sx={{ height: 22, fontSize: 11, fontWeight: 700, bgcolor: "#FFFFFF" }}
                          />
                        ))}
                      </Stack>

                      {rec.simple_recommendation_note && (
                        <Typography variant="caption" sx={{ color: "#15803D", fontWeight: 750 }}>
                          💡 {rec.simple_recommendation_note}
                        </Typography>
                      )}

                      {(rec.file_mappings || []).length > 0 && (
                        <Paper
                          variant="outlined"
                          sx={{ p: 1.1, borderRadius: 2, bgcolor: "#FFFFFF", borderColor: "divider" }}
                        >
                          <Typography variant="caption" fontWeight={850} color="text.secondary" display="block" sx={{ mb: 0.4 }}>
                            선택 시 자동 배치되는 파일
                          </Typography>
                          <Stack spacing={0.35}>
                            {rec.file_mappings.map((mapping) => (
                              <Typography key={mapping.field_key} variant="caption" sx={{ color: "text.primary", fontWeight: 650 }}>
                                <CheckCircleOutlineRoundedIcon sx={{ fontSize: 13, verticalAlign: "-2px", mr: 0.4, color: "success.main" }} />
                                <b>{mapping.field_label}</b>:{" "}
                                {mapping.file_indices
                                  .map((fileIdx) => files[fileIdx]?.name || `파일 #${fileIdx + 1}`)
                                  .join(", ")}
                              </Typography>
                            ))}
                          </Stack>
                        </Paper>
                      )}

                      {(rec.missing_requirements || []).length > 0 && (
                        <Paper
                          variant="outlined"
                          sx={{ p: 1.1, borderRadius: 2, bgcolor: "#FFFBEB", borderColor: "#FDE68A" }}
                        >
                          <Stack spacing={0.3}>
                            {rec.missing_requirements.map((req, reqIdx) => (
                              <Typography key={`${req}-${reqIdx}`} variant="caption" sx={{ color: "#92400E", fontWeight: 700 }}>
                                <WarningAmberRoundedIcon sx={{ fontSize: 13, verticalAlign: "-2px", mr: 0.4 }} />
                                {req}
                              </Typography>
                            ))}
                          </Stack>
                        </Paper>
                      )}
                    </Stack>

                    <Button
                      fullWidth
                      variant={isPrimary ? "contained" : "outlined"}
                      endIcon={<ArrowForwardRoundedIcon />}
                      disabled={disabled || loading || filesDirty || !promptOption}
                      onClick={() => onSelectRecommendation(rec)}
                      sx={{
                        minHeight: 42,
                        borderRadius: 2.5,
                        fontWeight: 900,
                        ...(isPrimary && {
                          bgcolor: "#03C75A",
                          "&:hover": { bgcolor: "#02B14F" },
                        }),
                      }}
                    >
                      이 보고서로 만들기
                    </Button>
                  </Paper>
                );
              })}
            </Box>
          )}

          {!showEmptyFallback && optionalRecommendations.length > 0 && (
            <Stack
              spacing={0.85}
              sx={{
                mt: 0.5,
                opacity: filesDirty ? 0.6 : 1,
                transition: "opacity 160ms ease",
              }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 750, px: 0.25 }}>
                혹시 기존 보험과 비교하시나요? (하위 보조 옵션)
              </Typography>
              {optionalRecommendations.map((rec) => {
                const tierMeta = formatRecommendationTier(rec.tier);
                const promptOption = promptById.get(rec.prompt_id) || null;
                return (
                  <Paper
                    key={rec.prompt_id}
                    variant="outlined"
                    sx={{
                      p: { xs: 1.4, sm: 1.75 },
                      borderRadius: "14px",
                      borderStyle: "dashed",
                      borderColor: "divider",
                      bgcolor: "#F8FAFC",
                      display: "flex",
                      flexDirection: { xs: "column", sm: "row" },
                      alignItems: { xs: "stretch", sm: "center" },
                      justifyContent: "space-between",
                      gap: 1.25,
                    }}
                  >
                    <Stack spacing={0.55} sx={{ minWidth: 0, flex: 1 }}>
                      <Stack direction="row" gap={0.55} alignItems="center" flexWrap="wrap">
                        <Chip
                          label={tierMeta.label}
                          size="small"
                          color={tierMeta.color}
                          variant="outlined"
                          sx={{ height: 20, fontSize: 10.5, fontWeight: 800, borderRadius: "6px", bgcolor: "#FFFFFF" }}
                        />
                        <Chip
                          label={`일치도 ${rec.match_percent}%`}
                          size="small"
                          variant="outlined"
                          sx={{ height: 20, fontSize: 10.5, fontWeight: 750, bgcolor: "#FFFFFF" }}
                        />
                        <Chip
                          icon={<KkomakIcon size={13} />}
                          label={`${Number(rec.point_cost || 0).toLocaleString()}꼬막`}
                          size="small"
                          color="warning"
                          variant="outlined"
                          sx={{ height: 20, fontSize: 10.5, fontWeight: 750, bgcolor: "#FFFFFF" }}
                        />
                      </Stack>
                      <Typography variant="body2" fontWeight={850} sx={{ lineHeight: 1.35, color: "text.primary" }}>
                        {rec.title}
                      </Typography>
                      {((rec.file_mappings || []).length > 0 || (rec.missing_requirements || []).length > 0) && (
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: 11.5, lineHeight: 1.45 }}>
                          {(rec.file_mappings || []).length > 0 && (
                            <>
                              자동 배치:{" "}
                              {rec.file_mappings
                                .map((m) => `${m.field_label}(${m.file_indices.map((i) => files[i]?.name || `파일 #${i + 1}`).join(", ")})`)
                                .join(" · ")}
                            </>
                          )}
                          {(rec.file_mappings || []).length > 0 && (rec.missing_requirements || []).length > 0 && " · "}
                          {(rec.missing_requirements || []).join(" · ")}
                        </Typography>
                      )}
                    </Stack>
                    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ flexShrink: 0, justifyContent: "flex-end" }}>
                      {promptOption && (
                        <AutoPreviewIconButton
                          variant="detailed"
                          title={promptOption.preview_image_available ? "결과 미리보기" : "미리보기 없음"}
                          ariaLabel={`${rec.title} 결과 미리보기`}
                          disabled={!promptOption.preview_image_available}
                          onClick={() => onOpenPreview?.(promptOption, "detailed")}
                        />
                      )}
                      <Button
                        size="small"
                        variant="outlined"
                        endIcon={<ArrowForwardRoundedIcon fontSize="small" />}
                        disabled={disabled || loading || filesDirty || !promptOption}
                        onClick={() => onSelectRecommendation(rec)}
                        sx={{
                          minHeight: 36,
                          borderRadius: 2,
                          fontWeight: 800,
                          whiteSpace: "nowrap",
                          bgcolor: "#FFFFFF",
                        }}
                      >
                        이 보고서로 만들기
                      </Button>
                    </Stack>
                  </Paper>
                );
              })}
            </Stack>
          )}

          {!showEmptyFallback && (
            <Stack direction="row" justifyContent="flex-end">
              <Button
                size="small"
                color="inherit"
                startIcon={<TuneRoundedIcon fontSize="small" />}
                onClick={onSwitchToManual}
                sx={{ color: "text.secondary", fontWeight: 700 }}
              >
                원하는 보고서가 없나요? 수동으로 직접 선택
              </Button>
            </Stack>
          )}
        </>
      )}
    </Stack>
  );
}
