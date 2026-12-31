/* eslint-disable react/prop-types */
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import CloudDownloadRoundedIcon from "@mui/icons-material/CloudDownloadRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";

export default function MissingFilesWarningDialog({
  open,
  evaluation,
  promptTitle = "",
  pointCost = 0,
  attachedNames = [],
  canQuickCollectCoverage = false,
  canQuickCollectClaimHistory = false,
  onClose = () => {},
  onConfirmProceed = () => {},
  onQuickCollect = () => {},
}) {
  if (!evaluation) return null;
  const missingRequired = evaluation.missingRequired || [];
  const wrongFileWarnings = evaluation.wrongFileWarnings || [];
  const missingRecommended = evaluation.missingRecommended || [];
  const hasCritical = missingRequired.length > 0 || wrongFileWarnings.length > 0;

  return (
    <Dialog open={Boolean(open)} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1, fontWeight: 900, pb: 1 }}>
        <WarningAmberRoundedIcon color={hasCritical ? "error" : "warning"} />
        {hasCritical ? "필요한 파일이 누락된 상태입니다" : "권장 자료가 첨부되지 않았습니다"}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={1.75} sx={{ mt: 0.5 }}>
          <Alert severity={hasCritical ? "error" : "warning"} sx={{ borderRadius: 2, fontWeight: 650 }}>
            필요한 파일이 빠진 상태에서 그대로 진행하면 분석이 누락되거나 부정확해 제대로 된 보고서가 만들어지지 않을 수 있습니다.
            {pointCost > 0 && ` (생성 시작 시 ${pointCost.toLocaleString()}꼬막이 차감됩니다.)`}
          </Alert>

          {promptTitle && (
            <Typography variant="caption" color="text.secondary" fontWeight={700}>
              선택 보고서: {promptTitle}
            </Typography>
          )}

          <Stack spacing={1}>
            {[...missingRequired, ...wrongFileWarnings, ...missingRecommended].map((item) => {
              const isRequired = Boolean(item.required);
              return (
                <Paper
                  key={item.key}
                  variant="outlined"
                  sx={{
                    p: 1.25,
                    borderRadius: 2,
                    borderColor: isRequired ? "#FCA5A5" : "#FCD34D",
                    bgcolor: isRequired ? "#FEF2F2" : "#FFFBEB",
                  }}
                >
                  <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.4 }}>
                    <Chip
                      size="small"
                      label={isRequired ? "필수 누락" : "권장/주의"}
                      color={isRequired ? "error" : "warning"}
                      sx={{ height: 20, fontSize: 10.5, fontWeight: 850 }}
                    />
                    <Typography variant="body2" fontWeight={850} sx={{ color: "#1E293B" }}>
                      {item.label}
                    </Typography>
                  </Stack>
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.45 }}>
                    {item.reason}
                  </Typography>
                </Paper>
              );
            })}
          </Stack>

          <Box>
            <Typography variant="caption" fontWeight={800} color="text.secondary" display="block" sx={{ mb: 0.5 }}>
              현재 첨부된 자료 ({attachedNames.length}건)
            </Typography>
            {attachedNames.length ? (
              <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                {attachedNames.map((name, idx) => (
                  <Chip key={`${name}-${idx}`} size="small" label={name} variant="outlined" sx={{ maxWidth: "100%" }} />
                ))}
              </Stack>
            ) : (
              <Typography variant="caption" color="text.disabled">
                첨부된 파일이 없습니다.
              </Typography>
            )}
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, pt: 1, flexWrap: "wrap", gap: 0.75, justifyContent: "space-between" }}>
        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
          {canQuickCollectCoverage && (
            <Button
              size="small"
              variant="outlined"
              startIcon={<CloudDownloadRoundedIcon />}
              onClick={() => onQuickCollect("coverage")}
            >
              KB 보장분석 자동 수집
            </Button>
          )}
          {canQuickCollectClaimHistory && (
            <Button
              size="small"
              variant="outlined"
              color="info"
              startIcon={<CloudDownloadRoundedIcon />}
              onClick={() => onQuickCollect("claim_history")}
            >
              KB 업계보상력 자동 수집
            </Button>
          )}
        </Stack>
        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
          <Button
            variant="outlined"
            color={hasCritical ? "error" : "warning"}
            onClick={onConfirmProceed}
          >
            경고 확인 · 그대로 생성 진행
          </Button>
          <Button variant="contained" onClick={onClose}>
            돌아가서 파일 추가하기
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}
