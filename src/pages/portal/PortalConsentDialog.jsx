/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from "react";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ExpandLessRoundedIcon from "@mui/icons-material/ExpandLessRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import VerifiedUserRoundedIcon from "@mui/icons-material/VerifiedUserRounded";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import SignaturePad from "@/pages/claims/SignaturePad";
import {
  customerPortalGetConsent,
  customerPortalRevokeConsent,
  customerPortalSubmitConsent,
  portalError,
} from "@/services/customer-portal-service";
import { validateConsentSubmission } from "./portal-consent-utils";

const FALLBACK_CLAUSES = [
  {
    key: "agreed_personal_insurance_only",
    required: true,
    title: "[필수] 개인정보 수집·저장 및 보험 관련 업무 목적 한정 이용 동의",
    summary:
      "보조개(BOJOGAE)에 저장되는 고객 정보는 보험 상담, 보장분석, 비교·가입설계 지원, 보유 계약 관리, 보험금 청구 지원 등 보험 관련 업무 목적에만 활용됩니다.",
    details: [],
  },
  {
    key: "agreed_sensitive_health",
    required: true,
    title: "[필수] 민감정보(건강·병력·청구서류) 별도 수집·이용 동의 (개인정보보호법 제23조)",
    summary: "병력·복약·청구 서류를 보험 설계·청구 업무 목적에 한해 암호화 저장·이용합니다.",
    details: [],
  },
  {
    key: "agreed_entrustment_ai",
    required: true,
    title: "[필수] 개인정보 처리위탁 및 AI 보조 분석 고지·동의",
    summary: "보조개 CRM 보관 위탁 및 AI 화질 검수·보장분석 보조(학습 미사용, 주민번호 자동 마스킹)에 동의합니다.",
    details: [],
  },
  {
    key: "agreed_design_request",
    required: true,
    title: "[필수] 보험 가입설계 의뢰 및 비교안내 사전 동의",
    summary: "상품 비교설계·사전심사 준비·맞춤 제안서 작성에 대한 사전 동의입니다. 실제 보험사 조회·청약 시 별도 공식 동의가 진행됩니다.",
    details: [],
  },
  {
    key: "agreed_care_alerts",
    required: false,
    title: "[선택] 상령일·면책종료·제안서·청구 안내 수신 동의",
    summary: "상령일, 면책 종료, 새 제안서, 청구 진행 안내 알림을 받아보실 수 있습니다.",
    details: [],
  },
];

const INITIAL_AGREE = {
  agreed_personal_insurance_only: false,
  agreed_sensitive_health: false,
  agreed_entrustment_ai: false,
  agreed_design_request: false,
  agreed_care_alerts: false,
};

function formatDateTime(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(iso);
  }
}

export default function PortalConsentDialog({
  open,
  mode = "default",
  token,
  customerName = "",
  agentName = "",
  themeColor = "#1565c0",
  initialConsent = null,
  onClose,
  onUpdated,
}) {
  const [detail, setDetail] = useState(initialConsent);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [confirmRevokeAll, setConfirmRevokeAll] = useState(false);
  const [revokeReason, setRevokeReason] = useState("");
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [agrees, setAgrees] = useState(INITIAL_AGREE);
  const [signerName, setSignerName] = useState(customerName || "");
  const [signature, setSignature] = useState("");
  const [expandedKeys, setExpandedKeys] = useState({});

  const initialConsentRef = useRef(initialConsent);
  const customerNameRef = useRef(customerName);
  const userEditedNameRef = useRef(false);
  const userEditedAgreesRef = useRef(false);

  initialConsentRef.current = initialConsent;
  customerNameRef.current = customerName;

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    const init = initialConsentRef.current;
    const initName = customerNameRef.current || "";
    userEditedNameRef.current = false;
    userEditedAgreesRef.current = false;

    setError("");
    setSuccessMsg("");
    setConfirmRevokeAll(false);
    setRevokeReason("");
    setDetail(init);
    setSignerName(init?.signer_name || initName);
    setSignature("");
    setAgrees({
      agreed_personal_insurance_only: Boolean(init?.agreed_personal_insurance_only),
      agreed_sensitive_health: Boolean(init?.agreed_sensitive_health),
      agreed_entrustment_ai: Boolean(init?.agreed_entrustment_ai),
      agreed_design_request: Boolean(init?.agreed_design_request),
      agreed_care_alerts: Boolean(init?.agreed_care_alerts),
    });

    if (token) {
      setLoading(true);
      customerPortalGetConsent(token)
        .then((res) => {
          if (!active) return;
          setDetail(res);
          setSignerName((prev) =>
            userEditedNameRef.current ? prev : res?.signer_name || customerNameRef.current || prev || "",
          );
          if (!userEditedAgreesRef.current && res?.is_completed) {
            setAgrees({
              agreed_personal_insurance_only: Boolean(res.agreed_personal_insurance_only),
              agreed_sensitive_health: Boolean(res.agreed_sensitive_health),
              agreed_entrustment_ai: Boolean(res.agreed_entrustment_ai),
              agreed_design_request: Boolean(res.agreed_design_request),
              agreed_care_alerts: Boolean(res.agreed_care_alerts),
            });
          }
        })
        .catch(() => {
          /* fall back to initialConsent */
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }
    return () => {
      active = false;
    };
  }, [open, token]);

  const clauses = useMemo(
    () => (Array.isArray(detail?.clauses) && detail.clauses.length > 0 ? detail.clauses : FALLBACK_CLAUSES),
    [detail?.clauses],
  );
  const requiredClauses = useMemo(() => clauses.filter((c) => c.required), [clauses]);
  const allRequiredChecked = requiredClauses.every((c) => Boolean(agrees[c.key]));
  const allChecked = clauses.every((c) => Boolean(agrees[c.key]));

  const toggleExpand = (key) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleToggleAllRequired = (checked) => {
    userEditedAgreesRef.current = true;
    setError("");
    setAgrees((prev) => {
      const next = { ...prev };
      requiredClauses.forEach((c) => {
        next[c.key] = checked;
      });
      return next;
    });
  };

  const handleToggleAll = (checked) => {
    userEditedAgreesRef.current = true;
    setError("");
    setAgrees((prev) => {
      const next = { ...prev };
      clauses.forEach((c) => {
        next[c.key] = checked;
      });
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (submitting) return;
    setError("");
    setSuccessMsg("");
    const validation = validateConsentSubmission({
      allRequiredChecked,
      signerName,
      signature,
    });
    if (!validation.ok) {
      setError(validation.message);
      return;
    }
    if (!token) {
      setError("미리보기 모드에서는 실제 전자동의가 저장되지 않습니다. 실제 고객 링크에서 제출해 주세요.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await customerPortalSubmitConsent(token, {
        signer_name: signerName.trim(),
        ...agrees,
        signature_data_url: signature,
      });
      setDetail(res);
      setSignature("");
      setSuccessMsg("보험 관련 업무 전용 통합 전자동의가 안전하게 저장되었습니다.");
      onUpdated?.(res);
    } catch (err) {
      setError(portalError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (scope) => {
    setError("");
    setSuccessMsg("");
    setRevoking(true);
    try {
      const res = await customerPortalRevokeConsent(token, scope, revokeReason.trim());
      setDetail(res);
      setConfirmRevokeAll(false);
      setRevokeReason("");
      if (scope === "CARE_ALERTS") {
        setSuccessMsg("선택 안내 수신 동의를 철회했습니다.");
      } else {
        setSuccessMsg("전자동의가 철회되었습니다. 언제든 다시 동의하실 수 있습니다.");
        setAgrees(INITIAL_AGREE);
      }
      onUpdated?.(res);
    } catch (err) {
      setError(portalError(err));
    } finally {
      setRevoking(false);
    }
  };

  const isCompleted = Boolean(detail?.is_completed);
  const isRevokeMode = mode === "revoke";

  const dialogTitle = isRevokeMode
    ? "전자동의 변경 · 철회"
    : isCompleted
      ? "전자동의 완료 증빙"
      : "보험업무 전용 통합 전자동의";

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
          width: { xs: "calc(100% - 16px)", sm: "calc(100% - 40px)" },
          maxWidth: 680,
          maxHeight: { xs: "calc(100dvh - 16px)", sm: "calc(100dvh - 40px)" },
          borderRadius: 3,
        },
      }}
    >
      <DialogTitle sx={{ px: { xs: 1.75, sm: 2.5 }, py: 1.5, pr: 5.5 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          {!isRevokeMode && isCompleted ? (
            <CheckCircleRoundedIcon color="success" />
          ) : (
            <VerifiedUserRoundedIcon sx={{ color: isRevokeMode ? "warning.main" : themeColor }} />
          )}
          <Typography variant="subtitle1" fontWeight={900}>
            {dialogTitle}
          </Typography>
        </Stack>
        <IconButton
          aria-label="닫기"
          onClick={onClose}
          size="small"
          sx={{ position: "absolute", right: 12, top: 12 }}
        >
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ px: { xs: 1.5, sm: 2.5 }, py: { xs: 1.5, sm: 2 } }}>
        {loading && !detail ? (
          <Box sx={{ py: 5, display: "grid", placeItems: "center" }}>
            <CircularProgress size={26} />
          </Box>
        ) : isRevokeMode ? (
          <Stack spacing={1.5}>
            {successMsg && <Alert severity="success">{successMsg}</Alert>}
            {error && <Alert severity="error">{error}</Alert>}

            {!isCompleted ? (
              <Alert severity="info">
                현재 유효한 통합 전자동의가 없습니다. 철회가 완료되었거나 아직 동의하지 않으셨습니다.
              </Alert>
            ) : (
              <>
                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5, bgcolor: "#f8fafc" }}>
                  <Typography variant="body2" fontWeight={800}>
                    현재 동의 상태: {detail.signer_name}님 완료
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.25 }}>
                    동의 일시: {formatDateTime(detail.consented_at)} · 버전 {detail.version}
                  </Typography>
                </Paper>

                {detail.agreed_care_alerts && (
                  <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
                    <Typography variant="body2" fontWeight={800}>
                      선택 항목만 철회
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.35, mb: 1.25 }}>
                      상령일·면책종료·제안서·청구 안내 수신(선택) 동의만 철회합니다. 보험 상담·계약관리·청구 동의는 그대로 유지됩니다.
                    </Typography>
                    <Button
                      size="small"
                      variant="outlined"
                      color="warning"
                      disabled={revoking}
                      onClick={() => handleRevoke("CARE_ALERTS")}
                    >
                      {revoking ? "처리 중..." : "안내 수신(선택) 철회"}
                    </Button>
                  </Paper>
                )}

                <Divider />

                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5, bgcolor: "#fef2f2", borderColor: "#fecaca" }}>
                  <Typography variant="body2" fontWeight={800} color="error.main">
                    전체 전자동의 철회
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.35, mb: 1.25 }}>
                    전체 동의를 철회하면 설계사 CRM의 동의 상태가 &lsquo;미동의&rsquo;로 변경되며, 맞춤형 상담·보장분석·서류 접수 지원이 제한될 수 있습니다.
                  </Typography>
                  {!confirmRevokeAll ? (
                    <Button
                      size="small"
                      color="error"
                      variant="outlined"
                      disabled={revoking}
                      onClick={() => setConfirmRevokeAll(true)}
                    >
                      전체 전자동의 철회
                    </Button>
                  ) : (
                    <Stack spacing={1}>
                      <TextField
                        size="small"
                        fullWidth
                        placeholder="철회 사유 (선택)"
                        value={revokeReason}
                        onChange={(e) => setRevokeReason(e.target.value)}
                        sx={{ bgcolor: "#fff" }}
                      />
                      <Stack direction="row" spacing={1}>
                        <Button
                          size="small"
                          variant="contained"
                          color="error"
                          disabled={revoking}
                          onClick={() => handleRevoke("ALL")}
                        >
                          {revoking ? "처리 중..." : "철회 확정"}
                        </Button>
                        <Button size="small" variant="outlined" onClick={() => setConfirmRevokeAll(false)}>
                          취소
                        </Button>
                      </Stack>
                    </Stack>
                  )}
                </Paper>
              </>
            )}
          </Stack>
        ) : isCompleted ? (
          <Stack spacing={1.5}>
            {successMsg && <Alert severity="success">{successMsg}</Alert>}
            {error && <Alert severity="error">{error}</Alert>}

            <Paper
              variant="outlined"
              sx={{ p: 1.75, borderRadius: 2.5, bgcolor: "#f0fdf4", borderColor: "#86efac" }}
            >
              <Stack direction="row" spacing={0.75} alignItems="center" mb={0.5} flexWrap="wrap" useFlexGap>
                <Chip size="small" color="success" label="전자동의 완료" sx={{ fontWeight: 800 }} />
                <Chip size="small" variant="outlined" label={`버전 ${detail.version}`} />
              </Stack>
              <Typography variant="body2" fontWeight={800}>
                {detail.signer_name}님께서 보험 관련 업무 전용 정보 활용에 전자서명으로 동의하셨습니다.
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                동의 일시: {formatDateTime(detail.consented_at)}
              </Typography>
              {detail.consent_hash && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  display="block"
                  sx={{ wordBreak: "break-all", fontFamily: "monospace", fontSize: 10.5, mt: 0.25 }}
                >
                  증빙 해시: {detail.consent_hash.slice(0, 32)}…
                </Typography>
              )}
            </Paper>

            <Stack spacing={0.75}>
              {clauses.map((c) => {
                const agreed = Boolean(detail[c.key]);
                const expanded = Boolean(expandedKeys[c.key]);
                return (
                  <Paper key={c.key} variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                        <Chip
                          size="small"
                          color={agreed ? "success" : "default"}
                          label={agreed ? "동의" : "미동의"}
                          sx={{ height: 20, fontWeight: 800, flexShrink: 0 }}
                        />
                        <Typography variant="caption" fontWeight={800} sx={{ lineHeight: 1.35 }}>
                          {c.title}
                        </Typography>
                      </Stack>
                      <IconButton size="small" onClick={() => toggleExpand(c.key)} aria-label="상세 보기">
                        {expanded ? <ExpandLessRoundedIcon fontSize="small" /> : <ExpandMoreRoundedIcon fontSize="small" />}
                      </IconButton>
                    </Stack>
                    <Collapse in={expanded}>
                      <Box sx={{ mt: 1, pt: 1, borderTop: "1px dashed #e2e8f0" }}>
                        <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.5 }}>
                          {c.summary}
                        </Typography>
                        {(c.details || []).map((line, i) => (
                          <Typography key={i} variant="caption" color="text.secondary" display="block">
                            • {line}
                          </Typography>
                        ))}
                      </Box>
                    </Collapse>
                  </Paper>
                );
              })}
            </Stack>

            {detail.signature_data_url && (
              <Box>
                <Typography variant="caption" fontWeight={800} color="text.secondary" display="block" sx={{ mb: 0.5 }}>
                  보관된 자필 전자서명
                </Typography>
                <Paper
                  variant="outlined"
                  sx={{ p: 1, borderRadius: 2, bgcolor: "#fff", display: "grid", placeItems: "center" }}
                >
                  <img
                    src={detail.signature_data_url}
                    alt="고객 자필 전자서명"
                    style={{ maxHeight: 170, maxWidth: "100%", objectFit: "contain" }}
                  />
                </Paper>
              </Box>
            )}

            <Typography variant="caption" color="text.secondary" sx={{ textAlign: "center", pt: 0.5 }}>
              동의 변경·철회는 &lsquo;내 보험 지갑&rsquo; 하단의 [동의 변경 · 철회] 메뉴에서 언제든 이용하실 수 있습니다.
            </Typography>
          </Stack>
        ) : (
          <Box component="form" id="portal-consent-form" noValidate onSubmit={handleSubmit}>
            <Stack spacing={1.5}>
              <Alert severity="info" icon={<VerifiedUserRoundedIcon />} sx={{ borderRadius: 2.5 }}>
                <Typography variant="body2" fontWeight={900}>
                  보조개에 저장되는 정보는 보험 관련 업무에만 활용됩니다
                </Typography>
                <Typography variant="caption" display="block" sx={{ mt: 0.25 }}>
                  담당 설계사({agentName || "담당 설계사"})와의 보험 상담·보장분석·설계의뢰·계약관리·보험금 청구 지원 외 용도로 사용되지 않으며, 주민등록번호 뒷자리는 수집하지 않습니다.
                </Typography>
              </Alert>

              {error && <Alert severity="error">{error}</Alert>}
              {successMsg && <Alert severity="success">{successMsg}</Alert>}

              <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2.5, bgcolor: "#f8fafc" }}>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={{ xs: 0.25, sm: 2 }}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={allChecked}
                        onChange={(e) => handleToggleAll(e.target.checked)}
                      />
                    }
                    label={<Typography variant="body2" fontWeight={900}>전체 동의 (선택 포함)</Typography>}
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={allRequiredChecked}
                        onChange={(e) => handleToggleAllRequired(e.target.checked)}
                      />
                    }
                    label={<Typography variant="body2" fontWeight={700}>필수 항목만 모두 동의</Typography>}
                  />
                </Stack>
              </Paper>

              <Stack spacing={1}>
                {clauses.map((c) => {
                  const expanded = Boolean(expandedKeys[c.key]);
                  return (
                    <Paper
                      key={c.key}
                      variant="outlined"
                      sx={{
                        px: { xs: 1, sm: 1.5 },
                        py: 1.15,
                        borderRadius: 2.5,
                        borderColor: agrees[c.key] ? themeColor : undefined,
                        bgcolor: agrees[c.key] ? "rgba(21,101,192,0.03)" : "#fff",
                      }}
                    >
                      <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={0.5}>
                        <FormControlLabel
                          sx={{ alignItems: "flex-start", ml: 0, mr: 0, flex: 1 }}
                          control={
                            <Checkbox
                              checked={Boolean(agrees[c.key])}
                              onChange={(e) => {
                                userEditedAgreesRef.current = true;
                                setError("");
                                setAgrees((prev) => ({ ...prev, [c.key]: e.target.checked }));
                              }}
                              sx={{ p: 0.5, mr: 0.5 }}
                            />
                          }
                          label={
                            <Box>
                              <Typography variant="body2" fontWeight={800} sx={{ lineHeight: 1.35 }}>
                                {c.title}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.35, lineHeight: 1.45 }}>
                                {c.summary}
                              </Typography>
                            </Box>
                          }
                        />
                        {(c.details || []).length > 0 && (
                          <Button
                            size="small"
                            onClick={() => toggleExpand(c.key)}
                            sx={{ flexShrink: 0, minWidth: "auto", px: 0.75, fontSize: 11.5 }}
                          >
                            {expanded ? "접기" : "상세"}
                          </Button>
                        )}
                      </Stack>
                      <Collapse in={expanded}>
                        <Box sx={{ mt: 1, ml: { xs: 1.25, sm: 3.5 }, pl: 1, borderLeft: "2px solid #cbd5e1" }}>
                          {(c.details || []).map((line, idx) => (
                            <Typography key={idx} variant="caption" color="text.secondary" display="block" sx={{ mb: 0.35, lineHeight: 1.45 }}>
                              • {line}
                            </Typography>
                          ))}
                        </Box>
                      </Collapse>
                    </Paper>
                  );
                })}
              </Stack>

              <TextField
                label="동의자 성명"
                size="small"
                fullWidth
                required
                value={signerName}
                onChange={(e) => {
                  userEditedNameRef.current = true;
                  setError("");
                  setSignerName(e.target.value);
                }}
                placeholder="본인 성명을 입력해 주세요"
              />

              <SignaturePad
                label="동의자 자필 전자서명 (손가락으로 서명)"
                value={signature}
                onChange={(val) => {
                  setSignature(val);
                  if (val) setError("");
                }}
                disabled={submitting}
                canvasHeight={280}
                maxWidth="100%"
              />

              <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.45 }}>
                ※ 본 전자동의는 동의 시각·버전·약관 원문 스냅샷·SHA-256 해시·암호화 자필 서명과 함께 안전하게 보관됩니다.
              </Typography>
            </Stack>
          </Box>
        )}
      </DialogContent>

      {!isRevokeMode && !isCompleted && error && (
        <Box sx={{ px: { xs: 1.5, sm: 2.5 }, pt: 1 }}>
          <Alert severity="error" sx={{ py: 0.5 }}>
            {error}
          </Alert>
        </Box>
      )}

      <DialogActions sx={{ px: { xs: 1.5, sm: 2.5 }, py: 1.25 }}>
        {isRevokeMode ? (
          <Button onClick={onClose}>닫기</Button>
        ) : isCompleted ? (
          <Button
            onClick={onClose}
            variant="contained"
            sx={{ bgcolor: themeColor, fontWeight: 800, borderRadius: 2, minWidth: 96 }}
          >
            확인
          </Button>
        ) : (
          <>
            <Button onClick={onClose}>닫기</Button>
            <Button
              type="button"
              onClick={handleSubmit}
              variant="contained"
              disabled={submitting}
              sx={{ bgcolor: themeColor, fontWeight: 800, borderRadius: 2 }}
            >
              {submitting ? "저장 중..." : "통합 전자동의 완료 및 증빙 저장"}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
