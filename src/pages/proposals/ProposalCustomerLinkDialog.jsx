/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ProposalCustomerField from "./ProposalCustomerField";
import { updateProposalCustomer } from "@/services/proposal-service";

function customerLinkErrorMessage(err) {
  const code = err?.response?.data?.detail;
  if (code === "proposal_customer_locked_by_contract") {
    return "이미 계약이 연결된 보고서는 연결 고객을 변경할 수 없습니다.";
  }
  if (code === "proposal_customer_unavailable") {
    return "선택한 고객을 찾을 수 없거나 사용할 수 없는 상태입니다.";
  }
  if (code === "proposal_not_found") {
    return "보고서를 찾을 수 없습니다. 목록을 새로고침해 주세요.";
  }
  return "고객 연결 저장에 실패했습니다. 다시 시도해 주세요.";
}

export default function ProposalCustomerLinkDialog({
  proposal,
  onClose,
  onSaved,
  onCustomersLoaded,
}) {
  const [selectedCustomerId, setSelectedCustomerId] = useState(proposal?.customer_id ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setSelectedCustomerId(proposal?.customer_id ?? null);
    setSaving(false);
    setError("");
  }, [proposal?.id, proposal?.customer_id]);

  const initialCustomerId = proposal?.customer_id ?? null;
  const isUnchanged = selectedCustomerId === initialCustomerId;
  const actionLabel = !selectedCustomerId && initialCustomerId ? "연결 해제" : "연결 저장";

  async function handleSave() {
    if (!proposal?.id || saving) return;
    setSaving(true);
    setError("");
    try {
      const updated = await updateProposalCustomer(proposal.id, selectedCustomerId);
      onSaved?.(updated);
      onClose?.();
    } catch (err) {
      setError(customerLinkErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={Boolean(proposal)}
      onClose={saving ? undefined : onClose}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <Typography component="span" variant="h6" sx={{ fontWeight: 800 }}>
          {initialCustomerId ? "연결 고객 변경" : "고객 연결"}
        </Typography>
        <IconButton aria-label="고객 연결 창 닫기" aria-busy={saving} disabled={saving} onClick={onClose} size="small">
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {proposal?.title && (
            <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
              대상 보고서: <strong style={{ color: "#121314" }}>{proposal.title}</strong>
            </Typography>
          )}
          <ProposalCustomerField
            value={selectedCustomerId}
            onChange={(id) => {
              setSelectedCustomerId(id);
              setError("");
            }}
            disabled={saving}
            onCustomersLoaded={onCustomersLoaded}
          />
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
        <Button onClick={onClose} aria-busy={saving} disabled={saving}>
          취소
        </Button>
        <Button
          variant="contained"
          color={!selectedCustomerId && initialCustomerId ? "warning" : "primary"}
          aria-busy={Boolean(saving)} data-disabled-reason="변경된 내용이 없습니다."
          disabled={saving || isUnchanged}
          startIcon={saving ? <CircularProgress size={16} color="inherit" /> : null}
          onClick={handleSave}
        >
          {saving ? "저장 중..." : actionLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
