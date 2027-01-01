import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import ErrorNoticeDialog from "@/components/ErrorNoticeDialog";
import HistoryReference from "./design/HistoryReference";
import HistoryCard from "./design/HistoryCard";
import HistoryDetailReference from "./design/HistoryDetailReference";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import {
  claimError,
  getClaimFaxReceipt,
  getClaimFile,
  getClaimRequest,
  getClaimRequests,
  downloadClaimDocument,
  deleteClaimRequest,
  sendClaimFax,
} from "@/services/claim-service";
import {
  CLAIM_FAX_STATUS_UPDATED_EVENT,
  trackClaimFaxRequest,
  untrackClaimFaxRequest,
} from "@/services/claim-fax-tracker";
import ClaimPdfPreview from "./ClaimPdfPreview";
import ClaimOriginalShare from "./ClaimOriginalShare";
import ClaimDraftsPanel from "./ClaimDraftsPanel";
import FaxNumberCopy from "./FaxNumberCopy";
import ClaimDeliveryStatus from "./ClaimDeliveryStatus";

const timestamp = (value) =>
  value ? new Date(value).toLocaleString("ko-KR") : "—";

const isResendableFax = (delivery) =>
  delivery?.status === "FAILED" || delivery?.status === "UNKNOWN";

const calcClaimFaxCost = (pages) => {
  const count = Math.max(1, Number(pages) || 1);
  return 10 + Math.max(0, Math.floor((count - 15) / 2));
};

const createRequestKey = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
};

// eslint-disable-next-line react/prop-types
function HistoryFaxNumber({ delivery, insurers, petInsurers = [], claimCategory }) {
  /* eslint-disable react/prop-types */
  const source = claimCategory === "PET" && petInsurers.length ? petInsurers : insurers;
  const insurer = source.find((item) => item.id === delivery.insurer_id);
  const numbers = delivery.fax_number
    ? [delivery.fax_number]
    : insurer?.default_fax
      ? [insurer.default_fax]
      : insurer?.fax_numbers || [];
  if (numbers.length)
    return (
      <Stack direction="row" gap={0.5} alignItems="center" flexWrap="wrap">
        <Typography variant="body2" color="text.secondary">
          {delivery.fax_type === "VIRTUAL" ? "개별 가상팩스" : "공용팩스"}:
        </Typography>
        {numbers.map((number) => (
          <FaxNumberCopy
            key={number}
            number={number}
            label={`${delivery.insurer_name} 팩스번호`}
          />
        ))}
      </Stack>
    );
  return (
    <Typography variant="body2" color="text.secondary">
      {insurer?.fax_enabled === false
        ? "다운로드 전용"
        : insurer?.use_virtual_fax
          ? "보험사에서 가상팩스 번호를 발급받아 주세요."
          : "등록된 팩스번호가 없습니다."}
    </Typography>
  );
  /* eslint-enable react/prop-types */
}

/* eslint-disable react/prop-types */
export default function ClaimHistory({
  onReuse,
  insurers = [],
  petInsurers = [],
  drafts = [],
  draftsLoading = false,
  activeDraftId = null,
  onResumeDraft,
  onDeleteDraft,
  onRefreshDrafts,
}) {
/* eslint-enable react/prop-types */
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const [query, setQuery] = useState(""),
    [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [pendingDownload, setPendingDownload] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [pendingResend, setPendingResend] = useState(null);
  const [resendFaxNumber, setResendFaxNumber] = useState("");
  const [resendError, setResendError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [success, setSuccess] = useState("");
  const deleting = useRef(false);
  const resending = useRef(false);
  const faxMode =
    insurers?.[0]?.fax_mode || petInsurers?.[0]?.fax_mode || "DISABLED";
  const [history, setHistory] = useState(null);
  const [detail, setDetail] = useState(null);
  const detailIdRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    detailIdRef.current = detail?.id ?? null;
  }, [detail]);
  useEffect(() => {
    if (status === "drafts") {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setHistory(null);
    const timer = setTimeout(
      () =>
        getClaimRequests(page, controller.signal, {
          q: query,
          status,
          summary: true,
        })
          .then(setHistory)
          .catch(async (e) => {
            if (!controller.signal.aborted) setError(await claimError(e));
          })
          .finally(() => {
            if (!controller.signal.aborted) setLoading(false);
          }),
      200,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [page, refresh, query, status]);
  const open = useCallback(async (id) => {
    setBusy(true);
    setError("");
    setPreview(null);
    try {
      setDetail(await getClaimRequest(id));
    } catch (e) {
      setError(await claimError(e));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const requestIdParam = (searchParams.get("requestId") || "").trim();
    if (!requestIdParam) return;
    open(requestIdParam);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("requestId");
    setSearchParams(nextParams, { replace: true });
  }, [open, searchParams, setSearchParams]);

  useEffect(() => {
    const handleFaxUpdated = (event) => {
      setRefresh((v) => v + 1);
      const updatedIds = Array.isArray(event?.detail?.requestIds)
        ? event.detail.requestIds.map(String)
        : [];
      const currentDetailId = detailIdRef.current != null ? String(detailIdRef.current) : "";
      if (currentDetailId && (!updatedIds.length || updatedIds.includes(currentDetailId))) {
        getClaimRequest(currentDetailId)
          .then(setDetail)
          .catch(() => {});
      }
    };
    window.addEventListener(CLAIM_FAX_STATUS_UPDATED_EVENT, handleFaxUpdated);
    return () => window.removeEventListener(CLAIM_FAX_STATUS_UPDATED_EVENT, handleFaxUpdated);
  }, []);
  async function reuse() {
    setBusy(true);
    setError("");
    try {
      const items = detail.files || [];
      const files = new Array(items.length);
      const concurrency = Math.min(3, items.length);
      let nextIndex = 0;
      async function worker() {
        while (nextIndex < items.length) {
          const current = nextIndex++;
          const item = items[current];
          const blob = await getClaimFile(detail.id, item.id);
          files[current] = new File([blob], item.filename, {
            type: item.content_type,
          });
        }
      }
      await Promise.all(Array.from({ length: concurrency }, () => worker()));
      onReuse(detail, files);
    } catch (e) {
      setError(await claimError(e));
    } finally {
      setBusy(false);
    }
  }
  async function showPdf(delivery) {
    setBusy(true);
    setError("");
    try {
      setPreview({
        name: delivery.insurer_name,
        blob: await getClaimFile(detail.id, delivery.id, true),
      });
    } catch (e) {
      setError(await claimError(e));
    } finally {
      setBusy(false);
    }
  }
  async function showFaxReceipt(attempt) {
    setBusy(true);
    setError("");
    try {
      setPreview({
        name: `${attempt.insurer_name} 팩스 회신`,
        blob: await getClaimFaxReceipt(detail.id, attempt.id),
      });
    } catch (e) {
      setError(await claimError(e));
    } finally {
      setBusy(false);
    }
  }
  async function download(file) {
    setBusy(true);
    setError("");
    try {
      const blob = await getClaimFile(detail.id, file.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(await claimError(e));
    } finally {
      setBusy(false);
    }
  }
  async function downloadDocument(id) {
    setBusy(true);
    setError("");
    try {
      await downloadClaimDocument(id);
    } catch (e) {
      setError(await claimError(e));
    } finally {
      setBusy(false);
    }
  }
  async function confirmDownload() {
    const pending = pendingDownload;
    setPendingDownload(null);
    if (pending.file) await download(pending.file);
    else await downloadDocument(pending.id);
  }
  function openResend(item, delivery) {
    const claimCategory = item?.claim_category || item?.claim?.claim_category;
    const source =
      claimCategory === "PET" && petInsurers.length ? petInsurers : insurers;
    const insurer = source.find((ins) => ins.id === delivery.insurer_id);
    const historyMatch = Array.isArray(item?.fax_history)
      ? item.fax_history.find((a) => a.delivery_id === delivery.id)
      : null;
    const defaultFax =
      historyMatch?.fax_number ||
      delivery.fax_number ||
      insurer?.default_fax ||
      insurer?.fax_numbers?.[0] ||
      "";
    setResendFaxNumber(defaultFax);
    setResendError("");
    setPendingResend({
      requestId: item.id,
      delivery,
      failureReason: historyMatch?.failure_reason || "",
      cost: calcClaimFaxCost(delivery.pages),
    });
  }
  async function confirmResend() {
    if (resending.current || !pendingResend) return;
    const cleaned = String(resendFaxNumber || "").replace(/\D/g, "");
    if (!cleaned || cleaned.length < 8) {
      setResendError("올바른 수신 팩스번호를 입력해 주세요.");
      return;
    }
    resending.current = true;
    setBusy(true);
    setResendError("");
    try {
      const { requestId, delivery, cost } = pendingResend;
      const updated = await sendClaimFax(requestId, createRequestKey(), {
        deliveryIds: [delivery.id],
        faxNumbers: { [String(delivery.id)]: cleaned },
        expectedFaxMode: faxMode,
        expectedFaxCost: faxMode === "REAL" ? cost : 0,
      });
      if (detail?.id === requestId) setDetail(updated);
      trackClaimFaxRequest(updated, {}, user?.id);
      setRefresh((prev) => prev + 1);
      setPendingResend(null);
      setError("");
      setSuccess(`${delivery.insurer_name} 팩스 재전송을 요청했습니다.`);
    } catch (e) {
      setResendError(await claimError(e));
    } finally {
      resending.current = false;
      setBusy(false);
    }
  }
  function askDelete(id, name) {
    setDeleteError("");
    setPendingDelete({ id, name });
  }
  async function confirmDelete() {
    if (deleting.current || !pendingDelete) return;
    deleting.current = true;
    setBusy(true);
    setDeleteError("");
    try {
      await deleteClaimRequest(pendingDelete.id);
      untrackClaimFaxRequest(pendingDelete.id, user?.id);
      if (detail?.id === pendingDelete.id) {
        setDetail(null);
        setPreview(null);
      }
      setPendingDownload(null);
      setPendingDelete(null);
      setError("");
      setSuccess("청구내역을 삭제했습니다.");
      setHistory((previous) =>
        previous
          ? {
              ...previous,
              items: previous.items.filter(
                (item) => item.id !== pendingDelete.id,
              ),
            }
          : previous,
      );
      if (page > 1 && history?.items.length === 1)
        setPage((previous) => previous - 1);
      else setRefresh((previous) => previous + 1);
    } catch (e) {
      setDeleteError(await claimError(e));
    } finally {
      deleting.current = false;
      setBusy(false);
    }
  }
  const vm = {
    busy: busy || loading,
    query,
    status,
    counts: history?.counts,
    draftCount: drafts.length,
    draftsContent: (
      <ClaimDraftsPanel
        drafts={drafts}
        loading={draftsLoading}
        busy={busy}
        activeDraftId={activeDraftId}
        onResume={onResumeDraft}
        onDelete={onDeleteDraft}
      />
    ),
    timestamp,
    setQuery: (value) => {
      setQuery(value);
      setPage(1);
    },
    setStatus: (value) => {
      setStatus(value);
      setPage(1);
    },
    refresh: () => {
      setRefresh((v) => v + 1);
      onRefreshDrafts?.();
    },
    create: () => navigate("/claims/new"),
    open,
    download: (id) => setPendingDownload({ id }),
    remove: askDelete,
    deliveryStatus: (d) => <ClaimDeliveryStatus status={d.status} />,
    faxNumber: (d, item) => (
      <HistoryFaxNumber
        delivery={d}
        insurers={insurers}
        petInsurers={petInsurers}
        claimCategory={item?.claim_category}
      />
    ),
    original: (item, d) => (
      <ClaimOriginalShare
        requestId={item.id}
        deliveryId={d.id}
        expiresAt={item.original_expires_at}
        serverTime={item.server_time}
        disabled={busy}
        showDownload={false}
      />
    ),
    feedback: (
      <>
        {success && (
          <Alert severity="success" onClose={() => setSuccess("")}>
            {success}
          </Alert>
        )}
        {(loading || (busy && !detail)) && (
          <CircularProgress size={24} aria-label="청구 내역 불러오는 중" />
        )}
      </>
    ),
    cards: history?.items.length ? (
      history.items.map((item) => (
        <HistoryCard key={item.id} item={item} vm={vmCard()} />
      ))
    ) : !loading && !error ? (
      <div className="ns-card p-12 text-center space-y-2">
        <h3 className="text-sm font-black">조건에 맞는 청구내역이 없습니다.</h3>
        <p className="text-xs text-[#8b95a1]">
          검색어를 지우거나 다른 필터를 선택해 주세요.
        </p>
      </div>
    ) : null,
    pagination:
      history && history.total_pages > 1 ? (
        <Stack direction="row" gap={2} alignItems="center">
          <Button
            aria-busy={Boolean(loading || busy)} data-disabled-reason="첫 번째 항목입니다."
            disabled={page === 1 || loading || busy}
            onClick={() => setPage((p) => p - 1)}
          >
            이전
          </Button>
          <Typography>
            {page} / {history.total_pages}
          </Typography>
          <Button
            aria-busy={Boolean(loading || busy)} data-disabled-reason="마지막 항목입니다."
            disabled={page >= history.total_pages || loading || busy}
            onClick={() => setPage((p) => p + 1)}
          >
            다음
          </Button>
        </Stack>
      ) : null,
  };
  function vmCard() {
    return {
      busy,
      timestamp,
      open,
      download: (id) => setPendingDownload({ id }),
      remove: askDelete,
      deliveryStatus: (d) => <ClaimDeliveryStatus status={d.status} />,
      faxNumber: (d, item) => (
      <HistoryFaxNumber
        delivery={d}
        insurers={insurers}
        petInsurers={petInsurers}
        claimCategory={item?.claim_category}
      />
    ),
      resendAction: (item, d) =>
        isResendableFax(d) ? (
          <Button
            size="small"
            variant="outlined"
            color={d.status === "FAILED" ? "error" : "warning"}
            disabled={busy || faxMode === "DISABLED"}
            onClick={() => openResend(item, d)}
          >
            재전송
          </Button>
        ) : null,
      original: (item, d) => (
        <ClaimOriginalShare
          requestId={item.id}
          deliveryId={d.id}
          expiresAt={item.original_expires_at}
          serverTime={item.server_time}
          disabled={busy}
          showDownload={false}
        />
      ),
    };
  }
  return (
    <>
      <HistoryReference vm={vm} />
      <Dialog
        slotProps={{
          paper: { className: "claim-design history-detail-dialog" },
        }}
        open={Boolean(detail)}
        onClose={() => {
          if (!busy) {
            setDetail(null);
            setPreview(null);
          }
        }}
        fullWidth
        maxWidth="md"
        aria-label="청구 상세"
      >
        {detail && (
          <HistoryDetailReference
            vm={{
              detail,
              busy,
              timestamp,
              close: () => {
                if (!busy) {
                  setDetail(null);
                  setPreview(null);
                }
              },
              reuse,
              remove: () => askDelete(detail.id, detail.claim.insured_name),
              download: () => setPendingDownload({ id: detail.id }),
              error: null,
              deliveries: (
                <>
                  {" "}
                  {detail.deliveries.map((d) => (
                    <Stack
                      key={d.id}
                      direction="row"
                      gap={1}
                      alignItems="center"
                      flexWrap="wrap"
                    >
                      <Typography>
                        {d.insurer_name} · {d.pages}쪽
                      </Typography>
                      <ClaimDeliveryStatus status={d.status} />
                      <HistoryFaxNumber
                        delivery={d}
                        insurers={insurers}
                        petInsurers={petInsurers}
                        claimCategory={detail.claim?.claim_category}
                      />
                      {detail.sensitive_purged ? (
                        <Typography variant="caption" color="text.secondary">
                          원본 PDF 자동 파기됨 (30일 경과)
                        </Typography>
                      ) : (
                        <>
                          <Button aria-busy={busy} disabled={busy} onClick={() => showPdf(d)}>
                            저장된 PDF 확인
                          </Button>
                          {isResendableFax(d) && (
                            <Button
                              size="small"
                              variant="outlined"
                              color={d.status === "FAILED" ? "error" : "warning"}
                              disabled={busy || faxMode === "DISABLED"}
                              onClick={() => openResend(detail, d)}
                            >
                              재전송
                            </Button>
                          )}
                        </>
                      )}
                      {detail.original_available && (
                        <ClaimOriginalShare
                          requestId={detail.id}
                          deliveryId={d.id}
                          expiresAt={detail.original_expires_at}
                          serverTime={detail.server_time}
                          disabled={busy}
                          showDownload={false}
                        />
                      )}
                    </Stack>
                  ))}
                </>
              ),
              extra: (
                <Stack spacing={2}>
                  <Typography>
                    사고 유형: {detail.claim.accident_type} · 사고일:{" "}
                    {detail.claim.accident_date}
                    {detail.claim.is_group_silson ? " · 단체실손보험" : ""}
                  </Typography>
                  {detail.claim.accident_type === "교통사고" &&
                    (detail.claim.traffic_auto_insured ||
                      detail.claim.traffic_vehicle_number) && (
                      <Typography variant="body2">
                        자동차보험 처리:{" "}
                        {detail.claim.traffic_auto_insured || "-"}
                        {detail.claim.traffic_insurer_name
                          ? ` (${detail.claim.traffic_insurer_name}${detail.claim.traffic_insurer_phone ? ` / ${detail.claim.traffic_insurer_phone}` : ""})`
                          : ""}
                        {detail.claim.traffic_vehicle_number
                          ? ` · 차량번호 ${detail.claim.traffic_vehicle_number}`
                          : ""}
                      </Typography>
                    )}
                  {detail.claim.claim_category !== "PET" &&
                    detail.claim.fax_memo && (
                      <Typography variant="body2">
                        팩스 메모: {detail.claim.fax_memo}
                      </Typography>
                    )}

                  {detail.claim.claim_category === "PET" && (
                    <Box
                      sx={{
                        p: 1.5,
                        borderRadius: 2,
                        bgcolor: "#fffbeb",
                        border: "1px solid #fde68a",
                      }}
                    >
                      <Typography variant="body2" fontWeight={700}>
                        펫보험 청구 ·{" "}
                        {detail.claim.pet_fax_purpose === "LIABILITY"
                          ? "배상용"
                          : "의료용"}
                        {detail.claim.pet_receipt_type
                          ? ` (${detail.claim.pet_receipt_type})`
                          : ""}
                      </Typography>
                      <Typography variant="body2">
                        반려동물: {detail.claim.pet_name} (
                        {detail.claim.pet_breed})
                        {detail.claim.pet_gender
                          ? ` · ${detail.claim.pet_gender}`
                          : ""}
                        {detail.claim.pet_neutered
                          ? ` · 중성화 ${detail.claim.pet_neutered}`
                          : ""}
                        {detail.claim.pet_age
                          ? ` · ${detail.claim.pet_age}세`
                          : ""}
                        {detail.claim.pet_birth_date
                          ? ` · 생년월일 ${detail.claim.pet_birth_date}`
                          : ""}
                        {detail.claim.pet_coat_color
                          ? ` · 모색 ${detail.claim.pet_coat_color}`
                          : ""}
                      </Typography>
                      {(detail.claim.pet_contract_number ||
                        detail.claim.pet_registration_number) && (
                        <Typography variant="body2">
                          {detail.claim.pet_contract_number
                            ? `계약번호: ${detail.claim.pet_contract_number}`
                            : ""}
                          {detail.claim.pet_contract_number &&
                          detail.claim.pet_registration_number
                            ? " · "
                            : ""}
                          {detail.claim.pet_registration_number
                            ? `동물등록번호: ${detail.claim.pet_registration_number}`
                            : ""}
                        </Typography>
                      )}
                      {detail.claim.notice_target === "planner" && (
                        <Typography variant="body2">
                          신청자(접수·보상 안내): 담당 설계사{" "}
                          {detail.claim.planner_name || "-"}{" "}
                          {detail.claim.planner_phone
                            ? `(${detail.claim.planner_phone})`
                            : ""}
                        </Typography>
                      )}
                      {(detail.claim.pet_vet_name ||
                        detail.claim.pet_vet_phone) && (
                        <Typography variant="body2">
                          수의사: {detail.claim.pet_vet_name || "-"}{" "}
                          {detail.claim.pet_vet_phone
                            ? `(${detail.claim.pet_vet_phone})`
                            : ""}
                        </Typography>
                      )}
                      {detail.claim.pet_victim_name && (
                        <Typography variant="body2">
                          배상 피해자: {detail.claim.pet_victim_name}{" "}
                          {detail.claim.pet_victim_damage
                            ? `· ${detail.claim.pet_victim_damage}`
                            : ""}
                        </Typography>
                      )}
                      {detail.claim.fax_memo && (
                        <Typography variant="body2">
                          팩스 메모: {detail.claim.fax_memo}
                        </Typography>
                      )}
                    </Box>
                  )}

                  {detail.claim.hospital_name && (
                    <Typography>
                      진료 병원: {detail.claim.hospital_name} ·{" "}
                      {detail.claim.treatment_type || "진료 형태 미입력"}
                    </Typography>
                  )}
                  {detail.claim.bank_name && (
                    <Typography>
                      직접 입력 계좌: {detail.claim.bank_name} · 예금주{" "}
                      {detail.claim.account_holder}
                    </Typography>
                  )}
                  {detail.claim.automatic_debit_insurer_ids?.length > 0 && (
                    <Typography>
                      자동이체계좌 요청:{" "}
                      {detail.deliveries
                        .filter((d) =>
                          detail.claim.automatic_debit_insurer_ids.includes(
                            d.insurer_id,
                          ),
                        )
                        .map((d) => d.insurer_name)
                        .join(", ")}
                    </Typography>
                  )}
                  <Typography variant="body2" color="text.secondary">
                    다운로드·공유 파일은 흑백 PDF로 제공되며,
                    주민등록번호·서명·첨부서류가 포함됩니다.
                  </Typography>
                  <Divider />
                  {preview && (
                    <ClaimPdfPreview blob={preview.blob} name={preview.name} />
                  )}
                  <Typography fontWeight={700}>
                    첨부서류 {detail.files.length}개
                  </Typography>
                  {detail.files.map((file) => (
                    <Box key={file.id}>
                      <Button
                        aria-busy={busy} disabled={busy}
                        onClick={() => setPendingDownload({ file })}
                      >
                        {file.filename}
                      </Button>
                    </Box>
                  ))}
                  <Alert severity="info">
                    {detail.sensitive_purged
                      ? "발송·저장 완료 후 30일이 지나 주민번호 뒷자리·서명·계좌번호·이전 첨부서류는 자동 파기되었습니다. '이 내용 그대로 청구서 다시 만들기'를 누르면 기본 인적사항·사고내용·보험사를 불러오므로, 파기된 항목과 새 첨부서류만 다시 입력해 청구할 수 있습니다."
                      : "같은 내용으로 작성하면 청구서 양식은 새로 생성하고, 첨부 원본은 순서대로 뒤에 붙입니다. PDF는 원본 방향, 사진은 저장된 회전 방향을 유지합니다. 저장된 주민번호와 서명도 불러옵니다. 가상팩스 번호와 개인정보 동의는 다시 확인해 주세요."}
                  </Alert>
                  <Divider />
                  <Typography variant="h6" fontWeight={700}>
                    팩스 발송 이력
                  </Typography>
                  {!detail.fax_history?.length ? (
                    <Typography color="text.secondary">
                      팩스 발송 이력이 없습니다.
                    </Typography>
                  ) : (
                    <TableContainer>
                      <Table size="small" aria-label="팩스 발송 이력">
                        <TableHead>
                          <TableRow>
                            {[
                              "보험사",
                              "수신 번호",
                              "요청 시각",
                              "상태",
                              "완료 시각",
                              "요금",
                              "회신",
                              "실패 사유",
                            ].map((label) => (
                              <TableCell
                                key={label}
                                sx={{ whiteSpace: "nowrap" }}
                              >
                                {label}
                              </TableCell>
                            ))}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {detail.fax_history.map((attempt) => (
                            <TableRow key={attempt.id}>
                              <TableCell>{attempt.insurer_name}</TableCell>
                              <TableCell>
                                <FaxNumberCopy
                                  number={attempt.fax_number}
                                  label={`${attempt.insurer_name} 발송 팩스번호`}
                                />
                              </TableCell>
                              <TableCell sx={{ whiteSpace: "nowrap" }}>
                                {timestamp(attempt.requested_at)}
                              </TableCell>
                              <TableCell>
                                <ClaimDeliveryStatus status={attempt.status} />
                              </TableCell>
                              <TableCell sx={{ whiteSpace: "nowrap" }}>
                                {timestamp(attempt.completed_at)}
                              </TableCell>
                              <TableCell sx={{ whiteSpace: "nowrap" }}>
                                {attempt.point_cost
                                  ? `${attempt.point_cost}꼬막${attempt.refunded_points ? ` · ${attempt.refunded_points}꼬막 반환` : attempt.point_status === "REVIEW_REQUIRED" ? " · 결과 확인 중" : " 차감"}`
                                  : "무료"}
                              </TableCell>
                              <TableCell sx={{ whiteSpace: "nowrap" }}>
                                {attempt.receipt_id ? (
                                  <Stack spacing={0.5}>
                                    <Typography variant="caption">
                                      회신 첨부 ·{" "}
                                      {timestamp(attempt.receipt_received_at)}
                                    </Typography>
                                    <Button
                                      size="small"
                                      aria-busy={Boolean(busy)} data-disabled-reason="전송 확인증을 아직 발급할 수 없습니다."
                                      disabled={
                                        busy || !attempt.receipt_available
                                      }
                                      onClick={() => showFaxReceipt(attempt)}
                                    >
                                      {!attempt.receipt_available
                                        ? "보관기간 만료"
                                        : "회신 PDF 보기"}
                                    </Button>
                                  </Stack>
                                ) : (
                                  "—"
                                )}
                              </TableCell>
                              <TableCell sx={{ minWidth: 180 }}>
                                {attempt.failure_reason || "—"}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                  {busy && (
                    <CircularProgress size={24} aria-label="청구서 처리 중" />
                  )}
                </Stack>
              ),
            }}
          />
        )}
      </Dialog>
      <Dialog
        slotProps={{ paper: { className: "claim-design claim-dialog" } }}
        open={Boolean(pendingDownload)}
        onClose={() => setPendingDownload(null)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="archive-download-title"
      >
        <DialogTitle id="archive-download-title">
          파일 다운로드 안내
        </DialogTitle>
        <DialogContent>
          <Alert severity="warning">
            {pendingDownload?.file
              ? "첨부파일은 원본입니다. 주민등록번호·서명·진료정보 등 개인정보가 포함될 수 있습니다."
              : "저장된 흑백 PDF를 다운로드합니다. 주민등록번호·서명·첨부서류가 포함됩니다."}
          </Alert>
          {!pendingDownload?.file && (
            <Typography sx={{ mt: 2 }}>
              다시 발송하려면 ‘같은 내용으로 작성’에서 저장된 내용을 확인해 주세요.
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPendingDownload(null)}>취소</Button>
          <Button variant="contained" onClick={confirmDownload}>
            확인 후 다운로드
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        slotProps={{ paper: { className: "claim-design claim-dialog" } }}
        open={Boolean(pendingDelete)}
        onClose={() => {
          if (!busy) setPendingDelete(null);
        }}
        fullWidth
        maxWidth="sm"
        aria-labelledby="claim-delete-title"
        aria-describedby="claim-delete-description"
      >
        <DialogTitle id="claim-delete-title">청구내역 삭제</DialogTitle>
        <DialogContent>
          <Typography id="claim-delete-description">
            {pendingDelete?.name}님의 청구내역을 삭제하시겠습니까?
          </Typography>
          <Alert severity="warning" sx={{ mt: 2 }}>
            청구 정보·보관 PDF·첨부 원본·팩스 발송 이력이 함께 삭제되며 복구할
            수 없습니다. 이미 다운로드한 파일이나 보험사에 전송된 자료는
            삭제되지 않습니다.
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button aria-busy={busy} disabled={busy} onClick={() => setPendingDelete(null)}>
            취소
          </Button>
          <Button
            color="error"
            variant="contained"
            aria-busy={busy} disabled={busy}
            onClick={confirmDelete}
          >
            {busy ? "삭제 중…" : "삭제"}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        slotProps={{ paper: { className: "claim-design claim-dialog" } }}
        open={Boolean(pendingResend)}
        onClose={() => {
          if (!busy) setPendingResend(null);
        }}
        fullWidth
        maxWidth="sm"
        aria-labelledby="claim-resend-title"
      >
        <DialogTitle id="claim-resend-title">팩스 재전송 확인</DialogTitle>
        <DialogContent>
          {pendingResend && (
            <Stack spacing={2} sx={{ mt: 0.5 }}>
              <Typography variant="body2">
                <strong>{pendingResend.delivery.insurer_name}</strong> ·{" "}
                {pendingResend.delivery.pages}쪽 ·{" "}
                {pendingResend.delivery.status === "UNKNOWN"
                  ? "결과 확인 필요"
                  : "발송 실패"}
              </Typography>
              {pendingResend.failureReason && (
                <Typography variant="caption" color="text.secondary">
                  최근 실패 사유: {pendingResend.failureReason}
                </Typography>
              )}
              <TextField
                label="수신 팩스번호"
                value={resendFaxNumber}
                onChange={(e) => setResendFaxNumber(e.target.value)}
                disabled={busy}
                fullWidth
                size="small"
                placeholder="숫자만 입력 (예: 05050452339)"
              />
              {pendingResend.delivery.status === "UNKNOWN" && (
                <Alert severity="warning">
                  이전 발송의 결과가 확인되지 않았습니다. 보험사 수신 여부를 먼저 확인한 뒤 재전송해 주세요.
                  {faxMode === "REAL"
                    ? ` 재전송 시 새로 ${pendingResend.cost}꼬막이 차감됩니다.`
                    : ""}
                </Alert>
              )}
              {faxMode === "REAL" ? (
                <Alert severity="info">
                  재전송 요금: <strong>{pendingResend.cost}꼬막</strong> 차감
                  {pendingResend.delivery.status === "FAILED"
                    ? " (이전 발송 실패 건의 꼬막은 반환되었습니다.)"
                    : ""}
                </Alert>
              ) : (
                <Alert severity="info">
                  무료 (테스트 모드) — 이전 실패 회선을 피해 다른 회선으로 우선 발송됩니다.
                </Alert>
              )}
              {resendError && <Alert severity="error">{resendError}</Alert>}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button
            aria-busy={busy}
            disabled={busy}
            onClick={() => setPendingResend(null)}
          >
            취소
          </Button>
          <Button
            variant="contained"
            color="primary"
            aria-busy={busy}
            disabled={busy || faxMode === "DISABLED"}
            onClick={confirmResend}
          >
            {busy ? "재전송 요청 중…" : "재전송"}
          </Button>
        </DialogActions>
      </Dialog>
      <ErrorNoticeDialog
        message={error || deleteError}
        onClose={() => {
          setError("");
          setDeleteError("");
        }}
      />
    </>
  );
}
