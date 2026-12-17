import AddRoundedIcon from "@mui/icons-material/AddRounded";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import GavelRoundedIcon from "@mui/icons-material/GavelRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";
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
  FormControlLabel,
  Paper,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useCallback, useEffect, useState } from "react";
import ko from "suneditor/src/lang/ko";
import SunEditor from "suneditor-react";
import "suneditor/dist/css/suneditor.min.css";

import BoardContent from "@/pages/boards/BoardContent";
import "@/pages/boards/boards.css";
import policyDocuments from "@/pages/policy/policyContent";
import { sanitizeBoardHtml } from "@/services/board-html";
import { policyDocumentToHtml, policyNoticeToText } from "@/services/policy-html";
import {
  POLICY_KINDS,
  activateAdminPolicy,
  createAdminPolicy,
  deleteAdminPolicy,
  listAdminPolicies,
  policyError,
  policyKindLabel,
  updateAdminPolicy,
} from "@/services/policy-service";

const EDITOR_OPTIONS = {
  height: "460px",
  minHeight: "320px",
  buttonList: [
    ["undo", "redo"],
    ["formatBlock", "fontSize"],
    ["bold", "underline", "italic", "strike"],
    ["fontColor", "hiliteColor", "removeFormat"],
    ["align", "list", "outdent", "indent"],
    ["table", "link", "horizontalRule", "blockquote"],
    ["fullScreen", "showBlocks", "codeView"],
  ],
};

function todayIsoDate() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function todayVersionLabel() {
  return todayIsoDate().replaceAll("-", ".");
}

function formatDateTime(value) {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" });
}

function buildEmptyForm(kind, prefillFromDefault = false) {
  const defaultDoc = policyDocuments[kind];
  return {
    version_label: todayVersionLabel(),
    effective_at: todayIsoDate(),
    title: policyKindLabel(kind),
    notice: prefillFromDefault ? policyNoticeToText(defaultDoc) : "",
    content: prefillFromDefault ? policyDocumentToHtml(defaultDoc) : "",
    change_note: prefillFromDefault ? "기존 기본 문서 불러오기 등록" : "",
    is_active: true,
  };
}

export default function AdminPoliciesPage() {
  const [kind, setKind] = useState("terms");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [form, setForm] = useState(() => buildEmptyForm("terms", false));

  const [previewDoc, setPreviewDoc] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async (targetKind = kind) => {
    setLoading(true);
    setError("");
    try {
      const res = await listAdminPolicies(targetKind);
      setItems(res?.items || []);
    } catch (err) {
      setError(policyError(err));
    } finally {
      setLoading(false);
    }
  }, [kind]);

  useEffect(() => {
    load(kind);
  }, [kind, load]);

  const openCreate = (prefillFromDefault = false) => {
    setEditingId(null);
    setForm(buildEmptyForm(kind, prefillFromDefault));
    setEditorKey((k) => k + 1);
    setError("");
    setEditorOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      version_label: item.version_label || "",
      effective_at: item.effective_at || "",
      title: item.title || policyKindLabel(kind),
      notice: item.notice || "",
      content: item.content_format === "HTML" ? sanitizeBoardHtml(item.content) : item.content || "",
      change_note: item.change_note || "",
      is_active: Boolean(item.is_active),
    });
    setEditorKey((k) => k + 1);
    setError("");
    setEditorOpen(true);
  };

  const loadDefaultIntoEditor = () => {
    const defaultDoc = policyDocuments[kind];
    setForm((current) => ({
      ...current,
      title: current.title || policyKindLabel(kind),
      notice: policyNoticeToText(defaultDoc),
      content: policyDocumentToHtml(defaultDoc),
    }));
    setEditorKey((k) => k + 1);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!form.version_label.trim() || !form.title.trim() || !form.content.trim()) {
      setError("버전명, 제목, 본문 내용을 모두 입력해 주세요.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    const payload = {
      version_label: form.version_label.trim(),
      title: form.title.trim(),
      notice: form.notice.trim(),
      content: form.content,
      content_format: "HTML",
      change_note: form.change_note.trim(),
      effective_at: form.effective_at || null,
      is_active: Boolean(form.is_active),
    };
    try {
      if (editingId) {
        await updateAdminPolicy(kind, editingId, payload);
        setMessage(`${policyKindLabel(kind)} (${payload.version_label}) 버전을 수정했습니다.`);
      } else {
        await createAdminPolicy(kind, payload);
        setMessage(`${policyKindLabel(kind)} (${payload.version_label}) 새 버전을 등록했습니다.`);
      }
      setEditorOpen(false);
      await load(kind);
    } catch (err) {
      setError(policyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleActivate = async (item) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await activateAdminPolicy(kind, item.id);
      setMessage(`${policyKindLabel(kind)} '${item.version_label}' 버전을 현재 공개 버전으로 적용했습니다.`);
      await load(kind);
    } catch (err) {
      setError(policyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await deleteAdminPolicy(kind, deleteTarget.id);
      setMessage(`'${deleteTarget.version_label}' 버전을 삭제했습니다.`);
      setDeleteTarget(null);
      await load(kind);
    } catch (err) {
      setError(policyError(err));
    } finally {
      setBusy(false);
    }
  };

  const currentMeta = POLICY_KINDS.find((entry) => entry.value === kind) || POLICY_KINDS[0];

  return (
    <Box sx={{ maxWidth: 1120, mx: "auto", px: { xs: 2, sm: 3 }, py: { xs: 2.5, sm: 4 } }}>
      <Paper
        elevation={0}
        sx={{
          p: { xs: 2.5, sm: 3.5 },
          mb: 3,
          borderRadius: "20px",
          border: "1px solid #e2e8f0",
          bgcolor: "#ffffff",
        }}
      >
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={2}
          alignItems={{ xs: "stretch", md: "center" }}
          justifyContent="space-between"
        >
          <Box>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}>
              {kind === "terms" ? (
                <GavelRoundedIcon sx={{ color: "#006e43" }} />
              ) : (
                <ShieldOutlinedIcon sx={{ color: "#006e43" }} />
              )}
              <Chip
                size="small"
                label="POLICY CMS"
                sx={{ bgcolor: "#ecfdf5", color: "#006e43", fontWeight: 850, fontSize: 11 }}
              />
            </Stack>
            <Typography variant="h5" fontWeight={900} letterSpacing="-0.02em">
              약관·정책 관리
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              서비스이용약관과 개인정보처리방침을 프론트엔드 재배포 없이 버전별로 등록·수정·적용합니다.
            </Typography>
          </Box>

          <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
            <Button
              component="a"
              href={currentMeta.path}
              target="_blank"
              rel="noopener noreferrer"
              variant="outlined"
              endIcon={<OpenInNewRoundedIcon />}
              sx={{ borderRadius: "10px", fontWeight: 750 }}
            >
              공개 페이지 보기 ({currentMeta.path})
            </Button>
            <Button
              variant="contained"
              startIcon={<AddRoundedIcon />}
              onClick={() => openCreate(items.length === 0)}
              sx={{
                borderRadius: "10px",
                fontWeight: 800,
                bgcolor: "#03C75A",
                "&:hover": { bgcolor: "#00A84B" },
              }}
            >
              새 버전 작성
            </Button>
          </Stack>
        </Stack>

        <Tabs
          value={kind}
          onChange={(_, nextKind) => {
            setMessage("");
            setError("");
            setKind(nextKind);
          }}
          sx={{ mt: 2.5, borderBottom: "1px solid #e2e8f0" }}
        >
          {POLICY_KINDS.map((entry) => (
            <Tab key={entry.value} value={entry.value} label={entry.label} sx={{ fontWeight: 850 }} />
          ))}
        </Tabs>
      </Paper>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>{error}</Alert>}
      {message && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMessage("")}>{message}</Alert>}

      {loading ? (
        <Box sx={{ py: 8, display: "grid", placeItems: "center" }}>
          <CircularProgress />
        </Box>
      ) : items.length === 0 ? (
        <Paper
          elevation={0}
          sx={{
            p: { xs: 3, sm: 4 },
            borderRadius: "18px",
            border: "1px dashed #cbd5e1",
            bgcolor: "#ffffff",
            textAlign: "center",
          }}
        >
          <Typography fontWeight={850} fontSize={17} color="#0f172a">
            아직 DB에 등록된 {currentMeta.label} 버전이 없습니다.
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: 560, mx: "auto", lineHeight: 1.7 }}>
            현재 공개 페이지({currentMeta.path})는 기본 번들 문서를 표시하고 있습니다. 아래 버튼을 누르면 현재 기본
            문서 내용을 에디터로 그대로 불러와 첫 번째 DB 버전으로 등록할 수 있습니다.
          </Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} justifyContent="center" sx={{ mt: 2.5 }}>
            <Button
              variant="contained"
              startIcon={<DownloadRoundedIcon />}
              onClick={() => openCreate(true)}
              sx={{
                borderRadius: "10px",
                fontWeight: 800,
                bgcolor: "#03C75A",
                "&:hover": { bgcolor: "#00A84B" },
              }}
            >
              현재 기본 문서 불러와서 등록하기
            </Button>
            <Button variant="outlined" onClick={() => openCreate(false)} sx={{ borderRadius: "10px", fontWeight: 750 }}>
              빈 문서로 새로 작성
            </Button>
          </Stack>
        </Paper>
      ) : (
        <Stack spacing={1.75}>
          {items.map((item) => (
            <Paper
              key={item.id}
              elevation={0}
              sx={{
                p: { xs: 2, sm: 2.5 },
                borderRadius: "16px",
                border: "1px solid",
                borderColor: item.is_active ? "#03C75A" : "#e2e8f0",
                bgcolor: item.is_active ? "#f0fdf4" : "#ffffff",
              }}
            >
              <Stack
                direction={{ xs: "column", md: "row" }}
                spacing={2}
                alignItems={{ xs: "stretch", md: "center" }}
                justifyContent="space-between"
              >
                <Box sx={{ minWidth: 0 }}>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ mb: 0.75 }}>
                    <Chip
                      size="small"
                      label={item.is_active ? "현재 적용 중" : "보관 버전"}
                      color={item.is_active ? "success" : "default"}
                      variant={item.is_active ? "filled" : "outlined"}
                      sx={{ fontWeight: 800 }}
                    />
                    <Chip size="small" label={`버전 ${item.version_label}`} variant="outlined" sx={{ fontWeight: 750 }} />
                    {item.effective_at && (
                      <Typography variant="caption" color="text.secondary" fontWeight={700}>
                        시행일: {item.effective_at}
                      </Typography>
                    )}
                    <Typography variant="caption" color="text.disabled">
                      수정: {formatDateTime(item.updated_at)}
                    </Typography>
                  </Stack>
                  <Typography fontWeight={850} fontSize={16.5} color="#0f172a">
                    {item.title}
                  </Typography>
                  {item.change_note && (
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                      개정 메모: {item.change_note}
                    </Typography>
                  )}
                </Box>

                <Stack direction="row" spacing={1} flexWrap="wrap" justifyContent={{ xs: "flex-start", md: "flex-end" }}>
                  {!item.is_active && (
                    <Button
                      size="small"
                      variant="contained"
                      color="success"
                      aria-busy={busy} disabled={busy}
                      startIcon={<CheckCircleOutlineRoundedIcon />}
                      onClick={() => handleActivate(item)}
                      sx={{ borderRadius: "9px", fontWeight: 750 }}
                    >
                      적용하기
                    </Button>
                  )}
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<VisibilityOutlinedIcon />}
                    onClick={() => setPreviewDoc(item)}
                    sx={{ borderRadius: "9px", fontWeight: 700 }}
                  >
                    미리보기
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<EditOutlinedIcon />}
                    onClick={() => openEdit(item)}
                    sx={{ borderRadius: "9px", fontWeight: 700 }}
                  >
                    수정
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    aria-busy={busy} disabled={busy}
                    startIcon={<DeleteOutlineRoundedIcon />}
                    onClick={() => setDeleteTarget(item)}
                    sx={{ borderRadius: "9px", fontWeight: 700 }}
                  >
                    삭제
                  </Button>
                </Stack>
              </Stack>
            </Paper>
          ))}
        </Stack>
      )}

      {/* Editor Dialog */}
      <Dialog
        open={editorOpen}
        onClose={() => !busy && setEditorOpen(false)}
        fullWidth
        maxWidth="lg"
        aria-labelledby="policy-editor-title"
      >
        <Box component="form" onSubmit={handleSave}>
          <DialogTitle id="policy-editor-title" sx={{ fontWeight: 900, borderBottom: "1px solid #e2e8f0" }}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ xs: "flex-start", sm: "center" }} justifyContent="space-between">
              <span>{currentMeta.label} {editingId ? "버전 수정" : "새 버전 작성"}</span>
              <Stack direction="row" spacing={1}>
                <Button
                  type="button"
                  size="small"
                  variant="outlined"
                  startIcon={<DownloadRoundedIcon />}
                  aria-busy={busy} disabled={busy}
                  onClick={loadDefaultIntoEditor}
                >
                  기본 문서 본문 불러오기
                </Button>
                <Button
                  type="button"
                  size="small"
                  variant="outlined"
                  startIcon={<VisibilityOutlinedIcon />}
                  data-disabled-reason="본문을 입력해 주세요." data-focus-field="editor"
                  disabled={!form.content.trim()}
                  onClick={() => setPreviewDoc({ ...form, policy_kind: kind, content_format: "HTML" })}
                >
                  미리보기
                </Button>
              </Stack>
            </Stack>
          </DialogTitle>

          <DialogContent sx={{ pt: 2.5 }}>
            <Stack spacing={2.25} sx={{ mt: 0.5 }}>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField data-guide-field="version"
                  required
                  label="버전명"
                  placeholder="예: 2026.12.04"
                  value={form.version_label}
                  disabled={busy}
                  inputProps={{ maxLength: 40 }}
                  sx={{ minWidth: { sm: 180 } }}
                  onChange={(e) => setForm((prev) => ({ ...prev, version_label: e.target.value }))}
                />
                <TextField
                  type="date"
                  label="시행일"
                  value={form.effective_at || ""}
                  disabled={busy}
                  InputLabelProps={{ shrink: true }}
                  sx={{ minWidth: { sm: 180 } }}
                  onChange={(e) => setForm((prev) => ({ ...prev, effective_at: e.target.value }))}
                />
                <TextField data-guide-field="title"
                  required
                  fullWidth
                  label="문서 제목"
                  value={form.title}
                  disabled={busy}
                  inputProps={{ maxLength: 200 }}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                />
              </Stack>

              <TextField
                fullWidth
                multiline
                minRows={2}
                maxRows={5}
                label="상단 핵심 고지 박스 (선택)"
                placeholder="문서 상단 강조 박스에 표시할 안내 문구"
                value={form.notice}
                disabled={busy}
                inputProps={{ maxLength: 2000 }}
                onChange={(e) => setForm((prev) => ({ ...prev, notice: e.target.value }))}
              />

              <TextField
                fullWidth
                label="개정 요약 메모 (선택)"
                placeholder="예: 개인정보 문의 이메일 변경 (tangeedad@gmail.com)"
                value={form.change_note}
                disabled={busy}
                inputProps={{ maxLength: 500 }}
                onChange={(e) => setForm((prev) => ({ ...prev, change_note: e.target.value }))}
              />

              <Box data-guide-field="editor">
                <Typography variant="subtitle2" fontWeight={750} sx={{ mb: 1 }}>
                  본문 내용 *
                </Typography>
                <SunEditor
                  key={editorKey}
                  lang={ko}
                  defaultValue={form.content}
                  disable={busy}
                  setOptions={EDITOR_OPTIONS}
                  onChange={(content) => setForm((prev) => ({ ...prev, content }))}
                />
              </Box>

              <FormControlLabel
                control={
                  <Switch
                    checked={Boolean(form.is_active)}
                    disabled={busy}
                    onChange={(e) => setForm((prev) => ({ ...prev, is_active: e.target.checked }))}
                  />
                }
                label={<Typography fontWeight={750} fontSize={14}>저장 후 공개 페이지({currentMeta.path})에 즉시 적용</Typography>}
              />
            </Stack>
          </DialogContent>

          <DialogActions sx={{ px: 3, py: 2, borderTop: "1px solid #e2e8f0" }}>
            <Button aria-busy={busy} disabled={busy} onClick={() => setEditorOpen(false)}>취소</Button>
            <Button
              type="submit"
              variant="contained"
              aria-busy={Boolean(busy)} data-disabled-reason={!form.version_label.trim() ? '버전명을 입력해 주세요.' : !form.title.trim() ? '제목을 입력해 주세요.' : '본문을 입력해 주세요.'} data-focus-field={!form.version_label.trim()?'version':!form.title.trim()?'title':'editor'}
              disabled={busy || !form.version_label.trim() || !form.title.trim() || !form.content.trim()}
              sx={{ bgcolor: "#03C75A", "&:hover": { bgcolor: "#00A84B" }, fontWeight: 800 }}
            >
              {busy ? "저장 중…" : "저장"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        fullWidth
        maxWidth="md"
        aria-labelledby="policy-preview-title"
      >
        <DialogTitle id="policy-preview-title" sx={{ fontWeight: 900, borderBottom: "1px solid #e2e8f0" }}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
            <span>{previewDoc?.title || currentMeta.label}</span>
            {previewDoc?.version_label && (
              <Chip size="small" label={`버전 ${previewDoc.version_label}`} color="success" />
            )}
            {previewDoc?.effective_at && (
              <Typography variant="caption" color="text.secondary">
                시행일: {previewDoc.effective_at}
              </Typography>
            )}
          </Stack>
        </DialogTitle>
        <DialogContent sx={{ py: 3 }}>
          <Stack spacing={2.5} sx={{ mt: 0.5 }}>
            {previewDoc?.notice && (
              <Box
                sx={(theme) => ({
                  p: 2,
                  borderRadius: 3,
                  border: "1px solid",
                  borderColor: alpha(theme.palette.primary.main, 0.3),
                  bgcolor: alpha(theme.palette.primary.main, 0.06),
                })}
              >
                <Typography variant="body2" sx={{ whiteSpace: "pre-line", lineHeight: 1.75 }}>
                  {previewDoc.notice}
                </Typography>
              </Box>
            )}
            {previewDoc && (
              <BoardContent
                post={{
                  content: previewDoc.content || "",
                  content_format: previewDoc.content_format || "HTML",
                }}
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.75, borderTop: "1px solid #e2e8f0" }}>
          <Button variant="contained" onClick={() => setPreviewDoc(null)}>닫기</Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog open={Boolean(deleteTarget)} onClose={() => !busy && setDeleteTarget(null)}>
        <DialogTitle>버전 삭제</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            &lsquo;{deleteTarget?.version_label}&rsquo; 버전을 삭제할까요?
            {deleteTarget?.is_active && " 현재 적용 중인 버전을 삭제하면 가장 최근 남은 버전이 자동으로 활성화됩니다."}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button aria-busy={busy} disabled={busy} onClick={() => setDeleteTarget(null)}>취소</Button>
          <Button color="error" variant="contained" aria-busy={busy} disabled={busy} onClick={handleDelete}>
            {busy ? "삭제 중…" : "삭제"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
