import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  FormControlLabel,
  MenuItem,
  Stack,
  Typography,
} from "@mui/material";
import ErrorNoticeDialog from "@/components/ErrorNoticeDialog";
import { useAuth } from "@/auth/AuthContext";
import ClaimReference from "./design/ClaimReference";
import Icon from "./design/ClaimIcon";
import "./design/source.css";
import "./design/history-source.css";
import "./design/utilities.css";
import "./design/integration.css";
import SignaturePad from "./SignaturePad";
import ClaimAttachments from "./ClaimAttachments";
import ClaimInsurerLogo from "./ClaimInsurerLogo";
import ClaimFaxHelp from "./ClaimFaxHelp";
import ClaimPdfResult from "./ClaimPdfResult";
import ClaimPdfPreview from "./ClaimPdfPreview";
import ClaimHistory from "./ClaimHistory";
import ClaimDraftsPanel from "./ClaimDraftsPanel";
import { crmPortalClaimToDraft, crmPortalListClaims, portalError } from "@/services/customer-portal-service";
import { PortalCustomerInviteDialog } from "@/pages/crm/PortalCustomerInviteButton";
import { normalizeCustomerName } from "@/services/crm-customer-lookup-utils";
import ClaimFaxDestinations from "./ClaimFaxDestinations";
import ClaimCustomerDialog from "./ClaimCustomerDialog";
import ClaimCustomerQuickRegisterDialog from "./ClaimCustomerQuickRegisterDialog";
import {
  claimCustomerKey,
  shouldPromptClaimCustomerRegister,
} from "./claim-customer-register-utils";
import { checkRegisteredCrmCustomer } from "@/services/crm-customer-lookup";
import { crmError, crmGet } from "@/services/crm-service";
import {
  PetAttachmentExtras,
  PetStep2Fields,
  PetStep3Fields,
} from "./PetClaimFields";
import {
  BankPickerDialog,
  ClaimDocumentsDialog,
  ClaimLimitDialog,
  FaxMemoCard,
  GeneralStep3DocumentHint,
  QuickBankButtons,
} from "./ClaimGuideDialogs";
import {
  claimError,
  claimTemplateUrl,
  generateClaimPdf,
  getClaimConfiguration,
  saveClaimRequest,
  downloadClaimDocument,
  getClaimDrafts,
  getClaimDraft,
  getClaimDraftFile,
  saveClaimDraft,
  deleteClaimDraft,
} from "@/services/claim-service";
import {
  requestOpenClaimFaxProgressDialog,
  trackClaimFaxRequest,
} from "@/services/claim-fax-tracker";
import {
  activeClaimPayload,
  claimInputErrors,
  claimErrorStep,
  claimNeedsGuardian,
  claimHasGuardian,
  formatClaimInput,
  formatClaimInputEdit,
  formatPetFaxNumber,
  isFormattedClaimField,
} from "@/services/claim-validation";

const EMPTY = {
  attachment_rotations: [],
  claim_category: "GENERAL",
  pet_fax_purpose: "MEDICAL",
  pet_receipt_type: "신규",
  pet_name: "",
  pet_breed: "",
  pet_gender: "남아",
  pet_neutered: "아니오",
  pet_birth_date: "",
  pet_age: "",
  pet_coat_color: "",
  pet_vet_name: "",
  pet_vet_phone: "",
  pet_accident_time: "",
  pet_location_mode: "ATTACH",
  pet_accident_location: "",
  pet_desc_mode: "DIRECT",
  pet_diagnosis: "",
  pet_treatment_date: "",
  pet_treatment_details: "",
  pet_coverages: [],
  pet_victim_name: "",
  pet_victim_phone: "",
  pet_victim_damage: "",
  pet_account_type: "일반",
  pet_account_holder_id: "",
  pet_contract_number: "",
  pet_registration_number: "",
  pet_disease_code: "",
  pet_treatment_amount: "",
  fax_memo: "",
  insured_name: "",
  insured_id: "",
  insured_phone: "",
  insured_signature: "",
  beneficiary_same: true,
  beneficiary_name: "",
  beneficiary_id: "",
  beneficiary_phone: "",
  beneficiary_signature: "",
  insured_address: "",
  insured_occupation: "",
  insured_work: "",
  beneficiary_address: "",
  beneficiary_occupation: "",
  beneficiary_work: "",
  insured_guardian_name: "",
  insured_guardian_relationship: "",
  insured_guardian_phone: "",
  beneficiary_guardian_name: "",
  beneficiary_guardian_relationship: "",
  beneficiary_guardian_phone: "",
  insured_guardian_enabled: false,
  beneficiary_guardian_enabled: false,
  insured_guardian_signature: "",
  beneficiary_guardian_signature: "",
  notice_target: "insured",
  planner_name: "",
  planner_phone: "",
  accident_type: "질병",
  accident_date: "",
  accident_description: "",
  hospital_name: "",
  treatment_type: "",
  is_group_silson: false,
  traffic_auto_insured: "",
  traffic_insurer_name: "",
  traffic_insurer_phone: "",
  traffic_vehicle_number: "",
  automatic_debit_insurer_ids: [],
  bank_name: "",
  account_number: "",
  account_holder: "",
  consent: false,
};
const PARTY_DETAILS = [
  ["address", "주소", 200],
  ["occupation", "직업", 60],
  ["work", "하는 일", 100],
];
const STEPS = ["보험사 선택", "인적사항·서명", "사고·계좌·첨부", "PDF 확인"];
const FIELD_GRID = {
  display: "grid",
  gap: 2,
  gridTemplateColumns: {
    xs: "minmax(0, 1fr)",
    sm: "repeat(2, minmax(0, 1fr))",
  },
};

function createTestSignatureDataUrl() {
  const canvas = document.createElement("canvas");
  canvas.width = 600;
  canvas.height = 170;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#172536";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(90, 108);
    ctx.quadraticCurveTo(175, 42, 240, 96);
    ctx.quadraticCurveTo(300, 134, 385, 62);
    ctx.quadraticCurveTo(445, 90, 515, 72);
    ctx.stroke();
  }
  return canvas.toDataURL("image/png");
}

function resolveCrmCustomerAddress(customer) {
  const base = String(
    customer?.location?.address || customer?.address || customer?.region || "",
  ).trim();
  const detail = String(customer?.address_detail || "").trim();
  if (base && detail) {
    return base.includes(detail) ? base : `${base} ${detail}`;
  }
  return base || detail || "";
}

export default function ClaimsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const view =
    location.pathname === "/claims/history" ? "history" : "create";
  const [insurers, setInsurers] = useState([]);
  const [petInsurers, setPetInsurers] = useState([]);
  const [selected, setSelected] = useState([]);
  const [insurerQuery, setInsurerQuery] = useState("");
  const [sector, setSector] = useState("ALL");
  const [faxNumbers, setFaxNumbers] = useState({});
  const [payload, setPayload] = useState(EMPTY);
  const defaultAccidentDate = useRef("");
  const [files, setFiles] = useState([]);
  const [previewId, setPreviewId] = useState(null);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [results, setResults] = useState([]);
  const [faxConfirmationOpen, setFaxConfirmationOpen] = useState(false);
  const [faxError, setFaxError] = useState("");
  const [progress, setProgress] = useState("");
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [saved, setSaved] = useState(null);
  const [linkedCrmCustomer, setLinkedCrmCustomer] = useState(null);
  const [portalInviteCustomer, setPortalInviteCustomer] = useState(null);
  const [portalInviteBusy, setPortalInviteBusy] = useState(false);
  const [portalInviteNotice, setPortalInviteNotice] = useState("");
  const [customerTarget, setCustomerTarget] = useState(null);
  const [customerNotice, setCustomerNotice] = useState("");
  const [prefillingCustomer, setPrefillingCustomer] = useState(false);
  const [prefillNotice, setPrefillNotice] = useState("");
  const prefilledCustomerIdRef = useRef("");
  const loadCustomerRef = useRef(null);
  const [loadedInsuredName, setLoadedInsuredName] = useState("");
  const [handledCustomerKey, setHandledCustomerKey] = useState("");
  const [customerRegisterModal, setCustomerRegisterModal] = useState(null);
  const [checkingCustomer, setCheckingCustomer] = useState(false);
  const [registeredCustomerNotice, setRegisteredCustomerNotice] = useState("");
  const [limitDialogOpen, setLimitDialogOpen] = useState(false);
  const [docsDialogOpen, setDocsDialogOpen] = useState(false);
  const [bankPickerOpen, setBankPickerOpen] = useState(false);
  const [drafts, setDrafts] = useState([]);
  const [draftsLoading, setDraftsLoading] = useState(false);
  const [activeDraftId, setActiveDraftId] = useState(null);
  const [draftSaving, setDraftSaving] = useState(false);
  const [draftNotice, setDraftNotice] = useState("");
  const [pendingDeleteDraft, setPendingDeleteDraft] = useState(null);
  const [partyRevision, setPartyRevision] = useState({
    insured: 0,
    beneficiary: 0,
  });
  const isPet = payload.claim_category === "PET";
  const selectedPetConfig =
    isPet && selected.length === 1
      ? petInsurers.find((item) => item.id === selected[0]) || null
      : null;
  const activeInsurersSource = isPet ? petInsurers : insurers;
  const selectedInsurers = activeInsurersSource.filter((item) =>
    selected.includes(item.id),
  );
  const downloadOnlyInsurers = selectedInsurers.filter(
    (item) => item.fax_enabled === false,
  );
  const hasGroupSilsonOption =
    !isPet && selectedInsurers.some((item) => item.group_silson_enabled);
  const virtualSelectedInsurers = !isPet
    ? selectedInsurers.filter((item) => item.use_virtual_fax)
    : [];
  const hasPendingVirtualFax = virtualSelectedInsurers.some(
    (item) => !item.fax_numbers?.length && !(faxNumbers[item.id] || "").trim(),
  );
  const automaticDebitInsurers = isPet
    ? []
    : selectedInsurers.filter((item) => item.automatic_debit);
  const automaticDebitIds = automaticDebitInsurers
    .filter((item) => payload.automatic_debit_insurer_ids.includes(item.id))
    .map((item) => item.id);
  const unsupportedAutomaticDebitInsurers =
    !isPet && automaticDebitInsurers.length > 0
      ? selectedInsurers.filter((item) => !item.automatic_debit)
      : [];
  const manualAccountInsurers = selectedInsurers.filter(
    (item) => !automaticDebitIds.includes(item.id),
  );
  const requiresManualAccount = isPet
    ? !payload.pet_account_type || payload.pet_account_type === "일반"
    : manualAccountInsurers.length > 0;
  const profileFields = new Set(
    isPet ? [] : selectedInsurers.flatMap((item) => item.profile_fields || []),
  );
  function usesPartyDetail(party, key) {
    if (isPet) {
      return (
        party === "insured" &&
        key === "address" &&
        Boolean(selectedPetConfig?.has_address_field)
      );
    }
    if (payload.beneficiary_same) {
      return (
        party === "insured" &&
        (profileFields.has(`insured_${key}`) ||
          profileFields.has(`beneficiary_${key}`))
      );
    }
    return profileFields.has(`${party}_${key}`);
  }

  function submissionClaim() {
    const claim = activeClaimPayload(payload);
    claim.automatic_debit_insurer_ids = isPet ? [] : automaticDebitIds;
    for (const party of ["insured", "beneficiary"]) {
      for (const [key] of PARTY_DETAILS) {
        if (!usesPartyDetail(party, key)) claim[`${party}_${key}`] = "";
      }
    }
    if (!requiresManualAccount)
      Object.assign(claim, {
        bank_name: "",
        account_number: "",
        account_holder: "",
        pet_account_holder_id: "",
      });
    if (isPet) {
      claim.is_group_silson = false;
      if (!selectedPetConfig?.has_receipt_type) claim.pet_receipt_type = "";
      if (
        !selectedPetConfig?.fax_purposes ||
        !Object.keys(selectedPetConfig.fax_purposes).length
      ) {
        claim.pet_fax_purpose = "";
      }
    } else if (!hasGroupSilsonOption) {
      claim.is_group_silson = false;
    }
    return claim;
  }
  function resolveDisplayInsurer(item) {
    if (!item) return item;
    if (!isPet) {
      if (payload.is_group_silson && item.group_silson_fax?.fax_number) {
        return {
          ...item,
          fax_numbers: [item.group_silson_fax.fax_number],
          pet_fax_label: item.group_silson_fax.label,
        };
      }
      const treatmentRoute =
        payload.treatment_type && item.treatment_fax_numbers?.[payload.treatment_type];
      if (treatmentRoute?.fax_number) {
        return {
          ...item,
          fax_numbers: [treatmentRoute.fax_number],
          pet_fax_label: treatmentRoute.label,
        };
      }
      const route = item.accident_fax_numbers?.[payload.accident_type];
      if (!route) return item;
      return {
        ...item,
        fax_numbers: [route.fax_number],
        pet_fax_label: route.label,
      };
    }
    if (
      String(item.id) === "19" &&
      (payload.pet_fax_purpose === "LIABILITY" || payload.accident_type === "배상")
    ) {
      return {
        ...item,
        fax_numbers: ["05051366700"],
        pet_fax_label: "재물·배상 공용팩스",
      };
    }
    if (
      String(item.id) === "24" &&
      (payload.pet_fax_purpose === "LIABILITY" || payload.accident_type === "배상")
    ) {
      return {
        ...item,
        fax_numbers: ["0220945973"],
        pet_fax_label: "재물·배상 전용팩스",
      };
    }
    const purposes = item.fax_purposes || {};
    const hasPurposes = Object.keys(purposes).length > 0;
    const code =
      payload.pet_fax_purpose && purposes[payload.pet_fax_purpose]
        ? payload.pet_fax_purpose
        : "MEDICAL";
    const entry = hasPurposes ? purposes[code] : null;
    const splitFax =
      code !== "LIABILITY" &&
      item.accident_fax_numbers?.[payload.accident_type];
    const faxNumber = splitFax || (entry ? entry.fax_number : item.default_fax);
    const petFaxLabel = splitFax
      ? `펫보험 ${payload.accident_type} 의료용 팩스`
      : entry
        ? `펫보험 ${entry.label} 팩스`
        : "펫보험 공용팩스";
    return {
      ...item,
      fax_numbers: faxNumber ? [faxNumber] : item.fax_numbers,
      pet_fax_label: petFaxLabel,
    };
  }
  const faxSaved = saved?.save_mode === "FAX";
  const hasInvalidVirtualFax = virtualSelectedInsurers.some((item) => {
    const raw = (faxNumbers[item.id] || "").trim();
    if (!raw) return false;
    const digits = raw.replace(/[ -]/g, "");
    return !/^[0-9 -]+$/.test(raw) || !/^(?:0[0-9]{8,11}|1[568][0-9]{6})$/.test(digits);
  });
  function handleOpenFaxConfirm() {
    if (hasPendingVirtualFax) {
      setFaxError("보험사에서 발급받은 가상팩스 번호를 입력한 뒤 발송해 주세요.");
      return;
    }
    if (hasInvalidVirtualFax) {
      setFaxError("가상팩스 번호 형식을 확인해 주세요. (0으로 시작하는 숫자 9~12자리)");
      return;
    }
    setFaxConfirmationOpen(true);
  }
  const faxMode = results[0]?.faxMode || "DISABLED";
  const totalFaxPages = results.reduce((sum, result) => sum + result.pages, 0);
  const totalFaxCost = results.reduce(
    (sum, result) => sum + (result.faxCost || 0),
    0,
  );
  const faxUnavailable =
    faxMode === "DISABLED" ||
    results.some(
      (result) =>
        result.faxMode !== faxMode || !Number.isFinite(result.faxCost),
    );
  const requestKey = useRef(null);
  const pending = useRef(null);
  const form = useRef(null);
  const prevStepRef = useRef(step);
  useEffect(() => {
    if (view !== "create") {
      prevStepRef.current = step;
      return;
    }
    if (prevStepRef.current !== step) {
      prevStepRef.current = step;
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
  }, [step, view]);
  function previousStep() {
    setStep((previous) => previous - 1);
  }
  const refreshDrafts = (signal) => {
    setDraftsLoading(true);
    return getClaimDrafts(signal)
      .then((data) => {
        if (!signal?.aborted) setDrafts(Array.isArray(data?.items) ? data.items : []);
      })
      .catch(() => {
        if (!signal?.aborted) setDrafts([]);
      })
      .finally(() => {
        if (!signal?.aborted) setDraftsLoading(false);
      });
  };
  useEffect(() => {
    const controller = new AbortController();
    refreshDrafts(controller.signal);
    getClaimConfiguration(controller.signal)
      .then((configuration) => {
        setInsurers(configuration.items);
        setPetInsurers(configuration.pet_insurers || []);
        defaultAccidentDate.current = configuration.default_accident_date || "";
        setPayload((previous) => previous.accident_date ? previous : {
          ...previous,
          accident_date: defaultAccidentDate.current,
        });
      })
      .catch(async (e) => {
        if (!controller.signal.aborted) setError(await claimError(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
      pending.current?.abort();
    };
  }, []);
  function invalidate() {
    setFaxConfirmationOpen(false);
    setResults([]);
    setSaved(null);
    setError("");
    setDraftNotice("");
    requestKey.current = null;
  }
  function hasDraftContent() {
    return (
      selected.length > 0 ||
      files.length > 0 ||
      Boolean(
        payload.insured_name.trim() ||
          payload.insured_id.trim() ||
          payload.insured_phone.trim() ||
          payload.pet_name.trim() ||
          payload.accident_description.trim() ||
          payload.hospital_name.trim() ||
          payload.bank_name.trim() ||
          payload.account_number.trim() ||
          payload.insured_signature,
      )
    );
  }
  async function saveDraft() {
    if (busy || draftSaving) return;
    setError("");
    setDraftNotice("");
    if (!hasDraftContent()) {
      setError("임시저장할 입력 내용이 없습니다.");
      return;
    }
    setDraftSaving(true);
    try {
      const savedDraft = await saveClaimDraft(
        {
          step,
          sector,
          insurer_ids: selected,
          fax_numbers: faxNumbers,
          claim: payload,
        },
        files,
        activeDraftId,
      );
      if (Array.isArray(savedDraft?.files) && savedDraft.files.length === files.length) {
        setFiles((prev) =>
          prev.map((file, index) => {
            const meta = savedDraft.files[index];
            if (meta?.id) {
              file._draftId = savedDraft.id;
              file._draftFileId = meta.id;
            }
            return file;
          }),
        );
      }
      setActiveDraftId(savedDraft.id);
      setDraftNotice(
        "임시저장되었습니다. 가상팩스 번호를 발급받은 뒤 언제든 이어서 작성할 수 있습니다.",
      );
      await refreshDrafts();
    } catch (e) {
      setError(await claimError(e));
    } finally {
      setDraftSaving(false);
    }
  }
  async function generatePdfsForState(
    targetSelected,
    targetClaim,
    targetFiles,
    targetSource,
  ) {
    setBusy(true);
    const controller = new AbortController();
    pending.current = controller;
    const generated = [];
    const failures = [];
    for (const id of targetSelected) {
      const company = targetSource.find((item) => item.id === id);
      if (!company) {
        failures.push(`알 수 없는 보험사(${id})`);
        continue;
      }
      setProgress(
        `${company.name} PDF 생성 중 (${generated.length + failures.length + 1}/${targetSelected.length})`,
      );
      try {
        const result = await generateClaimPdf(
          id,
          targetClaim,
          targetFiles,
          controller.signal,
        );
        if (controller.signal.aborted) return { generated: [], failures: [] };
        generated.push({ ...result, id, name: company.name });
      } catch (e) {
        if (controller.signal.aborted) return { generated: [], failures: [] };
        failures.push(`${company.name}: ${await claimError(e)}`);
      }
    }
    setBusy(false);
    setProgress("");
    return { generated, failures };
  }
  function buildSubmissionClaimFromState(rawPayload, targetSelected, targetIsPet, targetPetConfig) {
    const claim = activeClaimPayload(rawPayload);
    const source = targetIsPet ? petInsurers : insurers;
    const chosenInsurers = source.filter((item) => targetSelected.includes(item.id));
    const autoIds = targetIsPet
      ? []
      : chosenInsurers
          .filter((item) => item.automatic_debit && (rawPayload.automatic_debit_insurer_ids || []).includes(item.id))
          .map((item) => item.id);
    const manualInsurers = chosenInsurers.filter((item) => !autoIds.includes(item.id));
    const needsManual = targetIsPet
      ? !rawPayload.pet_account_type || rawPayload.pet_account_type === "일반"
      : manualInsurers.length > 0;
    const pFields = new Set(targetIsPet ? [] : chosenInsurers.flatMap((item) => item.profile_fields || []));
    const usesDetail = (party, key) => {
      if (targetIsPet) {
        return party === "insured" && key === "address" && Boolean(targetPetConfig?.has_address_field);
      }
      if (rawPayload.beneficiary_same) {
        return party === "insured" && (pFields.has(`insured_${key}`) || pFields.has(`beneficiary_${key}`));
      }
      return pFields.has(`${party}_${key}`);
    };
    claim.automatic_debit_insurer_ids = autoIds;
    for (const party of ["insured", "beneficiary"]) {
      for (const [key] of PARTY_DETAILS) {
        if (!usesDetail(party, key)) claim[`${party}_${key}`] = "";
      }
    }
    if (!needsManual) {
      Object.assign(claim, {
        bank_name: "",
        account_number: "",
        account_holder: "",
        pet_account_holder_id: "",
      });
    }
    if (targetIsPet) {
      claim.is_group_silson = false;
      if (!targetPetConfig?.has_receipt_type) claim.pet_receipt_type = "";
      if (!targetPetConfig?.fax_purposes || !Object.keys(targetPetConfig.fax_purposes).length) {
        claim.pet_fax_purpose = "";
      }
    } else if (!chosenInsurers.some((item) => item.group_silson_enabled)) {
      claim.is_group_silson = false;
    }
    return { claim, needsManual };
  }
  async function resumeDraft(draftId) {
    if (busy || draftSaving) return;
    setBusy(true);
    setError("");
    setDraftNotice("");
    try {
      const draft = await getClaimDraft(draftId);
      const items = draft.files || [];
      const restoredFiles = new Array(items.length);
      const concurrency = Math.min(3, items.length);
      let nextIndex = 0;
      async function worker() {
        while (nextIndex < items.length) {
          const current = nextIndex++;
          const item = items[current];
          const blob = await getClaimDraftFile(draft.id, item.id);
          const file = new File([blob], item.filename, {
            type: item.content_type,
          });
          file._draftId = draft.id;
          file._draftFileId = item.id;
          restoredFiles[current] = file;
        }
      }
      await Promise.all(Array.from({ length: concurrency }, () => worker()));

      const rawClaim = draft.claim || {};
      const nextPayload = {
        ...EMPTY,
        ...rawClaim,
        accident_date: rawClaim.accident_date || defaultAccidentDate.current || "",
        pet_birth_date: rawClaim.pet_birth_date || "",
        pet_treatment_date: rawClaim.pet_treatment_date || "",
      };
      for (const key of ["insured_id", "beneficiary_id", "pet_account_holder_id"]) {
        if (nextPayload[key]) {
          nextPayload[key] = formatClaimInput(key, String(nextPayload[key]).replace(/\D/g, ""));
        }
      }
      for (const key of Object.keys(nextPayload)) {
        if (key.endsWith("_phone") && nextPayload[key]) {
          nextPayload[key] = formatClaimInput(key, nextPayload[key]);
        }
      }
      const nextSelected = Array.isArray(draft.insurer_ids) ? draft.insurer_ids : [];
      const nextIsPet = nextPayload.claim_category === "PET" || draft.sector === "PET";
      if (nextIsPet) nextPayload.claim_category = "PET";
      const nextSector = nextIsPet ? "PET" : draft.sector || "ALL";
      const nextSource = nextIsPet ? petInsurers : insurers;
      const nextPetConfig =
        nextIsPet && nextSelected.length === 1
          ? petInsurers.find((item) => item.id === nextSelected[0]) || null
          : null;

      invalidate();
      setPayload(nextPayload);
      setSector(nextSector);
      setSelected(nextSelected);
      setFaxNumbers(draft.fax_numbers || {});
      setFiles(restoredFiles);
      setFieldErrors({});
      setLoadedInsuredName("");
      setHandledCustomerKey("");
      setActiveDraftId(draft.id);
      setPartyRevision((prev) => ({
        insured: prev.insured + 1,
        beneficiary: prev.beneficiary + 1,
      }));
      setCustomerNotice("");
      setRegisteredCustomerNotice("");
      navigate("/claims/new");

      if (draft.step === 3 && nextSelected.length > 0 && nextSource.length > 0) {
        const { claim, needsManual } = buildSubmissionClaimFromState(
          nextPayload,
          nextSelected,
          nextIsPet,
          nextPetConfig,
        );
        const validationErrors = claimInputErrors(
          nextPayload,
          2,
          new Date(),
          needsManual,
          nextPetConfig,
        );
        if (!Object.keys(validationErrors).length) {
          const { generated, failures } = await generatePdfsForState(
            nextSelected,
            claim,
            restoredFiles,
            nextSource,
          );
          if (generated.length) {
            setResults(generated);
            setStep(3);
            if (failures.length) setError(failures.join("\n"));
            setDraftNotice("임시저장된 내용을 불러와 PDF를 다시 생성했습니다. 가상팩스 번호를 입력해 발송해 주세요.");
            return;
          }
          if (failures.length) setError(failures.join("\n"));
        }
        setStep(2);
        setDraftNotice("임시저장된 내용을 불러왔습니다. 입력 내용을 확인한 뒤 PDF를 다시 생성해 주세요.");
      } else {
        setStep(Math.min(2, Math.max(0, Number(draft.step || 0))));
        setDraftNotice("임시저장된 내용을 불러왔습니다.");
      }
    } catch (e) {
      setError(await claimError(e));
    } finally {
      setBusy(false);
    }
  }
  function startFreshFromDraft() {
    setActiveDraftId(null);
    setPrefillNotice("");
    setFiles((prev) =>
      prev.map((file) => {
        delete file._draftId;
        delete file._draftFileId;
        return file;
      }),
    );
    setDraftNotice("새 청구서로 전환했습니다. 기존 임시저장은 목록에 유지됩니다.");
  }
  async function confirmDeleteDraft() {
    if (!pendingDeleteDraft || busy) return;
    setBusy(true);
    setError("");
    try {
      await deleteClaimDraft(pendingDeleteDraft.id);
      if (activeDraftId === pendingDeleteDraft.id) {
        setActiveDraftId(null);
        setFiles((prev) =>
          prev.map((file) => {
            delete file._draftId;
            delete file._draftFileId;
            return file;
          }),
        );
      }
      setPendingDeleteDraft(null);
      setDraftNotice("임시저장된 청구서를 삭제했습니다.");
      await refreshDrafts();
    } catch (e) {
      setError(await claimError(e));
    } finally {
      setBusy(false);
    }
  }
  function update(key, value) {
    invalidate();
    setPayload((previous) => ({ ...previous, [key]: value }));
    setFieldErrors((previous) => ({ ...previous, [key]: undefined }));
  }
  function updateMany(patch) {
    invalidate();
    setPayload((previous) => ({ ...previous, ...patch }));
    setFieldErrors((previous) => {
      const next = { ...previous };
      for (const key of Object.keys(patch)) next[key] = undefined;
      return next;
    });
  }
  function loadCustomer(customer, explicitParty) {
    const party = explicitParty || customerTarget;
    if (!party) return;
    const address = resolveCrmCustomerAddress(customer).slice(0, 200);
    const occupation = String(customer.occupation || "").trim().slice(0, 60);
    const values = {
      [`${party}_name`]: customer.name,
      [`${party}_id`]: formatClaimInput(
        `${party}_id`,
        customer.resident_number,
      ),
      [`${party}_phone`]: formatClaimInput(`${party}_phone`, customer.phone),
      [`${party}_signature`]: "",
      [`${party}_guardian_enabled`]: false,
      ...Object.fromEntries(
        PARTY_DETAILS.map(([key]) => [`${party}_${key}`, ""]),
      ),
      [`${party}_address`]: address,
      [`${party}_occupation`]: occupation,
      ...Object.fromEntries(
        ["name", "relationship", "phone", "signature"].map((key) => [
          `${party}_guardian_${key}`,
          "",
        ]),
      ),
      consent: false,
    };
    invalidate();
    setPayload((previous) => ({ ...previous, ...values }));
    setFieldErrors((previous) =>
      Object.fromEntries(
        Object.entries(previous).filter(([key]) => !(key in values)),
      ),
    );
    // Remount pads to cancel pending image uploads belonging to the previous customer.
    setPartyRevision((previous) => ({
      ...previous,
      [party]: previous[party] + 1,
    }));
    setCustomerNotice(
      `${party === "insured" ? "피보험자" : "수익자"} 고객 정보를 불러왔습니다. 주민등록번호 나머지 자리와 서명을 입력해 주세요. 기존 법정대리인 정보·서명과 동의 확인은 초기화했습니다.`,
    );
    if (party === "insured") {
      setLoadedInsuredName(String(customer.name || "").trim());
      setLinkedCrmCustomer(customer?.id ? customer : null);
    }
    setCustomerTarget(null);
  }
  loadCustomerRef.current = loadCustomer;

  const prefillCustomerId = searchParams.get("customerId");
  const resumeDraftIdParam = searchParams.get("draftId");
  const autoResumedDraftRef = useRef("");
  const [portalPendingClaims, setPortalPendingClaims] = useState([]);

  useEffect(() => {
    if (view !== "create") return undefined;
    let active = true;
    crmPortalListClaims({ status: "SUBMITTED" })
      .then((res) => {
        if (active) setPortalPendingClaims(res?.items || []);
      })
      .catch(() => {
        if (active) setPortalPendingClaims([]);
      });
    return () => {
      active = false;
    };
  }, [view]);

  useEffect(() => {
    if (view !== "create" || !resumeDraftIdParam) return;
    if (!/^[1-9]\d*$/.test(resumeDraftIdParam)) return;
    if (autoResumedDraftRef.current === resumeDraftIdParam) return;
    autoResumedDraftRef.current = resumeDraftIdParam;
    resumeDraft(Number(resumeDraftIdParam));
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("draftId");
    setSearchParams(nextParams, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, resumeDraftIdParam]);
  useEffect(() => {
    if (view !== "create" || !prefillCustomerId) return undefined;
    if (!/^[1-9]\d*$/.test(prefillCustomerId)) return undefined;
    if (prefilledCustomerIdRef.current === prefillCustomerId) return undefined;

    const stateCustomer =
      location.state?.crmCustomer &&
      String(location.state.crmCustomer.id) === prefillCustomerId
        ? location.state.crmCustomer
        : null;
    const controller = new AbortController();

    const clearCustomerIdParam = () => {
      const nextParams = new URLSearchParams(searchParams);
      if (nextParams.has("customerId")) {
        nextParams.delete("customerId");
        setSearchParams(nextParams, { replace: true });
      }
    };

    const applyPrefill = (data) => {
      prefilledCustomerIdRef.current = prefillCustomerId;
      loadCustomerRef.current?.(data, "insured");
      setPrefillNotice(
        `${data.name} 고객 정보(이름·연락처·주민번호 앞자리·주소)를 자동으로 불러왔습니다. 청구할 보험사를 선택해 주세요.`,
      );
      clearCustomerIdParam();
    };

    setPrefillingCustomer(true);
    Promise.all([
      crmGet(`/customers/${prefillCustomerId}/contract-party`, {}, { signal: controller.signal }),
      stateCustomer
        ? Promise.resolve(stateCustomer)
        : crmGet(`/customers/${prefillCustomerId}`, {}, { signal: controller.signal }).catch(() => null),
    ])
      .then(([partyDetail, sourceDetail]) => {
        if (controller.signal.aborted) return;
        const merged = {
          ...partyDetail,
          address:
            resolveCrmCustomerAddress(partyDetail) ||
            resolveCrmCustomerAddress(sourceDetail),
          occupation: String(
            partyDetail?.occupation || sourceDetail?.occupation || "",
          ).trim(),
        };
        applyPrefill(merged);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (stateCustomer) {
          applyPrefill(stateCustomer);
        } else {
          setError(crmError(err));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setPrefillingCustomer(false);
        }
      });

    return () => controller.abort();
  }, [view, prefillCustomerId, location.state, searchParams, setSearchParams]);
  function field(key, label, options = {}) {
    const formatted = isFormattedClaimField(key),
      identity =
        key === "insured_id" ||
        key === "beneficiary_id" ||
        key === "pet_account_holder_id";
    const id = `claim-${key}`,
      error = fieldErrors[key];
    const props = {
      id,
      name: key,
      value: payload[key],
      disabled: busy,
      required: options.required,
      autoComplete: "off",
      placeholder: options.placeholder,
      "aria-invalid": Boolean(error),
      "aria-describedby": error ? `${id}-error` : undefined,
      className: `claim-input w-full px-3.5 py-2.5 rounded-xl border bg-white text-xs font-bold outline-none ${error ? "border-[#f04452]" : "border-[#d1d6db] focus:border-primary"}`,
      onBlur: () =>
        setFieldErrors((v) => ({
          ...v,
          [key]: claimInputErrors(
            payload,
            2,
            new Date(),
            requiresManualAccount,
            selectedPetConfig,
          )[key],
        })),
      onChange: (e) => {
        if (!formatted) {
          update(key, e.target.value);
          return;
        }
        const input = e.target;
        const edit = formatClaimInputEdit(
          key,
          input.value,
          payload[key],
          input.selectionStart ?? input.value.length,
          e.nativeEvent.inputType,
        );
        update(key, edit.value);
        requestAnimationFrame(() => {
          if (input === document.activeElement)
            input.setSelectionRange(edit.selectionStart, edit.selectionStart);
        });
      },
    };
    const digits = identity
      ? payload[key].split("-")[0].replace(/\D/g, "")
      : "";
    return (
      <Box sx={options.sx}>
        <label
          htmlFor={id}
          className="block text-xs font-black text-[#121314] mb-1.5"
        >
          {label}
          {options.required ? " *" : ""}
        </label>
        {identity ? (
          <div
            className="flex items-center gap-1.5"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) {
                setFieldErrors((v) => ({
                  ...v,
                  [key]: claimInputErrors(
                    payload,
                    2,
                    new Date(),
                    requiresManualAccount,
                    selectedPetConfig,
                  )[key],
                }));
              }
            }}
          >
            <input
              {...props}
              onBlur={undefined}
              placeholder="앞 6자리"
              type="text"
              inputMode="numeric"
              maxLength={14}
              value={digits.slice(0, 6)}
              onChange={(e) => {
                const rawDigits = e.target.value.replace(/\D/g, "");
                if (rawDigits.length > 6) {
                  update(
                    key,
                    `${rawDigits.slice(0, 6)}-${rawDigits.slice(6, 13)}`,
                  );
                  const suffixEl = document.getElementById(`${id}-suffix`);
                  if (suffixEl) suffixEl.focus();
                  return;
                }
                update(
                  key,
                  rawDigits.slice(0, 6) +
                    (payload[key].includes("-")
                      ? "-" + payload[key].split("-")[1]
                      : ""),
                );
              }}
            />
            <span className="text-[#8b95a1]">-</span>
            <input
              {...props}
              onBlur={undefined}
              placeholder="뒤 7자리"
              id={`${id}-suffix`}
              name={`${key}_suffix`}
              aria-label={`${label} 뒤 7자리`}
              type="password"
              inputMode="numeric"
              maxLength={7}
              pattern="[0-9]{7}"
              value={payload[key].split("-")[1] || ""}
              onChange={(e) =>
                update(
                  key,
                  digits.slice(0, 6) +
                    "-" +
                    e.target.value.replace(/\D/g, "").slice(0, 7),
                )
              }
            />
          </div>
        ) : options.select ? (
          <select {...props}>
            {options.children.map((child) => (
              <option key={child.props.value} value={child.props.value}>
                {child.props.children}
              </option>
            ))}
          </select>
        ) : options.multiline ? (
          <textarea
            {...props}
            rows={options.minRows || 3}
            maxLength={options.inputProps?.maxLength}
          />
        ) : (
          <input
            {...props}
            type={formatted ? "tel" : options.type || "text"}
            inputMode={formatted ? "numeric" : undefined}
            maxLength={formatted ? undefined : options.inputProps?.maxLength}
          />
        )}
        {error && (
          <p
            id={`${id}-error`}
            role="alert"
            className="text-xs text-[#f04452] mt-1"
          >
            {error}
          </p>
        )}
      </Box>
    );
  }
  function partyDetails(party) {
    const label = party === "insured" ? "피보험자" : "수익자";
    return PARTY_DETAILS.filter(([key]) => usesPartyDetail(party, key)).map(
      ([key, title, maxLength]) => (
        <Box
          key={key}
          sx={key === "address" ? { gridColumn: "1 / -1" } : undefined}
        >
          {field(`${party}_${key}`, `${label} ${title}`, {
            inputProps: { maxLength },
          })}
        </Box>
      ),
    );
  }
  function guardianFields(party, label) {
    const automatic = claimNeedsGuardian(payload[`${party}_id`]);
    const active = claimHasGuardian(payload, party);
    return (
      <Stack spacing={2}>
        <FormControlLabel
          label={`${label} 법정대리인 정보 추가`}
          control={
            <Checkbox
              checked={active}
              disabled={busy || automatic}
              onChange={(event) =>
                update(`${party}_guardian_enabled`, event.target.checked)
              }
            />
          }
        />
        {active && (
          <Stack
            spacing={2}
            sx={{ p: 2, bgcolor: "action.hover", borderRadius: 2 }}
          >
            <Typography fontWeight={700}>{label} 법정대리인 정보</Typography>
            <Typography variant="body2" color="text.secondary">
              {automatic ? `${label}가 만 14세 미만이므로 ` : ""}법정대리인
              정보를 입력해 주세요. 보험사 원본의 해당 칸과 서명된 별지에
              반영합니다.
            </Typography>
            <Box sx={FIELD_GRID}>
              {field(`${party}_guardian_name`, `${label} 법정대리인 성명`, {
                required: true,
                inputProps: { maxLength: 40 },
              })}
              {field(
                `${party}_guardian_relationship`,
                `${label} 법정대리인 관계`,
                {
                  required: true,
                  placeholder: "예: 부, 모, 후견인",
                  inputProps: { maxLength: 30 },
                },
              )}
              {field(`${party}_guardian_phone`, `${label} 법정대리인 연락처`, {
                required: true,
                type: "tel",
              })}
            </Box>
            <SignaturePad
              key={`${party}-${partyRevision[party]}`}
              label={`${label} 법정대리인 서명`}
              value={payload[`${party}_guardian_signature`]}
              disabled={busy}
              onChange={(value) => update(`${party}_guardian_signature`, value)}
            />
            {fieldErrors[`${party}_guardian_signature`] && (
              <Alert severity="error">
                {fieldErrors[`${party}_guardian_signature`]}
              </Alert>
            )}
          </Stack>
        )}
      </Stack>
    );
  }
  async function next() {
    if (busy || checkingCustomer) return;
    setError("");
    if (step === 0 && !selected.length) {
      setError("보험사를 한 곳 이상 선택해 주세요.");
      return;
    }
    if (step === 1 && !validate(1)) return;
    if (!form.current.reportValidity()) return;
    if (
      step === 1 &&
      shouldPromptClaimCustomerRegister({
        payload,
        loadedInsuredName,
        handledCustomerKey,
      })
    ) {
      setCheckingCustomer(true);
      let lookup;
      try {
        lookup = await checkRegisteredCrmCustomer({
          name: payload.insured_name,
          phone: payload.insured_phone,
          rrn: payload.insured_id,
        });
      } finally {
        setCheckingCustomer(false);
      }
      if (lookup.status === "registered") {
        if (lookup.customer?.id) setLinkedCrmCustomer(lookup.customer);
        setHandledCustomerKey(
          claimCustomerKey(payload.insured_name, payload.insured_phone),
        );
        setStep((previous) => previous + 1);
        return;
      }
      if (lookup.status === "not_found") {
        setCustomerRegisterModal("confirm");
        return;
      }
      setStep((previous) => previous + 1);
      return;
    }
    setStep((previous) => previous + 1);
  }
  function validate(stage) {
    const errors = claimInputErrors(
      payload,
      stage,
      new Date(),
      requiresManualAccount,
      selectedPetConfig,
    );
    setFieldErrors(errors);
    if (!Object.keys(errors).length) return true;
    setError(Object.values(errors)[0]);
    setStep(claimErrorStep(errors));
    return false;
  }
  async function generate() {
    if (!selected.length) {
      setError("보험사를 한 곳 이상 선택해 주세요.");
      setStep(0);
      return;
    }
    if (!validate(2)) return;
    if (!form.current.reportValidity()) return;
    invalidate();
    setBusy(true);
    const controller = new AbortController();
    pending.current = controller;
    const generated = [];
    const failures = [];
    const claim = submissionClaim();
    for (const id of selected) {
      const company = activeInsurersSource.find((item) => item.id === id);
      setProgress(
        `${company.name} PDF 생성 중 (${generated.length + failures.length + 1}/${selected.length})`,
      );
      try {
        const result = await generateClaimPdf(
          id,
          claim,
          files,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        generated.push({ ...result, id, name: company.name });
      } catch (e) {
        if (controller.signal.aborted) return;
        failures.push(`${company.name}: ${await claimError(e)}`);
      }
    }
    setResults(generated);
    setStep(3);
    setBusy(false);
    setProgress("");
    if (failures.length) setError(failures.join("\n"));
  }
  async function handleOpenClaimPortalInvite() {
    if (portalInviteBusy) return;
    setPortalInviteNotice("");
    const currentName = normalizeCustomerName(payload.insured_name);
    if (
      linkedCrmCustomer?.id &&
      currentName &&
      normalizeCustomerName(linkedCrmCustomer.name) === currentName
    ) {
      setPortalInviteCustomer(linkedCrmCustomer);
      return;
    }
    setPortalInviteBusy(true);
    try {
      const lookup = await checkRegisteredCrmCustomer({
        name: payload.insured_name,
        phone: payload.insured_phone,
        rrn: payload.insured_id,
      });
      if (lookup.status === "registered" && lookup.customer?.id) {
        setLinkedCrmCustomer(lookup.customer);
        setPortalInviteCustomer(lookup.customer);
      } else if (lookup.status === "not_found") {
        setPortalInviteNotice("내 고객 목록에 아직 등록되지 않은 피보험자입니다. 먼저 고객으로 등록해 주세요.");
        setCustomerRegisterModal("form");
      } else {
        setPortalInviteNotice("고객 정보를 확인하지 못했습니다. CRM에서 고객 전용 지갑 링크를 보내주세요.");
      }
    } finally {
      setPortalInviteBusy(false);
    }
  }

  async function save(mode) {
    if (saved?.save_mode === mode) return saved;
    if (busy)
      throw new Error("청구서 저장 중입니다. 잠시 후 다시 시도해 주세요.");
    if (mode === "FAX" && downloadOnlyInsurers.length) {
      setError(
        `${downloadOnlyInsurers.map((item) => item.name).join(", ")}은 다운로드만 지원합니다. 팩스 발송 대상에서 제외해 주세요.`,
      );
      return;
    }
    if (results.length !== selected.length) {
      throw new Error(
        "선택한 보험사의 PDF를 모두 생성한 후 다시 시도해 주세요.",
      );
    }
    setBusy(true);
    setError("");
    requestKey.current ||= { mode, key: crypto.randomUUID() };
    if (requestKey.current.mode !== mode)
      requestKey.current = { mode, key: crypto.randomUUID() };
    try {
      const result = await saveClaimRequest(
        requestKey.current.key,
        selected,
        submissionClaim(),
        files,
        faxNumbers,
        mode,
        mode === "FAX"
          ? {
              expected_fax_mode: faxMode,
              expected_fax_cost: faxMode === "REAL" ? totalFaxCost : 0,
            }
          : {},
      );
      setSaved(result);
      if (mode === "FAX") {
        if (activeDraftId) {
          deleteClaimDraft(activeDraftId)
            .then(() => {
              setActiveDraftId(null);
              refreshDrafts();
            })
            .catch(() => {});
        }
        trackClaimFaxRequest(
          result,
          {
            insuredName: payload.insured_name,
            accidentDate: payload.accident_date,
            insurers: selectedInsurers.map(resolveDisplayInsurer),
            faxNumbers,
          },
          user?.id,
        );
      }
      return result;
    } catch (e) {
      const message = await claimError(e);
      setError(message);
      if (mode === "FAX") setFaxError(message);
      throw e;
    } finally {
      setBusy(false);
    }
  }

  function reuse(detail, attachments) {
    invalidate();
    setActiveDraftId(null);
    const claim = { ...detail.claim };
    for (const key of ["insured_id", "beneficiary_id", "pet_account_holder_id"]) {
      if (claim[key]) {
        claim[key] = formatClaimInput(key, String(claim[key]).replace(/\D/g, ""));
      }
    }
    for (const key of Object.keys(claim)) {
      if (key.endsWith("_phone") && claim[key]) {
        claim[key] = formatClaimInput(key, claim[key]);
      }
    }
    setPayload({
      ...EMPTY,
      ...claim,
      automatic_debit_insurer_ids: Array.isArray(claim.automatic_debit_insurer_ids)
        ? claim.automatic_debit_insurer_ids
        : [],
      pet_birth_date: claim.pet_birth_date || "",
      pet_treatment_date: claim.pet_treatment_date || "",
      consent: false,
      attachment_rotations: attachments.map((file, index) =>
        file.type === "application/pdf" || /\.pdf$/i.test(file.name)
          ? []
          : [...(claim.attachment_rotations?.[index] || [])],
      ),
      insured_guardian_enabled: Boolean(claim.insured_guardian_name),
      beneficiary_guardian_enabled: Boolean(claim.beneficiary_guardian_name),
    });
    setPartyRevision((prev) => ({
      insured: prev.insured + 1,
      beneficiary: prev.beneficiary + 1,
    }));
    setSector(claim.claim_category === "PET" ? "PET" : "ALL");
    setSelected(detail.deliveries.map((item) => item.insurer_id));
    // A virtual number may belong to a previous claim or have expired.
    setFaxNumbers({});
    setFiles(attachments);
    setFieldErrors({});
    setLoadedInsuredName("");
    setHandledCustomerKey("");
    setRegisteredCustomerNotice("");
    setCustomerRegisterModal(null);
    setCustomerNotice(
      detail.sensitive_purged
        ? "발송·저장 완료 후 30일이 지나 주민등록번호 뒷자리·서명·계좌번호·이전 첨부서류는 자동 파기되었습니다. 기본 인적사항과 보험사를 불러왔으니 파기된 항목과 새 첨부서류만 다시 입력해 주세요."
        : attachments.length
          ? `기존 첨부서류 ${attachments.length}개를 원래 순서로 불러왔습니다. PDF는 원본 방향, 사진은 저장된 회전 방향을 유지합니다. 청구서 양식은 새로 생성합니다.`
          : "입력 내용을 불러왔습니다. 청구서 양식은 새로 생성합니다.",
    );
    setStep(0);
    navigate("/claims/new");
  }
  async function downloadAll() {
    if (busy || downloadingAll) return;
    setDownloadingAll(true);
    setError("");
    try {
      const stored = saved || (await save("FILE"));
      await downloadClaimDocument(stored.id);
    } catch (e) {
      setError(await claimError(e));
    } finally {
      setDownloadingAll(false);
    }
  }
  function addAttachments(added) {
    if (busy) return;
    const allowedMime = new Set([
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/webp",
    ]);
    const allowedExt = /\.(pdf|png|jpe?g|webp)$/i;
    const invalid = added.filter(
      (f) => !f.size || (!allowedMime.has(f.type) && !allowedExt.test(f.name || "")),
    );
    if (invalid.length) {
      setError(
        `지원하지 않거나 비어 있는 파일이 제외되었습니다: ${invalid
          .map((f) => f.name)
          .join(", ")} (PDF·PNG·JPG·WEBP만 가능)`,
      );
      added = added.filter(
        (f) => f.size > 0 && (allowedMime.has(f.type) || allowedExt.test(f.name || "")),
      );
      if (!added.length) return;
    }

    if (
      [...files, ...added].length > 50 ||
      [...files, ...added].reduce((s, f) => s + f.size, 0) > 200 * 1024 * 1024
    ) {
      setError("첨부는 50개 파일, 합계 200MB까지 가능합니다.");
      return;
    }
    invalidate();
    setPayload((old) => ({
      ...old,
      attachment_rotations: [
        ...files.map((_, i) => old.attachment_rotations[i] || []),
        ...added.map(() => []),
      ],
    }));
    setFiles((old) => [...old, ...added]);
  }
  function toggleInsurer(id, checked) {
    if (busy) return;
    invalidate();
    setSelected((previous) =>
      checked
        ? [...new Set([...previous, id])]
        : previous.filter((value) => value !== id),
    );
    if (!checked)
      setPayload((previous) => ({
        ...previous,
        automatic_debit_insurer_ids:
          previous.automatic_debit_insurer_ids.filter((value) => value !== id),
      }));
    setFaxNumbers((previous) => {
      const next = { ...previous };
      delete next[id];
      return next;
    });
  }
  function togglePetInsurer(id, checked) {
    if (busy) return;
    invalidate();
    if (!checked) {
      setSelected([]);
      return;
    }
    const petCfg = petInsurers.find((item) => item.id === id);
    const purposes = petCfg?.fax_purposes || {};
    const hasPurposes = Object.keys(purposes).length > 0;
    const nextPurpose = hasPurposes
      ? payload.pet_fax_purpose === "LIABILITY"
        ? "LIABILITY"
        : "MEDICAL"
      : "";
    const nextReceipt = petCfg?.has_receipt_type
      ? payload.pet_receipt_type || "신규"
      : "";
    const allowedAccounts = petCfg?.account_types?.length
      ? petCfg.account_types
      : ["일반"];
    const nextAccount = allowedAccounts.includes(payload.pet_account_type)
      ? payload.pet_account_type
      : allowedAccounts[0];
    const allowedAccidents =
      nextPurpose === "LIABILITY"
        ? petCfg?.liability_accident_types?.length
          ? petCfg.liability_accident_types
          : ["배상"]
        : petCfg?.accident_types?.length
          ? petCfg.accident_types
          : ["질병", "상해"];
    const nextAccident = allowedAccidents.includes(payload.accident_type)
      ? payload.accident_type
      : allowedAccidents[0];

    setSelected([id]);
    setFaxNumbers({});
    setPayload((previous) => ({
      ...previous,
      claim_category: "PET",
      pet_fax_purpose: nextPurpose,
      pet_receipt_type: nextReceipt,
      pet_account_type: nextAccount,
      accident_type: nextAccident,
      pet_coverages:
        id === "27" && nextPurpose === "MEDICAL" ? ["의료비"] : [],
      automatic_debit_insurer_ids: [],
    }));
  }
  function handleSectorChange(nextSector) {
    const switchingCategory = (nextSector === "PET") !== (sector === "PET");
    if (switchingCategory) {
      invalidate();
      setSelected([]);
      setFaxNumbers({});
      setFieldErrors({});
      setPayload((previous) => ({
        ...previous,
        claim_category: nextSector === "PET" ? "PET" : "GENERAL",
        accident_type: "질병",
        consent: false,
        automatic_debit_insurer_ids: [],
      }));
    }
    setSector(nextSector);
  }
  function fillStep2TestData() {
    if (!isAdmin || busy) return;
    const signature = createTestSignatureDataUrl();
    const patch = {
      insured_name: "홍길동",
      insured_id: "900101-1000000",
      insured_phone: "010-1234-5678",
      beneficiary_same: true,
      insured_signature: signature,
      consent: true,
    };
    if (!isPet) {
      if (usesPartyDetail("insured", "address")) {
        patch.insured_address = "서울특별시 강남구 테헤란로 123";
      }
      if (usesPartyDetail("insured", "occupation")) {
        patch.insured_occupation = "사무직";
      }
      if (usesPartyDetail("insured", "work")) {
        patch.insured_work = "회사원";
      }
    } else {
      patch.pet_name = "보리";
      patch.pet_breed = "말티즈";
      patch.pet_gender = "남아";
      patch.pet_neutered = "예";
      patch.pet_birth_date = "2022-05-10";
      patch.pet_age = "4";
      patch.pet_coat_color = "흰색";
      if (
        selectedPetConfig?.has_vet_fields &&
        payload.pet_fax_purpose !== "LIABILITY"
      ) {
        patch.pet_vet_name = "김수의";
        patch.pet_vet_phone = "02-1234-5678";
      }
      if (selectedPetConfig?.has_contract_number) {
        patch.pet_contract_number = "1234567890123";
      }
      if (selectedPetConfig?.has_registration_number) {
        patch.pet_registration_number = "410000215245246";
      }
      if (selectedPetConfig?.has_address_field) {
        patch.insured_address = "서울특별시 강남구 테헤란로 123";
      }
    }
    updateMany(patch);
    setCustomerNotice("운영자 테스트용 2단계 가상 정보를 입력했습니다.");
  }

  function fillStep3TestData() {
    if (!isAdmin || busy) return;
    const fallbackDate =
      payload.accident_date || defaultAccidentDate.current || "2026-11-28";
    const base = {
      accident_date: fallbackDate,
      bank_name: "신한은행",
      account_number: "110123456789",
      account_holder: "홍길동",
      consent: true,
    };
    if (!isPet) {
      if (payload.accident_type === "교통사고") {
        updateMany({
          ...base,
          accident_type: "교통사고",
          treatment_type: "",
          hospital_name: "서울정형외과",
          accident_description: "차량 추돌 경상 통원 치료",
          traffic_auto_insured: "예",
          traffic_insurer_name: "삼성화재",
          traffic_insurer_phone: "1588-5114",
          traffic_vehicle_number: "12가9876",
          fax_memo:
            "운영자 테스트 청구: 교통사고 추가 자료 검토 부탁드립니다.",
        });
      } else {
        updateMany({
          ...base,
          accident_type: "질병",
          treatment_type: "통원/실손",
          hospital_name: "보조개내과의원",
          accident_description: "급성 상기도감염 통원 진료 및 약 처방",
          fax_memo: "운영자 테스트 청구: 추가 서류 필요 시 회신 부탁드립니다.",
        });
      }
      return;
    }

    const isLiability = payload.pet_fax_purpose === "LIABILITY";
    if (isLiability) {
      updateMany({
        ...base,
        pet_account_type: "일반",
        pet_location_mode: "DIRECT",
        pet_accident_location: "인근 산책로",
        pet_desc_mode: "DIRECT",
        accident_type:
          selectedPetConfig?.liability_accident_types?.[0] || "배상",
        accident_description: "산책 중 타인 반려견 접촉 치료비 발생",
        pet_coverages: selectedPetConfig?.liability_coverages?.length
          ? [selectedPetConfig.liability_coverages[0]]
          : [],
        pet_victim_name: "이피해",
        pet_victim_phone: "010-9999-8888",
        pet_victim_damage: "타인 반려견 치료비 15만원",
        fax_memo: "운영자 테스트(펫 배상용) 청구 건입니다.",
      });
    } else {
      updateMany({
        ...base,
        pet_account_type: "일반",
        pet_location_mode: "DIRECT",
        pet_accident_location: "자택 내부",
        pet_desc_mode: "DIRECT",
        accident_type: selectedPetConfig?.accident_types?.[0] || "질병",
        hospital_name: selectedPetConfig?.has_hospital_field
          ? "해피동물병원"
          : "",
        pet_diagnosis: selectedPetConfig?.has_diagnosis_field ? "외이염" : "",
        pet_disease_code: selectedPetConfig?.has_disease_code ? "AU011" : "",
        pet_treatment_amount: selectedPetConfig?.has_treatment_amount
          ? "120,000원"
          : "",
        pet_accident_time: selectedPetConfig?.has_accident_time ? "14:30" : "",
        pet_treatment_date: selectedPetConfig?.has_treatment_fields
          ? fallbackDate
          : "",
        pet_treatment_details: selectedPetConfig?.has_treatment_fields
          ? "귀 세정 및 소염제 주사 처치"
          : "",
        accident_description: "귀 외이염 통원 치료",
        pet_coverages: selectedPetConfig?.medical_coverages?.length
          ? [selectedPetConfig.medical_coverages[0]]
          : [],
        fax_memo: "운영자 테스트(펫 의료용) 청구 건입니다.",
      });
    }
  }

  const vm = {
    form,
    step,
    selected,
    insurers,
    isAdmin,
    isPet,
    petCount: petInsurers.length,
    fillStep2TestData,
    fillStep3TestData,
    busy,
    query: insurerQuery,
    setQuery: setInsurerQuery,
    sector,
    setSector: handleSectorChange,
    openLimitDialog: () => setLimitDialogOpen(true),
    openDocumentsDialog: () => setDocsDialogOpen(true),
    selectedGuidance: (virtualSelectedInsurers.length > 0 || downloadOnlyInsurers.length > 0) && (
      <Stack spacing={1} sx={{ mt: 1.5 }}>
        {virtualSelectedInsurers.length > 0 && (
          <Alert severity="info">
            <strong>가상팩스 발급 필요:</strong>{" "}
            {virtualSelectedInsurers
              .map((item) =>
                item.customer_center_phone
                  ? `${item.name}(${item.customer_center_phone})`
                  : item.name,
              )
              .join(", ")}
            은(는) 4단계에서 1회성 가상팩스 번호 입력(또는 전화/ARS 발급)이
            필요합니다. 다운로드·모바일 공유는 번호 없이 바로 가능합니다.
          </Alert>
        )}
        {downloadOnlyInsurers.length > 0 && (
          <Alert severity="warning">
            <strong>팩스 미지원 안내:</strong>{" "}
            {downloadOnlyInsurers
              .map((item) =>
                item.customer_center_phone
                  ? `${item.name}(콜센터 ${item.customer_center_phone})`
                  : item.name,
              )
              .join(", ")}
            은(는) 팩스 접수를 지원하지 않으므로 PDF 다운로드 후 직접 접수해
            주세요.
          </Alert>
        )}
      </Stack>
    ),
    count: (kind) =>
      insurers.filter((item) => kind === "ALL" || item.kind === kind).length,
    openCustomer: () => setCustomerTarget("insured"),
    clear: () => {
      if (busy) return;
      invalidate();
      setSelected([]);
      setFaxNumbers({});
      setPayload((v) => ({ ...v, automatic_debit_insurer_ids: [] }));
    },
    selectPopular: () => {
      if (busy || isPet) return;
      invalidate();
      setSelected((v) => [
        ...new Set([
          ...v,
          ...insurers
            .filter((i) => i.kind === "DAMAGE" && /KB|삼성|현대/.test(i.name))
            .map((i) => i.id),
        ]),
      ]);
    },
    chips: selectedInsurers.map((item) => (
      <button
        type="button"
        key={item.id}
        aria-busy={busy} disabled={busy}
        onClick={() => toggleInsurer(item.id, false)}
        className="px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-xs font-bold text-primary flex items-center gap-2"
        aria-label={`${item.name} 선택 해제`}
      >
        {item.name}
        <Icon name="x" className="w-3 h-3" />
      </button>
    )),
    insurerCards: (kind) => {
      const found = insurers.filter(
        (item) =>
          item.kind === kind &&
          item.name.toLowerCase().includes(insurerQuery.trim().toLowerCase()),
      );
      return loading ? (
        <p role="status">보험사 불러오는 중…</p>
      ) : found.length ? (
        found.map((item) => (
          <label
            key={item.id}
            className={`claim-insurer-card css-1oh1oyy p-3 rounded-2xl border flex items-center gap-2.5 cursor-pointer ${selected.includes(item.id) ? "bg-primary-soft border-primary border-2" : "bg-white border-[#e6eaee]"}`}
          >
            <input
              type="checkbox"
              className="accent-[#03c75a] w-4 h-4 shrink-0"
              checked={selected.includes(item.id)}
              disabled={busy}
              onChange={(e) => toggleInsurer(item.id, e.target.checked)}
            />
            <ClaimInsurerLogo insurer={item} />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-black text-[#121314]">
                {item.name}
              </span>
              <span className="block text-[10px] text-[#8b95a1]">
                팩스:{" "}
                {item.fax_numbers?.join(", ") ||
                  (item.fax_enabled === false
                    ? "다운로드 전용"
                    : item.use_virtual_fax
                      ? "개별 가상팩스"
                      : "번호 확인 필요")}
              </span>
              {(item.claim_limit || item.group_silson_enabled) && (
                <span className="flex flex-wrap items-center gap-1 mt-1">
                  {item.claim_limit && (
                    <span className="px-1.5 py-0.5 rounded bg-[#f4f6f8] text-[#4e5968] text-[10px] font-bold">
                      한도 {item.claim_limit}
                    </span>
                  )}
                  {item.group_silson_enabled && (
                    <span className="px-1.5 py-0.5 rounded bg-primary-soft text-primary text-[10px] font-bold">
                      단체실손 가능
                    </span>
                  )}
                </span>
              )}
              {item.admin_only && (
                <span className="text-[10px] text-sub">관리자 테스트용</span>
              )}
              {item.fax_enabled === false && (
                <span className="text-[10px] text-amber-700">
                  다운로드 전용
                </span>
              )}
            </span>
          </label>
        ))
      ) : (
        <p className="text-xs text-[#8b95a1]">검색 결과가 없습니다.</p>
      );
    },
    petInsurerCards: (() => {
      const found = petInsurers.filter((item) =>
        item.name.toLowerCase().includes(insurerQuery.trim().toLowerCase()),
      );
      return loading ? (
        <p role="status">펫보험 지원 보험사 불러오는 중…</p>
      ) : found.length ? (
        found.map((item) => {
          const checked = selected.includes(item.id);
          const purposes = item.fax_purposes || {};
          const faxSummary = Object.keys(purposes).length
            ? `의료용 ${formatPetFaxNumber(purposes.MEDICAL?.fax_number)} · 배상용 ${formatPetFaxNumber(purposes.LIABILITY?.fax_number)}`
            : `팩스: ${formatPetFaxNumber(item.default_fax)}`;
          return (
            <label
              key={item.id}
              className={`claim-insurer-card css-1oh1oyy p-3 rounded-2xl border flex items-center gap-2.5 cursor-pointer ${checked ? "bg-primary-soft border-primary border-2" : "bg-white border-[#e6eaee]"}`}
            >
              <input
                type="checkbox"
                className="accent-[#03c75a] w-4 h-4 shrink-0"
                checked={checked}
                disabled={busy}
                onChange={(e) => togglePetInsurer(item.id, e.target.checked)}
              />
              <ClaimInsurerLogo insurer={item} />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-black text-[#121314]">
                  {item.name} (펫보험)
                </span>
                <span className="block text-[10px] text-[#8b95a1]">
                  {faxSummary}
                </span>
                {item.claim_limit_note && (
                  <span className="block text-[10px] text-amber-700 font-semibold">
                    {item.claim_limit_note}
                  </span>
                )}
              </span>
            </label>
          );
        })
      ) : (
        <p className="text-xs text-[#8b95a1]">검색 결과가 없습니다.</p>
      );
    })(),
    stepper: STEPS.map((title, index) => (
      <button
        type="button"
        aria-busy={Boolean(busy)} data-disabled-reason="앞 단계를 먼저 완료해 주세요."
        disabled={busy || index > step}
        onClick={() => {
          if (index >= step) return;
          setStep(index);
        }}
        key={title}
        aria-current={step === index ? "step" : undefined}
        className={`p-3 rounded-2xl border flex items-center gap-3 ${step === index ? "bg-primary-soft border-primary border-2" : "bg-[#f8fafc] border-[#e6eaee]"}`}
      >
        <span
          className={`w-8 h-8 rounded-xl font-black text-xs flex items-center justify-center shrink-0 ${step === index ? "bg-primary text-white" : "bg-slate-200 text-[#8b95a1]"}`}
        >
          {index < step ? "✓" : index + 1}
        </span>
        <span className="min-w-0 text-left">
          <span className="block text-xs font-black">{title}</span>
          <span className="block text-[10.5px] font-semibold text-[#8b95a1]">
            {
              [
                isPet
                  ? `펫보험 ${petInsurers.length}개사 (1회 1개사)`
                  : `${insurers.length}개 양식 다중 선택`,
                isPet
                  ? "보호자 · 반려동물 정보 및 서명"
                  : "피보험자 정보 및 전자서명",
                isPet
                  ? "사고 · 계좌 · 동물병원 서류"
                  : "진료내역 및 영수증 첨부",
                "무료 공유·다운로드 / PC팩스",
              ][index]
            }
          </span>
        </span>
      </button>
    )),
    partyFields: isPet ? (
      <PetStep2Fields
        payload={payload}
        petConfig={selectedPetConfig}
        field={field}
        fieldErrors={fieldErrors}
        update={update}
        updateMany={updateMany}
        busy={busy}
        guardianFields={guardianFields}
        customerNotice={customerNotice}
        onClearCustomerNotice={() => setCustomerNotice("")}
        plannerDefaults={{
          name: user?.name || user?.display_name || "",
          phone: formatClaimInput("planner_phone", user?.phone || ""),
        }}
      />
    ) : (
      <Stack spacing={2.5}>
        {downloadOnlyInsurers.some((item) => item.id === "13") && (
          <Alert severity="info">
            동양생명은 공식 양식에 따라 주민번호 뒤 5자리를 가려 표시합니다.
            미성년자 청구 시 친권자 전원의 서명이 필요할 수 있으므로, 추가
            친권자·수익자 서명과 신분확인 정보는 원본 양식을 확인하고 별도로
            보완해 주세요.
          </Alert>
        )}
        {customerNotice && (
          <Alert severity="info" onClose={() => setCustomerNotice("")}>
            {customerNotice}
          </Alert>
        )}
        <Box sx={FIELD_GRID}>
          {field("insured_name", "이름", {
            required: true,
            inputProps: { maxLength: 40 },
          })}
          {field("insured_id", "주민등록번호", {
            required: true,
            placeholder: "앞 6자리-뒤 7자리",
            inputProps: { pattern: "[0-9]{6}-?[0-9]{7}", maxLength: 14 },
          })}
          {field("insured_phone", "휴대전화", { required: true, type: "tel" })}
          {!usesPartyDetail("insured", "occupation") &&
            !usesPartyDetail("insured", "work") && (
              <div>
                <label
                  className="block text-xs font-black mb-1.5"
                  htmlFor="claim-unused-occupation"
                >
                  직업 / 하시는 일
                </label>
                <input
                  id="claim-unused-occupation"
                  disabled
                  value="선택한 보험사 양식에서 사용하지 않음"
                  className="claim-input w-full px-3.5 py-2.5 rounded-xl border border-[#e6eaee] text-xs text-[#8b95a1] bg-[#f8fafc]"
                />
              </div>
            )}
          {partyDetails("insured")}
        </Box>
        {claimNeedsGuardian(payload.insured_id) && (
          <Typography variant="caption">
            만 14세 미만은 법정대리인 서명을 필수로 받습니다. 본인 서명은 가능한
            경우에만 추가해 주세요.
          </Typography>
        )}
        {guardianFields("insured", "피보험자")}
        <Divider />
        <FormControlLabel
          label="보험금 수익자가 피보험자와 같습니다"
          control={
            <Checkbox
              checked={payload.beneficiary_same}
              disabled={busy}
              onChange={(e) => update("beneficiary_same", e.target.checked)}
            />
          }
        />
        {!payload.beneficiary_same && (
          <>
            <Button
              variant="outlined"
              sx={{ alignSelf: "flex-start" }}
              aria-busy={busy} disabled={busy}
              onClick={() => setCustomerTarget("beneficiary")}
            >
              수익자 · 내 고객 불러오기
            </Button>
            <Box sx={FIELD_GRID}>
              {field("beneficiary_name", "수익자 이름", { required: true })}
              {field("beneficiary_id", "수익자 주민등록번호", {
                required: true,
                inputProps: { pattern: "[0-9]{6}-?[0-9]{7}", maxLength: 14 },
              })}
              {field("beneficiary_phone", "수익자 휴대전화", {
                required: true,
                type: "tel",
              })}
              {partyDetails("beneficiary")}
            </Box>
            {guardianFields("beneficiary", "수익자")}
            <SignaturePad
              key={`beneficiary-${partyRevision.beneficiary}`}
              label="수익자 서명"
              value={payload.beneficiary_signature}
              disabled={busy}
              onChange={(value) => update("beneficiary_signature", value)}
            />
            {claimNeedsGuardian(payload.beneficiary_id) && (
              <Typography variant="caption">
                만 14세 미만은 법정대리인 서명을 필수로 받습니다. 본인 서명은
                가능한 경우에만 추가해 주세요.
              </Typography>
            )}
          </>
        )}
        {field("notice_target", "보상 안내를 받을 사람", {
          select: true,
          children: [
            <MenuItem key="insured" value="insured">
              피보험자
            </MenuItem>,
            <MenuItem key="planner" value="planner">
              설계사
            </MenuItem>,
          ],
        })}
        {payload.notice_target === "planner" && (
          <Box
            sx={{
              ...FIELD_GRID,
              gridTemplateColumns: {
                xs: "minmax(0, 1fr)",
                sm: "repeat(2, minmax(0, 1fr))",
              },
            }}
          >
            {field("planner_name", "설계사 이름", { required: true })}
            {field("planner_phone", "설계사 연락처", {
              required: true,
              type: "tel",
            })}
          </Box>
        )}
      </Stack>
    ),
    signature: (
      <>
        {" "}
        <SignaturePad
          key={`insured-${partyRevision.insured}`}
          label={isPet ? "계약자(반려동물 보호자) 서명" : "피보험자 서명"}
          value={payload.insured_signature}
          disabled={busy}
          onChange={(value) => update("insured_signature", value)}
        />
      </>
    ),
    accidentFields: isPet ? (
      <PetStep3Fields
        payload={payload}
        petConfig={selectedPetConfig}
        field={field}
        fieldErrors={fieldErrors}
        update={update}
        updateMany={updateMany}
        busy={busy}
        requiresManualAccount={requiresManualAccount}
        onOpenBankPicker={() => setBankPickerOpen(true)}
      />
    ) : (
      <Stack spacing={2.5}>
        {hasGroupSilsonOption && (
          <div className="p-3 rounded-2xl bg-primary-soft/50 border border-emerald-200 flex items-center justify-between gap-2 flex-wrap">
            <FormControlLabel
              label="단체실손보험 청구 (선택한 손해보험사에 단체실손 표기 포함)"
              control={
                <Checkbox
                  checked={payload.is_group_silson}
                  disabled={busy}
                  onChange={(e) => update("is_group_silson", e.target.checked)}
                />
              }
            />
          </div>
        )}
        <div>
          <p className="text-xs font-black mb-2">청구 유형 및 진료 형태</p>
          <div className="flex flex-wrap gap-2">
            {[
              ["질병", "통원/실손", "질병 · 통원/실손"],
              ["질병", "입원/수술", "질병 · 입원/수술"],
              ["상해", "", "상해 (다침/골절)"],
              ["질병", "치아보험", "치아보험 (보철/보존)"],
              ["교통사고", "", "교통사고"],
            ].map(([type, treatment, label]) => (
              <button
                type="button"
                key={label}
                aria-busy={busy} disabled={busy}
                aria-pressed={
                  payload.accident_type === type &&
                  payload.treatment_type === treatment
                }
                onClick={() => {
                  invalidate();
                  setPayload((v) => ({
                    ...v,
                    accident_type: type,
                    treatment_type: treatment,
                  }));
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold ${payload.accident_type === type && payload.treatment_type === treatment ? "bg-primary text-white" : "bg-[#f4f6f8] text-[#4e5968]"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <Box
          sx={{
            ...FIELD_GRID,
            gridTemplateColumns: {
              xs: "minmax(0, 1fr)",
              sm: "repeat(2, minmax(0, 1fr))",
            },
          }}
        >
          {field("accident_type", "사고 유형", {
            select: true,
            children: ["질병", "상해", "교통사고"].map((v) => (
              <MenuItem key={v} value={v}>
                {v}
              </MenuItem>
            )),
          })}
          {field("accident_date", "사고일 / 최초 진료일", {
            type: "date",
            required: true,
            InputLabelProps: { shrink: true },
          })}
          {field("hospital_name", "진료 병원명", {
            inputProps: { maxLength: 100 },
          })}
          <div style={{ gridColumn: "1 / -1" }} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-bold text-[#8b95a1]">
                {selected.length > 1
                  ? "다중 청구 시 50자 이내로 간결히 작성하면 모든 보험사 양식에 안전하게 들어갑니다."
                  : "직접 입력하거나 첨부서류로 대체(자료 첨부)할 수 있습니다."}
              </span>
              <button
                type="button"
                aria-busy={busy} disabled={busy}
                onClick={() => update("accident_description", "자료 첨부")}
                className="px-2.5 py-1 rounded-lg bg-[#f4f6f8] hover:bg-primary-soft text-[#121314] text-[11px] font-bold border border-[#e6eaee]"
              >
                자료 첨부로 채우기
              </button>
            </div>
            {field("accident_description", "진단명 또는 청구 사유 (증상)", {
              multiline: true,
              minRows: 3,
              required: true,
              inputProps: { maxLength: 500 },
            })}
            <p className="text-[11px] text-[#8b95a1]" style={{ textAlign: "right" }}>
              {(payload.accident_description || "").length} / 500자
            </p>
          </div>
        </Box>
        {payload.accident_type === "교통사고" && (
          <div className="p-4 rounded-2xl bg-[#f8fafc] border border-[#e6eaee] space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-xs font-black text-[#121314]">
                교통사고 추가 정보 (선택)
              </p>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#4e5968]">
                  자동차보험 처리 여부:
                </span>
                {["예", "아니오"].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    aria-busy={busy} disabled={busy}
                    onClick={() =>
                      updateMany({
                        traffic_auto_insured: opt,
                        ...(opt === "아니오"
                          ? { traffic_insurer_name: "", traffic_insurer_phone: "" }
                          : {}),
                      })
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                      payload.traffic_auto_insured === opt
                        ? "bg-primary text-white border-primary"
                        : "bg-white text-[#4e5968] border-[#d1d6db]"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
            <Box sx={FIELD_GRID}>
              {payload.traffic_auto_insured === "예" && (
                <>
                  {field("traffic_insurer_name", "자동차보험 담당 보험사", {
                    placeholder: "예: 삼성화재",
                    inputProps: { maxLength: 40 },
                  })}
                  {field("traffic_insurer_phone", "담당자 연락처", {
                    type: "tel",
                    placeholder: "1588-5114",
                  })}
                </>
              )}
              {field("traffic_vehicle_number", "본인 차량번호", {
                placeholder: "예: 12가9876",
                inputProps: { maxLength: 20 },
              })}
            </Box>
          </div>
        )}
        {automaticDebitInsurers.length > 0 && (
          <Box>
            <Typography fontWeight={700}>보험사별 지급 계좌</Typography>
            <Typography variant="body2" color="text.secondary">
              보험사 양식의 조건에 맞는 기존 자동이체계좌를 확인하고 선택해
              주세요.
            </Typography>
            <Stack>
              {automaticDebitInsurers.map((item) => (
                <Box key={item.id}>
                  <FormControlLabel
                    label={`${item.name} · 자동이체계좌로 받기`}
                    control={
                      <Checkbox
                        checked={automaticDebitIds.includes(item.id)}
                        disabled={busy}
                        onChange={(event) =>
                          update(
                            "automatic_debit_insurer_ids",
                            event.target.checked
                              ? [...automaticDebitIds, item.id]
                              : automaticDebitIds.filter(
                                  (id) => id !== item.id,
                                ),
                          )
                        }
                      />
                    }
                  />
                  {item.automatic_debit_note && (
                    <Typography
                      display="block"
                      variant="caption"
                      color="text.secondary"
                    >
                      {item.automatic_debit_note}
                    </Typography>
                  )}
                </Box>
              ))}
            </Stack>
            {unsupportedAutomaticDebitInsurers.length > 0 && (
              <Alert severity="info" sx={{ mt: 1 }}>
                자동이체계좌 미지원 보험사:{" "}
                {unsupportedAutomaticDebitInsurers
                  .map((item) => item.name)
                  .join(", ")}{" "}
                — 아래 수령 계좌를 직접 입력해 주세요.
              </Alert>
            )}
            {automaticDebitIds.length > 0 && requiresManualAccount && (
              <Typography variant="body2" color="text.secondary">
                직접 입력한 계좌는{" "}
                {manualAccountInsurers.map((item) => item.name).join(", ")}에만
                반영됩니다.
              </Typography>
            )}
          </Box>
        )}
        {requiresManualAccount && (
          <Box className="claim-bank-card" sx={FIELD_GRID}>
            <h3
              className="text-xs font-black text-[#121314]"
              style={{ gridColumn: "1 / -1" }}
            >
              보험금 수령 계좌 정보 *
            </h3>
            <div style={{ gridColumn: "1 / -1" }}>
              <QuickBankButtons
                selectedBank={payload.bank_name}
                onSelect={(bank) => update("bank_name", bank)}
                onOpenAll={() => setBankPickerOpen(true)}
                aria-busy={busy} disabled={busy}
              />
            </div>
            {field("bank_name", "은행명", { required: true })}
            {field("account_number", "계좌번호", {
              required: true,
              inputProps: { maxLength: 30 },
            })}
            {field("account_holder", "예금주", { required: true })}
          </Box>
        )}
      </Stack>
    ),
    attachments: (
      <Stack spacing={2.5}>
        <Box
          className="claim-dropzone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            addAttachments([...e.dataTransfer.files]);
          }}
        >
          <Typography fontWeight={700} sx={{ mb: 1 }}>
            병원 영수증 · 세부내역서 · 진단서 첨부
          </Typography>
          <p className="text-xs text-[#f04452] mb-3">
            첨부서류의 개인정보는 자동 마스킹되지 않습니다.
          </p>
          <Button variant="outlined" component="label" aria-busy={busy} disabled={busy}>
            PDF·사진 추가 · 파일을 여기에 끌어 놓으세요
            <input
              type="file"
              hidden
              multiple
              accept="application/pdf,image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const added = [...e.target.files];
                e.target.value = "";
                addAttachments(added);
              }}
            />
          </Button>
          <Typography
            variant="caption"
            color="text.secondary"
            display="block"
            sx={{ mt: 1 }}
          >
            첨부 최대 50개 파일·합계 200MB까지. 청구서 양식 포함 최종
            50쪽·200MB까지. PDF는 암호를 해제해서 첨부해 주세요.
          </Typography>
          <Typography variant="caption" color="text.secondary" display="block">
            가로가 긴 사진은 자동으로 90° 회전하고, 큰 사진은 비율을 유지해 A4에
            맞춥니다. 사진은 회전 버튼으로 방향을 조정할 수 있으며, PDF는 원본
            방향을 유지합니다.
          </Typography>
          <ClaimAttachments
            files={files}
            rotations={payload.attachment_rotations}
            disabled={busy}
            onDeleteAll={() => {
              setFiles([]);
              update("attachment_rotations", []);
            }}
            onRotate={(index, page) => {
              const rotations = files.map((_, i) => [
                ...(payload.attachment_rotations[i] || []),
              ]);
              while (rotations[index].length <= page) rotations[index].push(0);
              rotations[index][page] = (rotations[index][page] + 90) % 360;
              update("attachment_rotations", rotations);
            }}
            onDelete={(index) => {
              invalidate();
              setFiles((old) => old.filter((_, i) => i !== index));
              setPayload((old) => ({
                ...old,
                attachment_rotations: files
                  .map((_, i) => old.attachment_rotations[i] || [])
                  .filter((_, i) => i !== index),
              }));
            }}
          />
        </Box>
        <Alert severity="warning">
          입력하지 않은 칸은 비워 두며 일부 항목은 ‘자료첨부’로 표시됩니다. 생성
          후 보험사별 필수 항목이 채워졌는지 확인해 주세요.
        </Alert>
        {isPet ? (
          <PetAttachmentExtras
            payload={payload}
            petConfig={selectedPetConfig}
            update={update}
            busy={busy}
          />
        ) : (
          <Stack spacing={2}>
            <GeneralStep3DocumentHint
              accidentType={payload.accident_type}
              treatmentType={payload.treatment_type}
              onOpenDocuments={() => setDocsDialogOpen(true)}
            />
            <FaxMemoCard payload={payload} update={update} busy={busy} />
          </Stack>
        )}
        <Box>
          <Typography fontWeight={700}>보험사 양식·동의서 확인</Typography>
          {!isPet && (
            <Stack direction="row" gap={1} flexWrap="wrap" sx={{ my: 1 }}>
              {selected.map((id) => (
                <Button
                  key={id}
                  size="small"
                  href={claimTemplateUrl(id)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {insurers.find((i) => i.id === id)?.name} 양식 보기
                </Button>
              ))}
            </Stack>
          )}
          <FormControlLabel
            label="선택한 보험사의 필수 개인정보 동의서를 확인했으며, 서명자의 동의에 따라 PDF에 동의 표시와 서명을 반영합니다."
            control={
              <Checkbox
                checked={payload.consent}
                disabled={busy}
                onChange={(e) => update("consent", e.target.checked)}
              />
            }
          />
        </Box>
      </Stack>
    ),
    generatedActions: (
      <Stack spacing={2}>
        <Typography variant="h6" fontWeight={700}>
          생성된 PDF {results.length}건
        </Typography>
        {hasPendingVirtualFax && !saved && (
          <Alert
            severity="warning"
            action={
              <Button
                color="inherit"
                size="small"
                disabled={busy || draftSaving}
                onClick={saveDraft}
                sx={{ fontWeight: 800, whiteSpace: "nowrap" }}
              >
                {draftSaving ? "저장 중…" : activeDraftId ? "임시저장 업데이트" : "현재 내용 임시저장"}
              </Button>
            }
          >
            가상팩스 번호를 아직 발급받지 못하셨나요? 입력한 내용·서명·첨부서류를
            임시저장해 두었다가 번호 발급 후 그대로 이어서 발송할 수 있습니다.
            다운로드·모바일 공유는 번호 없이 바로 가능합니다.
          </Alert>
        )}
        <Typography variant="body2" color="text.secondary">
          보험사별 내용을 확인한 뒤 공유하기, PDF 다운로드 또는 팩스 발송을
          선택하세요. 다운로드·공유 파일은 흑백 PDF로 제공됩니다.
          보험사가 여러 곳이면 ZIP 파일로 받습니다. 팩스 발송은 선택한 보험사
          전체를 대상으로 하며, 모바일에서는 보험사별 공유하기를 사용할 수 있습니다.
          입력을 수정하면 다시 생성해야 합니다.
        </Typography>
        <Typography variant="body2" color="text.secondary">
          공유하거나 PDF를 다운로드할 때는 수신 팩스 번호를 입력하지 않아도
          됩니다.
        </Typography>
        {downloadOnlyInsurers.length > 0 && (
          <Alert severity="info">
            {downloadOnlyInsurers.map((item) => item.name).join(", ")}이
            선택되어 팩스 발송을 사용할 수 없습니다. 아래의 다운로드를
            이용해 주세요.
          </Alert>
        )}
        <Alert severity="warning">
          다운로드·공유 파일에는 주민등록번호·서명·첨부서류가 포함됩니다.
          청구내역에서도 흑백 PDF를 다운로드·공유할 수 있습니다.
        </Alert>
        <Typography variant="body2">
          요금: 보험사별 1~16장 10꼬막 · 17~18장 11꼬막 · 19~20장 12꼬막 · 이후
          2장마다 1꼬막 추가
        </Typography>
        <Alert severity={faxUnavailable ? "warning" : "info"}>
          {faxUnavailable
            ? "현재 팩스 발송을 사용할 수 없습니다. 다운로드 또는 공유하기를 이용해 주세요."
            : faxMode === "TEST"
              ? "현재 테스트 번호로만 발송하며 꼬막은 차감되지 않습니다."
              : `선택 보험사 ${selected.length}곳 전체 발송 · 총 ${totalFaxPages}장 · 합계 ${totalFaxCost}꼬막`}
        </Alert>
        <Alert severity="info" variant="outlined">
          사망·후유장해·진단 보험금은 대부분 보험사에서 팩스 접수가 불가하며 원본 제출이 필요합니다.
          {!isPet &&
            selectedInsurers.some((item) => item.kind === "LIFE") &&
            " 생명보험사 공식 양식에는 설계사 보상안내 연락처 칸이 없으므로 필요 시 팩스 전달 메모에 기재해 주세요."}
        </Alert>
        <ClaimFaxDestinations
          onPreview={setPreviewId}
          insurers={selectedInsurers.map(resolveDisplayInsurer)}
          numbers={faxNumbers}
          disabled={busy || faxSaved}
          onChange={(id, value) => {
            requestKey.current = null;
            setFaxNumbers((previous) => ({ ...previous, [id]: value }));
          }}
          renderAction={(insurer, feedbackId) => {
            const result = results.find((item) => item.id === insurer.id);
            return result ? (
              <ClaimPdfResult
                result={result}
                disabled={busy}
                prepare={() => save("FILE")}
                feedbackId={feedbackId}
                faxAction={
                  <Stack
                    direction="row"
                    alignItems="center"
                    flexWrap="wrap"
                    gap={1}
                  >
                    <Button
                      variant="contained"
                      aria-busy={Boolean(busy)} data-disabled-reason={faxSaved ? '이미 팩스 발송 접수된 청구입니다.' : !results.length || results.length !== selected.length ? '선택한 보험사의 서류를 모두 준비해 주세요.' : downloadOnlyInsurers.length ? '다운로드 전용 보험사가 포함되어 있어 팩스로 발송할 수 없습니다.' : '현재 팩스 발송 서비스를 이용할 수 없습니다.'}
                      disabled={
                        busy ||
                        faxSaved ||
                        !results.length ||
                        results.length !== selected.length ||
                        downloadOnlyInsurers.length > 0 ||
                        faxUnavailable
                      }
                      onClick={handleOpenFaxConfirm}
                    >
                      PC 웹팩스 발송
                    </Button>
                    <Typography variant="body2">
                      {result.pages}장 ·{" "}
                      {faxMode === "TEST"
                        ? "테스트 무료"
                        : Number.isFinite(result.faxCost)
                          ? `${result.faxCost}꼬막`
                          : "요금 확인 필요"}
                    </Typography>
                    <ClaimFaxHelp />
                  </Stack>
                }
              />
            ) : (
              <Alert severity="warning">
                PDF를 생성하지 못했습니다. 이전 단계에서 다시 생성해 주세요.
              </Alert>
            );
          }}
        />
        {!results.length && (
          <Alert severity="warning">
            생성된 PDF가 없습니다. 이전 단계에서 내용을 확인해 주세요.
          </Alert>
        )}
      </Stack>
    ),
    previews: (
      <>
        {" "}
        {results
          .filter(
            (result) =>
              result.id ===
              (results.find((r) => r.id === previewId)?.id || results[0]?.id),
          )
          .map((result) => (
            <Stack key={result.id} spacing={1.5}>
              <Typography fontWeight={700}>
                {result.name} PDF · {result.pages}쪽
              </Typography>
              <ClaimPdfPreview blob={result.blob} name={result.name} />
            </Stack>
          ))}
      </>
    ),
    downloadAll: (
      <Stack spacing={1} role="group" aria-label="청구서 다운로드">
        <Stack direction="row" gap={1} flexWrap="wrap">
          <Button
            type="button"
            variant="contained"
            aria-busy={Boolean(busy)} data-disabled-reason={downloadingAll ? '일괄 다운로드를 준비 중입니다.' : "선택한 보험사의 서류가 모두 준비되어야 합니다."}
            disabled={busy || downloadingAll || !results.length || results.length !== selected.length}
            className="claim-download-all"
            startIcon={<Icon name="download" />}
            onClick={() => downloadAll()}
          >
            다운로드
          </Button>
        </Stack>
        <Typography variant="caption" color="text.secondary">
          {selected.length > 1 ? "보험사별 PDF를 ZIP 파일로 함께 받습니다." : "선택한 종류의 PDF를 받습니다."}
        </Typography>
      </Stack>
    ),
    draftsPanel: (
      <>
        {portalPendingClaims.length > 0 && (
          <Alert
            severity="info"
            sx={{ mb: 1.5 }}
            action={
              <Stack direction="row" spacing={1}>
                <Button
                  size="small"
                  color="inherit"
                  variant="outlined"
                  onClick={async () => {
                    const target = portalPendingClaims[0];
                    try {
                      const res = await crmPortalClaimToDraft(target.id);
                      setPortalPendingClaims((prev) => prev.filter((item) => item.id !== target.id));
                      await resumeDraft(res.draft_id);
                    } catch (err) {
                      setError(portalError(err));
                    }
                  }}
                >
                  바로 불러오기
                </Button>
                <Button size="small" color="inherit" component={Link} to="/crm/portal?tab=claims">
                  목록
                </Button>
              </Stack>
            }
          >
            고객 포털로 접수된 신규 청구 {portalPendingClaims.length}건이 있습니다. (최근: {portalPendingClaims[0].customer_name || "고객"})
          </Alert>
        )}
        {drafts.length > 0 || draftsLoading ? (
          <ClaimDraftsPanel
            drafts={drafts}
            loading={draftsLoading}
            busy={busy || draftSaving}
            activeDraftId={activeDraftId}
            onResume={resumeDraft}
            onDelete={(item) => setPendingDeleteDraft(item)}
            compact
          />
        ) : null}
      </>
    ),
    feedback: (
      <>
        {prefillingCustomer && (
          <Alert severity="info" role="status">
            선택한 고객 정보를 불러오는 중입니다...
          </Alert>
        )}
        {prefillNotice && !saved && (
          <Alert
            severity="success"
            role="status"
            onClose={() => setPrefillNotice("")}
          >
            {prefillNotice}
          </Alert>
        )}
        {draftNotice && (
          <Alert
            severity="success"
            role="status"
            onClose={() => setDraftNotice("")}
          >
            {draftNotice}
          </Alert>
        )}
        {activeDraftId && !saved && (
          <Alert
            severity="info"
            action={
              <Button
                color="inherit"
                size="small"
                disabled={busy || draftSaving}
                onClick={startFreshFromDraft}
              >
                새 청구서로 전환
              </Button>
            }
          >
            임시저장된 청구서(#{activeDraftId})를 이어서 작성 중입니다. 저장하면
            이 항목이 업데이트됩니다.
          </Alert>
        )}
        {registeredCustomerNotice && (
          <Alert
            severity="success"
            role="status"
            onClose={() => setRegisteredCustomerNotice("")}
          >
            {registeredCustomerNotice}
          </Alert>
        )}
        {saved && (
          <Alert
            severity={
              saved.fax_history?.some((item) =>
                ["FAILED", "UNKNOWN"].includes(item.status),
              )
                ? "warning"
                : "success"
            }
            role="status"
            action={
              <Stack direction="row" spacing={1} flexWrap="wrap">
                {saved.save_mode === "FAX" && (
                  <Button
                    color="inherit"
                    size="small"
                    onClick={() => requestOpenClaimFaxProgressDialog(saved.id)}
                  >
                    발송 진행 현황
                  </Button>
                )}
                <Button
                  color="inherit"
                  size="small"
                  variant="outlined"
                  disabled={portalInviteBusy}
                  onClick={handleOpenClaimPortalInvite}
                >
                  {portalInviteBusy ? "고객 확인 중..." : "고객 보험 지갑 보내기"}
                </Button>
                <Button
                  component={Link}
                  to={
                    saved.id
                      ? `/claims/history?requestId=${encodeURIComponent(saved.id)}`
                      : "/claims/history"
                  }
                  color="inherit"
                  size="small"
                >
                  청구내역 보기
                </Button>
              </Stack>
            }
          >
            청구 요청 {saved.id}번이 저장되었습니다.{" "}
            {saved.save_mode === "FILE"
              ? "청구내역에서 흑백 PDF를 다운로드·공유할 수 있습니다."
              : "우측 하단의 [팩스 발송 진행중] 버튼으로 진행 상태를 확인할 수 있으며, 전송이 완료되거나 실패하면 팝업과 브라우저·앱 알림으로 안내해 드립니다."}
          </Alert>
        )}
        {portalInviteNotice && (
          <Alert severity="info" onClose={() => setPortalInviteNotice("")} sx={{ mt: 1 }}>
            {portalInviteNotice}
          </Alert>
        )}
      </>
    ),
    footer: (
      <div className="w-full">
        {" "}
        {busy && (
          <Stack direction="row" spacing={1} alignItems="center" role="status">
            <CircularProgress size={20} />
            <Typography>{progress || "청구 요청 저장 중"}</Typography>
          </Stack>
        )}
        <div className="claim-footer-actions">
          <div className="claim-footer-leading">
            {step < 3 && (
              <button
                type="button"
                className="claim-footer-previous"
                data-disabled-reason={busy || checkingCustomer ? '청구 내용을 처리하고 있습니다.' : '이미 첫 단계입니다.'} disabled={step === 0 || busy || checkingCustomer}
                onClick={previousStep}
              >
                <Icon name="arrow-left" />
                <span>이전</span>
              </button>
            )}
            <span className="claim-footer-status" aria-live="polite">
              {step === 0
                ? selected.length
                  ? isPet
                    ? `${selectedInsurers[0]?.name} 펫보험 청구서를 작성합니다.`
                    : `선택된 보험사 ${selected.length}곳의 청구서를 한 번에 생성합니다.`
                  : "보험사를 한 곳 이상 선택해 주세요."
                : step === 1
                  ? isPet
                    ? "계약자(보호자), 반려동물 정보 및 자필 서명을 입력해 주세요."
                    : "피보험자 인적사항과 자필 서명을 입력해 주세요."
                  : step === 2
                    ? isPet
                      ? "사고·진료 내역과 수령 계좌, 동물병원 서류를 확인해 주세요."
                      : "사고 내용과 수령 계좌, 병원 영수증을 확인해 주세요."
                    : "다운로드·모바일 공유는 무료, PC 팩스 발송은 장수별 요금이 차감됩니다."}
            </span>
          </div>
          <div className="claim-footer-trailing">
            {!saved && (
              <button
                type="button"
                className="claim-footer-draft"
                disabled={busy || draftSaving || loading || checkingCustomer}
                aria-busy={draftSaving}
                onClick={saveDraft}
              >
                <span>
                  {draftSaving
                    ? "저장 중…"
                    : activeDraftId
                      ? "임시저장 업데이트"
                      : "임시저장"}
                </span>
              </button>
            )}
            {step < 3 ? (
              <button
                type="button"
                className="claim-footer-next ns-hero-cta"
                data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={busy || loading || checkingCustomer || draftSaving}
                onClick={step === 2 ? generate : next}
              >
                <span>
                  {step === 0
                    ? isPet
                      ? `다음 · 보호자·반려동물 정보 (${selected.length}곳 선택됨)`
                      : `다음 · 인적사항·서명 입력 (${selected.length}곳 선택됨)`
                    : step === 1
                      ? checkingCustomer
                        ? "고객 등록 여부 확인 중..."
                        : "다음 · 사고·계좌·첨부 입력"
                      : isPet
                        ? "펫보험 청구서 PDF 생성 및 확인"
                        : `청구서 PDF 생성 및 확인 (${selected.length}곳)`}
                </span>
                <Icon name="arrow-right" />
              </button>
            ) : (
              <Button
                variant="outlined"
                component={Link}
                to="/claims/history"
                aria-busy={busy} disabled={busy}
              >
                청구내역으로
              </Button>
            )}
          </div>
        </div>
      </div>
    ),
  };
  return (
    <Box
      className="claim-design"
      sx={{ maxWidth: 1440, mx: "auto", p: { xs: 2, md: 3 } }}
    >
      {view === "history" ? (
        <ClaimHistory
          onReuse={reuse}
          insurers={insurers}
          petInsurers={petInsurers}
          drafts={drafts}
          draftsLoading={draftsLoading}
          activeDraftId={activeDraftId}
          onResumeDraft={resumeDraft}
          onDeleteDraft={(item) => setPendingDeleteDraft(item)}
          onRefreshDrafts={() => refreshDrafts()}
        />
      ) : (
        <ClaimReference vm={vm} />
      )}
      <Dialog
        slotProps={{ paper: { className: "claim-design claim-dialog" } }}
        open={faxConfirmationOpen}
        onClose={() => setFaxConfirmationOpen(false)}
        aria-labelledby="claim-fax-test-title"
        aria-describedby="claim-fax-test-description"
      >
        <DialogTitle id="claim-fax-test-title">
          {faxMode === "TEST"
            ? "팩스 테스트 발송 안내"
            : "팩스 발송 및 요금 확인"}
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="claim-fax-test-description">
            {faxMode === "TEST"
              ? "테스트용 수신번호로만 전송하며 꼬막은 차감되지 않습니다."
              : `선택한 보험사 ${selected.length}곳에 총 ${totalFaxPages}장을 실제 발송합니다. 접수 시 합계 ${totalFaxCost}꼬막이 차감되며, 최종 실패한 보험사의 요금은 자동 반환됩니다. 결과 확인 중인 건은 확인 전까지 다시 발송하지 마세요.`}
          </DialogContentText>
          <Stack spacing={1} sx={{ mt: 2 }}>
            {results.map((result) => (
              <Typography key={result.id} variant="body2">
                {result.name} ·{" "}
                {faxNumbers[result.id] ||
                  resolveDisplayInsurer(
                    selectedInsurers.find((item) => item.id === result.id) ||
                      result,
                  )?.fax_numbers?.[0] ||
                  "수신번호 미입력"}{" "}
                · {result.pages}장 ·{" "}
                {faxMode === "TEST"
                  ? "무료"
                  : Number.isFinite(result.faxCost)
                    ? `${result.faxCost}꼬막`
                    : "요금 확인 필요"}
              </Typography>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFaxConfirmationOpen(false)} autoFocus>
            취소
          </Button>
          <Button
            variant="contained"
            color="warning"
            aria-busy={Boolean(busy)} data-disabled-reason={faxSaved ? '이미 팩스 발송 접수된 청구입니다.' : !results.length || results.length !== selected.length ? '선택한 보험사의 서류를 모두 준비해 주세요.' : downloadOnlyInsurers.length ? '다운로드 전용 보험사가 포함되어 있어 팩스로 발송할 수 없습니다.' : '현재 팩스 발송 서비스를 이용할 수 없습니다.'}
            disabled={
              busy ||
              faxSaved ||
              !results.length ||
              results.length !== selected.length ||
              downloadOnlyInsurers.length > 0 ||
              faxUnavailable
            }
            onClick={() => {
              setFaxConfirmationOpen(false);
              save("FAX").catch(() => {});
            }}
          >
            {faxMode === "TEST"
              ? "테스트 발송"
              : `${totalFaxCost}꼬막 결제하고 발송`}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        slotProps={{ paper: { className: "claim-design claim-dialog" } }}
        open={Boolean(faxError)}
        onClose={() => setFaxError("")}
        role="alertdialog"
        aria-labelledby="claim-fax-error-title"
        aria-describedby="claim-fax-error-description"
      >
        <DialogTitle id="claim-fax-error-title">
          팩스 발송 접수 실패
        </DialogTitle>
        <DialogContent>
          <DialogContentText
            id="claim-fax-error-description"
            sx={{ whiteSpace: "pre-line" }}
          >
            {faxError}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFaxError("")} autoFocus>
            확인
          </Button>
        </DialogActions>
      </Dialog>
      {view === "create" && customerTarget && (
        <ClaimCustomerDialog
        label={customerTarget === "insured" ? "피보험자" : "수익자"}
        onClose={() => setCustomerTarget(null)}
        onSelect={(customer) => loadCustomer(customer)}
      />
      )}
      <PortalCustomerInviteDialog
        open={Boolean(portalInviteCustomer)}
        customer={portalInviteCustomer}
        defaultPresetId="wallet_after_claim"
        claimInsurerSummary={selectedInsurers.map((item) => item?.name).filter(Boolean).join("·")}
        onClose={() => setPortalInviteCustomer(null)}
        onSent={(msg) => setPortalInviteNotice(msg)}
      />
      {view === "create" && customerRegisterModal && (
        <ClaimCustomerQuickRegisterDialog
          open={Boolean(customerRegisterModal)}
          mode={customerRegisterModal}
          payload={payload}
          onClose={() => setCustomerRegisterModal(null)}
          onSelectRegister={() => setCustomerRegisterModal("form")}
          onSkipAndProceed={() => {
            setHandledCustomerKey(
              claimCustomerKey(payload.insured_name, payload.insured_phone),
            );
            setCustomerRegisterModal(null);
            setStep(2);
          }}
          onRegisteredAndProceed={(created, savedDraft) => {
            const finalName = String(
              created?.name || savedDraft?.name || payload.insured_name || "",
            ).trim();
            setLoadedInsuredName(finalName);
            if (created?.id) setLinkedCrmCustomer(created);
            setHandledCustomerKey(
              claimCustomerKey(payload.insured_name, payload.insured_phone),
            );
            setRegisteredCustomerNotice(
              `'${finalName}' 고객을 내 고객 목록에 등록했습니다.`,
            );
            setCustomerRegisterModal(null);
            setStep(2);
          }}
        />
      )}
      <Dialog
        slotProps={{ paper: { className: "claim-design claim-dialog" } }}
        open={Boolean(pendingDeleteDraft)}
        onClose={() => {
          if (!busy) setPendingDeleteDraft(null);
        }}
        fullWidth
        maxWidth="sm"
        aria-labelledby="claim-draft-delete-title"
      >
        <DialogTitle id="claim-draft-delete-title">임시저장 삭제</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {pendingDeleteDraft?.insured_name?.trim() || "미입력 고객"} 임시저장
            청구서를 삭제하시겠습니까? 저장된 입력 내용·서명·첨부파일이 함께
            삭제되며 복구할 수 없습니다.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setPendingDeleteDraft(null)}>
            취소
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={busy}
            onClick={confirmDeleteDraft}
          >
            {busy ? "삭제 중…" : "삭제"}
          </Button>
        </DialogActions>
      </Dialog>
      <ClaimLimitDialog
        open={limitDialogOpen}
        onClose={() => setLimitDialogOpen(false)}
      />
      <ClaimDocumentsDialog
        open={docsDialogOpen}
        onClose={() => setDocsDialogOpen(false)}
      />
      <BankPickerDialog
        open={bankPickerOpen}
        onClose={() => setBankPickerOpen(false)}
        selectedBank={payload.bank_name}
        onSelect={(bank) => update("bank_name", bank)}
      />
      <ErrorNoticeDialog
        message={error}
        onClose={() => setError("")}
        action={!isPet && error === "보험사를 한 곳 이상 선택해 주세요." && !busy ? (
          <Button
            variant="outlined"
            onClick={() => {
              vm.selectPopular();
              setError("");
            }}
          >
            KB·삼성·현대 선택
          </Button>
        ) : null}
      />
    </Box>
  );
}
