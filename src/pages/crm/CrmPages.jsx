import { useAuth } from "@/auth/AuthContext";
import BojogaeTalkButton from "@/components/BojogaeTalkButton";
import ErrorNoticeDialog from "@/components/ErrorNoticeDialog";
import CrmTalkComposeDialog from "./CrmTalkComposeDialog";
import {
  buildContractBatchTalkDraft,
  buildContractTalkDraft,
  buildCustomerTalkDraft,
  extractContractRecipients,
} from "./crm-talk-drafts";
import { CustomerWorkspace, CustomerField } from "./CustomerReference";
import CrmCustomerList from "./CrmCustomerList";
import CustomerDocuments from "./CustomerDocuments";
import PortalCustomerInviteButton, { PortalCustomerInviteDialog } from "./PortalCustomerInviteButton";
import { useCustomerSelection } from "./use-customer-selection";
import useMediaQuery from "@mui/material/useMediaQuery";
/* eslint-disable react/prop-types */
import { CustomerDesignDrawer, CustomerConsultationTimeline, CustomerContractPreview, PlanHgaConsultationSyncBadge } from "./CrmCustomerDesign";
import PlanHgaGiftTalkDialog from "./PlanHgaGiftTalkDialog";
import PlanHgaGiftRegisterDialog from "./PlanHgaGiftRegisterDialog";
import { UNSET_CATEGORY_TOKEN, categoryTone, mergeCategoryOptions } from "./customer-category-utils";
import {
  DesignRequestDialog,
  MEDICATION_OPTIONS,
  QuickAppointmentDialog,
  QuickConsultationDialog,
  QuickMedicalHistoryDialog,
  normalizeMedications,
} from "./CrmCustomerQuickActions";
import {
  CrmPrivacyAgreementDialog,
  CrmPrivacyDashboardDialog,
  CustomerConsentPanel,
  maskResidentNumbers,
} from "./CrmPrivacyControls";
import { AppShareError, isBojogaeApp } from "@/services/app-share-service";
import useMobileTalkImage from "./useMobileTalkImage";
import { getAbsencePreset, renderAbsenceMessage } from "@/services/talk-absence-preset-service";
import {
  createTalkComposeHandoff,
  isMobileShareEnvironment,
  launchBojogaeTalk,
  prepareMobileShareText,
  shareMessageOnMobile,
  talkComposeError,
} from "@/services/talk-compose";
import ContractDesignIcon from "./ContractDesignIcon";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Stack,
  Tab,
  Tabs,
  Typography,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import ContactsOutlinedIcon from "@mui/icons-material/ContactsOutlined";
import SyncRoundedIcon from "@mui/icons-material/SyncRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import { crmGet, crmPost, crmPut, crmError, crmDeleteCustomers, crmContractDeletePreview, crmDeleteContracts, crmSyncContractsFromCoverage, crmTerminateContract, crmRestoreContract } from "@/services/crm-service";
import {
  formatAppointmentSyncMessage,
  syncAppointmentTaskWithGoogle,
} from "@/services/google-calendar-service";
import { getGoogleContactsStatus, googleContactsError } from "@/services/google-contacts-service";
import { ensurePlanHgaSession, getPlanHgaStatus } from "@/services/planhga-service";
import { buildKoneScheduleDraftFromTask, ensureKoneSession, getKoneStatus } from "@/services/kone-service";
import { canUseInsurerRegistration } from "@/services/user-menu-config";
import CrmCustomerExportDialog from "./CrmCustomerExportDialog";
import CrmDuplicateAliasesModal from "./CrmDuplicateAliasesModal";
import CrmGoogleContactsModal from "./CrmGoogleContactsModal";
import PlanHgaCustomerImportDialog from "./PlanHgaCustomerImportDialog";
import PlanHgaContractImportDialog from "./PlanHgaContractImportDialog";
import { PlanHgaPullDialog, PlanHgaPushDialog, PlanHgaSetupDialog } from "./PlanHgaDialogs";
import { KoneCustomerRegisterDialog, KoneScheduleRegisterDialog, KoneSetupDialog } from "./KoneDialogs";
import { proposalFileUrl } from "@/services/proposal-service";
import {
  useCrm,
  Page,
  Panel,
  State,
  Pages,
  Empty,
  Field,
  Directions,
  Attachments,
  CustomerLink,
} from "./CrmShared";
import {
  CustomerForm,
  ContractForm,
  ConsultationForm,
  TaskForm,
  StatusForm,
} from "./CrmForms";
import {
  GENDERS,
  STAGES,
  PROGRESS,
  MAINTENANCE,
  CYCLES,
  KINDS,
  RESULTS,
  METHODS,
  TASK_STATUS,
  ACCURACY,
  money,
  dateTime,
  formatPhone,
  hasNavigableLocation,
  canShowPlanHgaGiftRegisterRowAction,
  today,
} from "./crm-utils";
import CrmMap from "./CrmMap";
import CrmImport from "./CrmImport";
import CrmContractImport from "./CrmContractImport";
import { formatContractImportResult } from "./crm-contract-import-utils";
import CrmCustomerGroups from "./CrmCustomerGroups";
import { DEFAULT_CONTRACT_SORT } from "./contract-sort-options";
import CrmContractPremiumDashboard from "./CrmContractPremiumDashboard";
import { monthDateRange } from "./contract-premium-dashboard-utils";
import {
  ContractListEntry,
  ContractReminderDetails,
  ContractReminderDrawer,
  ContractReminderFilters,
  ContractSortBar,
  ContractSortButton,
} from "./CrmContractReminders";

function Archive({ kind, value, onClose, onDone }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    try {
      await crmPost(`/${kind}/${value.id}/archive`, {
        version: value.version,
        archived: !value.archived,
      });
      onDone();
      onClose();
    } catch (e) {
      setError(crmError(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open onClose={busy ? undefined : onClose}>
      <DialogTitle>
        {value.archived ? "보관을 해제할까요?" : "보관할까요?"}
      </DialogTitle>
      <DialogContent>
        보관 시 기본 목록에서
        제외되며 기존 기록은 유지됩니다.
      </DialogContent>
      <ErrorNoticeDialog message={error} onClose={() => setError("")} />
      <DialogActions>
        <Button onClick={onClose} aria-busy={busy} disabled={busy}>
          취소
        </Button>
        <Button onClick={submit} aria-busy={busy} disabled={busy}>
          확인
        </Button>
      </DialogActions>
    </Dialog>
  );
}
function CustomerPageSize({ value, onChange, bottom = false }) {
  return <label className="customer-page-size"><span>페이지당 표시:</span><select aria-label={bottom ? "하단 페이지당 표시 인원수" : "페이지당 표시 인원수"} value={value} onChange={e => onChange(Number(e.target.value))}><option value="30">30명씩 (기본)</option><option value="50">50명씩</option><option value="100">100명씩</option><option value="200">200명씩 (최대)</option></select></label>;
}
function BulkCustomerDelete({customers, onClose, onDone}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  async function remove(){if(busy)return;setBusy(true);setError("");try{const result=await crmDeleteCustomers(customers.map(({id,version})=>({id,version})));onDone(result.count);}catch(e){setError(crmError(e));}finally{setBusy(false);}}
  return <><Dialog open onClose={busy?undefined:onClose} fullWidth maxWidth="xs" aria-labelledby="customer-delete-title" slotProps={{paper:{className:"crm-customer-dialog customer-delete-dialog"}}}><DialogTitle id="customer-delete-title"><ContractDesignIcon name="trash" />선택 고객 삭제</DialogTitle><DialogContent><Typography>선택하신 {customers.length}명의 고객을 삭제하시겠습니까? 삭제된 고객은 목록에서 제외됩니다.</Typography><Typography variant="body2" sx={{mt:2}}>고객 정보와 상담·할 일 기록은 서버에 보존됩니다. 계약 또는 첨부파일이 연결된 고객은 먼저 연결 정보를 정리해야 합니다.</Typography></DialogContent><DialogActions><Button onClick={onClose} aria-busy={busy} disabled={busy}>닫기</Button><Button variant="contained" color="error" onClick={remove} aria-busy={busy} disabled={busy}>{busy?"삭제 중…":`${customers.length}명 삭제`}</Button></DialogActions></Dialog><ErrorNoticeDialog message={error} onClose={() => setError("")} /></>;
}
export function CustomersPage() {
  const navigate = useNavigate();
  const isMobileShare = isBojogaeApp() || isMobileShareEnvironment();
  const [pageSize, setPageSize] = useState(30);
  const [deleteTargets, setDeleteTargets] = useState(null);
  const mobile = useMediaQuery("(max-width: 767px)");
  const [density, setDensity] = useState(null);
  const cards = (density ?? (mobile ? "cards" : "table")) === "cards";
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sort, setSort] = useState("created_desc");
  const [detail, setDetail] = useState(null);
  const [groupId, setGroupId] = useState("");
  const groups = useCrm("/customer-groups");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState("");
  const [tag, setTag] = useState("");
  const [hasContract, setHasContract] = useState("");
  const [page, setPage] = useState(1);
  const [view, setView] = useState("list");
  const [form, setForm] = useState(false);
  const [selection, setSelection] = useState({ data: null, scope: "", ids: [] });
  const [actionNotice, setActionNotice] = useState("");
  const [talkTargets, setTalkTargets] = useState(null);
  const [googleBannerError, setGoogleBannerError] = useState("");
  const [groupTargets, setGroupTargets] = useState(null);
  const [duplicateAliasesModal, setDuplicateAliasesModal] = useState(false);
  const { user } = useAuth();
  const canUseGoogleContacts = Boolean(
    user && user.status === "ACTIVE" && (user.role === "ADMIN" || user.can_use_google_contacts !== false)
  );
  const [googleModal, setGoogleModal] = useState(null);
  const [googleStatus, setGoogleStatus] = useState(null);
  const canUsePlanHga = Boolean(user?.can_use_planhga);
  const canUseKone = Boolean(user?.can_use_kone);
  const canUseInsurerAutomation = canUseInsurerRegistration(user);
  const [planhgaStatus, setPlanHgaStatus] = useState(null);
  const [planhgaSetupOpen, setPlanHgaSetupOpen] = useState(false);
  const [planhgaImportOpen, setPlanHgaImportOpen] = useState(false);
  const [koneStatus, setKoneStatus] = useState(null);
  const [koneSetupOpen, setKoneSetupOpen] = useState(false);
  const [koneRegisterCustomer, setKoneRegisterCustomer] = useState(null);
  const [koneScheduleDraft, setKoneScheduleDraft] = useState(null);
  const [giftTalkCustomer, setGiftTalkCustomer] = useState(null);
  const [portalLinkCustomer, setPortalLinkCustomer] = useState(null);
  const [giftRegisterCustomer, setGiftRegisterCustomer] = useState(null);
  const [quickAction, setQuickAction] = useState(null);
  const [quickPlanHgaPush, setQuickPlanHgaPush] = useState(null);
  const [privacyStatus, setPrivacyStatus] = useState(null);
  const [privacyDashboardOpen, setPrivacyDashboardOpen] = useState(false);
  const [stageUpdatingIds, setStageUpdatingIds] = useState({});
  const [absenceSendingIds, setAbsenceSendingIds] = useState({});
  const [stageError, setStageError] = useState("");
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [categoryUpdatingIds, setCategoryUpdatingIds] = useState({});
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [addingCategory, setAddingCategory] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const categoryMenuRef = useRef(null);
  const planhgaPromptChecked = useRef(false);
  const { shareImage, previewDialog } = useMobileTalkImage();
  const duplicateAliases = useCrm("/customers/duplicate-aliases");
  const categoriesRes = useCrm("/customer-categories");
  const categoryOptions = mergeCategoryOptions(categoriesRes.data);
  const categoryCounts = categoriesRes.data?.counts || null;
  const categoryLabel = (item) => (item === UNSET_CATEGORY_TOKEN ? "미지정" : item);
  const categorySummaryText = selectedCategories.length === 0
    ? "고객 구분: 전체"
    : selectedCategories.length === 1
      ? `고객 구분: ${categoryLabel(selectedCategories[0])}`
      : `고객 구분: ${categoryLabel(selectedCategories[0])} 외 ${selectedCategories.length - 1}건`;
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    if (!categoryMenuOpen) return undefined;
    const handlePointerDown = (event) => {
      if (categoryMenuRef.current && !categoryMenuRef.current.contains(event.target)) {
        setCategoryMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setCategoryMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [categoryMenuOpen]);

  useEffect(() => {
    let active = true;
    crmGet("/privacy/status")
      .then((res) => {
        if (active) setPrivacyStatus(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!canUseGoogleContacts) return;
    getGoogleContactsStatus().then(setGoogleStatus).catch(() => {});
  }, [canUseGoogleContacts]);

  useEffect(() => {
    if (!canUsePlanHga) return;
    let active = true;
    getPlanHgaStatus()
      .then((data) => {
        if (!active) return;
        setPlanHgaStatus(data);
        if (!planhgaPromptChecked.current) {
          planhgaPromptChecked.current = true;
          if (!data.configured && !data.prompt_dismissed) {
            setPlanHgaSetupOpen(true);
          }
        }
        if (data?.configured && !data?.session_active && data?.last_error !== "planhga_invalid_credentials") {
          ensurePlanHgaSession()
            .then((res) => {
              if (active && res?.connection) setPlanHgaStatus(res.connection);
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [canUsePlanHga]);

  useEffect(() => {
    if (!canUseKone) return;
    let active = true;
    getKoneStatus()
      .then((data) => {
        if (!active) return;
        setKoneStatus(data);
        if (data?.configured && !data?.session_active && data?.last_error !== "kone_invalid_credentials") {
          ensureKoneSession()
            .then((res) => {
              if (active && res?.connection) setKoneStatus(res.connection);
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [canUseKone]);

  useEffect(() => {
    const gcParam = searchParams.get("google_contacts");
    if (!gcParam) return;
    if (canUseGoogleContacts) {
      if (gcParam === "connected") {
        setGoogleBannerError("");
        setActionNotice("구글 연락처 Gmail 계정이 연결되었습니다. 자동 동기화 설정 또는 선택 동기화를 이용할 수 있습니다.");
        setGoogleModal({ customers: [] });
        getGoogleContactsStatus().then(setGoogleStatus).catch(() => {});
      } else if (gcParam === "error") {
        setGoogleBannerError(googleContactsError(null, searchParams.get("reason") || ""));
      }
    }
    const next = new URLSearchParams(searchParams);
    next.delete("google_contacts");
    next.delete("reason");
    setSearchParams(next, { replace: true });
  }, [canUseGoogleContacts, searchParams, setSearchParams]);
  const resource = useCrm("/customers", {
    q: search,
    sort,
    group_id: groupId || undefined,
    page_size: pageSize,
    stage,
    tag,
    categories: selectedCategories.length ? selectedCategories.join(",") : undefined,
    ...(hasContract !== "" ? { has_contract: hasContract } : {}),
    page,
  });
  const selectionScope = JSON.stringify([search, stage, tag, selectedCategories, hasContract, page, view, groupId, pageSize, sort]);
  const selectable = resource.data?.items || [];
  const activeIds = !resource.loading && !resource.error && selection.data === resource.data && selection.scope === selectionScope
    ? selection.ids : [];
  const selectedIds = new Set(activeIds);
  const selected = selectable.filter(customer => selectedIds.has(customer.id));
  async function handleStageChange(customer, nextStage) {
    if (!customer || customer.archived || nextStage === customer.stage || stageUpdatingIds[customer.id]) {
      return;
    }
    setStageUpdatingIds((prev) => ({ ...prev, [customer.id]: true }));
    setStageError("");
    try {
      const updated = await crmPut(`/customers/${customer.id}/stage`, {
        stage: nextStage,
        version: customer.version,
      });
      if (stage) {
        resource.reload();
      } else {
        resource.setData((prev) => {
          if (!prev?.items) return prev;
          return {
            ...prev,
            items: prev.items.map((item) =>
              item.id === customer.id
                ? {
                    ...item,
                    stage: updated.stage ?? nextStage,
                    version: updated.version ?? item.version,
                    updated_at: updated.updated_at ?? item.updated_at,
                  }
                : item,
            ),
          };
        });
      }
      setActionNotice(`${customer.name}님 상담 단계를 '${STAGES[nextStage] || nextStage}'(으)로 변경했습니다.`);
    } catch (e) {
      setStageError(crmError(e));
      if (e?.response?.status === 409) {
        resource.reload();
      }
    } finally {
      setStageUpdatingIds((prev) => {
        const next = { ...prev };
        delete next[customer.id];
        return next;
      });
    }
  }
  async function handleCategoryChange(customer, nextCategory) {
    if (!customer || categoryUpdatingIds[customer.id]) return;
    const normalized = String(nextCategory || "").trim();
    if (normalized === String(customer.customer_category || "").trim()) return;
    setCategoryUpdatingIds((prev) => ({ ...prev, [customer.id]: true }));
    setStageError("");
    try {
      const updated = await crmPut(`/customers/${customer.id}/category`, {
        customer_category: normalized,
        version: customer.version,
      });
      if (selectedCategories.length) {
        resource.reload();
      } else {
        resource.setData((prev) => {
          if (!prev?.items) return prev;
          return {
            ...prev,
            items: prev.items.map((item) =>
              item.id === customer.id
                ? {
                    ...item,
                    customer_category: updated.customer_category ?? normalized,
                    version: updated.version ?? item.version,
                    updated_at: updated.updated_at ?? item.updated_at,
                  }
                : item,
            ),
          };
        });
      }
      categoriesRes.reload();
      setActionNotice(
        normalized
          ? `${customer.name}님 고객 구분을 '${normalized}'(으)로 변경했습니다.`
          : `${customer.name}님 고객 구분을 '미지정'으로 변경했습니다.`,
      );
    } catch (e) {
      setStageError(crmError(e));
      if (e?.response?.status === 409) {
        resource.reload();
      }
    } finally {
      setCategoryUpdatingIds((prev) => {
        const next = { ...prev };
        delete next[customer.id];
        return next;
      });
    }
  }
  function toggleCategoryFilter(value) {
    setSelectedCategories((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value],
    );
    setPage(1);
  }
  async function handleAddCategory(e) {
    e?.preventDefault?.();
    const cleaned = newCategoryName.trim();
    if (!cleaned || addingCategory) return;
    setAddingCategory(true);
    setStageError("");
    try {
      const res = await crmPost("/customer-categories", { name: cleaned });
      categoriesRes.setData(res);
      setNewCategoryName("");
      setActionNotice(`고객 구분 '${cleaned}'을(를) 추가했습니다.`);
    } catch (err) {
      setStageError(crmError(err));
    } finally {
      setAddingCategory(false);
    }
  }
  async function handleAbsenceTalk(customer) {
    if (!customer || absenceSendingIds[customer.id]) return;
    setAbsenceSendingIds((prev) => ({ ...prev, [customer.id]: true }));
    setStageError("");
    try {
      const preset = await getAbsencePreset();
      const rawBody = (preset?.message_body || "").trim();
      if (!preset || preset.is_default || !rawBody) {
        navigate("/kakao-message-templates/absence-preset", {
          state: { setupRequired: true, customerName: customer.name || "" },
        });
        return;
      }
      const hasCustomerName = Boolean(String(customer.name ?? "").trim());
      const rawMessage =
        isMobileShare && !hasCustomerName
          ? rawBody
          : renderAbsenceMessage(rawBody, customer.name);
      const text = maskResidentNumbers(rawMessage);
      if (!text.trim()) {
        navigate("/kakao-message-templates/absence-preset", {
          state: { setupRequired: true, customerName: customer.name || "" },
        });
        return;
      }
      if (customer.do_not_contact) {
        const proceed = window.confirm(
          isMobileShare
            ? `${customer.name}님은 '연락 중단 요청' 고객입니다. 그래도 카카오톡으로 부재 안내를 공유할까요?`
            : `${customer.name}님은 '연락 중단 요청' 고객입니다. 그래도 보조개톡으로 부재 안내를 준비할까요?`,
        );
        if (!proceed) return;
      }
      const attachments = Array.isArray(preset.attachments) ? preset.attachments.filter((att) => att?.id) : [];
      const attachmentIds = attachments.map((att) => att.id);
      if (isMobileShare && attachments.length) {
        const opened = await shareImage({
          text: prepareMobileShareText(text, { recipientName: customer.name || "" }),
        });
        if (opened) setActionNotice(`${customer.name || "고객"}님 부재 안내 문구와 사진을 이미지 한 장으로 만들었습니다. 대화방에서 전송을 확인해 주세요.`);
        return;
      }
      if (isMobileShare) {
        const result = await shareMessageOnMobile({
          text,
          recipientName: hasCustomerName ? customer.name : "",
        });
        if (result.status === "cancelled") {
          return;
        }
        if (result.status === "copied") {
          setActionNotice(
            `현재 브라우저에서 바로 공유를 지원하지 않아 ${customer.name}님 부재 안내 문구를 클립보드에 복사했습니다. 카카오톡에 붙여넣어 발송해 주세요.`,
          );
          return;
        }
        setActionNotice(
          `${customer.name}님 부재 안내 문구를 공유했습니다. 카카오톡에서 대화방을 선택해 발송해 주세요.`,
        );
        return;
      }
      const handoff = await createTalkComposeHandoff({
        text,
        title: preset?.title || "부재 안내",
        customerIds: [customer.id],
        attachmentIds,
      });
      launchBojogaeTalk(handoff.launch_url);
      const imageSummary = attachmentIds.length ? `와 이미지 ${attachmentIds.length}장` : "";
      const aliasNote = customer.alias
        ? ""
        : " (카톡대화명이 미등록 상태라 보조개톡에서 수신자를 확인해 주세요.)";
      setActionNotice(`${customer.name}님 부재 안내 문구${imageSummary}을 보조개톡으로 전달했습니다.${aliasNote}`);
    } catch (err) {
      setStageError(err instanceof AppShareError ? err.message : err?.response?.status ? talkComposeError(err) : crmError(err));
    } finally {
      setAbsenceSendingIds((prev) => {
        const next = { ...prev };
        delete next[customer.id];
        return next;
      });
    }
  }
  function handleQuickAction(type, customer) {
    if (type === "absence_talk") {
      handleAbsenceTalk(customer);
      return;
    }
    if (type === "gift_talk") {
      setGiftTalkCustomer(customer);
      return;
    }
    if (type === "gift_register") {
      setGiftRegisterCustomer(customer);
      return;
    }
    if (type === "kone_register") {
      setKoneRegisterCustomer(customer);
      return;
    }
    if (type === "portal_link") {
      setPortalLinkCustomer(customer);
      return;
    }
    setQuickAction({ type, customer });
  }
  function selectCustomers(ids) {
    setSelection({ data: resource.data, scope: selectionScope, ids });
  }
  const rowSelection = useCustomerSelection(
    selectionScope, resource.loading || resource.error ? [] : selectable, activeIds, selectCustomers,
  );
  function clearSelection() {
    selectCustomers([]);
    rowSelection.reset();
  }
  function reloadGroups() {
    groups.reload();
    resource.reload();
    duplicateAliases.reload();
  }
  function finishRegistration(count) {
    setForm(false);
    setView("list");
    setPage(1);
    setActionNotice(`${count}명의 고객을 등록했습니다.`);
    resource.reload();
    categoriesRes.reload();
    duplicateAliases.reload();
  }
  return (
    <div className={`crm-customers-workspace${view === "map" ? " crm-customers-map-view" : ""}`}><CustomerWorkspace
      badges={<div className="crm-customer-header-badges"><span>SMART CRM & GROUP WORKSPACE</span><span>보조개톡 · 보장분석 · 방문일정 실시간 연동</span></div>}
      title="내고객"
      description="상담부터 보험·방문까지, 고객의 업무를 한곳에서 관리합니다. (고객명 또는 우측 [상세] 버튼을 누르면 상세 워크스페이스가 열립니다)"
      collapseActionsOnMobile
      actions={
        <>
          <Button
            className="crm-duplicate-alias-btn"
            startIcon={<ContractDesignIcon name="message" />}
            onClick={() => setDuplicateAliasesModal(true)}
          >
            중복 대화명 정리
            {(duplicateAliases.data?.total_groups || 0) > 0 && (
              <span className="crm-duplicate-alias-count">{duplicateAliases.data.total_groups}</span>
            )}
          </Button>
          {canUseGoogleContacts && (
            <>
              <Button
                className={`crm-google-contacts-btn${googleStatus?.connected ? " is-connected" : ""}`}
                startIcon={<ContactsOutlinedIcon />}
                onClick={() => setGoogleModal({ customers: [], initialTab: "export" })}
              >
                {googleStatus?.connected ? "구글 연락처 · 연동됨" : "구글 연락처"}
              </Button>
              {googleStatus?.connected && (
                <Button
                  className="crm-customer-group-button"
                  startIcon={<DownloadRoundedIcon />}
                  onClick={() => setGoogleModal({ customers: [], initialTab: "import" })}
                >
                  구글 연락처 내려받기
                </Button>
              )}
            </>
          )}
          {canUsePlanHga && (
            <>
              <Button
                className={`crm-google-contacts-btn${planhgaStatus?.configured && planhgaStatus?.session_active ? " is-connected" : ""}`}
                startIcon={<SyncRoundedIcon />}
                onClick={() => setPlanHgaSetupOpen(true)}
              >
                {planhgaStatus?.configured
                  ? planhgaStatus?.session_active
                    ? "PlanHGA · 연동됨"
                    : "PlanHGA · 인증 필요"
                  : "PlanHGA 연동"}
              </Button>
              <Button
                className="crm-customer-group-button"
                startIcon={<DownloadRoundedIcon />}
                onClick={() => setPlanHgaImportOpen(true)}
              >
                PlanH 고객 불러오기
              </Button>
            </>
          )}
          {canUseKone && (
            <Button
              className={`crm-google-contacts-btn${koneStatus?.configured && koneStatus?.session_active ? " is-connected" : ""}`}
              startIcon={<SyncRoundedIcon />}
              onClick={() => setKoneSetupOpen(true)}
            >
              {koneStatus?.configured
                ? koneStatus?.session_active
                  ? "K-one · 연동됨"
                  : "K-one · 재연결"
                : "K-one 연동"}
            </Button>
          )}
          <Button
            className="crm-customer-group-button"
            startIcon={<ContractDesignIcon name="shield" />}
            onClick={() => setPrivacyDashboardOpen(true)}
          >
            보안 · 동의 관리
          </Button>
          <Button
            className="crm-customer-group-button"
            startIcon={<DownloadRoundedIcon />}
            onClick={() => setExportDialogOpen(true)}
          >
            엑셀 다운로드
          </Button>
          <Button className="crm-customer-group-button" startIcon={<ContractDesignIcon name="upload" />} onClick={() => setForm("import")}>자료 가져오기</Button>
          <Button className="crm-customer-primary" startIcon={<ContractDesignIcon name="user_plus" />} variant="contained" onClick={() => setForm("register")}>
            고객 등록
          </Button>
        </>
      }
    >
      <section className="crm-customer-switches">
        <div><Tabs value={view} variant="scrollable" scrollButtons="auto" onChange={(_, v) => { selectCustomers([]); setView(v); }}><Tab value="list" icon={<ContractDesignIcon name="rows" />} iconPosition="start" label="내고객 목록" /><Tab value="map" icon={<ContractDesignIcon name="pin" />} iconPosition="start" label="주변 고객 지도" /></Tabs>
        </div>
      </section>
      {view === "map" ? (
        <section className="crm-customer-map"><CrmMap /></section>
      ) : (
        <>
          <div className="crm-customer-controls-row">
            <Panel className="crm-customer-filters">
              <Box component="form" className="crm-customer-filter-grid" onSubmit={e => { e.preventDefault(); setSearch(q); setPage(1); }}>
                <div className="customer-filter-search-row">
                <div className="crm-customer-search"><ContractDesignIcon name="search" /><CustomerField id=":r1ea:" inputProps={{ "aria-label": "이름·카톡대화명·연락처·주소·메모 검색" }} placeholder="이름·카톡대화명·연락처·주소·메모 검색" value={q} onChange={setQ} /><Button type="submit">검색</Button></div>
                  <Button className="customer-filter-toggle" type="button" aria-controls="customer-detailed-filters" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>필터 {filtersOpen ? "▲" : "▼"}</Button>
                </div>
                <div id="customer-detailed-filters" className="customer-detailed-filters" data-open={filtersOpen}>
                <div className="customer-category-dropdown" ref={categoryMenuRef}>
                  <button
                    type="button"
                    className={`customer-category-dropdown-trigger${selectedCategories.length ? " is-active" : ""}`}
                    aria-haspopup="true"
                    aria-expanded={categoryMenuOpen}
                    aria-label="고객 구분 필터"
                    onClick={() => setCategoryMenuOpen((v) => !v)}
                  >
                    <span className="customer-category-dropdown-label">{categorySummaryText}</span>
                    <span className="customer-category-dropdown-caret" aria-hidden="true">{categoryMenuOpen ? "▴" : "▾"}</span>
                  </button>
                  {categoryMenuOpen && (
                    <div className="customer-category-dropdown-menu" role="group" aria-label="고객 구분 체크박스 목록">
                      <div className="customer-category-dropdown-head">
                        <strong>고객 구분 선택</strong>
                        {selectedCategories.length > 0 && (
                          <button
                            type="button"
                            className="customer-category-clear-btn"
                            onClick={() => {
                              setSelectedCategories([]);
                              setPage(1);
                            }}
                          >
                            전체 해제 ({selectedCategories.length})
                          </button>
                        )}
                      </div>
                      <div className="customer-category-dropdown-list">
                        {[...categoryOptions, UNSET_CATEGORY_TOKEN].map((item) => {
                          const isUnset = item === UNSET_CATEGORY_TOKEN;
                          const label = isUnset ? "미지정" : item;
                          const tone = isUnset ? "muted" : categoryTone(item);
                          const checked = selectedCategories.includes(item);
                          const count = categoryCounts ? (categoryCounts[item] ?? 0) : null;
                          return (
                            <label
                              key={item}
                              className={`customer-category-dropdown-option${checked ? " is-checked" : ""}`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleCategoryFilter(item)}
                              />
                              <span className={`crm-customer-category-pill crm-customer-category--${tone}`}>
                                {label}
                              </span>
                              {count !== null && <small>{count}</small>}
                            </label>
                          );
                        })}
                      </div>
                      <div className="customer-category-dropdown-footer">
                        <input data-guide-field="category"
                          type="text"
                          maxLength={40}
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddCategory();
                            }
                          }}
                          placeholder="새 구분 추가 (예: VIP)"
                          aria-label="새 고객 구분명"
                        />
                        <button
                          type="button"
                          className="customer-category-inline-save"
                          data-disabled-reason="새 분류 이름을 입력해 주세요." data-focus-field="category"
                          disabled={addingCategory || !newCategoryName.trim()}
                          onClick={() => handleAddCategory()}
                        >
                          {addingCategory ? "추가 중…" : "추가"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <CustomerField id=":r1ec:" inputProps={{ "aria-label": "상담 단계" }} SelectProps={{ displayEmpty: true }} value={stage} options={{ "": "상담 단계: 전체", ...STAGES }} onChange={v => { setStage(v); setPage(1); }} />
                <CustomerField id=":r1eg:" inputProps={{ "aria-label": "태그" }} placeholder="#태그 (예: 현대홈쇼핑, 지점장)" value={tag} onChange={v => { setTag(v); setPage(1); }} />
                <CustomerField id=":r1eh:" inputProps={{ "aria-label": "계약 보유" }} SelectProps={{ displayEmpty: true }} value={hasContract} options={{ "": "계약 보유: 전체", true: "계약 보유 (1건 이상)", false: "미보유 (0건)" }} onChange={v => { setHasContract(v); setPage(1); }} />
                </div>
              </Box>
            </Panel>
            <section className="customer-group-bar" aria-label="고객 그룹 필터">
              <div className="customer-group-bar-head">
                <strong>고객 그룹</strong>
                <Button className="crm-customer-group-button" startIcon={<ContractDesignIcon name="folder" />} onClick={() => setGroupTargets([])}>고객 그룹 관리</Button>
              </div>
              <div className="crm-customer-group-pills">
                <Button aria-pressed={!groupId} onClick={() => { setGroupId(""); setPage(1); }}>전체 고객</Button>
                {groups.data?.items?.map(g => <Button key={g.id} aria-pressed={groupId === g.id} data-group-color={g.color || "green"} onClick={() => { setGroupId(g.id); setPage(1); }}>{g.name} {g.customer_count}명</Button>)}
              </div>
              {groups.error && <Alert severity="warning">{groups.error}</Alert>}
            </section>
          </div>
          <div className="customer-list-toolbar">
            <CustomerPageSize value={pageSize} onChange={v => { setPageSize(v); setPage(1); clearSelection(); }} />
            <div className="crm-customer-density"><ToggleButtonGroup exclusive size="small" value={cards ? "cards" : "table"} aria-label="리스트 뷰 전환" onChange={(_, v) => { if (v) setDensity(v); }}>
              <ToggleButton value="table"><ContractDesignIcon name="rows" />테이블 뷰</ToggleButton><ToggleButton value="cards"><ContractDesignIcon name="grid" />카드 뷰</ToggleButton>
            </ToggleButtonGroup></div>
          </div>
          <State resource={resource} />
          {actionNotice && (
            <Alert
              severity={actionNotice.includes("실패") ? "warning" : "success"}
              sx={{ mb: 2 }}
              onClose={() => setActionNotice("")}
              action={
                actionNotice.includes("부재 안내") ? (
                  <Button color="inherit" size="small" component={Link} to="/kakao-message-templates/absence-preset">
                    부재 안내 설정
                  </Button>
                ) : actionNotice.includes("캘린더") ? (
                  <Button color="inherit" size="small" component={Link} to="/crm/calendar-sync">
                    캘린더 보기
                  </Button>
                ) : undefined
              }
            >
              {actionNotice}
            </Alert>
          )}
          {googleBannerError && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setGoogleBannerError("")}>{googleBannerError}</Alert>}
          <div className="crm-customer-batch">
            <div className="customer-ref-selection">
              {<FormControlLabel label="현재 페이지 전체 선택" control={<Checkbox size="small" disabled={resource.loading || !!resource.error || !selectable.length} checked={selected.length > 0 && selected.length === selectable.length} indeterminate={selected.length > 0 && selected.length < selectable.length} onChange={e => selectCustomers(e.target.checked ? selectable.map(c => c.id) : [])} />} />}
              <p>총 <strong>{resource.data?.total || 0}</strong>명 <small>(현재 페이지 표시 {resource.data?.items.length || 0}명)</small></p>
              <span>선택 {selected.length}명</span>{selected.length > 0 && <Button className="customer-clear-selection" startIcon={<ContractDesignIcon name="close" />} onClick={clearSelection}>선택 해제</Button>}
            </div>
            <div className="customer-ref-batch-actions">
              {canUseGoogleContacts && (
                <Button className="customer-google-sync" startIcon={<SyncRoundedIcon />} data-disabled-reason={resource.loading ? '고객 목록을 불러오는 중입니다.' : !selected.length ? '고객을 한 명 이상 선택해 주세요.' : "고객을 한 명 이상 선택해 주세요."} disabled={!selected.length || resource.loading} onClick={() => setGoogleModal({ customers: selected })}>구글 연락처 동기화</Button>
              )}
              <Button className="customer-batch-talk" startIcon={<ContractDesignIcon name="message" />} data-disabled-reason={resource.loading ? '고객 목록을 불러오는 중입니다.' : !selected.length ? '고객을 한 명 이상 선택해 주세요.' : "보관하지 않은 고객을 선택해 주세요."} disabled={!selected.length || selected.some(c => c.archived) || resource.loading} onClick={() => setTalkTargets(selected)}>보조개톡 발송</Button>
              <Button className="customer-group-register" startIcon={<ContractDesignIcon name="folder" />} data-disabled-reason={!selected.length ? '고객을 한 명 이상 선택해 주세요.' : '보관된 고객을 선택에서 제외해 주세요.'} disabled={!selected.length || selected.some(c => c.archived)} onClick={() => setGroupTargets(selected)}>선택 그룹 등록</Button>
              <Button className="customer-bulk-delete" startIcon={<ContractDesignIcon name="trash" />} data-disabled-reason={resource.loading ? '고객 목록을 불러오는 중입니다.' : !selected.length ? '고객을 한 명 이상 선택해 주세요.' : "고객을 한 명 이상 선택해 주세요."} disabled={!selected.length || resource.loading} onClick={() => setDeleteTargets(selected)}>선택 고객 삭제</Button>
            </div>
            {!!selected.length && <div className="customer-selection-tray" aria-label="선택한 고객" tabIndex={0}>{selected.map(c => <button type="button" key={c.id} aria-label={`${c.name} 선택 해제`} onClick={() => selectCustomers(activeIds.filter(id => id !== c.id))}>{c.name} ×</button>)}</div>}
          </div>
          <CrmCustomerList
            cards={cards}
            customers={selectable}
            sort={sort}
            onSort={v => { setSort(v); setPage(1); }}
            selectedIds={selectedIds}
            selection={rowSelection}
            onStageChange={handleStageChange}
            stageUpdatingIds={stageUpdatingIds}
            categoryOptions={categoryOptions}
            onCategoryChange={handleCategoryChange}
            categoryUpdatingIds={categoryUpdatingIds}
            absenceSendingIds={absenceSendingIds}
            canInsurerRegister={canUseInsurerAutomation}
            canUsePlanHga={canUsePlanHga}
            canUseKone={canUseKone}
            onDetails={setDetail}
            onQuickAction={handleQuickAction}
          />
          {resource.data && !resource.data.items.length && <Empty />}
          <div className="crm-customer-pagination"><span>전체 {resource.data?.total || 0}명 중 {resource.data?.page_start ?? "—"} - {resource.data?.page_end ?? "—"}번째 고객 표시 (페이지당 {pageSize}명 고밀도 뷰)</span><CustomerPageSize bottom value={pageSize} onChange={v => { setPageSize(v); setPage(1); selectCustomers([]); }} /><Pages data={resource.data} onChange={setPage} /></div>
        </>
      )}
      {form && (
        <CrmImport
          onClose={() => setForm(false)}
          onDone={finishRegistration}
          renderRegistration={form === "register" ? (spreadsheet) => (
            <CustomerForm open={spreadsheet.open} spreadsheet={spreadsheet} onClose={() => setForm(false)}
              onSave={async (data) => {
                await crmPost("/customers", data);
                finishRegistration(1);
              }} />
          ) : undefined}
        />
      )}
      {groupTargets !== null && <CrmCustomerGroups selectedCustomers={groupTargets}
        onFilter={id => { setGroupId(id); setView("list"); setPage(1); setGroupTargets(null); }}
        onChanged={deletedId => {
          if (deletedId && groupId === deletedId) { setGroupId(""); setPage(1); }
          reloadGroups();
        }} onClose={() => setGroupTargets(null)} />}
      {deleteTargets && <BulkCustomerDelete customers={deleteTargets} onClose={() => setDeleteTargets(null)} onDone={count => {
        setDeleteTargets(null); setDetail(null); selectCustomers([]); groups.reload(); duplicateAliases.reload();
        setActionNotice(`${count}명의 고객을 삭제했습니다.`);
        if (page > 1 && count === resource.data?.items.length) setPage(page - 1); else resource.reload();
      }} />}
      {duplicateAliasesModal && (
        <CrmDuplicateAliasesModal
          open
          onClose={() => setDuplicateAliasesModal(false)}
          onChanged={() => {
            resource.reload();
            groups.reload();
            duplicateAliases.reload();
          }}
        />
      )}
      {canUseGoogleContacts && googleModal !== null && (
        <CrmGoogleContactsModal
          open
          selectedCustomers={googleModal.customers}
          initialTab={googleModal.initialTab || "export"}
          onClose={() => setGoogleModal(null)}
          onStatusChange={setGoogleStatus}
          onSynced={(res) => {
            const s = res?.summary || {};
            setActionNotice(`구글 연락처 동기화 완료: 신규 ${s.created || 0}건, 업데이트 ${s.updated || 0}건`);
          }}
          onImported={(res) => {
            const s = res?.summary || {};
            resource.reload();
            groups.reload();
            categoriesRes.reload();
            setActionNotice(`구글 연락처 내려받기 완료: 신규 ${s.created || 0}명, 업데이트 ${s.updated || 0}명`);
          }}
        />
      )}
      {canUsePlanHga && (
        <PlanHgaSetupDialog
          open={planhgaSetupOpen}
          status={planhgaStatus}
          showDismissOption
          onClose={() => setPlanHgaSetupOpen(false)}
          onStatusChange={setPlanHgaStatus}
        />
      )}
      {canUseKone && (
        <KoneSetupDialog
          open={koneSetupOpen}
          status={koneStatus}
          onClose={() => setKoneSetupOpen(false)}
          onStatusChange={setKoneStatus}
        />
      )}
      {canUseKone && (
        <KoneCustomerRegisterDialog
          open={Boolean(koneRegisterCustomer)}
          customer={koneRegisterCustomer}
          status={koneStatus}
          onClose={() => setKoneRegisterCustomer(null)}
          onStatusChange={setKoneStatus}
          onRegistered={(res) => {
            resource.reload();
            if (!res?.silent && koneRegisterCustomer?.name) {
              setActionNotice(
                res?.already_registered
                  ? `${koneRegisterCustomer.name}님은 이미 K-one에 등록된 고객으로 확인되었습니다.`
                  : `${koneRegisterCustomer.name}님을 K-one에 등록했습니다.`,
              );
            }
          }}
        />
      )}
      {canUsePlanHga && (
        <PlanHgaCustomerImportDialog
          open={planhgaImportOpen}
          status={planhgaStatus}
          googleConnected={Boolean(canUseGoogleContacts && googleStatus?.connected)}
          onClose={() => setPlanHgaImportOpen(false)}
          onStatusChange={setPlanHgaStatus}
          onOpenSetup={() => setPlanHgaSetupOpen(true)}
          onImported={(res) => {
            resource.reload();
            groups.reload();
            duplicateAliases.reload();
            setActionNotice(`PlanHGA에서 ${res?.created_count || 0}명의 고객을 등록했습니다.`);
          }}
          onOpenGoogleContacts={(createdCustomers) => {
            setPlanHgaImportOpen(false);
            setGoogleModal({ customers: createdCustomers });
          }}
        />
      )}
      {quickAction?.type === "appointment" && (
        <QuickAppointmentDialog
          customer={quickAction.customer}
          onClose={() => setQuickAction(null)}
          onChanged={(msg) => {
            if (msg) setActionNotice(msg);
            resource.reload();
          }}
          onSaved={(msg, created) => {
            const targetCustomer = quickAction.customer;
            setQuickAction(null);
            setActionNotice(msg);
            resource.reload();
            if (canUseKone && created) {
              setKoneScheduleDraft(
                buildKoneScheduleDraftFromTask(created, { customerName: targetCustomer?.name }),
              );
            }
          }}
        />
      )}
      {canUseKone && (
        <KoneScheduleRegisterDialog
          open={Boolean(koneScheduleDraft)}
          initialEvent={koneScheduleDraft}
          status={koneStatus}
          onClose={() => setKoneScheduleDraft(null)}
          onStatusChange={setKoneStatus}
          onRegistered={(res) => {
            setActionNotice(
              res?.already_registered
                ? "이미 K-one 홈에 동일한 일정이 등록되어 있습니다."
                : "K-one 홈 캘린더에 새 일정을 등록했습니다.",
            );
          }}
        />
      )}
      {quickAction?.type === "medical" && (
        <QuickMedicalHistoryDialog
          customer={quickAction.customer}
          onClose={() => setQuickAction(null)}
          onSaved={(msg) => {
            setQuickAction(null);
            setActionNotice(msg);
            resource.reload();
          }}
        />
      )}
      {quickAction?.type === "consultation" && (
        <QuickConsultationDialog
          customer={quickAction.customer}
          canUsePlanHga={canUsePlanHga}
          planhgaConfigured={Boolean(planhgaStatus?.configured)}
          onClose={() => setQuickAction(null)}
          onSaved={(msg) => {
            setQuickAction(null);
            setActionNotice(msg);
            resource.reload();
          }}
          onRequestPlanHgaPush={(customer, consultation) =>
            setQuickPlanHgaPush({ customer, consultation })
          }
        />
      )}
      {quickAction?.type === "design" && (
        <DesignRequestDialog
          customer={quickAction.customer}
          onClose={() => setQuickAction(null)}
          onSaved={() => resource.reload()}
        />
      )}
      {canUsePlanHga && (
        <PlanHgaGiftTalkDialog
          open={Boolean(giftTalkCustomer)}
          customer={giftTalkCustomer}
          onClose={() => setGiftTalkCustomer(null)}
          onOpenSetup={() => {
            setGiftTalkCustomer(null);
            setPlanHgaSetupOpen(true);
          }}
          onSent={(msg) => setActionNotice(msg)}
          onConsultationLogged={() => resource.reload()}
        />
      )}
      {canUsePlanHga && (
        <PlanHgaGiftRegisterDialog
          open={Boolean(giftRegisterCustomer)}
          customer={giftRegisterCustomer}
          onClose={() => setGiftRegisterCustomer(null)}
          onOpenSetup={() => {
            setGiftRegisterCustomer(null);
            setPlanHgaSetupOpen(true);
          }}
          onSaved={(res) => {
            resource.reload();
            const targetName = giftRegisterCustomer?.name || "고객";
            setActionNotice(
              res?.is_update
                ? `${targetName}님의 PlanH 사은품 정보를 수정했습니다.${res?.gift_nm ? ` (${res.gift_nm})` : ""}`
                : `${targetName}님의 PlanH 사은품을 등록했습니다.${res?.gift_nm ? ` (${res.gift_nm})` : ""}`,
            );
          }}
        />
      )}
      {canUsePlanHga && quickPlanHgaPush && (
        <PlanHgaPushDialog
          open
          customerId={quickPlanHgaPush.customer.id}
          customerName={quickPlanHgaPush.customer.name}
          consultation={quickPlanHgaPush.consultation}
          onClose={() => setQuickPlanHgaPush(null)}
          onStatusChange={setPlanHgaStatus}
          onOpenSetup={() => setPlanHgaSetupOpen(true)}
          onSynced={(res) => {
            setActionNotice(
              `${quickPlanHgaPush.customer.name}님 상담 이력을 PlanHGA(${res?.business_status_nm || "동기화 완료"})에 반영했습니다.`,
            );
            resource.reload();
          }}
        />
      )}
      <CrmPrivacyAgreementDialog
        open={Boolean(privacyStatus && !privacyStatus.agreed)}
        status={privacyStatus}
        onAgreed={(nextStatus) => {
          setPrivacyStatus(nextStatus);
          setActionNotice("CRM 개인정보 처리위탁 및 민감정보 보안 고지 동의가 완료되었습니다.");
        }}
      />
      <CrmPrivacyDashboardDialog
        open={privacyDashboardOpen}
        status={privacyStatus}
        onClose={() => setPrivacyDashboardOpen(false)}
        onStatusChange={setPrivacyStatus}
      />
      <CrmCustomerExportDialog
        open={exportDialogOpen}
        filters={{
          q: search,
          groupId,
          sort,
          stage,
          categories: selectedCategories,
          tag,
          hasContract,
        }}
        totalCount={resource.data?.total || 0}
        selectedCustomers={selected}
        onClose={() => setExportDialogOpen(false)}
        onDone={(filename) => {
          setExportDialogOpen(false);
          setActionNotice(`암호화된 엑셀 파일(${filename})을 다운로드했습니다. 설정하신 비밀번호로 열어 주세요.`);
        }}
      />
      {previewDialog}
      <ErrorNoticeDialog message={stageError} onClose={() => setStageError("")} />
      <CustomerDesignDrawer customer={detail} onClose={() => { setDetail(null); resource.reload(); groups.reload(); categoriesRes.reload(); duplicateAliases.reload(); }} onSaved={() => { setDetail(null); resource.reload(); groups.reload(); categoriesRes.reload(); duplicateAliases.reload(); }} onDelete={() => setDeleteTargets([detail])}
        onPrevious={resource.data?.items.indexOf(detail) > 0 ? () => setDetail(resource.data.items[resource.data.items.indexOf(detail) - 1]) : undefined}
        onNext={detail && resource.data?.items.indexOf(detail) < resource.data?.items.length - 1 ? () => setDetail(resource.data.items[resource.data.items.indexOf(detail) + 1]) : undefined} />
      <PortalCustomerInviteDialog
        open={Boolean(portalLinkCustomer)}
        customer={portalLinkCustomer}
        onClose={() => setPortalLinkCustomer(null)}
        onSent={(msg) => setActionNotice(msg)}
        onConsultationLogged={() => resource.reload()}
      />
      <CrmTalkComposeDialog
        open={Boolean(talkTargets?.length)}
        onClose={() => setTalkTargets(null)}
        heading={
          talkTargets?.length === 1
            ? `${talkTargets[0].name}님 보조개톡·문자 보내기`
            : `선택 고객 ${talkTargets?.length || 0}명 보조개톡 발송`
        }
        recipients={(talkTargets || []).map((cust) => ({
          customerId: cust.id,
          name: cust.name,
          alias: cust.alias || "",
          phone: cust.phone || "",
          archived: Boolean(cust.archived),
          doNotContact: Boolean(cust.do_not_contact),
        }))}
        initialDraft={talkTargets ? buildCustomerTalkDraft({ customers: talkTargets }) : undefined}
        onSent={() => setActionNotice("보조개톡으로 문구를 전달했습니다.")}
        onConsultationLogged={() => resource.reload()}
      />
    </CustomerWorkspace></div>
  );
}
function isContractHiddenFromWallet(c) {
  return (
    ["TERMINATED", "LAPSED"].includes(c.maintenance) ||
    (c.origin === "NEW" && ["DRAFT", "DECLINED", "WITHDRAWN"].includes(c.progress))
  );
}

function ContractCard({ contract: c, disabled = false, actingId = null, onTerminate, onRestore, onDelete }) {
  const isNew = c.origin === "NEW";
  const maintTone = c.maintenance === "ACTIVE" ? "active" : ["LAPSED", "TERMINATED"].includes(c.maintenance) ? "danger" : "neutral";
  const isHidden = isContractHiddenFromWallet(c);
  const isTerminatedOrWithdrawn = c.maintenance === "TERMINATED" || c.maintenance === "LAPSED" || c.progress === "WITHDRAWN";
  const busyHere = actingId === c.id;
  return (
    <article className="crm-detail-contract-card">
      <div className="crm-detail-contract-body">
        <div className="crm-detail-contract-badges">
          <span className={`crm-detail-pill crm-detail-pill--${isNew ? "violet" : "slate"}`}>
            {isNew ? "담당 설계사 가입" : "기존 가입 보험"}
          </span>
          {c.insurer && <span className="crm-detail-contract-insurer">{c.insurer}</span>}
          {c.progress && (
            <span className="crm-detail-pill crm-detail-pill--blue">{PROGRESS[c.progress]}</span>
          )}
          <span className={`crm-detail-pill crm-detail-pill--${maintTone}`}>
            {MAINTENANCE[c.maintenance] || "유지 미확인"}
          </span>
          {isHidden && <span className="crm-detail-pill crm-detail-pill--muted">지갑 숨김</span>}
          {c.archived && <span className="crm-detail-pill crm-detail-pill--muted">보관됨</span>}
        </div>
        <h4 className="crm-detail-contract-title">{c.product || "상품명 미등록"}</h4>
        <div className="crm-detail-contract-meta">
          <span>
            {c.premium === null || c.premium === undefined ? "보험료 미확인" : `${money(c.premium)}원`}
            {c.payment_cycle && CYCLES[c.payment_cycle] ? ` · ${CYCLES[c.payment_cycle]}` : ""}
            {c.premium_monthly != null ? ` (월 환산 ${money(c.premium_monthly)}원)` : ""}
          </span>
          {c.policy_number && <span className="crm-mono">증권 #{c.policy_number}</span>}
          {c.establishment_date && <span className="crm-mono">성립 {c.establishment_date}</span>}
        </div>
      </div>
      <div className="crm-detail-contract-action">
        <Stack direction="row" gap={0.75} flexWrap="wrap" justifyContent="flex-end">
          {!disabled && !c.archived && onTerminate && !isTerminatedOrWithdrawn && (
            <Button
              size="small"
              variant="outlined"
              color="warning"
              disabled={busyHere}
              onClick={() => onTerminate(c)}
            >
              해지(지갑숨김)
            </Button>
          )}
          {!disabled && !c.archived && onRestore && isTerminatedOrWithdrawn && (
            <Button
              size="small"
              variant="outlined"
              color="success"
              disabled={busyHere}
              onClick={() => onRestore(c)}
            >
              유지 복원
            </Button>
          )}
          {!disabled && !c.archived && onDelete && (
            <Button
              size="small"
              variant="outlined"
              color="error"
              disabled={busyHere}
              onClick={() => onDelete(c)}
            >
              삭제
            </Button>
          )}
          <Button
            size="small"
            variant="outlined"
            component={Link}
            to={`/crm/contracts/${c.id}`}
            className="crm-detail-link-btn"
          >
            계약 상세 →
          </Button>
        </Stack>
      </div>
    </article>
  );
}
function TaskCard({ task: t, onEdit, onAction, actingId, customerLocation }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isCancelled = t.status === "CANCELLED";
  const statusTone = t.status === "DONE" ? "done" : isCancelled ? "muted" : t.is_overdue ? "overdue" : "pending";
  const taskHasPlace = hasNavigableLocation(t.location);
  const navLocation = taskHasPlace ? t.location : (customerLocation || t.customer_location);
  const busy = actingId === t.id;
  return (
    <article className={`crm-detail-task-card is-${statusTone}`}>
      <div className="crm-detail-task-body">
        <div className="crm-detail-task-badges">
          <span className="crm-detail-pill crm-detail-pill--violet">{KINDS[t.kind]}</span>
          <span className={`crm-detail-pill crm-detail-pill--${statusTone === "done" ? "active" : statusTone === "overdue" ? "danger" : "neutral"}`}>
            {TASK_STATUS[t.status]}
          </span>
          {t.is_overdue && (
            <span className="crm-detail-pill crm-detail-pill--danger">기한 초과</span>
          )}
          <time className="crm-detail-task-time">
            {t.due_at ? dateTime(t.due_at) : `${t.due_date} · 시각 미정`}
          </time>
        </div>
        <h4 className="crm-detail-task-title">{t.title}</h4>
        {t.location?.address && (
          <p className="crm-detail-task-note">📍 {t.location.address}</p>
        )}
        {t.note && <p className="crm-detail-task-note">{t.note}</p>}
        {t.customer_id && (
          <div className="crm-detail-task-customer">
            <CustomerLink id={t.customer_id} name={t.customer_name} />
          </div>
        )}
      </div>
      <div className="crm-detail-task-actions">
        <Button size="small" variant="outlined" className="crm-detail-link-btn" onClick={() => onEdit(t)}>
          수정·처리
        </Button>
        {onAction && t.status === "PENDING" && (
          <Button
            size="small"
            variant="outlined"
            color="error"
            aria-busy={busy} disabled={busy}
            onClick={() => onAction(t, "CANCEL")}
          >
            {busy ? "처리 중…" : t.kind === "VISIT" ? "약속 취소" : "일정 취소"}
          </Button>
        )}
        {onAction && isCancelled && (
          <Button
            size="small"
            variant="outlined"
            aria-busy={busy} disabled={busy}
            onClick={() => onAction(t, "PENDING")}
          >
            {busy ? "처리 중…" : "다시 예정으로"}
          </Button>
        )}
        {onAction && (!confirmDelete ? (
          <Button
            size="small"
            variant="outlined"
            color="error"
            aria-busy={busy} disabled={busy}
            onClick={() => setConfirmDelete(true)}
          >
            {t.kind === "VISIT" ? "약속 삭제" : "일정 삭제"}
          </Button>
        ) : (
          <>
            <Button
              size="small"
              variant="contained"
              color="error"
              aria-busy={busy} disabled={busy}
              onClick={() => {
                setConfirmDelete(false);
                onAction(t, "ARCHIVE");
              }}
            >
              {busy ? "삭제 중…" : "삭제 확인"}
            </Button>
            <Button
              size="small"
              variant="text"
              aria-busy={busy} disabled={busy}
              onClick={() => setConfirmDelete(false)}
            >
              취소
            </Button>
          </>
        ))}
        {!isCancelled && ((t.kind === "VISIT" && hasNavigableLocation(navLocation)) || taskHasPlace) && (
          <Directions
            label="네이버 길찾기"
            location={navLocation}
          />
        )}
      </div>
    </article>
  );
}
function Consultations({ customerId, canUsePlanHga = false, onSyncPlanHga }) {
  const [page, setPage] = useState(1);
  const resource = useCrm(`/customers/${customerId}/consultations`, { page });
  return (
    <div className="crm-detail-consultations-list">
      <State resource={resource} />
      {resource.data?.items.map((r) => (
        <article key={r.id} className="crm-detail-consultation-card">
          <div className="crm-detail-consultation-head">
            <div className="crm-detail-consultation-badges">
              <span className="crm-detail-pill crm-detail-pill--blue">{METHODS[r.method]}</span>
              <span className={`crm-detail-pill crm-detail-pill--${r.result === "CONNECTED" ? "active" : r.result === "REFUSED" || r.result === "WRONG_NUMBER" ? "danger" : "neutral"}`}>
                {RESULTS[r.result]}
              </span>
              <PlanHgaConsultationSyncBadge item={r} canUsePlanHga={canUsePlanHga} onSync={onSyncPlanHga} />
            </div>
            <time className="crm-detail-consultation-time">{dateTime(r.occurred_at)}</time>
          </div>
          <p className="crm-detail-consultation-content">{r.content}</p>
          {r.contract_id && (
            <div className="crm-detail-consultation-footer">
              <Button
                size="small"
                variant="outlined"
                className="crm-detail-link-btn"
                component={Link}
                to={`/crm/contracts/${r.contract_id}`}
              >
                관련 계약 보기 →
              </Button>
            </div>
          )}
        </article>
      ))}
      {resource.data && !resource.data.total && <Empty>등록된 상담 이력이 없습니다.</Empty>}
      <Pages data={resource.data} onChange={setPage} />
    </div>
  );
}
function CustomerInfoTile({ label, value, fullWidth = false }) {
  const hasValue = Boolean(value && String(value).trim());
  return (
    <Box
      sx={{
        px: 1.75,
        py: 1.35,
        borderRadius: "12px",
        border: "1px solid",
        borderColor: hasValue ? "#E2E8F0" : "#F1F5F9",
        bgcolor: hasValue ? "#FFFFFF" : "#F8FAFC",
        gridColumn: fullWidth ? "1 / -1" : undefined,
      }}
    >
      <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: "#64748B", mb: 0.4 }}>
        {label}
      </Typography>
      <Typography
        sx={{
          fontSize: hasValue ? 14.5 : 13.5,
          fontWeight: hasValue ? 750 : 500,
          color: hasValue ? "#121314" : "#94A3B8",
          lineHeight: 1.45,
          whiteSpace: "pre-wrap",
          overflowWrap: "anywhere",
        }}
      >
        {hasValue ? value : "미확인"}
      </Typography>
    </Box>
  );
}
const CUSTOMER_DETAIL_TABS = new Set(["summary", "consultations", "contracts", "tasks", "files"]);

export function CustomerDetailPage() {
  const { customerId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const targetTab = CUSTOMER_DETAIL_TABS.has(requestedTab) ? requestedTab : null;
  const scrollKey = targetTab ? `${customerId}:${targetTab}` : "";
  const resource = useCrm(`/customers/${customerId}`);
  const c = resource.data;
  const hasCustomer = Boolean(c);
  const { user } = useAuth();
  const canUsePlanHga = Boolean(user?.can_use_planhga);
  const canUseKone = Boolean(user?.can_use_kone);
  const [planhgaStatus, setPlanHgaStatus] = useState(null);
  const [planhgaSetupOpen, setPlanHgaSetupOpen] = useState(false);
  const [planhgaPullOpen, setPlanHgaPullOpen] = useState(false);
  const [planhgaPushConsultation, setPlanHgaPushConsultation] = useState(null);
  const [planhgaDetailNotice, setPlanHgaDetailNotice] = useState("");
  const [koneStatus, setKoneStatus] = useState(null);
  const [koneRegisterOpen, setKoneRegisterOpen] = useState(false);
  const [koneDetailScheduleDraft, setKoneDetailScheduleDraft] = useState(null);
  const [tab, setTab] = useState(() => targetTab || "summary");
  const [editor, setEditor] = useState("");
  const [talkOpen, setTalkOpen] = useState(false);
  const [giftTalkOpen, setGiftTalkOpen] = useState(false);
  const [giftRegisterOpen, setGiftRegisterOpen] = useState(false);
  const [giftTalkNotice, setGiftTalkNotice] = useState("");
  const [task, setTask] = useState(null);
  const [taskActingId, setTaskActingId] = useState("");
  const [taskActionError, setTaskActionError] = useState("");
  const [taskActionNotice, setTaskActionNotice] = useState("");
  const [contractSyncBusy, setContractSyncBusy] = useState(false);
  const [contractActionId, setContractActionId] = useState(null);
  const [contractNotice, setContractNotice] = useState("");
  const [contractActionError, setContractActionError] = useState("");
  const [planhgaSyncVersion, setPlanHgaSyncVersion] = useState(0);

  const handleSyncContractsFromCoverage = async () => {
    if (!c?.id || contractSyncBusy) return;
    setContractSyncBusy(true);
    setContractNotice("");
    setContractActionError("");
    try {
      const res = await crmSyncContractsFromCoverage(c.id);
      if (res.created_count > 0) {
        setContractNotice(`보장분석 PDF(${res.vendor})에서 기존 보험 ${res.created_count}건을 반영했습니다.${res.skipped_count ? ` (중복·해지 제외 ${res.skipped_count}건)` : ""}`);
      } else {
        setContractNotice(`이미 모든 기존 보험(${res.skipped_count}건)이 등록되어 있습니다.`);
      }
      resource.reload();
    } catch (err) {
      setContractActionError(crmError(err));
    } finally {
      setContractSyncBusy(false);
    }
  };

  const handleTerminateContract = async (contract) => {
    if (!contract?.id || contractActionId) return;
    const ok = window.confirm("이 계약을 해지 처리하면 고객 보험 지갑에서 자동으로 숨겨지고 CRM 이력에는 보존됩니다. 해지 처리할까요?");
    if (!ok) return;
    setContractActionId(contract.id);
    setContractNotice("");
    setContractActionError("");
    try {
      await crmTerminateContract(contract, today());
      setContractNotice(`'${contract.product || "보험 계약"}'을 해지 처리하여 고객 보험 지갑에서 숨겼습니다.`);
      resource.reload();
    } catch (err) {
      setContractActionError(crmError(err));
    } finally {
      setContractActionId(null);
    }
  };

  const handleRestoreContract = async (contract) => {
    if (!contract?.id || contractActionId) return;
    setContractActionId(contract.id);
    setContractNotice("");
    setContractActionError("");
    try {
      await crmRestoreContract(contract, today());
      setContractNotice(`'${contract.product || "보험 계약"}'을 유지 상태로 복원했습니다.`);
      resource.reload();
    } catch (err) {
      setContractActionError(crmError(err));
    } finally {
      setContractActionId(null);
    }
  };

  const handleDeleteContract = async (contract) => {
    if (!contract?.id || contractActionId) return;
    const ok = window.confirm(`'${contract.product || "보험 계약"}' 계약을 목록에서 완전히 삭제할까요?`);
    if (!ok) return;
    setContractActionId(contract.id);
    setContractNotice("");
    setContractActionError("");
    try {
      await crmDeleteContracts([{ id: contract.id, version: contract.version }]);
      setContractNotice(`'${contract.product || "보험 계약"}' 계약을 삭제했습니다.`);
      resource.reload();
    } catch (err) {
      setContractActionError(crmError(err));
    } finally {
      setContractActionId(null);
    }
  };
  const tabsAnchorRef = useRef(null);
  const scrolledTabKeyRef = useRef("");

  useEffect(() => {
    if (!canUsePlanHga) return;
    let active = true;
    getPlanHgaStatus()
      .then((data) => {
        if (!active) return;
        setPlanHgaStatus(data);
        if (data?.configured && !data?.session_active && data?.last_error !== "planhga_invalid_credentials") {
          ensurePlanHgaSession()
            .then((res) => {
              if (active && res?.connection) setPlanHgaStatus(res.connection);
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [canUsePlanHga]);

  useEffect(() => {
    if (!canUseKone) return;
    let active = true;
    getKoneStatus()
      .then((data) => {
        if (!active) return;
        setKoneStatus(data);
        if (data?.configured && !data?.session_active && data?.last_error !== "kone_invalid_credentials") {
          ensureKoneSession()
            .then((res) => {
              if (active && res?.connection) setKoneStatus(res.connection);
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [canUseKone]);

  useEffect(() => {
    if (targetTab) {
      setTab(targetTab);
    }
  }, [customerId, targetTab]);

  useEffect(() => {
    if (!scrollKey) {
      scrolledTabKeyRef.current = "";
    }
  }, [scrollKey]);

  useEffect(() => {
    if (!hasCustomer || !targetTab || tab !== targetTab || scrolledTabKeyRef.current === scrollKey) {
      return undefined;
    }
    scrolledTabKeyRef.current = scrollKey;
    const frame = window.requestAnimationFrame(() => {
      const anchor = tabsAnchorRef.current;
      if (!anchor) return;
      const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
      anchor.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      const activeTab = anchor.querySelector('[role="tab"][aria-selected="true"]');
      activeTab?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [hasCustomer, scrollKey, tab, targetTab]);

  const handleTaskAction = async (targetTask, command) => {
    if (!targetTask || taskActingId) return;
    setTaskActingId(targetTask.id);
    setTaskActionError("");
    setTaskActionNotice("");
    try {
      await crmPost(`/tasks/${targetTask.id}/action`, {
        version: targetTask.version,
        command,
      });
      const syncResult = await syncAppointmentTaskWithGoogle({
        taskId: targetTask.id,
        action: command === "CANCEL" || command === "ARCHIVE" ? "DELETE" : "UPSERT",
      });
      const actionKind =
        command === "ARCHIVE"
          ? "DELETE"
          : command === "CANCEL"
            ? "CANCEL"
            : "RESTORE";
      setTaskActionNotice(
        formatAppointmentSyncMessage({
          customerName: c?.name || "",
          kind: targetTask.kind,
          action: actionKind,
          syncResult,
        }),
      );
      resource.reload();
    } catch (e) {
      setTaskActionError(crmError(e));
    } finally {
      setTaskActingId("");
    }
  };
  const changeTab = (nextTab) => {
    setTab(nextTab);
    if (searchParams.has("tab")) {
      const next = new URLSearchParams(searchParams);
      if (nextTab === "summary") next.delete("tab");
      else next.set("tab", nextTab);
      setSearchParams(next, { replace: true });
    }
  };
  return (
    <div className="crm-customers-workspace crm-customer-detail-workspace"><CustomerWorkspace
      badges={<div className="crm-customer-header-badges"><span>CUSTOMER WORKSPACE</span><span>고객 정보 · 상담 · 계약 · 일정</span></div>}
      description="고객의 상세 정보와 상담·계약 이력을 한곳에서 확인합니다."
      title={c ? `${c.name}${c.alias ? ` (${c.alias})` : ""}` : "고객 상세"}
      actions={
        <>
          <Button component={Link} to="/crm/customers">
            내고객 목록
          </Button>
          {c && (
            <Button color="error" onClick={() => setEditor("delete")}>
              고객 삭제
            </Button>
          )}
          {c && !c.archived && (
            <Button variant="contained" onClick={() => setEditor("customer")}>
              고객 수정
            </Button>
          )}
        </>
      }
    >
      <State resource={resource} />
      {c && (() => {
        const pendingTasks = (c.tasks?.items || []).filter((t) => t.status === "PENDING");
        const overdueCount = pendingTasks.filter((t) => t.is_overdue).length;
        const addressText = [c.location?.address, c.address_detail].filter(Boolean).join(" ");
        return (
        <>
          {c.archived && (
            <Alert severity="info" sx={{ mb: 2, borderRadius: "14px" }}>
              이전에 보관된 고객입니다. 기록을 확인하거나 고객을 삭제할 수 있습니다.
            </Alert>
          )}
          <section className="crm-customer-hero">
            <div className="crm-customer-hero-top">
              <div className="crm-customer-hero-identity">
                <span className="crm-customer-hero-avatar" aria-hidden="true">
                  {c.name?.slice(0, 1) || "고"}
                </span>
                <div className="crm-customer-hero-info">
                  <div className="crm-customer-hero-badges">
                    <span className={`crm-customer-stage crm-customer-stage--${c.stage}`}>
                      {STAGES[c.stage]}
                    </span>
                    <span className={`crm-customer-category-pill crm-customer-category--${categoryTone(c.customer_category)}`}>
                      {c.customer_category || "미지정"}
                    </span>
                    {c.do_not_contact && (
                      <span className="crm-customer-stop">연락 중단 요청</span>
                    )}
                    {c.groups?.map((group) => (
                      <span key={group.id} className="crm-customer-membership">
                        {group.name}
                      </span>
                    ))}
                  </div>
                  <div className="crm-customer-hero-contact">
                    <span className={`crm-customer-hero-phone${c.phone ? "" : " is-empty"}`}>
                      <ContractDesignIcon name="phone" />
                      {c.phone ? formatPhone(c.phone) : "연락처 미등록"}
                    </span>
                    <span className="crm-customer-hero-address">
                      <ContractDesignIcon name="pin" />
                      <span>{addressText || "주소 미등록"}</span>
                      <span className="crm-customer-accuracy-pill">
                        {ACCURACY[c.location?.accuracy] || "위치 미등록"}
                      </span>
                      {c.address_resolution?.status === "UNRESOLVED" && (
                        <span className="crm-customer-address-status">미확정 주소</span>
                      )}
                      {["PENDING", "PROCESSING"].includes(c.address_resolution?.status) && (
                        <span className="crm-customer-accuracy-pill">주소 확인 대기·진행</span>
                      )}
                    </span>
                  </div>
                </div>
              </div>
              <div className="crm-customer-kpi-grid">
                <div className="crm-customer-kpi crm-customer-kpi--green">
                  <span>월 환산 보험료</span>
                  <strong>{money(c.premium_summary.monthly_known)}원</strong>
                  <small>정상 유지·계약자 · 미확인 {c.premium_summary.unknown_count}건</small>
                </div>
                <div className="crm-customer-kpi">
                  <span>보유 보험 계약</span>
                  <strong>{c.contracts.total}건</strong>
                  <small>누적 등록 계약 기준</small>
                </div>
                <div className="crm-customer-kpi">
                  <span>상담 이력</span>
                  <strong>{c.consultations.length}건</strong>
                  <small>{c.consultations[0] ? `최근 ${dateTime(c.consultations[0].occurred_at)}` : "상담 기록 없음"}</small>
                </div>
                <div className={`crm-customer-kpi${overdueCount > 0 ? " crm-customer-kpi--warn" : ""}`}>
                  <span>예정 업무</span>
                  <strong>{pendingTasks.length}건</strong>
                  <small>{overdueCount > 0 ? `기한 초과 ${overdueCount}건` : "기한 내 관리 중"}</small>
                </div>
              </div>
            </div>
            <div className="crm-customer-detail-actions">
              {c.phone && (
                <Button href={`tel:${c.phone}`} startIcon={<ContractDesignIcon name="phone" />}>
                  전화
                </Button>
              )}
              <BojogaeTalkButton
                size="small"
                data-disabled-reason="보관된 항목은 복원한 후 사용할 수 있습니다."
                disabled={c.archived}
                onClick={() => setTalkOpen(true)}
              >
                보조개톡·문자
              </BojogaeTalkButton>
              <PortalCustomerInviteButton customer={c} disabled={c.archived} />
              {canUsePlanHga && !c.archived && (
                <Button
                  size="small"
                  className="customer-quick-btn--gift-talk"
                  startIcon={<ContractDesignIcon name="image" />}
                  onClick={() => setGiftTalkOpen(true)}
                >
                  사은품톡
                </Button>
              )}
              {canUsePlanHga && canShowPlanHgaGiftRegisterRowAction(c) && (
                <Button
                  size="small"
                  className={`customer-quick-btn--gift-register${c.planhga_gift_registered ? " is-registered" : ""}`}
                  startIcon={<ContractDesignIcon name={c.planhga_gift_registered ? "check" : "gift"} />}
                  onClick={() => setGiftRegisterOpen(true)}
                >
                  {c.planhga_gift_registered ? "사은품 등록됨" : "사은품 등록"}
                </Button>
              )}
              {canUseKone && !c.archived && (
                <Button
                  size="small"
                  className={`customer-quick-btn--kone${c.kone_linked ? " is-linked" : ""}`}
                  startIcon={<ContractDesignIcon name={c.kone_linked ? "check" : "user_plus"} />}
                  onClick={() => setKoneRegisterOpen(true)}
                >
                  {c.kone_linked ? "K-one 등록됨" : "K-one 등록"}
                </Button>
              )}
              <Directions location={c.location} />
              <Button
                data-disabled-reason="보관된 항목은 복원한 후 사용할 수 있습니다."
                disabled={c.archived}
                startIcon={<ContractDesignIcon name="message_plus" />}
                onClick={() => setEditor("consultation")}
              >
                상담 기록 등록
              </Button>
              <Button
                data-disabled-reason="보관된 항목은 복원한 후 사용할 수 있습니다."
                disabled={c.archived}
                startIcon={<ContractDesignIcon name="calendar" />}
                onClick={() => {
                  setTask(null);
                  setEditor("task");
                }}
              >
                업무·방문 등록
              </Button>
              <Button
                data-disabled-reason="보관된 항목은 복원한 후 사용할 수 있습니다."
                disabled={c.archived}
                startIcon={<ContractDesignIcon name="folder_plus" />}
                onClick={() => setEditor("contract")}
              >
                보험 등록
              </Button>
              <Button
                component={Link}
                to={`/proposals?customerId=${c.id}`}
                data-disabled-reason="보관된 항목은 복원한 후 사용할 수 있습니다."
                disabled={c.archived}
                className="crm-customer-ai-action"
                startIcon={<ContractDesignIcon name="sparkles" />}
              >
                AI 보고서 생성
              </Button>
            </div>
          </section>
          {giftTalkNotice && (
            <Alert severity="success" onClose={() => setGiftTalkNotice("")} sx={{ mb: 2, borderRadius: "14px" }}>
              {giftTalkNotice}
            </Alert>
          )}
          <Box ref={tabsAnchorRef} sx={{ scrollMarginTop: "24px" }}>
            <Tabs
              className="crm-customer-detail-tabs"
              value={tab}
              onChange={(_, v) => changeTab(v)}
              variant="scrollable"
              sx={{ mb: 2 }}
            >
              <Tab label="요약" value="summary" />
              <Tab
                label={`상담 (${c.consultations.length})`}
                value="consultations"
              />
              <Tab label={`보험 계약 (${c.contracts.total})`} value="contracts" />
              <Tab label={`업무·일정 (${c.tasks.total})`} value="tasks" />
              <Tab label="문서" value="files" />
            </Tabs>
          </Box>
          {tab === "summary" && (
            <div className="crm-customer-overview-grid">
              <div className="crm-customer-overview-main">
                <Panel className="crm-customer-section-panel">
                  <div className="crm-customer-section-head">
                    <div>
                      <h3>
                        <ContractDesignIcon name="clipboard" />
                        보유 보험 계약 ({c.contracts.total}건)
                      </h3>
                      <p>월 환산 보험료 {money(c.premium_summary.monthly_known)}원 (정상 유지·계약자 기준)</p>
                    </div>
                    <Button
                      size="small"
                      variant="outlined"
                      data-disabled-reason="보관된 항목은 복원한 후 사용할 수 있습니다."
                      disabled={c.archived}
                      startIcon={<ContractDesignIcon name="folder_plus" />}
                      onClick={() => setEditor("contract")}
                    >
                      보험 계약 추가
                    </Button>
                  </div>
                  <CustomerContractPreview
                    contracts={c.contracts}
                    customerId={c.id}
                    disabled={c.archived}
                    onSyncCoverage={handleSyncContractsFromCoverage}
                    syncingCoverage={contractSyncBusy}
                    onTerminate={handleTerminateContract}
                    onRestore={handleRestoreContract}
                    onDelete={handleDeleteContract}
                    actingContractId={contractActionId}
                  />
                  {contractActionError && (
                    <Alert severity="error" onClose={() => setContractActionError("")} sx={{ mt: 1 }}>
                      {contractActionError}
                    </Alert>
                  )}
                  {contractNotice && (
                    <Alert severity="success" onClose={() => setContractNotice("")} sx={{ mt: 1 }}>
                      {contractNotice}
                    </Alert>
                  )}
                </Panel>
                <Panel className="crm-customer-section-panel">
                  <div className="crm-customer-section-head">
                    <div>
                      <h3>
                        <ContractDesignIcon name="id_card" />
                        고객 상세 정보 · 연락 참고
                      </h3>
                      <p>인적 사항, 유입 경로 및 방문·통화 참고 정보</p>
                    </div>
                    {!c.archived && (
                      <Button size="small" variant="outlined" onClick={() => setEditor("customer")}>
                        정보 수정
                      </Button>
                    )}
                  </div>
                  <Typography sx={{ fontSize: 13, fontWeight: 800, color: "#4E5968", mb: 1 }}>
                    기본 인적 · 유입 정보
                  </Typography>
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))" },
                      gap: 1.25,
                    }}
                  >
                    {[
                      ["카톡대화명", c.alias],
                      ["성별", c.gender && c.gender !== "UNKNOWN" ? GENDERS[c.gender] : ""],
                      ["생년월일", c.birth_display || c.birth_date || c.birth_raw],
                      ["주민번호 앞 6자리·뒤 첫 1자리", c.resident_number],
                      ["직업", c.occupation],
                      ["유입", c.source],
                      ["접수일", c.received_display || c.received_date || c.received_raw],
                    ].map(([label, value]) => (
                      <CustomerInfoTile key={label} label={label} value={value} />
                    ))}
                  </Box>
                  <Divider sx={{ my: 2, borderColor: "#F1F5F9" }} />
                  <Typography sx={{ fontSize: 13, fontWeight: 800, color: "#4E5968", mb: 1 }}>
                    연락 · 방문 · 상담 참고
                  </Typography>
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))" },
                      gap: 1.25,
                    }}
                  >
                    {[
                      ["고객 구분", c.customer_category || "미지정", false],
                      ...(c.call_preference ? [["통화 가능 시간", c.call_preference, false]] : []),
                      ...(c.visit_preference ? [["방문 가능 시간", c.visit_preference, false]] : []),
                    ].map(([label, value, fullWidth]) => (
                      <CustomerInfoTile key={label} label={label} value={value} fullWidth={fullWidth} />
                    ))}
                  </Box>
                  <Box
                    sx={{
                      mt: 1.5,
                      p: 1.75,
                      borderRadius: "12px",
                      bgcolor: c.memo ? "#FFFBEB" : "#F8FAFC",
                      border: "1px solid",
                      borderColor: c.memo ? "#FDE68A" : "#F1F5F9",
                    }}
                  >
                    <Typography sx={{ fontSize: 13, fontWeight: 800, color: c.memo ? "#92400E" : "#64748B", mb: 0.5 }}>
                      메모
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: 14.5,
                        fontWeight: c.memo ? 600 : 500,
                        color: c.memo ? "#1E293B" : "#94A3B8",
                        lineHeight: 1.65,
                        whiteSpace: "pre-wrap",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {c.memo || "미확인"}
                    </Typography>
                  </Box>
                  {(() => {
                    const meds = normalizeMedications(c.medical_medications);
                    const activeMeds = MEDICATION_OPTIONS.filter((opt) => meds[opt.key]);
                    const hasAnyMedical = Boolean(c.medical_history || activeMeds.length);
                    return (
                      <Box
                        sx={{
                          mt: 1.5,
                          p: 1.75,
                          borderRadius: "12px",
                          bgcolor: hasAnyMedical ? "#FFF7ED" : "#F8FAFC",
                          border: "1px solid",
                          borderColor: hasAnyMedical ? "#FED7AA" : "#F1F5F9",
                        }}
                      >
                        <Typography sx={{ fontSize: 13, fontWeight: 800, color: hasAnyMedical ? "#9A3412" : "#64748B", mb: 0.75 }}>
                          병력 · 복약 이력
                        </Typography>
                        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 0.75 }}>
                          {activeMeds.length ? (
                            activeMeds.map((opt) => (
                              <Chip
                                key={opt.key}
                                size="small"
                                label={`${opt.label} 복용`}
                                sx={{
                                  height: 24,
                                  fontSize: 12,
                                  fontWeight: 800,
                                  bgcolor: "#FEF3C7",
                                  color: "#92400E",
                                  border: "1px solid #F59E0B",
                                }}
                              />
                            ))
                          ) : (
                            <Chip
                              size="small"
                              label="고고당 복용약 없음"
                              sx={{
                                height: 24,
                                fontSize: 12,
                                fontWeight: 700,
                                bgcolor: "#F1F5F9",
                                color: "#64748B",
                              }}
                            />
                          )}
                        </Stack>
                        <Typography
                          sx={{
                            fontSize: 14.5,
                            fontWeight: c.medical_history ? 600 : 500,
                            color: c.medical_history ? "#1E293B" : "#94A3B8",
                            lineHeight: 1.65,
                            whiteSpace: "pre-wrap",
                            overflowWrap: "anywhere",
                          }}
                        >
                          {c.medical_history || "등록된 추가 병력 이력이 없습니다."}
                        </Typography>
                        <CustomerConsentPanel
                          customer={c}
                          status={c.sensitive_consent_status || "NONE"}
                          consentAt={c.sensitive_consent_at}
                          consentNote={c.sensitive_consent_note}
                        />
                      </Box>
                    );
                  })()}
                </Panel>
              </div>
              <div className="crm-customer-overview-side">
                <Panel className="crm-customer-section-panel">
                  <div className="crm-customer-section-head">
                    <div>
                      <h3>
                        <ContractDesignIcon name="message" />
                        최근 상담 내역
                      </h3>
                      <p>최근 기록 5건 표시</p>
                    </div>
                    <Stack direction="row" gap={0.75}>
                      {!c.archived && (
                        <Button size="small" variant="outlined" onClick={() => setEditor("consultation")}>
                          + 상담
                        </Button>
                      )}
                      <Button size="small" onClick={() => changeTab("consultations")}>
                        전체 보기
                      </Button>
                    </Stack>
                  </div>
                  <CustomerConsultationTimeline
                    items={(c.consultations || []).slice(0, 5)}
                    canUsePlanHga={canUsePlanHga && !c.archived}
                    onSyncPlanHga={(item) => setPlanHgaPushConsultation(item)}
                  />
                </Panel>
                <Panel className="crm-customer-section-panel">
                  <div className="crm-customer-section-head">
                    <div>
                      <h3>
                        <ContractDesignIcon name="calendar" />
                        예정된 업무·방문 ({pendingTasks.length}건)
                      </h3>
                      <p>대기 중인 할 일 및 방문 일정</p>
                    </div>
                    <Stack direction="row" gap={0.75}>
                      {!c.archived && (
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => {
                            setTask(null);
                            setEditor("task");
                          }}
                        >
                          + 업무
                        </Button>
                      )}
                      <Button size="small" onClick={() => changeTab("tasks")}>
                        전체 보기
                      </Button>
                    </Stack>
                  </div>
                  {pendingTasks.length > 0 ? (
                    <div className="crm-detail-stack">
                      {pendingTasks.slice(0, 5).map((t) => (
                        <TaskCard
                          key={t.id}
                          task={t}
                          customerLocation={c.location}
                          actingId={taskActingId}
                          onAction={!c.archived ? handleTaskAction : undefined}
                          onEdit={(v) => {
                            setTask(v);
                            setEditor("task");
                          }}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="crm-detail-empty-box">
                      예정된 업무나 방문 일정이 없습니다.
                    </div>
                  )}
                </Panel>
              </div>
            </div>
          )}
          {tab === "consultations" && (
            <Panel className="crm-customer-section-panel">
              <div className="crm-customer-section-head">
                <div>
                  <h3>
                    <ContractDesignIcon name="message" />
                    상담 이력 ({c.consultations.length}건)
                  </h3>
                  <p>전화·방문·메시지 상담 기록 전체</p>
                </div>
                {!c.archived && (
                  <Stack direction="row" gap={1} flexWrap="wrap">
                    {canUsePlanHga && (
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<SyncRoundedIcon />}
                        onClick={() => setPlanHgaPullOpen(true)}
                      >
                        PlanHGA 상담 이력 불러오기
                      </Button>
                    )}
                    <Button
                      size="small"
                      variant="contained"
                      className="crm-customer-primary"
                      startIcon={<ContractDesignIcon name="message_plus" />}
                      onClick={() => setEditor("consultation")}
                    >
                      상담 기록 등록
                    </Button>
                  </Stack>
                )}
              </div>
              {planhgaDetailNotice && (
                <Alert severity="success" onClose={() => setPlanHgaDetailNotice("")} sx={{ mb: 1.5 }}>
                  {planhgaDetailNotice}
                </Alert>
              )}
              <Consultations
                key={`${planhgaSyncVersion}-${JSON.stringify(c.consultations.map((r) => r.id))}`}
                customerId={c.id}
                canUsePlanHga={canUsePlanHga && !c.archived}
                onSyncPlanHga={(item) => setPlanHgaPushConsultation(item)}
              />
            </Panel>
          )}
          {tab === "contracts" && (
            <Panel className="crm-customer-section-panel">
              <div className="crm-customer-section-head">
                <div>
                  <h3>
                    <ContractDesignIcon name="clipboard" />
                    보유 보험 계약 ({c.contracts.total}건)
                  </h3>
                  <p>월 환산 보험료 {money(c.premium_summary.monthly_known)}원 (정상 유지·계약자 기준)</p>
                </div>
                <Stack direction="row" gap={1} flexWrap="wrap">
                  {!c.archived && (
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={contractSyncBusy}
                      startIcon={<SyncRoundedIcon fontSize="small" />}
                      onClick={handleSyncContractsFromCoverage}
                    >
                      {contractSyncBusy ? "가져오는 중..." : "보장분석 PDF 가져오기"}
                    </Button>
                  )}
                  <Button
                    size="small"
                    variant="outlined"
                    component={Link}
                    to={`/crm/contracts?customer_id=${c.id}`}
                  >
                    내계약에서 전체 보기
                  </Button>
                  {!c.archived && (
                    <Button
                      size="small"
                      variant="contained"
                      className="crm-customer-primary"
                      startIcon={<ContractDesignIcon name="folder_plus" />}
                      onClick={() => setEditor("contract")}
                    >
                      보험 계약 등록
                    </Button>
                  )}
                </Stack>
              </div>
              {contractActionError && (
                <Alert severity="error" onClose={() => setContractActionError("")} sx={{ mb: 1.5 }}>
                  {contractActionError}
                </Alert>
              )}
              {contractNotice && (
                <Alert severity="success" onClose={() => setContractNotice("")} sx={{ mb: 1.5 }}>
                  {contractNotice}
                </Alert>
              )}
              {c.contracts.items.length > 0 ? (
                <div className="crm-detail-stack">
                  {c.contracts.items.map((r) => (
                    <ContractCard
                      key={r.id}
                      contract={r}
                      disabled={c.archived}
                      actingId={contractActionId}
                      onTerminate={handleTerminateContract}
                      onRestore={handleRestoreContract}
                      onDelete={handleDeleteContract}
                    />
                  ))}
                </div>
              ) : (
                <div className="crm-detail-empty-box">
                  등록된 보험 계약이 없습니다.
                </div>
              )}
            </Panel>
          )}
          {tab === "tasks" && (
            <Panel className="crm-customer-section-panel">
              <div className="crm-customer-section-head">
                <div>
                  <h3>
                    <ContractDesignIcon name="calendar" />
                    업무·방문 일정 ({c.tasks.total}건)
                  </h3>
                  <p>고객에게 연결된 할 일, 재통화 및 방문 일정</p>
                </div>
                <Stack direction="row" gap={1} flexWrap="wrap">
                  <Button
                    size="small"
                    variant="outlined"
                    component={Link}
                    to={`/crm/tasks?customer_id=${c.id}`}
                  >
                    전체 업무 보기
                  </Button>
                  {!c.archived && (
                    <Button
                      size="small"
                      variant="contained"
                      className="crm-customer-primary"
                      startIcon={<ContractDesignIcon name="calendar" />}
                      onClick={() => {
                        setTask(null);
                        setEditor("task");
                      }}
                    >
                      업무·방문 등록
                    </Button>
                  )}
                </Stack>
              </div>
              {taskActionError && (
                <Alert severity="error" onClose={() => setTaskActionError("")} sx={{ mb: 1.5 }}>
                  {taskActionError}
                </Alert>
              )}
              {taskActionNotice && (
                <Alert
                  severity={taskActionNotice.includes("실패") ? "warning" : "success"}
                  onClose={() => setTaskActionNotice("")}
                  sx={{ mb: 1.5 }}
                >
                  {taskActionNotice}
                </Alert>
              )}
              {c.tasks.items.length > 0 ? (
                <div className="crm-detail-stack">
                  {c.tasks.items.map((t) => (
                    <TaskCard
                      key={t.id}
                      task={t}
                      customerLocation={c.location}
                      actingId={taskActingId}
                      onAction={!c.archived ? handleTaskAction : undefined}
                      onEdit={(v) => {
                        setTask(v);
                        setEditor("task");
                      }}
                    />
                  ))}
                </div>
              ) : (
                <div className="crm-detail-empty-box">
                  등록된 업무·일정이 없습니다.
                </div>
              )}
            </Panel>
          )}
          {tab === "files" && (
            <div className="crm-customer-files-stack">
              <Panel className="crm-customer-section-panel crm-customer-documents-panel">
                <CustomerDocuments customerId={c.id} disabled={c.archived} onSaved={resource.reload} />
              </Panel>
              <Attachments customerId={c.id} disabled={c.archived} />
            </div>
          )}
          {editor === "customer" && (
            <CustomerForm
              value={c}
              onClose={() => setEditor("")}
              onSave={async (data) => {
                await crmPut(`/customers/${c.id}`, data);
                resource.reload();
              }}
            />
          )}
          {editor === "consultation" && (
            <ConsultationForm
              customerId={c.id}
              customerName={c.name}
              onClose={() => setEditor("")}
              onSave={async (data) => {
                const created = await crmPost(`/customers/${c.id}/consultations`, data);
                resource.reload();
                if (canUsePlanHga && planhgaStatus?.configured && created?.id) {
                  setPlanHgaPushConsultation(created);
                }
              }}
            />
          )}
          {editor === "contract" && (
            <ContractForm
              customerId={c.id}
              onClose={() => setEditor("")}
              onSave={async (data) => {
                await crmPost("/contracts", data);
                resource.reload();
              }}
            />
          )}
          {editor === "task" && (
            <TaskForm
              value={task}
              customerId={c.id}
              customerName={c.name}
              location={!task ? c.location : undefined}
              onClose={() => setEditor("")}
              onSave={async (data) => {
                setTaskActionNotice("");
                const saved = await (task
                  ? crmPut(`/tasks/${task.id}`, data)
                  : crmPost("/tasks", data));
                const syncResult = saved?.id
                  ? await syncAppointmentTaskWithGoogle({
                      taskId: saved.id,
                      action: saved.status === "CANCELLED" ? "DELETE" : "UPSERT",
                    })
                  : null;
                setTaskActionNotice(
                  formatAppointmentSyncMessage({
                    customerName: c.name,
                    kind: saved?.kind || data.kind,
                    action: task ? "UPDATE" : "CREATE",
                    syncResult,
                  }),
                );
                resource.reload();
                if (!task && canUseKone && saved) {
                  setKoneDetailScheduleDraft(
                    buildKoneScheduleDraftFromTask(saved, { customerName: c?.name }),
                  );
                }
              }}
            />
          )}
          {canUseKone && (
            <KoneScheduleRegisterDialog
              open={Boolean(koneDetailScheduleDraft)}
              initialEvent={koneDetailScheduleDraft}
              status={koneStatus}
              onClose={() => setKoneDetailScheduleDraft(null)}
              onStatusChange={setKoneStatus}
              onRegistered={(res) => {
                setTaskActionNotice(
                  res?.already_registered
                    ? "이미 K-one 홈에 동일한 일정이 등록되어 있습니다."
                    : "K-one 홈 캘린더에 새 일정을 등록했습니다.",
                );
              }}
            />
          )}
          {editor === "delete" && (
            <BulkCustomerDelete
              customers={[c]}
              onClose={() => setEditor("")}
              onDone={() => navigate("/crm/customers", { replace: true })}
            />
          )}
          {canUsePlanHga && (
            <PlanHgaPullDialog
              open={planhgaPullOpen}
              customerId={c.id}
              customerName={c.name}
              onClose={() => setPlanHgaPullOpen(false)}
              onStatusChange={setPlanHgaStatus}
              onOpenSetup={() => setPlanHgaSetupOpen(true)}
              onImported={(res) => {
                resource.reload();
                setPlanHgaDetailNotice(`PlanHGA에서 상담 이력 ${res?.imported_count || 0}건을 가져왔습니다.`);
              }}
            />
          )}
          {canUsePlanHga && (
            <PlanHgaPushDialog
              open={Boolean(planhgaPushConsultation)}
              customerId={c.id}
              customerName={c.name}
              consultation={planhgaPushConsultation}
              onClose={() => {
                setPlanHgaPushConsultation(null);
                setPlanHgaSyncVersion((v) => v + 1);
                resource.reload();
              }}
              onStatusChange={setPlanHgaStatus}
              onOpenSetup={() => setPlanHgaSetupOpen(true)}
              onSynced={(res) => {
                setPlanHgaSyncVersion((v) => v + 1);
                resource.reload();
                setPlanHgaDetailNotice(`PlanHGA(${res?.business_status_nm || ""})에 상담 내역을 동기화했습니다.`);
              }}
            />
          )}
          {canUsePlanHga && (
            <PlanHgaSetupDialog
              open={planhgaSetupOpen}
              status={planhgaStatus}
              onClose={() => setPlanHgaSetupOpen(false)}
              onStatusChange={setPlanHgaStatus}
            />
          )}
          {canUseKone && (
            <KoneCustomerRegisterDialog
              open={koneRegisterOpen}
              customer={c}
              status={koneStatus}
              onClose={() => setKoneRegisterOpen(false)}
              onStatusChange={setKoneStatus}
              onRegistered={(res) => {
                resource.reload();
                if (!res?.silent) {
                  setPlanHgaDetailNotice(
                    res?.already_registered
                      ? `${c.name}님은 이미 K-one에 등록된 고객으로 확인되었습니다.`
                      : `${c.name}님을 K-one에 등록했습니다.`,
                  );
                }
              }}
            />
          )}
          {canUsePlanHga && (
            <PlanHgaGiftTalkDialog
              open={giftTalkOpen}
              customer={c}
              onClose={() => setGiftTalkOpen(false)}
              onOpenSetup={() => {
                setGiftTalkOpen(false);
                setPlanHgaSetupOpen(true);
              }}
              onSent={(msg) => setGiftTalkNotice(msg)}
              onConsultationLogged={() => resource.reload()}
            />
          )}
          {canUsePlanHga && (
            <PlanHgaGiftRegisterDialog
              open={giftRegisterOpen}
              customer={c}
              onClose={() => setGiftRegisterOpen(false)}
              onOpenSetup={() => {
                setGiftRegisterOpen(false);
                setPlanHgaSetupOpen(true);
              }}
              onSaved={(res) => {
                resource.reload();
                setPlanHgaDetailNotice(
                  res?.is_update
                    ? `${c.name}님의 PlanH 사은품 정보를 수정했습니다.${res?.gift_nm ? ` (${res.gift_nm})` : ""}`
                    : `${c.name}님의 PlanH 사은품을 등록했습니다.${res?.gift_nm ? ` (${res.gift_nm})` : ""}`,
                );
              }}
            />
          )}
          <CrmTalkComposeDialog
            open={talkOpen}
            onClose={() => setTalkOpen(false)}
            heading={`${c.name}님 보조개톡·문자 보내기`}
            recipients={[
              {
                customerId: c.id,
                name: c.name,
                alias: c.alias || "",
                phone: c.phone || "",
                archived: Boolean(c.archived),
                doNotContact: Boolean(c.do_not_contact),
              },
            ]}
            initialDraft={buildCustomerTalkDraft({ customers: [c] })}
            onConsultationLogged={() => resource.reload()}
          />
        </>
        );
      })()}
    </CustomerWorkspace></div>
  );
}
function ContractDeleteDialog({ contracts, onClose, onDone }) {
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const payloadKey = JSON.stringify(contracts.map(({ id, version }) => ({ id, version })));

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    crmContractDeletePreview(JSON.parse(payloadKey))
      .then((res) => {
        if (active) setPreview(res);
      })
      .catch((e) => {
        if (active) setError(crmError(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [payloadKey]);

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await crmDeleteContracts(JSON.parse(payloadKey));
      onDone(result);
    } catch (e) {
      setError(crmError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Dialog
        open
        onClose={busy ? undefined : onClose}
        aria-labelledby="crm-contract-delete-title"
        fullWidth
        maxWidth="xs"
        slotProps={{ paper: { className: "crm-contract-batch-dialog crm-contract-batch-dialog--archive" } }}
      >
        <DialogTitle id="crm-contract-delete-title">
          <ContractDesignIcon name="trash" />
          선택한 계약 {contracts.length}건 영구 삭제
        </DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 1.5 }}>
            삭제한 계약과 하위 데이터는 복구할 수 없습니다.
          </Alert>
          <Box component="ul" sx={{ pl: 2.5, mb: 1.5, maxHeight: 140, overflowY: "auto" }}>
            {contracts.map((contract) => (
              <li key={contract.id}>{contract.insurer} · {contract.product}</li>
            ))}
          </Box>
          {loading ? (
            <Typography variant="body2" color="text.secondary">
              함께 정리될 하위 데이터를 확인하고 있습니다…
            </Typography>
          ) : preview && (
            <div className="crm-contract-delete-summary">
              <strong>함께 삭제되는 하위 데이터</strong>
              <ul>
                <li>
                  연결 일정·업무: <b>{preview.tasks}건</b>
                  <span>(상령일·면책·감액 등 자동 {preview.reminder_tasks}건 · 직접 등록 {preview.manual_tasks}건)</span>
                </li>
                <li>첨부 문서(증권·서류): <b>{preview.attachments}건</b></li>
                <li>계약 상태 이력: <b>{preview.events}건</b></li>
                <li>계약자·피보험자 연결: <b>{preview.parties}건</b></li>
              </ul>
              <strong className="is-preserved">보존되는 데이터 (연결만 해제)</strong>
              <ul>
                <li>연결된 상담 이력: <b>{preview.consultations_to_unlink}건</b> <span>(상담 내용은 유지)</span></li>
                <li>AI 생성 보고서 원본은 삭제되지 않고 유지됩니다.</li>
              </ul>
            </div>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} aria-busy={busy} disabled={busy}>취소</Button>
          <Button onClick={remove} variant="contained" color="error" data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={busy || loading}>
            {busy ? "삭제 중…" : `${contracts.length}건 영구 삭제`}
          </Button>
        </DialogActions>
      </Dialog>
      <ErrorNoticeDialog message={error} onClose={() => setError("")} />
    </>
  );
}

function ContractBatchDialog({ action, contracts, reminder, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const archive = action === "archive";
  async function submit() {
    setBusy(true);
    setError("");
    try {
      const result = await crmPost(archive ? "/contracts/bulk-archive" : "/contracts/bulk-schedule", {
        contracts: contracts.map(({ id, version }) => ({ id, version })),
        ...(archive ? { confirmed: true } : { reminder }),
      });
      onDone(result);
    } catch (e) {
      setError(crmError(e));
    } finally {
      setBusy(false);
    }
  }
  return <><Dialog open onClose={busy ? undefined : onClose} aria-labelledby="crm-contract-batch-title" fullWidth maxWidth="xs" slotProps={{ paper: { className: `crm-contract-batch-dialog crm-contract-batch-dialog--${action}` } }}>
    <DialogTitle id="crm-contract-batch-title"><ContractDesignIcon name={archive ? "archive" : "calendar"} />선택한 계약 {contracts.length}건 {archive ? "보관" : "알림 등록"}</DialogTitle>
    <DialogContent>
      <Typography variant="body2">{archive
        ? "선택한 계약을 기본 목록에서 제외합니다. 보관 계약 목록에서 다시 확인할 수 있습니다."
        : "오늘 이후의 참고일을 연결된 고객의 할 일·방문 일정에 등록합니다. 알림 종류를 선택한 상태라면 해당 종류만 등록합니다."}</Typography>
      <Box component="ul" sx={{ pl: 2.5, mb: 0, maxHeight: 180, overflowY: "auto" }}>
        {contracts.map(contract => <li key={contract.id}>{contract.insurer} · {contract.product}</li>)}
      </Box>
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose} aria-busy={busy} disabled={busy}>취소</Button>
      <Button onClick={submit} variant="contained" color={archive ? "error" : "primary"} aria-busy={busy} disabled={busy}>
        {archive ? "보관하기" : "일정 등록하기"}
      </Button>
    </DialogActions>
  </Dialog>
  <ErrorNoticeDialog message={error} onClose={() => setError("")} /></>;
}

export function ContractsPage() {
  const { user } = useAuth();
  const canUsePlanHga = Boolean(user?.can_use_planhga);
  const [planhgaStatus, setPlanHgaStatus] = useState(null);
  const [planhgaSetupOpen, setPlanHgaSetupOpen] = useState(false);
  const [planhgaContractImportOpen, setPlanHgaContractImportOpen] = useState(false);
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [archived, setArchived] = useState("false");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [view, setView] = useState("rows");
  const [reminder, setReminder] = useState("");
  const [schedule, setSchedule] = useState(null);
  const [detailContract, setDetailContract] = useState(null);
  const [editContract, setEditContract] = useState(null);
  const [origin, setOrigin] = useState("");
  const [insurer, setInsurer] = useState("");
  const [dashboardMonth, setDashboardMonth] = useState(null);
  const [dashboardRefreshKey, setDashboardRefreshKey] = useState(0);
  const [progress, setProgress] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sort, setSort] = useState(DEFAULT_CONTRACT_SORT);
  const [selection, setSelection] = useState(null);
  const [batch, setBatch] = useState(null);
  const [deleteTargets, setDeleteTargets] = useState(null);
  const [talkBatch, setTalkBatch] = useState(null);
  const [batchNotice, setBatchNotice] = useState("");
  useEffect(() => {
    if (!canUsePlanHga) return;
    let active = true;
    getPlanHgaStatus()
      .then((data) => {
        if (!active) return;
        setPlanHgaStatus(data);
        if (data?.configured && !data?.session_active && data?.last_error !== "planhga_invalid_credentials") {
          ensurePlanHgaSession()
            .then((res) => {
              if (active && res?.connection) setPlanHgaStatus(res.connection);
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [canUsePlanHga]);
  const customerId = new URLSearchParams(window.location.search).get(
    "customer_id",
  );
  const resource = useCrm("/contracts", {
    q: search,
    status,
    insurer: insurer || undefined,
    origin,
    progress,
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
    sort,
    archived: archived === "all" ? undefined : archived,
    include_archived: archived === "all" || undefined,
    customer_id: customerId || undefined,
    page,
    include_reminders: true,
    reminder: reminder || undefined,
  });
  const navigate = useNavigate();
  const handleSortChange = (nextSort) => {
    setSort(nextSort);
    setPage(1);
  };
  const handleDashboardSelectFilter = ({ month, insurer: nextInsurer }) => {
    if (month) {
      const range = monthDateRange(month);
      setDateFrom(range.dateFrom);
      setDateTo(range.dateTo);
    } else if (dashboardMonth) {
      setDateFrom("");
      setDateTo("");
    }
    setDashboardMonth(month || null);
    setInsurer(nextInsurer || "");
    setPage(1);
  };
  const handleDashboardClearFilter = () => {
    setDashboardMonth(null);
    setInsurer("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };
  const scope = JSON.stringify([search, status, insurer, origin, progress, dateFrom, dateTo, archived, customerId, sort, page, reminder]);
  const selectable = !resource.loading && !resource.error
    ? (resource.data?.items || []) : [];
  const selected = selection?.data === resource.data && selection?.scope === scope
    ? selectable.filter(contract => selection.ids.includes(contract.id)) : [];
  const hasArchivedSelected = selected.some(contract => contract.archived);
  const allSelected = selectable.length > 0 && selected.length === selectable.length;
  const pageContracts = resource.data?.items || [];
  const detailIndex = detailContract ? pageContracts.findIndex(contract => contract.id === detailContract.id) : -1;
  function select(ids) {
    setSelection({ data: resource.data, scope, ids });
  }
  function deleteDone(result) {
    const parts = [`계약 ${result.count}건과 하위 데이터를 삭제했습니다.`];
    if (result.deleted?.tasks) parts.push(`일정 ${result.deleted.tasks}건 삭제`);
    if (result.deleted?.attachments) parts.push(`첨부파일 ${result.deleted.attachments}건 삭제`);
    if (result.unlinked?.consultations) parts.push(`상담 연결 ${result.unlinked.consultations}건 해제`);
    setBatchNotice(parts.join(" · "));
    setDetailContract(null);
    setSelection(null);
    setDeleteTargets(null);
    const remainingPages = Math.max(1, Math.ceil((resource.data.total - result.count) / resource.data.page_size));
    if (page > remainingPages) setPage(remainingPages);
    else resource.reload();
    setDashboardRefreshKey((v) => v + 1);
  }
  function batchDone(result) {
    if (batch.action === "archive") {
      setBatchNotice(`계약 ${result.count}건을 보관했습니다.`);
      setDetailContract(null);
      const remainingPages = Math.max(1, Math.ceil((resource.data.total - result.count) / resource.data.page_size));
      if (page > remainingPages) setPage(remainingPages);
      else resource.reload();
      setDashboardRefreshKey((v) => v + 1);
    } else {
      setBatchNotice([
        `일정 ${result.created}건을 등록했습니다.`,
        result.duplicates ? `이미 등록된 일정 ${result.duplicates}건.` : "",
        result.skipped_contracts ? `등록할 일정이 없거나 고객 연결이 없는 계약 ${result.skipped_contracts}건.` : "",
      ].filter(Boolean).join(" "));
    }
    setSelection(null);
    setBatch(null);
  }
  function scheduleFor(contract) {
    const parties = contract.parties || [];
    const linked = parties.find(party => party.role === "INSURED" && party.customer_id)
      || parties.find(party => party.customer_id);
    if (!linked || contract.archived) return;
    const event = contract.reminders?.find(item => (
      item.date >= resource.data.reminder_today && (!reminder || item.kind === reminder)
    ));
    setSchedule({ contract, customerId: event?.customer_id || linked.customer_id, event });
  }
  return (
    <div className="crm-contracts-workspace"><Page
      title="내계약"
      headerClassName="crm-contracts-header css-1r40e5"
      badges={<Stack direction="row" gap={0.75} flexWrap="wrap" mb={0.5}>
        <Chip size="small" label="SMART TOUCH & MILESTONE TRACKER" className="crm-contracts-badge" />
        <Chip size="small" label="상령일 · 면책기간 종료(90일) · 감액기간 종료(1~2년) · 생일 참고일" className="crm-contracts-badge crm-contracts-badge--violet" />
      </Stack>}
      description={<>기존 가입 보험과 신규 진행 계약을 함께 관리합니다. <strong>계약일·생년월일을 바탕으로 고객 연락 참고일을 계산합니다.</strong></>}
      actions={
        <>
          {canUsePlanHga && (
            <Button
              variant="outlined"
              className="crm-contract-import-trigger"
              startIcon={<DownloadRoundedIcon />}
              onClick={() => setPlanHgaContractImportOpen(true)}
            >
              PlanH 계약 가져오기
            </Button>
          )}
          <Button variant="outlined" className="crm-contract-import-trigger" startIcon={<ContractDesignIcon name="sheet" />} onClick={() => setImportOpen(true)}>
            엑셀 계약 가져오기
          </Button>
          <Button variant="contained" className="css-15diaom crm-contract-primary" startIcon={<ContractDesignIcon name="file" />} onClick={() => setForm(true)}>
            보험 계약 등록
          </Button>
        </>
      }
    >
      <CrmContractPremiumDashboard
        archived={archived}
        customerId={customerId ? Number(customerId) : null}
        refreshKey={dashboardRefreshKey}
        selectedMonth={dashboardMonth}
        selectedInsurer={insurer}
        onSelectFilter={handleDashboardSelectFilter}
        onClearFilter={handleDashboardClearFilter}
      />
      <ContractReminderFilters selected={reminder} counts={resource.data?.reminder_counts} loading={resource.loading}
        onChange={value => { setReminder(value); setPage(1); }}
        viewControl={<div className="crm-contract-view-control"><span>화면 표시 밀도</span>
          <ToggleButtonGroup exclusive size="small" value={view} aria-label="계약 보기 방식"
            onChange={(_, value) => { if (value) setView(value); }}>
            <ToggleButton value="rows"><ContractDesignIcon name="rows" />초슬림 행(내고객형)</ToggleButton>
            <ToggleButton value="cards"><ContractDesignIcon name="grid" />2열 컴팩트 카드</ToggleButton>
          </ToggleButtonGroup>
        </div>} />
      <Panel className="crm-contracts-filters">
        <form className="crm-contract-search-row" onSubmit={event => {
          event.preventDefault(); setSearch(q); setPage(1);
        }}>
          <div className="crm-contract-search">
            <label className="crm-contract-sr-only" htmlFor=":rbl:">보험회사·상품명·증권번호·계약자/피보험자 검색</label>
            <ContractDesignIcon name="search" />
            <input id=":rbl:" value={q} onChange={event => setQ(event.target.value)} placeholder="보험회사·상품명·증권번호·계약자/피보험자 성함 검색" />
            <button type="submit">검색</button>
          </div>
          <select id=":rbn:" aria-label="유지 상태" value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}>
            {Object.entries({ "": "유지 상태(설계사 메모): 전체", ...MAINTENANCE }).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <select id=":rbp:" aria-label="보기" value={archived} onChange={event => { setArchived(event.target.value); setPage(1); }}>
            <option value="false">보기: 관리 계약</option><option value="true">보기: 보관 계약</option><option value="all">보기: 전체 계약</option>
          </select>
        </form>
        <div className="crm-contract-filter-row">
          <select id=":rbr:" aria-label="등록 구분" value={origin} onChange={event => { setOrigin(event.target.value); setPage(1); }}>
            <option value="">등록 구분: 전체</option><option value="EXISTING">기존 가입 보험</option><option value="NEW">신규 진행 계약</option>
          </select>
          <select id=":rbt:" aria-label="가입 진행" value={progress} onChange={event => { setProgress(event.target.value); setPage(1); }}>
            {Object.entries({ "": "가입 진행: 전체", ...PROGRESS }).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <div className="crm-contract-date-filter"><label htmlFor=":rbv:">성립일 시작</label><input id=":rbv:" type="date" value={dateFrom} onChange={event => { setDashboardMonth(null); setDateFrom(event.target.value); setPage(1); }} /></div>
          <div className="crm-contract-date-filter"><label htmlFor=":rc0:">성립일 종료</label><input id=":rc0:" type="date" value={dateTo} onChange={event => { setDashboardMonth(null); setDateTo(event.target.value); setPage(1); }} /></div>
        </div>
        {insurer && (
          <div className="crm-contract-active-insurer-filter">
            <Chip
              size="small"
              color="secondary"
              variant="outlined"
              label={`대시보드 보험사 필터: ${insurer}`}
              onDelete={() => { setInsurer(""); setPage(1); }}
            />
          </div>
        )}
      </Panel>
      <State resource={resource} />
      <div className="crm-contract-batch-bar" role="group" aria-label="계약 일괄 작업">
        <div>
          <FormControlLabel className="crm-contract-batch-select" label="현재 페이지 전체 선택" control={
            <Checkbox size="small" checked={allSelected} indeterminate={selected.length > 0 && !allSelected}
              disabled={!selectable.length} onChange={event => select(event.target.checked ? selectable.map(contract => contract.id) : [])} />
          } />
          <span className="crm-contract-batch-divider" aria-hidden="true">|</span><Typography className="crm-contracts-count css-kqdt2x" variant="body2" role="status">총 <strong>{resource.data?.total || 0}</strong>건</Typography>
          <span className="crm-contract-batch-count">선택 {selected.length}건</span>
        </div>
        <div>
          <Button variant="outlined" size="small" className="crm-contract-batch-schedule" data-disabled-reason={!selected.length ? '계약을 한 건 이상 선택해 주세요.' : '보관된 계약을 선택에서 제외해 주세요.'} disabled={!selected.length || hasArchivedSelected}
            startIcon={<ContractDesignIcon name="calendar" />} onClick={() => setBatch({ action: "schedule", contracts: selected, reminder })}>선택 계약 [할 일·방문 일정]에 알림 등록</Button>
          <Button variant="outlined" size="small" className="crm-contract-batch-talk" data-disabled-reason={!selected.length ? '계약을 한 건 이상 선택해 주세요.' : '보관된 계약을 선택에서 제외해 주세요.'} disabled={!selected.length || hasArchivedSelected}
            startIcon={<ContractDesignIcon name="message" />} onClick={() => setTalkBatch({ contracts: selected, reminder })}>보조개톡 안부·종료안내 발송</Button>
          <Button variant="outlined" size="small" className="crm-contract-batch-archive" data-disabled-reason={!selected.length ? '계약을 한 건 이상 선택해 주세요.' : '보관된 계약을 선택에서 제외해 주세요.'} disabled={!selected.length || hasArchivedSelected}
            startIcon={<ContractDesignIcon name="archive" />} onClick={() => setBatch({ action: "archive", contracts: selected })}>선택 계약 보관</Button>
          <Button variant="outlined" size="small" className="crm-contract-batch-delete" data-disabled-reason={'계약을 한 건 이상 선택해 주세요.'} disabled={!selected.length}
            startIcon={<ContractDesignIcon name="trash" />} onClick={() => setDeleteTargets(selected)}>선택 계약 삭제</Button>
        </div>
      </div>
      {batchNotice && <Alert severity="info" onClose={() => setBatchNotice("")} sx={{ mb: 1 }}>{batchNotice}</Alert>}
      <section className="crm-contract-list-panel" aria-label="계약 목록">
      <ContractSortBar sort={sort} onSort={handleSortChange} view={view} />
      {view === "rows" && resource.data?.items.length > 0 && <div className="crm-contract-column-labels" role="group" aria-label="계약 열 정렬">
        <span className="crm-contract-col-sort-group">
          <ContractSortButton field="insurer" label="보험사" sort={sort} onSort={handleSortChange} />
          <span className="crm-contract-col-sep" aria-hidden="true">·</span>
          <ContractSortButton field="product" label="상품명" sort={sort} onSort={handleSortChange} />
          <span className="crm-contract-col-sub">· 증권번호</span>
        </span>
        <span className="crm-contract-col-sort-group">
          <ContractSortButton field="insured" label="피보험자" sort={sort} onSort={handleSortChange} />
          <span className="crm-contract-col-sub">· 생일 · 상령일</span>
        </span>
        <span className="crm-contract-col-sort-group">
          <ContractSortButton field="establishment" label="성립일" sort={sort} onSort={handleSortChange} />
          <span className="crm-contract-col-sep" aria-hidden="true">·</span>
          <ContractSortButton field="premium" label="월 보험료" sort={sort} onSort={handleSortChange} />
        </span>
        <span>면책·감액 참고일</span>
        <span>상세 · 일정 관리</span>
      </div>}
      <div className={`crm-contract-entries crm-contract-entries--${view}`}>
        {resource.data?.items.map(contract => <ContractListEntry key={contract.id} contract={contract} selected={reminder}
          checked={selected.some(item => item.id === contract.id)}
          onCheck={selectable.includes(contract) ? checked => select(checked
            ? [...selected.map(item => item.id), contract.id] : selected.filter(item => item.id !== contract.id).map(item => item.id)) : undefined}
          onDetails={() => setDetailContract(contract)} onSchedule={() => scheduleFor(contract)} />)}
      </div>
      {resource.data && !resource.data.total && <div className="crm-contract-empty">
        <span className="crm-contract-empty-icon"><ContractDesignIcon name="bell" /></span>
        <p className="css-uz2gxn">등록된 항목이 없습니다.</p>
        <p>계약 성립일과 피보험자 생년월일을 등록하면 상령일, 면책·감액기간 종료, 생일 참고일을 확인할 수 있습니다.</p>
        <Stack direction="row" justifyContent="center" gap={1} flexWrap="wrap" mt={2}>
          {canUsePlanHga && (
            <Button variant="outlined" startIcon={<DownloadRoundedIcon />} onClick={() => setPlanHgaContractImportOpen(true)}>
              PlanH 계약 가져오기
            </Button>
          )}
          <Button variant="outlined" startIcon={<ContractDesignIcon name="sheet" />} onClick={() => setImportOpen(true)}>엑셀 계약 가져오기</Button>
          <Button className="crm-contract-primary" variant="contained" startIcon={<ContractDesignIcon name="file" />} onClick={() => setForm(true)}>보험 계약 등록하기</Button>
        </Stack>
      </div>}
      </section>
      <Pages data={resource.data} onChange={setPage} />
      {form && (
        <ContractForm
          customerId={customerId ? Number(customerId) : undefined}
          onClose={() => setForm(false)}
          onSave={async (data) => {
            const result = await crmPost("/contracts", data);
            navigate(`/crm/contracts/${result.id}`);
          }}
        />
      )}
      {importOpen && (
        <CrmContractImport
          onClose={() => setImportOpen(false)}
          onDone={(result) => {
            setImportOpen(false);
            setBatchNotice(formatContractImportResult(result));
            setPage(1);
            resource.reload();
            setDashboardRefreshKey((v) => v + 1);
          }}
        />
      )}
      {canUsePlanHga && (
        <PlanHgaContractImportDialog
          open={planhgaContractImportOpen}
          status={planhgaStatus}
          onClose={() => setPlanHgaContractImportOpen(false)}
          onStatusChange={setPlanHgaStatus}
          onOpenSetup={() => setPlanHgaSetupOpen(true)}
          onImported={(res) => {
            const parts = [`PlanH에서 계약 ${res.created_count || 0}건을 가져왔습니다.`];
            if (res.skipped_duplicates) parts.push(`중복 패스 ${res.skipped_duplicates}건`);
            if (res.failed_count) parts.push(`실패 ${res.failed_count}건`);
            setBatchNotice(parts.join(" · "));
            setPage(1);
            resource.reload();
            setDashboardRefreshKey((v) => v + 1);
          }}
        />
      )}
      {canUsePlanHga && (
        <PlanHgaSetupDialog
          open={planhgaSetupOpen}
          status={planhgaStatus}
          onClose={() => setPlanHgaSetupOpen(false)}
          onStatusChange={setPlanHgaStatus}
        />
      )}
      {schedule && <TaskForm contractTaskLayout customerId={schedule.customerId} contractId={schedule.contract.id}
        initialReminder={schedule.event} onClose={() => setSchedule(null)}
        onSave={data => crmPost("/tasks", data)} />}
      {editContract && <ContractForm value={editContract} onClose={() => setEditContract(null)} onSave={async data => {
        await crmPut(`/contracts/${editContract.id}`, data);
        setDetailContract(null);
        resource.reload();
        setDashboardRefreshKey((v) => v + 1);
      }} />}
      <ContractReminderDrawer contract={detailContract} onSaved={() => { setDetailContract(null); setBatchNotice("계약 변경사항을 저장했습니다."); resource.reload(); setDashboardRefreshKey((v) => v + 1); }} onEdit={async () => {
        try { setEditContract(await crmGet(`/contracts/${detailContract.id}`)); }
        catch (error) { setBatchNotice(crmError(error)); }
      }} onArchive={() => setBatch({ action: "archive", contracts: [detailContract] })} onDelete={() => setDeleteTargets([detailContract])} onClose={() => setDetailContract(null)}
        onPrevious={detailIndex > 0 ? () => setDetailContract(pageContracts[detailIndex - 1]) : undefined}
        onNext={detailIndex >= 0 && detailIndex < pageContracts.length - 1 ? () => setDetailContract(pageContracts[detailIndex + 1]) : undefined}
        onSchedule={() => setBatch({ action: "schedule", contracts: [detailContract], reminder: "" })} />
      {batch && <ContractBatchDialog {...batch} onClose={() => setBatch(null)} onDone={batchDone} />}
      {deleteTargets && <ContractDeleteDialog contracts={deleteTargets} onClose={() => setDeleteTargets(null)} onDone={deleteDone} />}
      <CrmTalkComposeDialog
        open={Boolean(talkBatch)}
        onClose={() => setTalkBatch(null)}
        heading="선택 계약 보조개톡·문자 발송"
        recipients={talkBatch ? extractContractRecipients(talkBatch.contracts) : []}
        initialDraft={talkBatch ? buildContractBatchTalkDraft(talkBatch) : undefined}
        contractId={talkBatch?.contracts?.length === 1 ? talkBatch.contracts[0].id : null}
        onSent={() => setBatchNotice("보조개톡으로 문구를 전달했습니다.")}
      />
    </Page></div>
  );
}
export function ContractDetailPage() {
  const { contractId } = useParams();
  const resource = useCrm(`/contracts/${contractId}`);
  const c = resource.data;
  const [editor, setEditor] = useState("");
  const [talkOpen, setTalkOpen] = useState(false);
  const navigate = useNavigate();
  const doc = c?.proposal_document;
  const maintTone = c?.maintenance === "ACTIVE" ? "active" : ["LAPSED", "TERMINATED"].includes(c?.maintenance) ? "danger" : "neutral";
  const infoFields = c
    ? [
        ["보험회사", c.insurer],
        ["보험 종류", c.category],
        ["상품명", c.product],
        ["증권/설계번호", c.policy_number],
        ["청약일", c.application_date],
        ["성립일", c.establishment_date],
        ["보장 기간", `${c.coverage_start || "미확인"} ~ ${c.coverage_end || "미확인"}`],
        ["납입 보험료", c.premium == null ? null : `${money(c.premium)}원`],
        ["납입 주기", CYCLES[c.payment_cycle] || "미확인"],
        ["납입 기간", c.payment_period],
        ["납입 종료일", c.payment_end],
        ["정보 출처", c.information_source],
        ["확인 상태", c.verified ? `확인됨 · ${c.verified_date || "확인일 미입력"}` : "미확인"],
      ]
    : [];

  return (
    <div className="crm-contracts-workspace crm-contract-detail-workspace">
      <Page
        title={c?.product || "계약 상세"}
        headerClassName="crm-contracts-header crm-contract-detail-header"
        badges={
          <Stack direction="row" gap={0.75} flexWrap="wrap" mb={0.5}>
            <Chip size="small" label="CONTRACT WORKSPACE" className="crm-contracts-badge" />
            {c && (
              <Chip
                size="small"
                label={c.origin === "NEW" ? "신규 진행 계약" : "기존 가입 보험"}
                className="crm-contracts-badge crm-contracts-badge--violet"
              />
            )}
          </Stack>
        }
        description={
          c
            ? [c.insurer, c.policy_number ? `증권 #${c.policy_number}` : "증권번호 미등록", c.establishment_date ? `성립일 ${c.establishment_date}` : null]
                .filter(Boolean)
                .join(" · ")
            : "계약 상세 정보와 연락 참고일, 상태 이력을 관리합니다."
        }
        actions={
          <div className="crm-contract-detail-header-actions">
            <Button
              variant="outlined"
              component={Link}
              to="/crm/contracts"
              className="crm-contract-detail-back-btn"
            >
              계약 목록
            </Button>
            {c && (
              <>
                <Button
                  variant="outlined"
                  className="crm-contract-detail-archive-btn"
                  startIcon={<ContractDesignIcon name="archive" />}
                  onClick={() => setEditor("archive")}
                >
                  {c.archived ? "보관 해제" : "보관"}
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  className="crm-contract-detail-delete-btn"
                  startIcon={<ContractDesignIcon name="trash" />}
                  onClick={() => setEditor("delete")}
                >
                  삭제
                </Button>
              </>
            )}
            {c && !c.archived && (
              <>
                <BojogaeTalkButton
                  size="small"
                  onClick={() => setTalkOpen(true)}
                >
                  보조개톡·문자
                </BojogaeTalkButton>
                <Button
                  variant="outlined"
                  className="crm-contract-detail-status-btn"
                  onClick={() => setEditor("status")}
                >
                  상태 변경
                </Button>
                <Button
                  variant="contained"
                  className="crm-contract-primary"
                  startIcon={<ContractDesignIcon name="file" />}
                  onClick={() => setEditor("contract")}
                >
                  정보 수정
                </Button>
              </>
            )}
          </div>
        }
      >
        <State resource={resource} />
        {c && (
          <div className="crm-contract-detail-body">
            {c.archived && (
              <Alert severity="info" sx={{ borderRadius: "14px" }}>
                보관된 계약입니다. 보관 해제 후 정보 수정이나 상태 변경을 진행할 수 있습니다.
              </Alert>
            )}

            <section className="crm-contract-detail-hero">
              <div className="crm-contract-detail-hero-badges">
                {c.insurer && <span className="crm-contract-detail-insurer">{c.insurer}</span>}
                <span className={`crm-contract-detail-pill crm-contract-detail-pill--${c.origin === "NEW" ? "violet" : "slate"}`}>
                  {c.origin === "NEW" ? "신규 진행 계약" : "기존 가입 보험"}
                </span>
                {c.progress && (
                  <span className="crm-contract-detail-pill crm-contract-detail-pill--blue">
                    진행: {PROGRESS[c.progress]}
                  </span>
                )}
                <span className={`crm-contract-detail-pill crm-contract-detail-pill--${maintTone}`}>
                  유지: {MAINTENANCE[c.maintenance] || "미확인"}
                </span>
                <span className={`crm-contract-detail-pill crm-contract-detail-pill--${c.verified ? "active" : "warn"}`}>
                  {c.verified ? `확인됨 (${c.verified_date || "날짜 미입력"})` : "미확인 계약"}
                </span>
              </div>

              <div className="crm-contract-detail-kpis">
                <div className="crm-contract-detail-kpi crm-contract-detail-kpi--green">
                  <span>월 환산 보험료</span>
                  <strong>{c.premium_monthly == null ? "미확인" : `${money(c.premium_monthly)}원`}</strong>
                  <small>
                    납입 {c.premium == null ? "미확인" : `${money(c.premium)}원`} · {CYCLES[c.payment_cycle] || "주기 미확인"}
                  </small>
                </div>
                <div className="crm-contract-detail-kpi">
                  <span>계약 성립일</span>
                  <strong>{c.establishment_date || "미확인"}</strong>
                  <small>청약일 {c.application_date || "미확인"}</small>
                </div>
                <div className="crm-contract-detail-kpi">
                  <span>보장 기간</span>
                  <strong>
                    {c.coverage_start || "미확인"} ~ {c.coverage_end || "미확인"}
                  </strong>
                  <small>보험 종류: {c.category || "미확인"}</small>
                </div>
                <div className="crm-contract-detail-kpi">
                  <span>납입 기간</span>
                  <strong>{c.payment_period || "미확인"}</strong>
                  <small>납입 종료일 {c.payment_end || "미확인"}</small>
                </div>
              </div>
            </section>

            <ContractReminderDetails events={c.reminders} />

            <div className="crm-contract-detail-grid">
              <div className="crm-contract-detail-main">
                {c.proposal_generation_id && (
                  <section className="crm-contract-source-doc">
                    <div className="crm-contract-source-doc-head">
                      <span className="crm-contract-source-doc-badge">
                        <ContractDesignIcon name="sparkles" />
                        AI 생성 문서에서 등록된 계약
                      </span>
                      {doc?.prompt_title && (
                        <span className="crm-doc-prompt-pill">{doc.prompt_title}</span>
                      )}
                    </div>
                    <h3>{doc?.title || `생성 문서 #${c.proposal_generation_id}`}</h3>
                    {doc?.summary && <p className="crm-contract-source-doc-summary">{doc.summary}</p>}
                    <div className="crm-contract-source-doc-footer">
                      <span className="crm-mono">
                        문서 #{c.proposal_generation_id}
                        {doc?.created_at ? ` · ${dateTime(doc.created_at)}` : ""}
                      </span>
                      <div className="crm-contract-source-doc-actions">
                        {(!doc || doc.status === "COMPLETED") && (
                          <Button
                            size="small"
                            variant="outlined"
                            component="a"
                            href={proposalFileUrl(c.proposal_generation_id, "output")}
                            target="_blank"
                            rel="noopener noreferrer"
                            startIcon={<ContractDesignIcon name="sheet" />}
                          >
                            보고서 열기
                          </Button>
                        )}
                        <Button
                          size="small"
                          variant="contained"
                          className="crm-contract-source-doc-btn"
                          component={Link}
                          to={`/proposals?generationId=${c.proposal_generation_id}`}
                          startIcon={<ContractDesignIcon name="document" />}
                        >
                          문서 상세 보기
                        </Button>
                      </div>
                    </div>
                  </section>
                )}

                <section className="crm-contract-section-card">
                  <div className="crm-contract-section-card-head">
                    <div>
                      <h3>
                        <ContractDesignIcon name="clipboard" />
                        계약 상세 정보
                      </h3>
                      <p>보험사, 증권번호, 납입 및 보장 일정</p>
                    </div>
                    {!c.archived && (
                      <Button size="small" variant="outlined" onClick={() => setEditor("contract")}>
                        수정
                      </Button>
                    )}
                  </div>
                  <div className="crm-contract-info-grid">
                    {infoFields.map(([label, text]) => {
                      const hasValue = Boolean(text && String(text).trim() && text !== "미확인" && text !== "미확인 ~ 미확인");
                      return (
                        <div key={label} className={`crm-contract-info-tile${hasValue ? "" : " is-empty"}`}>
                          <span>{label}</span>
                          <strong>{text || "미확인"}</strong>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="crm-contract-section-card">
                  <div className="crm-contract-section-card-head">
                    <div>
                      <h3>
                        <ContractDesignIcon name="shield" />
                        주요 보장 · 특약 및 기간 메모
                      </h3>
                      <p>설계사 확인 메모 및 특약 요약</p>
                    </div>
                  </div>
                  <div className="crm-contract-notes-stack">
                    <div className={`crm-contract-note-box${c.coverage_note ? "" : " is-empty"}`}>
                      <span>주요 보장·특약</span>
                      <p>{c.coverage_note || "등록된 주요 보장·특약 메모가 없습니다."}</p>
                    </div>
                    <div className={`crm-contract-note-box${c.period_note ? "" : " is-empty"}`}>
                      <span>기간 설명</span>
                      <p>{c.period_note || "등록된 기간 설명이 없습니다."}</p>
                    </div>
                  </div>
                </section>

                <Attachments contractId={c.id} disabled={c.archived} />
              </div>

              <div className="crm-contract-detail-side">
                <section className="crm-contract-section-card">
                  <div className="crm-contract-section-card-head">
                    <div>
                      <h3>
                        <ContractDesignIcon name="person" />
                        계약 관계자 ({c.parties.length}명)
                      </h3>
                      <p>계약자 · 피보험자 연결 고객</p>
                    </div>
                  </div>
                  <div className="crm-contract-party-list">
                    {c.parties.map((p, i) => {
                      const isHolder = p.role === "HOLDER";
                      return (
                        <article key={i} className="crm-contract-party-card">
                          <div className="crm-contract-party-card-top">
                            <span className={`crm-contract-detail-pill crm-contract-detail-pill--${isHolder ? "active" : "violet"}`}>
                              {isHolder ? "계약자" : "피보험자"}
                            </span>
                            <strong>{p.name || "성함 미입력"}</strong>
                          </div>
                          <div className="crm-contract-party-card-meta">
                            <span>주민번호: {p.resident_number || "미확인"}</span>
                            <span>연락처: {p.phone ? formatPhone(p.phone) : "미등록"}</span>
                          </div>
                          {p.customer_id && (
                            <div className="crm-contract-party-card-actions">
                              <CustomerLink id={p.customer_id} name="고객 상세 보기" />
                              <Button
                                size="small"
                                variant="outlined"
                                data-disabled-reason="보관된 항목은 복원한 후 사용할 수 있습니다."
                                disabled={c.archived}
                                startIcon={<ContractDesignIcon name="calendar" />}
                                onClick={() => setEditor(`task:${p.customer_id}`)}
                              >
                                후속 업무 등록
                              </Button>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>

                <section className="crm-contract-section-card">
                  <div className="crm-contract-section-card-head">
                    <div>
                      <h3>
                        <ContractDesignIcon name="calendar_clock" />
                        계약 상태 이력 ({c.events.length}건)
                      </h3>
                      <p>등록 및 진행·유지 상태 변경 로그</p>
                    </div>
                    {!c.archived && (
                      <Button size="small" variant="outlined" onClick={() => setEditor("status")}>
                        상태 변경
                      </Button>
                    )}
                  </div>
                  <div className="crm-contract-timeline">
                    {c.events.map((e) => {
                      const dotKind = e.correction ? "correction" : e.type === "CREATED" ? "created" : "change";
                      return (
                        <article key={e.id} className="crm-contract-timeline-item">
                          <span className={`crm-contract-timeline-dot is-${dotKind}`} aria-hidden="true" />
                          <div className="crm-contract-timeline-content">
                            <div className="crm-contract-timeline-head">
                              <span className={`crm-contract-timeline-type is-${dotKind}`}>
                                {e.correction ? "정정" : e.type === "CREATED" ? "최초 등록" : "상태 변경"}
                              </span>
                              <time>{e.occurred_date || dateTime(e.created_at)}</time>
                            </div>
                            <div className="crm-contract-timeline-badges">
                              {PROGRESS[e.progress] && (
                                <span className="crm-contract-detail-pill crm-contract-detail-pill--blue">
                                  {PROGRESS[e.progress]}
                                </span>
                              )}
                              {MAINTENANCE[e.maintenance] && (
                                <span className="crm-contract-detail-pill crm-contract-detail-pill--neutral">
                                  {MAINTENANCE[e.maintenance]}
                                </span>
                              )}
                            </div>
                            <p>{e.reason || "최초 등록"}</p>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              </div>
            </div>

            {editor === "contract" && (
              <ContractForm
                value={c}
                onClose={() => setEditor("")}
                onSave={async (data) => {
                  await crmPut(`/contracts/${c.id}`, data);
                  resource.reload();
                }}
              />
            )}
            {editor === "status" && (
              <StatusForm
                value={c}
                onClose={() => setEditor("")}
                onSave={async (data) => {
                  await crmPost(`/contracts/${c.id}/status-events`, data);
                  resource.reload();
                }}
              />
            )}
            {editor === "archive" && (
              <Archive
                kind="contracts"
                value={c}
                onClose={() => setEditor("")}
                onDone={resource.reload}
              />
            )}
            {editor === "delete" && (
              <ContractDeleteDialog
                contracts={[c]}
                onClose={() => setEditor("")}
                onDone={() => navigate("/crm/contracts", { replace: true })}
              />
            )}
            {editor.startsWith("task:") && (
              <TaskForm
                customerId={Number(editor.split(":")[1])}
                contractId={c.id}
                onClose={() => setEditor("")}
                onSave={async (data) => {
                  await crmPost("/tasks", data);
                  navigate("/crm/tasks");
                }}
              />
            )}
            <CrmTalkComposeDialog
              open={Boolean(talkOpen && c)}
              onClose={() => setTalkOpen(false)}
              heading={`${c.product || "계약"} 보조개톡·문자 보내기`}
              recipients={extractContractRecipients([c])}
              initialDraft={buildContractTalkDraft({ contract: c, mode: "coverage" })}
              contractId={c.id}
            />
          </div>
        )}
      </Page>
    </div>
  );
}
export function TasksPage() {
  const [status, setStatus] = useState(
    new URLSearchParams(window.location.search).has("customer_id")
      ? ""
      : "TODAY",
  );
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState(false);
  const [value, setValue] = useState(null);
  const customerId = new URLSearchParams(window.location.search).get(
    "customer_id",
  );
  const resource = useCrm("/tasks", {
    status,
    page,
    customer_id: customerId || undefined,
  });
  return (
    <Page
      title="할 일·방문 일정"
      description="고객·계약에서 등록한 업무를 함께 확인합니다."
      actions={
        <Button
          variant="contained"
          onClick={() => {
            setValue(null);
            setEditor(true);
          }}
        >
          업무 등록
        </Button>
      }
    >
      <Panel>
        <Field
          label="업무 보기"
          value={status}
          options={{
            TODAY: "오늘 할 일",
            OVERDUE: "기한 초과",
            UPCOMING: "앞으로 할 일",
            PENDING: "전체 예정",
            DONE: "완료",
            CANCELLED: "취소",
            "": "전체",
          }}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        />
      </Panel>
      <State resource={resource} />
      {resource.data?.items.map((t) => (
        <TaskCard
          key={t.id}
          task={t}
          onEdit={(v) => {
            setValue(v);
            setEditor(true);
          }}
        />
      ))}
      {resource.data && !resource.data.total && (
        <Empty>해당하는 업무가 없습니다.</Empty>
      )}
      <Pages data={resource.data} onChange={setPage} />
      {editor && (
        <TaskForm
          value={value}
          customerId={customerId ? Number(customerId) : undefined}
          onClose={() => setEditor(false)}
          onSave={async (data) => {
            await (value
              ? crmPut(`/tasks/${value.id}`, data)
              : crmPost("/tasks", data));
            resource.reload();
          }}
        />
      )}
    </Page>
  );
}
