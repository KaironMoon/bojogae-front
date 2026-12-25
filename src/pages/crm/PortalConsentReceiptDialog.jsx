/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import PrintRoundedIcon from "@mui/icons-material/PrintRounded";
import VerifiedUserRoundedIcon from "@mui/icons-material/VerifiedUserRounded";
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
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { crmPortalGetCustomerConsent, portalError } from "@/services/customer-portal-service";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDateTime(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return String(iso);
  }
}

function openPrintableReceipt(data) {
  const popup = window.open("", "_blank", "noopener,noreferrer,width=820,height=920");
  if (!popup) return false;
  const clauses = Array.isArray(data.clauses) ? data.clauses : [];
  const sig = String(data.signature_data_url || "");
  const safeSigHtml = sig.startsWith("data:image/png;base64,")
    ? `<img src="${escapeHtml(sig)}" alt="자필 전자서명" style="max-height:110px;max-width:320px;object-fit:contain;" />`
    : `<span style="color:#64748b;font-size:12px;">서명 이미지 없음</span>`;
  const clauseRows = clauses
    .map((c) => {
      const agreed = Boolean(data[c.key]);
      const detailsHtml = (c.details || [])
        .map((line) => `<li>${escapeHtml(line)}</li>`)
        .join("");
      return `
        <div class="clause">
          <div class="clause-head">
            <span class="tag ${agreed ? "ok" : "no"}">${agreed ? "동의" : "미동의"}</span>
            <strong>${escapeHtml(c.title)}</strong>
          </div>
          <p>${escapeHtml(c.summary)}</p>
          ${detailsHtml ? `<ul>${detailsHtml}</ul>` : ""}
        </div>`;
    })
    .join("");

  const html = `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <title>BOJOGAE 전자동의 증빙서 - ${escapeHtml(data.customer_name || data.signer_name)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: "Pretendard Variable", "Noto Sans KR", system-ui, sans-serif; color: #0f172a; padding: 28px; margin: 0; line-height: 1.5; }
    h1 { margin: 0 0 6px; font-size: 20px; }
    .sub { color: #475569; font-size: 13px; margin-bottom: 18px; }
    .meta { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 13px; }
    .meta th, .meta td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; vertical-align: top; }
    .meta th { width: 145px; background: #f8fafc; font-weight: 700; }
    .clause { border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; margin-bottom: 10px; page-break-inside: avoid; }
    .clause-head { display: flex; gap: 8px; align-items: center; margin-bottom: 4px; font-size: 13px; }
    .tag { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 11px; font-weight: 800; }
    .tag.ok { background: #dcfce7; color: #166534; }
    .tag.no { background: #f1f5f9; color: #475569; }
    .clause p { margin: 4px 0; font-size: 12px; color: #334155; }
    .clause ul { margin: 4px 0 0; padding-left: 18px; font-size: 11.5px; color: #475569; }
    .sig-box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; margin-top: 14px; text-align: center; page-break-inside: avoid; }
    .hash { font-family: monospace; font-size: 11px; word-break: break-all; color: #334155; }
    .toolbar { text-align: right; margin-bottom: 14px; }
    @media print { .toolbar { display: none; } body { padding: 12px; } }
  </style>
</head>
<body>
  <div class="toolbar"><button onclick="window.print()" style="padding:8px 14px;font-weight:700;cursor:pointer;">인쇄 / PDF 저장</button></div>
  <h1>고객 포털 통합 전자동의 증빙서</h1>
  <div class="sub">보험 관련 업무 전용 개인·민감정보 수집·이용·처리위탁·설계의뢰 전자동의 기록</div>
  <table class="meta">
    <tr><th>상태</th><td>${escapeHtml(data.status === "ACTIVE" ? "통합 전자동의 완료 (유효)" : data.status === "REVOKED" ? "동의 철회됨" : data.status)}</td></tr>
    <tr><th>고객명 / 동의자명</th><td>${escapeHtml(data.customer_name)} / ${escapeHtml(data.signer_name)}</td></tr>
    <tr><th>담당 설계사</th><td>${escapeHtml(data.agent?.display_name || "")} ${escapeHtml(data.agent?.affiliation ? `(${data.agent.affiliation})` : "")}</td></tr>
    <tr><th>동의 버전</th><td>${escapeHtml(data.version)}</td></tr>
    <tr><th>동의 일시</th><td>${escapeHtml(formatDateTime(data.consented_at))}</td></tr>
    ${data.revoked_at ? `<tr><th>철회 일시 / 사유</th><td>${escapeHtml(formatDateTime(data.revoked_at))} / ${escapeHtml(data.revoke_reason || "—")}</td></tr>` : ""}
    <tr><th>접속 IP / 환경</th><td>${escapeHtml(data.ip_address || "—")}<br/><span style="font-size:11px;color:#64748b;">${escapeHtml(data.user_agent || "")}</span></td></tr>
    <tr><th>CRM 연동 상태</th><td>${escapeHtml(data.crm_sensitive_consent_status || "NONE")} ${escapeHtml(data.crm_sensitive_consent_note ? `· ${data.crm_sensitive_consent_note}` : "")}</td></tr>
    <tr><th>무결성 해시 (SHA-256)</th><td class="hash">${escapeHtml(data.consent_hash || "—")}</td></tr>
  </table>
  ${clauseRows}
  <div class="sig-box">
    <div style="font-size:12px;font-weight:700;margin-bottom:6px;">보관된 자필 전자서명</div>
    ${safeSigHtml}
  </div>
</body>
</html>`;
  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  return true;
}

const STATUS_META = {
  ACTIVE: { label: "통합 전자동의 완료", color: "success" },
  REVOKED: { label: "동의 철회됨", color: "error" },
  SUPERSEDED: { label: "이전 버전 대체됨", color: "default" },
  NONE: { label: "포털 전자동의 미완료", color: "warning" },
};

export default function PortalConsentReceiptDialog({
  open,
  customerId,
  customerName = "",
  onClose,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !customerId) return undefined;
    let active = true;
    setLoading(true);
    setError("");
    setData(null);
    crmPortalGetCustomerConsent(customerId)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(portalError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, customerId]);

  const meta = STATUS_META[data?.status || "NONE"] || STATUS_META.NONE;
  const hasPortalRecord = Boolean(data?.consent_id);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth={false}
      scroll="paper"
      PaperProps={{
        sx: {
          m: { xs: 1, sm: 2.5 },
          width: { xs: "calc(100% - 16px)", sm: "calc(100% - 48px)" },
          maxWidth: 780,
          maxHeight: { xs: "calc(100dvh - 16px)", sm: "calc(100dvh - 48px)" },
          borderRadius: 3,
        },
      }}
    >
      <DialogTitle sx={{ px: { xs: 1.75, sm: 2.5 }, py: 1.5 }}>
        <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap>
          <Stack direction="row" spacing={1} alignItems="center">
            <VerifiedUserRoundedIcon color="primary" />
            <Typography variant="subtitle1" fontWeight={900}>
              {customerName || data?.customer_name || "고객"}님 전자동의 증빙
            </Typography>
          </Stack>
          {data && <Chip size="small" color={meta.color} label={meta.label} sx={{ fontWeight: 800 }} />}
        </Stack>
      </DialogTitle>

      <DialogContent dividers sx={{ px: { xs: 1.5, sm: 2.5 }, py: { xs: 1.5, sm: 2 } }}>
        {loading && (
          <Box sx={{ py: 6, display: "grid", placeItems: "center" }}>
            <CircularProgress size={28} />
          </Box>
        )}
        {error && <Alert severity="error">{error}</Alert>}
        {!loading && !error && data && !hasPortalRecord && (
          <Alert severity="info">
            <Typography variant="body2" fontWeight={800}>
              고객 포털을 통한 자필 전자동의 기록이 아직 없습니다.
            </Typography>
            <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>
              현재 CRM 동의 상태: <strong>{data.crm_sensitive_consent_status || "NONE"}</strong>
              {data.crm_sensitive_consent_note ? ` (${data.crm_sensitive_consent_note})` : ""}
            </Typography>
            <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>
              고객 포털 초대창의 &lsquo;전자동의 요청&rsquo; 문구를 보내시면 자필 서명과 약관 스냅샷이 이곳에 자동 보관됩니다.
            </Typography>
          </Alert>
        )}
        {!loading && !error && data && hasPortalRecord && (
          <Stack spacing={2}>
            <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 2.5, bgcolor: "#f8fafc" }}>
              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap mb={1}>
                <Chip
                  size="small"
                  color={data.crm_sensitive_consent_status === "ELECTRONIC" ? "success" : "default"}
                  label={`CRM 연동: ${data.crm_sensitive_consent_status || "NONE"}`}
                />
                <Chip size="small" variant="outlined" label={`버전 ${data.version}`} />
                <Chip size="small" variant="outlined" label={`동의자: ${data.signer_name}`} />
              </Stack>
              <Typography variant="body2">
                <strong>동의 일시:</strong> {formatDateTime(data.consented_at)}
              </Typography>
              {data.revoked_at && (
                <Typography variant="body2" color="error.main">
                  <strong>철회 일시:</strong> {formatDateTime(data.revoked_at)}
                  {data.revoke_reason ? ` (${data.revoke_reason})` : ""}
                </Typography>
              )}
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                접속 IP: {data.ip_address || "—"} · 환경: {data.user_agent || "—"}
              </Typography>
              <Typography
                variant="caption"
                color="text.secondary"
                display="block"
                sx={{ mt: 0.5, fontFamily: "monospace", wordBreak: "break-all" }}
              >
                SHA-256 해시: {data.consent_hash || "—"}
              </Typography>
            </Paper>

            <Stack spacing={1}>
              {(data.clauses || []).map((c) => {
                const agreed = Boolean(data[c.key]);
                return (
                  <Paper key={c.key} variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                    <Stack direction="row" spacing={0.75} alignItems="center" mb={0.5}>
                      <Chip
                        size="small"
                        color={agreed ? "success" : "default"}
                        label={agreed ? "동의" : "미동의"}
                        sx={{ height: 20, fontWeight: 800 }}
                      />
                      <Typography variant="body2" fontWeight={800}>
                        {c.title}
                      </Typography>
                    </Stack>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {c.summary}
                    </Typography>
                    {(c.details || []).length > 0 && (
                      <Box sx={{ mt: 0.75, pl: 1.25, borderLeft: "2px solid #cbd5e1" }}>
                        {c.details.map((line, idx) => (
                          <Typography key={idx} variant="caption" color="text.secondary" display="block">
                            • {line}
                          </Typography>
                        ))}
                      </Box>
                    )}
                  </Paper>
                );
              })}
            </Stack>

            {data.signature_data_url && (
              <Box>
                <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.75 }}>
                  보관된 자필 전자서명
                </Typography>
                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: "#fff", textAlign: "center" }}>
                  <img
                    src={data.signature_data_url}
                    alt="고객 자필 전자서명"
                    style={{ maxHeight: 170, maxWidth: "100%", objectFit: "contain" }}
                  />
                </Paper>
              </Box>
            )}

            {(data.history || []).length > 1 && (
              <>
                <Divider />
                <Box>
                  <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.75 }}>
                    전자동의 변경 이력 ({data.history.length}건)
                  </Typography>
                  <Stack spacing={0.5}>
                    {data.history.map((h) => (
                      <Typography key={h.id} variant="caption" color="text.secondary">
                        • {formatDateTime(h.consented_at)} · {h.status} · {h.signer_name} ({h.consent_version})
                      </Typography>
                    ))}
                  </Stack>
                </Box>
              </>
            )}
          </Stack>
        )}
      </DialogContent>

      <DialogActions>
        {hasPortalRecord && (
          <Button
            startIcon={<PrintRoundedIcon />}
            variant="outlined"
            onClick={() => openPrintableReceipt(data)}
          >
            증빙서 인쇄 · PDF 저장
          </Button>
        )}
        <Button onClick={onClose} variant="contained">
          닫기
        </Button>
      </DialogActions>
    </Dialog>
  );
}
