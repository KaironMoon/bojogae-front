import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import FolderSharedOutlinedIcon from "@mui/icons-material/FolderSharedOutlined";
import OpenInNewOutlinedIcon from "@mui/icons-material/OpenInNewOutlined";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import UploadFileOutlinedIcon from "@mui/icons-material/UploadFileOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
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
  InputAdornment,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";

import { Page, Panel, Pages, Empty } from "./CrmShared";
import { dateTime } from "./crm-utils";
import {
  crmDocumentVaultDelete,
  crmDocumentVaultFetchBlob,
  crmDocumentVaultFileUrl,
  crmDocumentVaultList,
  crmDocumentVaultUpdate,
  crmDocumentVaultUpload,
  crmError,
  crmGet,
} from "@/services/crm-service";
import {
  crmPortalDocumentVisibility,
  crmPortalSetDocumentVisibility,
  portalError,
} from "@/services/customer-portal-service";

const ClaimPdfPreview = lazy(() => import("@/pages/claims/ClaimPdfPreview"));
const CrmCustomerPickerDialog = lazy(() =>
  import("@/pages/insurer-automation/CrmCustomerPickerDialog"),
);

const SOURCE_FILTER_OPTIONS = [
  { value: "", label: "전체 출처" },
  { value: "KB_COVERAGE_ANALYSIS", label: "KB 보장분석 (자동수집)" },
  { value: "INSURER_AUTO", label: "보험사 자동수집" },
  { value: "MANUAL_UPLOAD", label: "설계사 직접 업로드" },
];

function formatFileSize(bytes) {
  const num = Number(bytes || 0);
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export default function CustomerDocumentVaultPage() {
  const isMobile = useMediaQuery("(max-width: 767px)");
  const [searchParams, setSearchParams] = useSearchParams();
  const customerIdParam = searchParams.get("customerId") || "";
  const docIdParam = searchParams.get("docId") || "";

  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [sourceType, setSourceType] = useState("");
  const [page, setPage] = useState(1);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [customerFilterName, setCustomerFilterName] = useState("");
  const [portalVisibility, setPortalVisibility] = useState({});
  const [toast, setToast] = useState({ open: false, severity: "success", message: "" });

  // Preview dialog state
  const [previewDoc, setPreviewDoc] = useState(null);
  const [previewBlob, setPreviewBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const autoOpenedDocRef = useRef("");

  // Upload dialog state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCustomerId, setUploadCustomerId] = useState(
    customerIdParam ? Number(customerIdParam) : null,
  );
  const [uploadCustomerName, setUploadCustomerName] = useState("");
  const [uploadMemo, setUploadMemo] = useState("");
  const [uploadPickerOpen, setUploadPickerOpen] = useState(false);

  // Edit dialog state
  const [editTarget, setEditTarget] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCustomerId, setEditCustomerId] = useState(null);
  const [editCustomerName, setEditCustomerName] = useState("");
  const [editMemo, setEditMemo] = useState("");
  const [editPickerOpen, setEditPickerOpen] = useState(false);

  // Delete dialog state
  const [deleteTarget, setDeleteTarget] = useState(null);

  const notify = useCallback((severity, message) => {
    setToast({ open: true, severity, message });
  }, []);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {
        page,
        page_size: 20,
      };
      if (q) params.q = q;
      if (sourceType) params.source_type = sourceType;
      if (customerIdParam) params.customer_id = Number(customerIdParam);
      const res = await crmDocumentVaultList(params);
      setData(res);
      crmPortalDocumentVisibility(customerIdParam ? Number(customerIdParam) : null)
        .then((v) => setPortalVisibility(v?.visibility || {}))
        .catch(() => {});
    } catch (err) {
      setError(crmError(err));
    } finally {
      setLoading(false);
    }
  }, [page, q, sourceType, customerIdParam]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  useEffect(() => {
    if (!customerIdParam) {
      setCustomerFilterName("");
      return undefined;
    }
    let active = true;
    crmGet(`/customers/${customerIdParam}`)
      .then((res) => {
        if (active && res?.name) {
          setCustomerFilterName(res.name);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [customerIdParam]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const openPreview = useCallback(
    async (doc) => {
      setPreviewDoc(doc);
      setPreviewBlob(null);
      setPreviewError("");
      setPreviewLoading(true);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl("");
      }
      try {
        const blob = await crmDocumentVaultFetchBlob(doc.id);
        setPreviewBlob(blob);
        if (!String(doc.content_type || "").includes("pdf")) {
          setPreviewUrl(URL.createObjectURL(blob));
        }
      } catch (err) {
        setPreviewError(crmError(err));
      } finally {
        setPreviewLoading(false);
      }
    },
    [previewUrl],
  );

  useEffect(() => {
    if (!docIdParam || autoOpenedDocRef.current === docIdParam) return;
    const matched = (data?.items || []).find((item) => item.id === docIdParam);
    if (matched) {
      autoOpenedDocRef.current = docIdParam;
      openPreview(matched);
      return;
    }
    if (!loading && data) {
      autoOpenedDocRef.current = docIdParam;
      crmDocumentVaultList({ doc_id: docIdParam, page_size: 1 })
        .then((res) => {
          const item = res?.items?.[0];
          if (item) openPreview(item);
        })
        .catch(() => {});
    }
  }, [docIdParam, data, loading, openPreview]);

  const closePreview = () => {
    setPreviewDoc(null);
    setPreviewBlob(null);
    setPreviewError("");
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl("");
    }
  };

  const handleOpenUpload = () => {
    setUploadFile(null);
    setUploadTitle("");
    setUploadCustomerId(customerIdParam ? Number(customerIdParam) : null);
    setUploadCustomerName(customerFilterName || "");
    setUploadMemo("");
    setUploadOpen(true);
  };

  const handleSubmitUpload = async (e) => {
    e.preventDefault();
    if (!uploadFile) {
      notify("warning", "업로드할 PDF 또는 이미지 파일을 선택해 주세요.");
      return;
    }
    setBusy(true);
    try {
      await crmDocumentVaultUpload({
        file: uploadFile,
        title: uploadTitle.trim() || uploadFile.name,
        customerId: uploadCustomerId,
        customerName: uploadCustomerName.trim(),
        memo: uploadMemo.trim(),
      });
      setUploadOpen(false);
      notify("success", "고객 문서함에 문서를 저장했습니다.");
      setPage(1);
      await loadDocuments();
    } catch (err) {
      notify("error", crmError(err));
    } finally {
      setBusy(false);
    }
  };

  const openEditDialog = (doc) => {
    setEditTarget(doc);
    setEditTitle(doc.title || "");
    setEditCustomerId(doc.customer_id || null);
    setEditCustomerName(doc.customer_name || "");
    setEditMemo(doc.memo || "");
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setBusy(true);
    try {
      await crmDocumentVaultUpdate(editTarget.id, {
        title: editTitle.trim(),
        customer_id: editCustomerId || null,
        customer_name: editCustomerName.trim(),
        memo: editMemo.trim(),
      });
      setEditTarget(null);
      notify("success", "문서 정보를 수정했습니다.");
      await loadDocuments();
    } catch (err) {
      notify("error", crmError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await crmDocumentVaultDelete(deleteTarget.id);
      if (previewDoc?.id === deleteTarget.id) {
        closePreview();
      }
      setDeleteTarget(null);
      notify("success", "문서를 삭제했습니다.");
      await loadDocuments();
    } catch (err) {
      notify("error", crmError(err));
    } finally {
      setBusy(false);
    }
  };

  const clearCustomerFilter = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("customerId");
    next.delete("docId");
    setSearchParams(next);
    setPage(1);
  };

  const summary = data?.summary || { total: 0, auto_count: 0, manual_count: 0 };
  const items = data?.items || [];

  return (
    <Page
      title="고객 문서함"
      description="KB손해보험 보장분석 PDF 등 자동 수집 문서와 직접 업로드한 고객 문서를 안전하게 보관·조회합니다."
      actions={
        <>
          <Button
            variant="outlined"
            startIcon={<RefreshOutlinedIcon />}
            onClick={loadDocuments}
            data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={loading || busy}
          >
            새로고침
          </Button>
          <Button
            variant="contained"
            startIcon={<UploadFileOutlinedIcon />}
            onClick={handleOpenUpload}
            aria-busy={busy} disabled={busy}
          >
            문서 업로드
          </Button>
        </>
      }
    >
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap mb={2}>
        <Chip
          icon={<FolderSharedOutlinedIcon />}
          label={`전체 문서 ${summary.total}건`}
          color="primary"
          variant="outlined"
        />
        <Chip
          label={`자동 수집 ${summary.auto_count}건`}
          color="info"
          variant="outlined"
        />
        <Chip
          label={`직접 업로드 ${summary.manual_count}건`}
          color="default"
          variant="outlined"
        />
        {customerIdParam && (
          <Chip
            icon={<PersonOutlineIcon />}
            label={`고객 필터: ${customerFilterName || `#${customerIdParam}`}`}
            color="secondary"
            onDelete={clearCustomerFilter}
          />
        )}
      </Stack>

      <Panel sx={{ mb: 2 }}>
        <Stack
          component="form"
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          alignItems={{ xs: "stretch", sm: "center" }}
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setQ(qInput.trim());
          }}
        >
          <TextField
            size="small"
            fullWidth
            placeholder="고객명, 문서 제목, 파일명, 메모 검색"
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchOutlinedIcon fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
          <TextField
            select
            size="small"
            label="문서 출처"
            value={sourceType}
            onChange={(e) => {
              setPage(1);
              setSourceType(e.target.value);
            }}
            sx={{ minWidth: { sm: 210 } }}
          >
            {SOURCE_FILTER_OPTIONS.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </TextField>
          <Button type="submit" variant="contained" sx={{ flexShrink: 0 }}>
            검색
          </Button>
          {(q || sourceType || customerIdParam) && (
            <Button
              variant="text"
              sx={{ flexShrink: 0 }}
              onClick={() => {
                setQInput("");
                setQ("");
                setSourceType("");
                clearCustomerFilter();
              }}
            >
              초기화
            </Button>
          )}
        </Stack>
      </Panel>

      {error && (
        <Alert
          severity="warning"
          sx={{ mb: 2 }}
          action={<Button onClick={loadDocuments}>새로고침</Button>}
        >
          {error}
        </Alert>
      )}

      {loading && !data ? (
        <Box sx={{ py: 6, textAlign: "center" }}>
          <CircularProgress size={28} />
        </Box>
      ) : items.length === 0 ? (
        <Empty
          text="저장된 고객 문서가 없습니다."
          hint="KB손해보험 고객등록 신청 시 '보장분석 PDF 다운로드'를 선택하거나, 상단 [문서 업로드] 버튼으로 고객 PDF/이미지를 추가해 주세요."
        />
      ) : (
        <Stack spacing={1.5}>
          {items.map((doc) => {
            const isAuto = doc.source_type !== "MANUAL_UPLOAD";
            return (
              <Paper
                key={doc.id}
                variant="outlined"
                sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2.5 }}
              >
                <Stack
                  direction={{ xs: "column", md: "row" }}
                  justifyContent="space-between"
                  alignItems={{ xs: "stretch", md: "center" }}
                  spacing={1.5}
                >
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap mb={0.75}>
                      <Chip
                        size="small"
                        color={isAuto ? "info" : "default"}
                        label={doc.source_label || doc.source_type}
                      />
                      {doc.insurer_name && (
                        <Chip size="small" variant="outlined" color="warning" label={doc.insurer_name} />
                      )}
                      {doc.customer_id ? (
                        <>
                          <Chip
                            size="small"
                            color="success"
                            variant="outlined"
                            icon={<PersonOutlineIcon />}
                            label={doc.customer_name || `고객 #${doc.customer_id}`}
                            component={Link}
                            to={`/crm/customers/${doc.customer_id}`}
                            clickable
                          />
                          <Chip
                            size="small"
                            color={portalVisibility[doc.id] ? "primary" : "default"}
                            variant={portalVisibility[doc.id] ? "filled" : "outlined"}
                            label={portalVisibility[doc.id] ? "포털 공개 중" : "포털 비공개"}
                            clickable
                            onClick={async () => {
                              const nextVisible = !portalVisibility[doc.id];
                              try {
                                await crmPortalSetDocumentVisibility(doc.id, nextVisible, doc.customer_id);
                                setPortalVisibility((prev) => ({ ...prev, [doc.id]: nextVisible }));
                                notify("success", nextVisible ? "고객 포털에 문서를 공개했습니다." : "고객 포털 공개를 해제했습니다.");
                              } catch (err) {
                                notify("error", portalError(err));
                              }
                            }}
                          />
                        </>
                      ) : doc.customer_name ? (
                        <Chip
                          size="small"
                          variant="outlined"
                          icon={<PersonOutlineIcon />}
                          label={`${doc.customer_name} (CRM 미연결)`}
                        />
                      ) : (
                        <Chip size="small" variant="outlined" label="고객 미지정" />
                      )}
                      {doc.page_count ? (
                        <Chip
                          size="small"
                          variant="outlined"
                          icon={<PictureAsPdfOutlinedIcon />}
                          label={`${doc.page_count}p`}
                        />
                      ) : null}
                    </Stack>

                    <Typography variant="subtitle1" fontWeight={800} sx={{ wordBreak: "break-word" }}>
                      {doc.title || doc.original_filename}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.25 }}>
                      {doc.original_filename} · {formatFileSize(doc.file_size)} · 저장일{" "}
                      {dateTime(doc.created_at)}
                    </Typography>
                    {doc.memo && (
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
                        {doc.memo}
                      </Typography>
                    )}
                  </Box>

                  <Stack
                    direction="row"
                    spacing={1}
                    flexWrap="wrap"
                    useFlexGap
                    sx={{
                      flexShrink: 0,
                      "& .MuiButton-root": { flex: { xs: "1 1 auto", sm: "0 0 auto" } },
                    }}
                  >
                    <Button
                      size="small"
                      variant="contained"
                      startIcon={<VisibilityOutlinedIcon />}
                      onClick={() => openPreview(doc)}
                      aria-busy={busy} disabled={busy}
                    >
                      미리보기
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      component="a"
                      href={crmDocumentVaultFileUrl(doc.id, "attachment")}
                      target="_blank"
                      rel="noopener noreferrer"
                      startIcon={<DownloadRoundedIcon />}
                    >
                      다운로드
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<EditOutlinedIcon />}
                      onClick={() => openEditDialog(doc)}
                      aria-busy={busy} disabled={busy}
                    >
                      수정·연결
                    </Button>
                    <Button
                      size="small"
                      color="error"
                      variant="outlined"
                      startIcon={<DeleteOutlineIcon />}
                      onClick={() => setDeleteTarget(doc)}
                      aria-busy={busy} disabled={busy}
                    >
                      삭제
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            );
          })}
        </Stack>
      )}

      <Pages data={data} onChange={setPage} />

      {/* Preview Dialog */}
      <Dialog
        open={Boolean(previewDoc)}
        onClose={closePreview}
        fullWidth
        maxWidth="md"
        fullScreen={isMobile}
      >
        <DialogTitle>
          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h6" fontWeight={800} noWrap>
                {previewDoc?.title || previewDoc?.original_filename}
              </Typography>
              {previewDoc?.customer_name && (
                <Typography variant="caption" color="text.secondary">
                  고객: {previewDoc.customer_name}
                </Typography>
              )}
            </Box>
            {previewDoc && (
              <Button
                size="small"
                variant="outlined"
                component="a"
                href={crmDocumentVaultFileUrl(previewDoc.id, "attachment")}
                target="_blank"
                rel="noopener noreferrer"
                startIcon={<OpenInNewOutlinedIcon />}
              >
                다운로드
              </Button>
            )}
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          {previewLoading && (
            <Box sx={{ py: 6, textAlign: "center" }}>
              <CircularProgress size={28} />
            </Box>
          )}
          {previewError && <Alert severity="error">{previewError}</Alert>}
          {!previewLoading && !previewError && previewBlob && previewDoc && (
            String(previewDoc.content_type || "").includes("pdf") ? (
              <Suspense
                fallback={
                  <Box sx={{ py: 4, textAlign: "center" }}>
                    <CircularProgress size={24} />
                  </Box>
                }
              >
                <ClaimPdfPreview blob={previewBlob} name={previewDoc.original_filename} />
              </Suspense>
            ) : previewUrl ? (
              <Box sx={{ textAlign: "center" }}>
                <img
                  src={previewUrl}
                  alt={previewDoc.title || previewDoc.original_filename}
                  style={{ maxWidth: "100%", borderRadius: 8 }}
                />
              </Box>
            ) : null
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={closePreview}>닫기</Button>
        </DialogActions>
      </Dialog>

      {/* Upload Dialog */}
      <Dialog
        open={uploadOpen}
        onClose={busy ? undefined : () => setUploadOpen(false)}
        fullWidth
        maxWidth="sm"
        fullScreen={isMobile}
      >
        <Box component="form" onSubmit={handleSubmitUpload}>
          <DialogTitle fontWeight={800}>고객 문서함 업로드</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2} sx={{ pt: 0.5 }}>
              <Box>
                <Button variant="outlined" component="label" data-guide-field="upload" startIcon={<UploadFileOutlinedIcon />}>
                  {uploadFile ? `선택됨: ${uploadFile.name}` : "PDF / 이미지 파일 선택 (최대 50MB)"}
                  <input
                    hidden
                    type="file"
                    accept="application/pdf,image/png,image/jpeg"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setUploadFile(f);
                      if (f && !uploadTitle.trim()) {
                        setUploadTitle(f.name.replace(/\.[^.]+$/, ""));
                      }
                    }}
                  />
                </Button>
              </Box>
              <TextField
                label="문서 제목"
                size="small"
                fullWidth
                required
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="예: 홍길동 KB 보장분석 결과지"
                disabled={busy}
              />
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }}>
                <TextField
                  label="고객명 (선택)"
                  size="small"
                  fullWidth
                  value={uploadCustomerName}
                  onChange={(e) => {
                    setUploadCustomerName(e.target.value);
                    if (uploadCustomerId) setUploadCustomerId(null);
                  }}
                  placeholder="고객명 입력 또는 CRM 고객 선택"
                  disabled={busy}
                />
                <Button
                  variant="outlined"
                  sx={{ flexShrink: 0 }}
                  onClick={() => setUploadPickerOpen(true)}
                  aria-busy={busy} disabled={busy}
                >
                  내 고객 선택
                </Button>
              </Stack>
              {uploadCustomerId && (
                <Chip
                  size="small"
                  color="success"
                  variant="outlined"
                  label={`CRM 고객 연결됨: ${uploadCustomerName || `#${uploadCustomerId}`}`}
                  onDelete={() => setUploadCustomerId(null)}
                />
              )}
              <TextField
                label="메모 (선택)"
                size="small"
                fullWidth
                multiline
                minRows={2}
                value={uploadMemo}
                onChange={(e) => setUploadMemo(e.target.value)}
                disabled={busy}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setUploadOpen(false)} aria-busy={busy} disabled={busy}>
              취소
            </Button>
            <Button type="submit" variant="contained" aria-busy={Boolean(busy)} data-disabled-reason="파일을 먼저 선택해 주세요." data-focus-field="upload" disabled={busy || !uploadFile}>
              {busy ? "업로드 중..." : "문서함에 저장"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Edit / Link Dialog */}
      <Dialog
        open={Boolean(editTarget)}
        onClose={busy ? undefined : () => setEditTarget(null)}
        fullWidth
        maxWidth="sm"
        fullScreen={isMobile}
      >
        <Box component="form" onSubmit={handleSaveEdit}>
          <DialogTitle fontWeight={800}>문서 정보 수정 · 고객 연결</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2} sx={{ pt: 0.5 }}>
              <TextField
                label="문서 제목"
                size="small"
                fullWidth
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                disabled={busy}
              />
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }}>
                <TextField
                  label="고객명"
                  size="small"
                  fullWidth
                  value={editCustomerName}
                  onChange={(e) => setEditCustomerName(e.target.value)}
                  disabled={busy}
                />
                <Button
                  variant="outlined"
                  sx={{ flexShrink: 0 }}
                  onClick={() => setEditPickerOpen(true)}
                  aria-busy={busy} disabled={busy}
                >
                  내 고객 선택
                </Button>
              </Stack>
              {editCustomerId && (
                <Chip
                  size="small"
                  color="success"
                  variant="outlined"
                  label={`CRM 고객 연결됨: ${editCustomerName || `#${editCustomerId}`}`}
                  onDelete={() => setEditCustomerId(null)}
                />
              )}
              <TextField
                label="메모"
                size="small"
                fullWidth
                multiline
                minRows={2}
                value={editMemo}
                onChange={(e) => setEditMemo(e.target.value)}
                disabled={busy}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setEditTarget(null)} aria-busy={busy} disabled={busy}>
              취소
            </Button>
            <Button type="submit" variant="contained" aria-busy={busy} disabled={busy}>
              {busy ? "저장 중..." : "저장"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onClose={busy ? undefined : () => setDeleteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={800}>문서를 삭제할까요?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            <strong>{deleteTarget?.title || deleteTarget?.original_filename}</strong> 문서가 고객 문서함에서 영구 삭제됩니다.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)} aria-busy={busy} disabled={busy}>
            취소
          </Button>
          <Button variant="contained" color="error" onClick={handleConfirmDelete} aria-busy={busy} disabled={busy}>
            {busy ? "삭제 중..." : "삭제"}
          </Button>
        </DialogActions>
      </Dialog>

      <Suspense fallback={null}>
        {uploadPickerOpen && (
          <CrmCustomerPickerDialog
            open={uploadPickerOpen}
            onClose={() => setUploadPickerOpen(false)}
            onSelect={(detail) => {
              setUploadCustomerId(detail?.id || null);
              setUploadCustomerName(detail?.name || "");
              setUploadPickerOpen(false);
            }}
          />
        )}
        {editPickerOpen && (
          <CrmCustomerPickerDialog
            open={editPickerOpen}
            onClose={() => setEditPickerOpen(false)}
            onSelect={(detail) => {
              setEditCustomerId(detail?.id || null);
              setEditCustomerName(detail?.name || "");
              setEditPickerOpen(false);
            }}
          />
        )}
      </Suspense>

      <Snackbar
        open={toast.open}
        autoHideDuration={4000}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          severity={toast.severity}
          variant="filled"
          onClose={() => setToast((prev) => ({ ...prev, open: false }))}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Page>
  );
}
