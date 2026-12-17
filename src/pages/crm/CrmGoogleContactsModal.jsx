/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useState } from "react";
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
  Divider,
  FormControlLabel,
  IconButton,
  Stack,
  Switch,
  Tab,
  Tabs,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import SyncRoundedIcon from "@mui/icons-material/SyncRounded";
import ContactsOutlinedIcon from "@mui/icons-material/ContactsOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import LinkOffRoundedIcon from "@mui/icons-material/LinkOffRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import useMediaQuery from "@mui/material/useMediaQuery";
import CrmGoogleContactsImportPanel from "./CrmGoogleContactsImportPanel";
import {
  disconnectGoogleContacts,
  executeGoogleContactsSync,
  getGoogleContactsStatus,
  googleContactsConnectUrl,
  googleContactsError,
  previewGoogleContactsSync,
  updateGoogleContactsSettings,
} from "@/services/google-contacts-service";

const DEFAULT_OPTIONS = {
  birth: true,
  address: true,
  memo: true,
  groups: true,
};

function formatDateTime(value) {
  if (!value) return "아직 없음";
  try {
    return new Date(value).toLocaleString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(value);
  }
}

export default function CrmGoogleContactsModal({
  open,
  selectedCustomers = [],
  initialTab = "export",
  onClose,
  onStatusChange,
  onSynced,
  onImported,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [statusLoading, setStatusLoading] = useState(true);
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [disconnectConfirm, setDisconnectConfirm] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const [previewLoading, setPreviewLoading] = useState(false);
  const [preview, setPreview] = useState(null);
  const [actionsByCustomer, setActionsByCustomer] = useState({});
  const [filterTab, setFilterTab] = useState("ALL");

  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState(null);
  const mobile = useMediaQuery("(max-width: 600px)");

  const selectedIds = useMemo(
    () => selectedCustomers.map((c) => c.id).filter(Boolean),
    [selectedCustomers],
  );

  const runPreview = useCallback(
    async (ids, syncOptions) => {
      if (!ids.length) {
        setPreview(null);
        setActionsByCustomer({});
        return;
      }
      setPreviewLoading(true);
      setError("");
      setSyncResult(null);
      try {
        const data = await previewGoogleContactsSync(ids, syncOptions);
        setPreview(data);
        const initialActions = {};
        for (const item of data.items || []) {
          initialActions[item.customer_id] = item.default_action;
        }
        setActionsByCustomer(initialActions);
      } catch (e) {
        setError(googleContactsError(e));
      } finally {
        setPreviewLoading(false);
      }
    },
    [],
  );

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    setError("");
    try {
      const data = await getGoogleContactsStatus();
      setStatus(data);
      onStatusChange?.(data);
      if (data.connected && selectedIds.length > 0) {
        await runPreview(selectedIds, data.sync_options || DEFAULT_OPTIONS);
      } else {
        setPreview(null);
        setActionsByCustomer({});
      }
    } catch (e) {
      setError(googleContactsError(e));
    } finally {
      setStatusLoading(false);
    }
  }, [onStatusChange, runPreview, selectedIds]);

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab || (selectedIds.length > 0 ? "export" : "export"));
    setNotice("");
    setSyncResult(null);
    setDisconnectConfirm(false);
    setFilterTab("ALL");
    loadStatus();
  }, [open, initialTab, selectedIds.length, loadStatus]);

  async function handleSettingsPatch(patch, { refreshPreview = false } = {}) {
    if (!status?.connected) return;
    setSavingSettings(true);
    setError("");
    setNotice("");
    try {
      const updated = await updateGoogleContactsSettings(patch);
      setStatus(updated);
      onStatusChange?.(updated);
      setNotice("동기화 설정을 저장했습니다.");
      if (refreshPreview && selectedIds.length > 0) {
        await runPreview(selectedIds, updated.sync_options || DEFAULT_OPTIONS);
      }
    } catch (e) {
      setError(googleContactsError(e));
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleDisconnect() {
    setDisconnecting(true);
    setError("");
    setNotice("");
    try {
      const updated = await disconnectGoogleContacts();
      setStatus(updated);
      onStatusChange?.(updated);
      setPreview(null);
      setActionsByCustomer({});
      setSyncResult(null);
      setDisconnectConfirm(false);
      setNotice("구글 연락처 연동이 해제되었습니다.");
    } catch (e) {
      setError(googleContactsError(e));
    } finally {
      setDisconnecting(false);
    }
  }

  function setItemAction(customerId, action) {
    setActionsByCustomer((prev) => ({ ...prev, [customerId]: action }));
  }

  function applyBulkDuplicateAction(action) {
    if (!preview?.items) return;
    setActionsByCustomer((prev) => {
      const next = { ...prev };
      for (const item of preview.items) {
        if (item.status === "DUPLICATE") {
          next[item.customer_id] = action;
        }
      }
      return next;
    });
  }

  function toggleAllNew(checked) {
    if (!preview?.items) return;
    setActionsByCustomer((prev) => {
      const next = { ...prev };
      for (const item of preview.items) {
        if (item.status === "NEW") {
          next[item.customer_id] = checked ? "CREATE" : "SKIP";
        }
      }
      return next;
    });
  }

  const syncOptions = status?.sync_options || DEFAULT_OPTIONS;

  const actionCounts = useMemo(() => {
    const items = preview?.items || [];
    let create = 0;
    let update = 0;
    let skip = 0;
    for (const item of items) {
      const act = actionsByCustomer[item.customer_id] || item.default_action;
      if (act === "CREATE") create += 1;
      else if (act === "UPDATE") update += 1;
      else skip += 1;
    }
    return { create, update, skip, active: create + update };
  }, [preview, actionsByCustomer]);

  const filteredItems = useMemo(() => {
    const items = preview?.items || [];
    if (filterTab === "ALL") return items;
    return items.filter((item) => item.status === filterTab);
  }, [preview, filterTab]);

  const newItems = useMemo(
    () => (preview?.items || []).filter((item) => item.status === "NEW"),
    [preview],
  );
  const allNewChecked =
    newItems.length > 0 &&
    newItems.every((item) => (actionsByCustomer[item.customer_id] || item.default_action) === "CREATE");

  async function handleExecuteSync() {
    if (!preview?.items?.length || syncing) return;
    const payloadItems = preview.items.map((item) => ({
      customer_id: item.customer_id,
      action: actionsByCustomer[item.customer_id] || item.default_action,
      target_resource_name: item.existing_contact?.resource_name || null,
    }));
    setSyncing(true);
    setError("");
    setNotice("");
    try {
      const res = await executeGoogleContactsSync(payloadItems, syncOptions);
      setSyncResult(res);
      onSynced?.(res);
      await loadStatus();
    } catch (e) {
      setError(googleContactsError(e));
    } finally {
      setSyncing(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={syncing || disconnecting ? undefined : onClose}
      fullWidth
      maxWidth={false}
      aria-labelledby="google-contacts-sync-title"
      slotProps={{
        paper: {
          className: "crm-customer-dialog crm-google-contacts-dialog",
          sx: {
            width: "100%",
            maxWidth:
              status?.connected && activeTab === "import"
                ? "960px"
                : selectedIds.length > 0
                  ? "740px"
                  : "600px",
            m: { xs: 1, sm: 2 },
            maxHeight: { xs: "94vh", sm: "90vh" },
            borderRadius: { xs: "18px", sm: "24px" },
          },
        },
      }}
    >
      <div className="customer-ref-modal-header">
        <div className="customer-ref-modal-icon">
          <ContactsOutlinedIcon />
        </div>
        <div className="customer-ref-modal-heading">
          <div>
            <Typography component="h2" id="google-contacts-sync-title" variant="h6">
              구글 연락처 동기화
            </Typography>
            {status?.connected && (
              <Chip
                size="small"
                color="success"
                label="Gmail 연동됨"
                sx={{ fontWeight: 800, height: 22 }}
              />
            )}
          </div>
          <Typography variant="body2">
            대화명 → 구글 이름 · 실제 이름 → 구글 닉네임 (기존 사진·이메일 보존)
          </Typography>
        </div>
        <IconButton
          aria-label="닫기"
          onClick={onClose}
          data-disabled-reason="연결을 해제하고 있습니다. 완료 후 다시 시도해 주세요." disabled={syncing || disconnecting}
          sx={{ color: "#fff" }}
        >
          <CloseRoundedIcon />
        </IconButton>
      </div>

      <DialogContent className="crm-google-modal-body">
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>
            {error}
          </Alert>
        )}
        {notice && (
          <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice("")}>
            {notice}
          </Alert>
        )}

        {statusLoading ? (
          <Box sx={{ py: 5, display: "flex", justifyContent: "center", alignItems: "center", gap: 1.5 }}>
            <CircularProgress size={22} />
            <Typography variant="body2" color="text.secondary">
              구글 연락처 연동 상태를 확인하고 있습니다…
            </Typography>
          </Box>
        ) : !status?.configured ? (
          <Alert severity="info">
            서버에 구글 OAuth 설정이 아직 등록되지 않았습니다. 관리자에게 문의해 주세요.
          </Alert>
        ) : (
          <Stack spacing={2}>
            {/* Connection Box */}
            <section className="crm-google-card">
              <div className="crm-google-card-head">
                <div>
                  <Typography variant="subtitle2" fontWeight={900}>
                    연동 Gmail 계정
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    보조개 로그인 계정과 별개로 연락처를 저장할 Gmail 계정을 선택할 수 있습니다.
                  </Typography>
                </div>
                {status.connected ? (
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => {
                        window.location.href = googleContactsConnectUrl();
                      }}
                    >
                      계정 변경
                    </Button>
                    {!disconnectConfirm ? (
                      <Button
                        size="small"
                        color="error"
                        variant="outlined"
                        startIcon={<LinkOffRoundedIcon />}
                        onClick={() => setDisconnectConfirm(true)}
                      >
                        연결 해제
                      </Button>
                    ) : (
                      <>
                        <Button
                          size="small"
                          color="error"
                          variant="contained"
                          data-disabled-reason="연결을 해제하고 있습니다. 완료 후 다시 시도해 주세요." disabled={disconnecting}
                          onClick={handleDisconnect}
                        >
                          {disconnecting ? "해제 중…" : "해제 확인"}
                        </Button>
                        <Button
                          size="small"
                          data-disabled-reason="연결을 해제하고 있습니다. 완료 후 다시 시도해 주세요." disabled={disconnecting}
                          onClick={() => setDisconnectConfirm(false)}
                        >
                          취소
                        </Button>
                      </>
                    )}
                  </Stack>
                ) : (
                  <Button
                    variant="contained"
                    className="crm-customer-primary"
                    startIcon={<SyncRoundedIcon />}
                    onClick={() => {
                      window.location.href = googleContactsConnectUrl();
                    }}
                  >
                    Gmail 계정 연결하기
                  </Button>
                )}
              </div>

              {status.connected ? (
                <div className="crm-google-connected-meta">
                  <Chip
                    icon={<CheckCircleOutlineIcon />}
                    color="success"
                    variant="outlined"
                    size="small"
                    label={status.google_email}
                  />
                  <span>최근 동기화: {formatDateTime(status.last_synced_at)}</span>
                </div>
              ) : (
                <div className="crm-google-mapping-guide">
                  <p>연결 후 아래 규칙으로 구글 연락처가 안전하게 등록·업데이트됩니다.</p>
                  <ul>
                    <li>
                      <strong>이름 매칭</strong>: 고객의 <strong>카톡대화명</strong> → 구글 이름 /{" "}
                      <strong>실제 이름</strong> → 구글 닉네임 (대화명이 비어 있으면 실제 이름을 이름으로 등록)
                    </li>
                    <li>
                      <strong>중복 검사</strong>: 전화번호 기준으로 기존 구글 연락처를 먼저 비교하고, 업데이트할지 건너뛸지 선택합니다.
                    </li>
                    <li>
                      <strong>기존 정보 보호</strong>: 휴대폰에 이미 저장된 연락처 사진·이메일·추가 번호는 삭제하지 않고 유지합니다.
                    </li>
                  </ul>
                </div>
              )}

              {status.last_error && (
                <Alert
                  severity="warning"
                  sx={{ mt: 1.5 }}
                  action={
                    status.last_error === "crm_google_contacts_reauth_required" ? (
                      <Button
                        color="inherit"
                        size="small"
                        onClick={() => {
                          window.location.href = googleContactsConnectUrl();
                        }}
                      >
                        다시 연결
                      </Button>
                    ) : undefined
                  }
                >
                  {googleContactsError(null, status.last_error)}
                </Alert>
              )}
            </section>

            {/* Mode Tabs when connected */}
            {status.connected && (
              <Box sx={{ borderBottom: 1, borderColor: "divider", bgcolor: "#fff", borderRadius: "12px", px: 1 }}>
                <Tabs
                  value={activeTab}
                  onChange={(_, val) => setActiveTab(val)}
                  variant="scrollable"
                  scrollButtons="auto"
                >
                  <Tab value="export" label="보조개 → 구글 내보내기 · 설정" sx={{ fontWeight: 800 }} />
                  <Tab value="import" label="구글 → 보조개 한번에 내려받기 (AI 이름 추출)" sx={{ fontWeight: 800 }} />
                </Tabs>
              </Box>
            )}

            {status.connected && activeTab === "import" && (
              <CrmGoogleContactsImportPanel
                busyExternal={syncing || disconnecting}
                onImported={(res) => {
                  onImported?.(res);
                  getGoogleContactsStatus()
                    .then((updated) => {
                      setStatus(updated);
                      onStatusChange?.(updated);
                    })
                    .catch(() => {});
                }}
              />
            )}

            {/* Settings Card */}
            {status.connected && activeTab === "export" && (
              <section className="crm-google-card">
                <div className="crm-google-settings-grid">
                  <div>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={Boolean(status.auto_sync_enabled)}
                          disabled={savingSettings}
                          onChange={(e) =>
                            handleSettingsPatch({ auto_sync_enabled: e.target.checked })
                          }
                        />
                      }
                      label={
                        <span>
                          <strong>고객 추가·수정 시 자동 동기화</strong>
                        </span>
                      }
                    />
                    <Typography variant="caption" display="block" color="text.secondary">
                      켜 두면 새 고객을 등록하거나 수정할 때 연결된 Gmail 연락처로 자동 반영됩니다.
                    </Typography>

                    {status.auto_sync_enabled && (
                      <div className="crm-google-policy-row">
                        <span>자동 동기화 시 중복 연락처 처리:</span>
                        <ToggleButtonGroup
                          exclusive
                          size="small"
                          data-disabled-reason="저장 중입니다. 저장이 끝난 후 다시 시도해 주세요." disabled={savingSettings}
                          value={status.auto_sync_duplicate_policy || "SKIP"}
                          onChange={(_, val) => {
                            if (val) handleSettingsPatch({ auto_sync_duplicate_policy: val });
                          }}
                        >
                          <ToggleButton value="SKIP">기존 유지 (건너뛰기 · 권장)</ToggleButton>
                          <ToggleButton value="UPDATE">보조개 정보로 덮어쓰기</ToggleButton>
                        </ToggleButtonGroup>
                      </div>
                    )}
                  </div>

                  <Divider />

                  <div>
                    <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.5 }}>
                      함께 동기화할 항목
                    </Typography>
                    <Typography variant="caption" display="block" color="text.secondary" sx={{ mb: 1 }}>
                      기본 항목(대화명→이름, 실제 이름→닉네임, 전화번호) 외 추가 항목을 선택하세요.
                    </Typography>
                    <div className="crm-google-option-checks">
                      {[
                        ["birth", "생년월일"],
                        ["address", "주소"],
                        ["memo", "메모"],
                        ["groups", "고객 그룹 (구글 라벨)"],
                      ].map(([key, label]) => (
                        <FormControlLabel
                          key={key}
                          control={
                            <Checkbox
                              size="small"
                              disabled={savingSettings}
                              checked={Boolean(syncOptions[key])}
                              onChange={(e) =>
                                handleSettingsPatch(
                                  { sync_options: { ...syncOptions, [key]: e.target.checked } },
                                  { refreshPreview: true },
                                )
                              }
                            />
                          }
                          label={label}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Selected Customers Preview & Execution */}
            {status.connected && activeTab === "export" && selectedIds.length === 0 && (
              <Alert severity="info">
                설정이 저장되었습니다. 내고객 목록에서 동기화할 고객을 체크한 뒤{" "}
                <strong>[구글 연락처 동기화]</strong> 버튼을 누르면 중복 검사 후 일괄 등록/업데이트할 수 있습니다.
              </Alert>
            )}

            {status.connected && activeTab === "export" && selectedIds.length > 0 && (
              <section className="crm-google-card">
                <div className="crm-google-card-head">
                  <div>
                    <Typography variant="subtitle2" fontWeight={900}>
                      선택 고객 중복 검사 및 동기화 확인 ({selectedIds.length}명)
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      전화번호 기준으로 구글 연락처와 대조했습니다. 중복 항목은 업데이트 여부를 직접 선택하세요.
                    </Typography>
                  </div>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<SyncRoundedIcon />}
                    data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={previewLoading || syncing}
                    onClick={() => runPreview(selectedIds, syncOptions)}
                  >
                    중복 다시 검사
                  </Button>
                </div>

                {syncResult ? (
                  <div className="crm-google-result-box">
                    <Alert
                      severity={syncResult.summary?.failed > 0 ? "warning" : "success"}
                      sx={{ mb: 1.5 }}
                    >
                      구글 연락처 동기화가 완료되었습니다 — 신규{" "}
                      <strong>{syncResult.summary?.created || 0}건</strong> · 업데이트{" "}
                      <strong>{syncResult.summary?.updated || 0}건</strong> · 건너뜀{" "}
                      <strong>{syncResult.summary?.skipped || 0}건</strong>
                      {syncResult.summary?.failed > 0
                        ? ` · 실패 ${syncResult.summary.failed}건`
                        : ""}
                    </Alert>
                    {syncResult.results?.some((r) => r.status === "FAILED") && (
                      <ul className="crm-google-failure-list">
                        {syncResult.results
                          .filter((r) => r.status === "FAILED")
                          .map((r) => (
                            <li key={r.customer_id}>
                              <strong>{r.customer_name}</strong>: {googleContactsError(null, r.error)}
                            </li>
                          ))}
                      </ul>
                    )}
                  </div>
                ) : previewLoading ? (
                  <Box sx={{ py: 4, display: "flex", justifyContent: "center", alignItems: "center", gap: 1.5 }}>
                    <CircularProgress size={20} />
                    <Typography variant="body2" color="text.secondary">
                      구글 연락처 목록과 중복 여부를 대조하고 있습니다…
                    </Typography>
                  </Box>
                ) : preview ? (
                  <>
                    <div className="crm-google-preview-toolbar">
                      <div className="crm-google-filter-pills">
                        <Button
                          size="small"
                          variant={filterTab === "ALL" ? "contained" : "outlined"}
                          onClick={() => setFilterTab("ALL")}
                        >
                          전체 {preview.summary.total}
                        </Button>
                        <Button
                          size="small"
                          variant={filterTab === "NEW" ? "contained" : "outlined"}
                          onClick={() => setFilterTab("NEW")}
                        >
                          신규 등록 {preview.summary.new_count}
                        </Button>
                        <Button
                          size="small"
                          variant={filterTab === "DUPLICATE" ? "contained" : "outlined"}
                          color="warning"
                          onClick={() => setFilterTab("DUPLICATE")}
                        >
                          중복 확인 {preview.summary.duplicate_count}
                        </Button>
                        {preview.summary.no_phone_count > 0 && (
                          <Button
                            size="small"
                            variant={filterTab === "NO_PHONE" ? "contained" : "outlined"}
                            onClick={() => setFilterTab("NO_PHONE")}
                          >
                            전화번호 없음 {preview.summary.no_phone_count}
                          </Button>
                        )}
                      </div>

                      <div className="crm-google-bulk-actions">
                        {newItems.length > 0 && (
                          <FormControlLabel
                            control={
                              <Checkbox
                                size="small"
                                checked={allNewChecked}
                                onChange={(e) => toggleAllNew(e.target.checked)}
                              />
                            }
                            label="신규 전체 선택"
                          />
                        )}
                        {preview.summary.duplicate_count > 0 && (
                          <>
                            <Button
                              size="small"
                              variant="outlined"
                              onClick={() => applyBulkDuplicateAction("UPDATE")}
                            >
                              중복 모두 업데이트
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              onClick={() => applyBulkDuplicateAction("SKIP")}
                            >
                              중복 모두 건너뛰기
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="crm-google-preview-list">
                      {filteredItems.map((item) => {
                        const action = actionsByCustomer[item.customer_id] || item.default_action;
                        const p = item.proposed_contact;
                        const e = item.existing_contact;
                        return (
                          <div
                            key={item.customer_id}
                            className={`crm-google-preview-item crm-google-preview-item--${item.status.toLowerCase()}`}
                          >
                            <div className="crm-google-item-top">
                              <div className="crm-google-item-title">
                                {item.status === "NEW" && (
                                  <Checkbox
                                    size="small"
                                    checked={action === "CREATE"}
                                    onChange={(ev) =>
                                      setItemAction(
                                        item.customer_id,
                                        ev.target.checked ? "CREATE" : "SKIP",
                                      )
                                    }
                                  />
                                )}
                                <Chip
                                  size="small"
                                  label={
                                    item.status === "NEW"
                                      ? "신규 등록"
                                      : item.status === "DUPLICATE"
                                        ? item.match_reason === "LINKED"
                                          ? "기존 연동 중복"
                                          : "전화번호 중복"
                                        : "전화번호 없음"
                                  }
                                  color={
                                    item.status === "NEW"
                                      ? "success"
                                      : item.status === "DUPLICATE"
                                        ? "warning"
                                        : "default"
                                  }
                                  icon={
                                    item.status === "DUPLICATE" ? <WarningAmberRoundedIcon /> : undefined
                                  }
                                />
                                <strong>{p.name || item.customer_name}</strong>
                                {p.nickname && (
                                  <span className="crm-google-nickname-badge">
                                    닉네임: {p.nickname}
                                  </span>
                                )}
                                {p.phone && <span className="crm-google-phone">{p.phone}</span>}
                              </div>

                              {item.status === "DUPLICATE" && (
                                <ToggleButtonGroup
                                  exclusive
                                  size="small"
                                  value={action === "UPDATE" ? "UPDATE" : "SKIP"}
                                  onChange={(_, val) => {
                                    if (val) setItemAction(item.customer_id, val);
                                  }}
                                >
                                  <ToggleButton value="SKIP">건너뛰기(유지)</ToggleButton>
                                  <ToggleButton value="UPDATE" color="warning">
                                    업데이트(덮어쓰기)
                                  </ToggleButton>
                                </ToggleButtonGroup>
                              )}
                            </div>

                            {item.status === "DUPLICATE" && e && (
                              <div className="crm-google-compare-grid">
                                <div className="crm-google-compare-col">
                                  <span className="crm-google-compare-label">구글 기존 연락처</span>
                                  <div>
                                    <strong>이름:</strong> {e.name || "—"}
                                  </div>
                                  <div>
                                    <strong>닉네임:</strong> {e.nickname || "—"}
                                  </div>
                                  <div>
                                    <strong>전화번호:</strong>{" "}
                                    {e.phones?.length ? e.phones.join(", ") : "—"}
                                  </div>
                                  {(e.address || e.birthday || e.memo) && (
                                    <div className="crm-google-extra-line">
                                      {[e.birthday, e.address, e.memo].filter(Boolean).join(" · ")}
                                    </div>
                                  )}
                                </div>
                                <div className="crm-google-compare-col crm-google-compare-col--proposed">
                                  <span className="crm-google-compare-label">보조개 고객 (반영 예정)</span>
                                  <div>
                                    <strong>이름:</strong> {p.name || "—"}
                                  </div>
                                  <div>
                                    <strong>닉네임:</strong> {p.nickname || "—"}
                                  </div>
                                  <div>
                                    <strong>전화번호:</strong> {p.phone || "—"}
                                  </div>
                                  {(p.birthday || p.address || p.memo || p.groups?.length > 0) && (
                                    <div className="crm-google-extra-line">
                                      {[
                                        p.birthday,
                                        p.address,
                                        p.memo,
                                        p.groups?.length ? `그룹: ${p.groups.join(", ")}` : "",
                                      ]
                                        .filter(Boolean)
                                        .join(" · ")}
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}

                            {item.status === "NEW" &&
                              (p.birthday || p.address || p.memo || p.groups?.length > 0) && (
                                <div className="crm-google-new-extras">
                                  {[
                                    p.birthday ? `생년월일 ${p.birthday}` : "",
                                    p.address ? `주소 ${p.address}` : "",
                                    p.memo ? `메모 ${p.memo}` : "",
                                    p.groups?.length ? `라벨: ${p.groups.join(", ")}` : "",
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </div>
                              )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : null}
              </section>
            )}
          </Stack>
        )}
      </DialogContent>

      <DialogActions
        className="crm-google-modal-actions"
        sx={{ px: { xs: 2, sm: 3 }, py: { xs: 1.5, sm: 2 }, borderTop: "1px solid var(--cr-line)" }}
      >
        {status?.connected && activeTab === "export" && selectedIds.length > 0 && preview && !syncResult && (
          <Typography variant="caption" color="text.secondary" sx={{ mr: { xs: 0, sm: "auto" }, fontWeight: 700 }}>
            신규 {actionCounts.create}건 · 업데이트 {actionCounts.update}건 · 건너뛰기{" "}
            {actionCounts.skip}건
          </Typography>
        )}
        <Button size={mobile ? "small" : "medium"} onClick={onClose} data-disabled-reason="연결을 해제하고 있습니다. 완료 후 다시 시도해 주세요." disabled={syncing || disconnecting}>
          닫기
        </Button>
        {status?.connected && activeTab === "export" && selectedIds.length > 0 && preview && !syncResult && (
          <Button
            size={mobile ? "small" : "medium"}
            variant="contained"
            className="crm-customer-primary"
            startIcon={syncing ? <CircularProgress size={14} color="inherit" /> : <SyncRoundedIcon />}
            data-disabled-reason={syncing || previewLoading ? '연락처를 확인하고 있습니다.' : '동기화할 연락처가 없습니다.'} disabled={syncing || previewLoading || actionCounts.active === 0}
            onClick={handleExecuteSync}
          >
            {syncing ? "동기화 중…" : `구글 연락처에 동기화 (${actionCounts.active}건)`}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
