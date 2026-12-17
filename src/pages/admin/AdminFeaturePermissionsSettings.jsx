import { useCallback, useEffect, useState } from "react";
import AddCircleOutlineRoundedIcon from "@mui/icons-material/AddCircleOutlineRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import LockPersonOutlinedIcon from "@mui/icons-material/LockPersonOutlined";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";

import { useAuth } from "@/auth/AuthContext";
import {
  getAdminFeaturePermissions,
  grantAdminFeaturePermission,
  revokeAdminFeaturePermission,
} from "@/services/admin-permission-service";

function formatDateTime(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
}

function errorText(error, fallback) {
  const detail = error?.response?.data?.detail;
  if (detail === "protected_permission_account") {
    return "기본 최고 권한 계정은 권한 관리 목록에서 제거할 수 없습니다.";
  }
  if (detail === "invalid_email") {
    return "올바른 이메일 주소를 입력해 주세요.";
  }
  if (detail === "feature_permissions_schema_required") {
    return "권한 테이블(122_admin_feature_permissions.sql)이 아직 적용되지 않았습니다.";
  }
  if (typeof detail === "string" && detail.startsWith("admin_permission_required")) {
    return "권한 계정을 관리할 수 있는 운영자 권한이 없습니다.";
  }
  return fallback;
}

function roleBadgeProps(account) {
  if (!account.user_id) {
    return { label: "미가입 이메일", color: "default", variant: "outlined" };
  }
  if (account.role === "ADMIN" && account.status === "ACTIVE") {
    return { label: "ADMIN · 활성", color: "success", variant: "outlined" };
  }
  if (account.role === "ADMIN") {
    return { label: `ADMIN · ${account.status}`, color: "warning", variant: "outlined" };
  }
  return { label: "일반 설계사 · 관리자 전환 필요", color: "warning", variant: "outlined" };
}

export default function AdminFeaturePermissionsSettings() {
  const { refreshUser } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [drafts, setDrafts] = useState({});
  const [revokeTarget, setRevokeTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await getAdminFeaturePermissions();
      setData(result);
    } catch (err) {
      setError(errorText(err, "특수 권한 계정 설정을 불러오지 못했습니다."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const setDraft = (featureKey, patch) => {
    setDrafts((prev) => ({
      ...prev,
      [featureKey]: {
        email: "",
        note: "",
        ...(prev[featureKey] || {}),
        ...patch,
      },
    }));
  };

  const handleGrant = async (event, featureKey) => {
    event.preventDefault();
    const draft = drafts[featureKey] || {};
    const email = (draft.email || "").trim().toLowerCase();
    if (!email) return;

    setBusyKey(`${featureKey}:grant`);
    setError("");
    setMessage("");
    try {
      const next = await grantAdminFeaturePermission(featureKey, {
        email,
        note: draft.note || "",
      });
      setData(next);
      setDraft(featureKey, { email: "", note: "" });
      setMessage(`${email} 계정에 조회 권한을 추가했습니다.`);
      refreshUser().catch(() => {});
    } catch (err) {
      setError(errorText(err, "계정에 권한을 추가하지 못했습니다."));
    } finally {
      setBusyKey("");
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget) return;
    const { featureKey, email } = revokeTarget;
    setBusyKey(`${featureKey}:revoke:${email}`);
    setError("");
    setMessage("");
    try {
      const next = await revokeAdminFeaturePermission(featureKey, email);
      setData(next);
      setRevokeTarget(null);
      setMessage(`${email} 계정의 조회 권한을 제거했습니다.`);
      refreshUser().catch(() => {});
    } catch (err) {
      setError(errorText(err, "계정 권한을 제거하지 못했습니다."));
    } finally {
      setBusyKey("");
    }
  };

  if (loading && !data) {
    return (
      <Paper variant="outlined" sx={{ p: 4, borderRadius: 3, textAlign: "center" }}>
        <CircularProgress size={26} />
      </Paper>
    );
  }

  const adminCandidates = data?.admin_candidates || [];
  const features = data?.features || [];

  return (
    <Stack spacing={2.5}>
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3, bgcolor: "#FFFFFF" }}>
        <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={1.5}>
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: 2.5,
                bgcolor: "#ECFDF5",
                color: "#006E43",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <ShieldOutlinedIcon />
            </Box>
            <Box>
              <Typography variant="h6" fontWeight={850}>
                특수 권한 계정 관리
              </Typography>
              <Typography variant="body2" color="text.secondary">
                고객 구독·결제 관리와 보조개 AI 세무자동화 등 민감한 운영 화면을 조회할 수 있는 운영자(ADMIN) 계정을 지정합니다.
              </Typography>
            </Box>
          </Stack>
          <Button
            size="small"
            variant="outlined"
            startIcon={<RefreshRoundedIcon />}
            data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={loading || Boolean(busyKey)}
            onClick={load}
            sx={{ alignSelf: { xs: "flex-start", sm: "center" }, flexShrink: 0 }}
          >
            새로고침
          </Button>
        </Stack>

        <Alert severity="info" sx={{ mt: 2, borderRadius: 2 }}>
          일반 <strong>ADMIN</strong> 권한이 있더라도 아래 목록에 등록된 이메일만 해당 메뉴와 API를 조회·실행할 수 있습니다. (초기 기본 계정: <strong>{data?.root_email || "tangeedad@gmail.com"}</strong>)
        </Alert>

        {data && !data.schema_ready && (
          <Alert severity="warning" sx={{ mt: 1.5, borderRadius: 2 }}>
            권한 테이블(122_admin_feature_permissions.sql)이 적용되지 않아 기본 계정({data.root_email})만 조회 가능한 상태입니다.
          </Alert>
        )}
        {error && (
          <Alert severity="error" onClose={() => setError("")} sx={{ mt: 1.5, borderRadius: 2 }}>
            {error}
          </Alert>
        )}
        {message && (
          <Alert severity="success" onClose={() => setMessage("")} sx={{ mt: 1.5, borderRadius: 2 }}>
            {message}
          </Alert>
        )}
      </Paper>

      {features.map((feature) => {
        const draft = drafts[feature.key] || { email: "", note: "" };
        const existingEmails = new Set((feature.accounts || []).map((a) => a.email));
        const availableAdmins = adminCandidates.filter((c) => !existingEmails.has(c.email));
        const granting = busyKey === `${feature.key}:grant`;

        return (
          <Paper key={feature.key} variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3, bgcolor: "#FFFFFF" }}>
            <Stack spacing={2}>
              <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "flex-start" }} gap={1}>
                <Box>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                    <LockPersonOutlinedIcon sx={{ fontSize: 19, color: "#006E43" }} />
                    <Typography variant="subtitle1" fontWeight={850}>
                      {feature.label}
                    </Typography>
                    <Chip
                      size="small"
                      label={`허용 ${(feature.accounts || []).length}명`}
                      color="primary"
                      variant="outlined"
                    />
                  </Stack>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4 }}>
                    {feature.description}
                  </Typography>
                </Box>
              </Stack>

              <Divider />

              <Stack spacing={1}>
                {(feature.accounts || []).length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    등록된 허용 계정이 없습니다.
                  </Typography>
                ) : (
                  feature.accounts.map((account) => {
                    const badge = roleBadgeProps(account);
                    const revoking = busyKey === `${feature.key}:revoke:${account.email}`;
                    return (
                      <Paper
                        key={`${feature.key}-${account.email}`}
                        variant="outlined"
                        sx={{
                          p: 1.35,
                          borderRadius: 2,
                          bgcolor: "#F8FAFC",
                          borderColor: "#E2E8F0",
                        }}
                      >
                        <Stack
                          direction={{ xs: "column", sm: "row" }}
                          justifyContent="space-between"
                          alignItems={{ sm: "center" }}
                          gap={1}
                        >
                          <Box sx={{ minWidth: 0 }}>
                            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                              <Typography variant="body2" fontWeight={800} sx={{ overflowWrap: "anywhere" }}>
                                {account.email}
                              </Typography>
                              {account.display_name && (
                                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                                  ({account.display_name})
                                </Typography>
                              )}
                              <Chip size="small" {...badge} sx={{ height: 21, fontSize: "0.7rem", fontWeight: 750 }} />
                              {account.is_root && (
                                <Chip
                                  size="small"
                                  label="기본 최고 권한"
                                  color="success"
                                  sx={{ height: 21, fontSize: "0.7rem", fontWeight: 800 }}
                                />
                              )}
                            </Stack>
                            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.3 }}>
                              {account.note ? `메모: ${account.note} · ` : ""}
                              등록: {formatDateTime(account.granted_at) || "-"}
                              {account.granted_by_name ? ` · 지정자: ${account.granted_by_name}` : ""}
                            </Typography>
                          </Box>

                          <Tooltip
                            title={
                              account.is_root
                                ? "기본 최고 권한 계정은 제거할 수 없습니다."
                                : "이 계정의 조회 권한 제거"
                            }
                          >
                            <span>
                              <IconButton
                                size="small"
                                color="error"
                                aria-label={`${account.email} ${feature.label} 권한 제거`}
                                data-disabled-reason={account.is_root ? '최상위 관리자 권한은 변경할 수 없습니다.' : busyKey ? '다른 권한 변경을 처리하고 있습니다.' : '권한 설정에 필요한 서버 데이터가 준비되지 않았습니다.'}
                                disabled={account.is_root || Boolean(busyKey) || !data?.schema_ready}
                                onClick={() => setRevokeTarget({
                                  featureKey: feature.key,
                                  featureLabel: feature.label,
                                  email: account.email,
                                })}
                              >
                                {revoking ? <CircularProgress size={16} /> : <DeleteOutlineRoundedIcon fontSize="small" />}
                              </IconButton>
                            </span>
                          </Tooltip>
                        </Stack>
                      </Paper>
                    );
                  })
                )}
              </Stack>

              <Box
                component="form"
                onSubmit={(event) => handleGrant(event, feature.key)}
                sx={{
                  p: 1.5,
                  borderRadius: 2.5,
                  border: "1px dashed #CBD5E1",
                  bgcolor: "#FFFFFF",
                }}
              >
                <Stack spacing={1.25}>
                  <Typography variant="caption" fontWeight={800} color="text.secondary">
                    조회 허용 계정 추가
                  </Typography>
                  <Stack direction={{ xs: "column", md: "row" }} spacing={1} alignItems={{ md: "center" }}>
                    {availableAdmins.length > 0 && (
                      <TextField
                        select
                        size="small"
                        label="기존 관리자 선택"
                        value=""
                        disabled={granting || !data?.schema_ready}
                        onChange={(event) => setDraft(feature.key, { email: event.target.value })}
                        sx={{ minWidth: { xs: "100%", md: 220 } }}
                      >
                        {availableAdmins.map((admin) => (
                          <MenuItem key={admin.id} value={admin.email}>
                            {(admin.name || admin.display_name || "관리자")} ({admin.email})
                          </MenuItem>
                        ))}
                      </TextField>
                    )}
                    <TextField data-guide-field="email"
                      size="small"
                      type="email"
                      required
                      fullWidth
                      label="허용할 이메일 주소"
                      placeholder="operator@example.com"
                      value={draft.email}
                      disabled={granting || !data?.schema_ready}
                      onChange={(event) => setDraft(feature.key, { email: event.target.value })}
                    />
                    <TextField
                      size="small"
                      label="메모 (선택)"
                      placeholder="예: 정산 담당"
                      value={draft.note}
                      disabled={granting || !data?.schema_ready}
                      slotProps={{ htmlInput: { maxLength: 200 } }}
                      onChange={(event) => setDraft(feature.key, { note: event.target.value })}
                      sx={{ minWidth: { xs: "100%", md: 180 } }}
                    />
                    <Button
                      type="submit"
                      variant="contained"
                      size="small"
                      startIcon={<AddCircleOutlineRoundedIcon />}
                      data-disabled-reason={granting ? '권한을 부여하고 있습니다.' : !data?.schema_ready ? '권한 설정에 필요한 서버 데이터가 준비되지 않았습니다.' : '이메일을 입력해 주세요.'} data-focus-field="email"
                      disabled={granting || !draft.email?.trim() || !data?.schema_ready}
                      sx={{ minHeight: 40, px: 2, flexShrink: 0, bgcolor: "#03C75A", "&:hover": { bgcolor: "#008A60" } }}
                    >
                      {granting ? "추가 중..." : "계정 추가"}
                    </Button>
                  </Stack>
                </Stack>
              </Box>
            </Stack>
          </Paper>
        );
      })}

      <Dialog open={Boolean(revokeTarget)} onClose={() => !busyKey && setRevokeTarget(null)}>
        <DialogTitle fontWeight={800}>조회 권한을 제거할까요?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            <strong>{revokeTarget?.email}</strong> 계정에서 <strong>{revokeTarget?.featureLabel}</strong> 조회 권한을 제거합니다.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setRevokeTarget(null)} aria-busy={Boolean(busyKey)} disabled={Boolean(busyKey)}>취소</Button>
          <Button color="error" variant="contained" onClick={handleConfirmRevoke} aria-busy={Boolean(busyKey)} disabled={Boolean(busyKey)}>
            제거
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
