import GavelOutlinedIcon from "@mui/icons-material/GavelOutlined";
import { Alert, Link as MuiLink, Stack, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

import { TAX_DISCLAIMER } from "@/services/tax-service";

export default function TaxDisclaimerBanner() {
  return (
    <Alert
      severity="info"
      icon={<GavelOutlinedIcon fontSize="small" />}
      sx={{
        mt: 3,
        borderRadius: 2.5,
        bgcolor: "#F8FAFC",
        border: "1px solid #CBD5E1",
        color: "#334155",
        "& .MuiAlert-icon": { color: "#475569" },
      }}
    >
      <Typography variant="body2" sx={{ fontWeight: 700, color: "#0F172A" }}>
        세무사법 준수 · 개인정보 보호 및 법적 안내
      </Typography>
      <Typography variant="caption" sx={{ display: "block", mt: 0.4, color: "#475569", lineHeight: 1.6 }}>
        {TAX_DISCLAIMER}
      </Typography>
      <Stack component="ul" spacing={0.25} sx={{ mt: 0.75, mb: 0.5, pl: 2.25, color: "#475569" }}>
        <Typography component="li" variant="caption" sx={{ lineHeight: 1.55 }}>
          <strong>세무사법 준수 및 비알선 원칙:</strong> 보조개는 대리 신고·세무조정을 확정하지 않으며, 특정 세무사·세무법인을 알선·중개하지 않습니다.
        </Typography>
        <Typography component="li" variant="caption" sx={{ lineHeight: 1.55 }}>
          <strong>개인정보·고유식별정보 보호:</strong> 주민등록번호 등 고유식별정보는 가림 처리 후 업로드해 주세요. PDF 해제 비밀번호는 파싱 직후 파기되며 저장되지 않습니다.
        </Typography>
        <Typography component="li" variant="caption" sx={{ lineHeight: 1.55 }}>
          <strong>법정 장부 5년 보관 의무:</strong> 국세기본법상 장부·증빙 5년 보관 의무는 사용자 본인에게 있으므로, 내보내기 엑셀·PDF를 PC에 별도 백업하시기 바랍니다.
        </Typography>
      </Stack>
      <Typography variant="caption" sx={{ display: "block", color: "#475569" }}>
        자세한 내용은{" "}
        <MuiLink component={RouterLink} to="/terms" underline="hover" sx={{ fontWeight: 700 }}>
          서비스이용약관(제8조)
        </MuiLink>{" "}
        및{" "}
        <MuiLink component={RouterLink} to="/privacy" underline="hover" sx={{ fontWeight: 700 }}>
          개인정보처리방침
        </MuiLink>
        에서 확인하실 수 있습니다.
      </Typography>
    </Alert>
  );
}
