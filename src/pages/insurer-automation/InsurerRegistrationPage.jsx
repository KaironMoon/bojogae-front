/* eslint-disable react/prop-types */
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import AccountBalanceOutlinedIcon from "@mui/icons-material/AccountBalanceOutlined";
import ArrowBackOutlinedIcon from "@mui/icons-material/ArrowBackOutlined";
import ArrowForwardOutlinedIcon from "@mui/icons-material/ArrowForwardOutlined";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";
import NotificationsOffOutlinedIcon from "@mui/icons-material/NotificationsOffOutlined";
import PeopleOutlineIcon from "@mui/icons-material/PeopleOutline";
import PersonAddAlt1OutlinedIcon from "@mui/icons-material/PersonAddAlt1Outlined";
import PhoneInTalkOutlinedIcon from "@mui/icons-material/PhoneInTalkOutlined";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import ReplayOutlinedIcon from "@mui/icons-material/ReplayOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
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
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  InputAdornment,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";

import { useAuth } from "@/auth/AuthContext";
import { AdminPageContainer, AdminPageHeader } from "@/pages/admin/components/AdminPageShell";
import SignaturePad from "@/pages/claims/SignaturePad";
import {
  ACTIVE_JOB_STATUSES,
  INSURER_DIRECTORY_ID_MAP,
  INSURER_JOBS_CHANGED_EVENT,
  JOB_STATUS_META,
  LOGIN_CHECK_META,
  AIA_LIFE_ARS_PHONE,
  AIA_LIFE_ARS_WAIT_MINUTES,
  AIA_LIFE_FAX_PHONE,
  SAMSUNG_LIFE_ARS_PHONE,
  SAMSUNG_LIFE_ARS_WAIT_MINUTES,
  SAMSUNG_LIFE_FAX_PHONE,
  VEHICLE_TYPES,
  buildLifeInsurerCustomerArsGuideText,
  extractAutomationError,
  getCustomerFriendlyJobMessage,
  getInsurerCiColor,
  getInsurerRegistrationUnitCost,
  getLifeInsurerArsGuide,
  insurerAutomationApi,
  isLifeInsurerArsWaitingJob,
  mapCrmCustomerToAutomationForm,
  needsExternalVerificationBeforeRetry,
  notifyInsurerJobsChanged,
  requestOpenInsurerArsDialog,
  requestOpenInsurerOtpDialog,
} from "@/services/insurer-automation-service";
import { crmError, crmGet } from "@/services/crm-service";
import { checkRegisteredCrmCustomer } from "@/services/crm-customer-lookup";
import {
  isLoadedInsurerCrmCustomerMatch,
  shouldCheckInsurerCrmCustomer,
} from "@/services/crm-customer-lookup-utils";
import { claimCustomerKey } from "@/pages/claims/claim-customer-register-utils";
import { getInsurers } from "@/services/insurer-service";
import { getPointBalance } from "@/services/proposal-service";
import { enableBrowserPush, getBrowserPushState } from "@/services/web-push-service";
import ActiveOtpBanner from "./ActiveOtpBanner";
import InsurerCrmQuickRegisterDialog from "./InsurerCrmQuickRegisterDialog";
import InsurerLogoBadge from "./InsurerLogoBadge";
import MultiInsurerOccupationSelector from "./MultiInsurerOccupationSelector";

const ClaimPdfPreview = lazy(() => import("@/pages/claims/ClaimPdfPreview"));
const AddressSearchDialog = lazy(() => import("./AddressSearchDialog"));
const CrmCustomerPickerDialog = lazy(() => import("./CrmCustomerPickerDialog"));
const InsurerOccupationSearchDialog = lazy(() => import("./InsurerOccupationSearchDialog"));

let insurerAutomationPageCache = {
  userId: null,
  insurers: null,
  accounts: null,
  jobs: null,
  directoryItems: null,
};

function getAutomationCacheForUser(userId) {
  const normalizedId = userId || null;
  if (insurerAutomationPageCache.userId !== normalizedId) {
    insurerAutomationPageCache = {
      userId: normalizedId,
      insurers: null,
      accounts: null,
      jobs: null,
      directoryItems: null,
    };
  }
  return insurerAutomationPageCache;
}

const GUARDIAN_RELATIONSHIP_OPTIONS = ["부", "모", "조부", "조모", "친권자", "후견인"];

function isUnder14FromRrn(rrn, referenceDate = new Date()) {
  const digits = String(rrn || "").replace(/\D/g, "");
  if (digits.length < 7) return false;
  const yy = Number.parseInt(digits.slice(0, 2), 10);
  const mm = Number.parseInt(digits.slice(2, 4), 10);
  const dd = Number.parseInt(digits.slice(4, 6), 10);
  const gender = digits[6];
  let century = null;
  if ("1256".includes(gender)) century = 1900;
  else if ("3478".includes(gender)) century = 2000;
  else if ("90".includes(gender)) century = 1800;
  else return false;
  const year = century + yy;
  const birth = new Date(year, mm - 1, dd);
  if (
    Number.isNaN(birth.getTime()) ||
    birth.getFullYear() !== year ||
    birth.getMonth() !== mm - 1 ||
    birth.getDate() !== dd
  ) {
    return false;
  }
  let age = referenceDate.getFullYear() - birth.getFullYear();
  const monthDiff = referenceDate.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 0 && age < 14;
}

const OCCUPATION_OPTIONAL_INSURERS = new Set(["AIA_LIFE"]);

const DEFAULT_OCCUPATION_BY_INSURER = {
  KB_INSURE: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "B616",
    insurer_job_name: "회사 사무직 종사자(작업미참여)",
    insurer_job_search_keyword: "사무직",
    injury_grade: "1급",
    category_major: "사무·관리직",
  },
  HYUNDAI_MARINE: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "12021",
    insurer_job_name: "경영지원 사무직 관리자",
    insurer_job_search_keyword: "사무직",
    injury_grade: "1급",
    category_major: "사무·관리직",
  },
  SAMSUNG_FIRE: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "311109",
    insurer_job_name: "회사 사무직종사자",
    insurer_job_search_keyword: "사무직",
    injury_grade: "1급",
    category_major: "사무·관리직",
  },
  MERITZ_FIRE: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "12021",
    insurer_job_name: "경영지원 사무직 관리자",
    insurer_job_search_keyword: "사무직",
    injury_grade: "1급",
    category_major: "사무·관리직",
  },
  HANWHA_GENERAL: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "12021",
    insurer_job_name: "경영지원 사무직 관리자",
    insurer_job_search_keyword: "사무직",
    injury_grade: "1급",
    category_major: "사무·관리직",
  },
  HEUNGKUK_FIRE: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "31110A",
    insurer_job_name: "회사 사무직 종사자",
    insurer_job_search_keyword: "회사 사무직 종사자",
    injury_grade: "1급",
    category_major: "사무·관리직",
  },
  LOTTE_INSURE: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "12021",
    insurer_job_name: "경영지원 사무직 관리자",
    insurer_job_search_keyword: "사무직",
    injury_grade: "1급",
    category_major: "사무·관리직",
  },
  NH_NONGHYUP: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "12021",
    insurer_job_name: "경영지원 사무직 관리자",
    insurer_job_search_keyword: "사무직",
    injury_grade: "1급",
    category_major: "사무·관리직",
  },
  HANA_INSURE: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "12021",
    insurer_job_name: "경영지원 사무직 관리자",
    insurer_job_search_keyword: "사무직",
    injury_grade: "1급",
    category_major: "사무·관리직",
  },
  DB_INSURE: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "12021",
    insurer_job_name: "경영지원 사무직 관리자",
    insurer_job_search_keyword: "사무직",
    injury_grade: "1급",
    category_major: "사무·관리직",
  },
  SAMSUNG_LIFE: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "012212",
    insurer_job_name: "회사 사무직 종사자",
    insurer_job_search_keyword: "사무직",
    injury_grade: "비위험",
    category_major: "사무·관리직",
  },
  DB_LIFE: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "031110",
    insurer_job_name: "회사 사무직 종사원",
    insurer_job_search_keyword: "사무직",
    injury_grade: "비위험",
    category_major: "관리자 (사무직)",
  },
  MIRAE_ASSET_LIFE: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "12021",
    insurer_job_name: "경영지원 사무직 관리자",
    insurer_job_search_keyword: "사무직",
    injury_grade: "비위험",
    category_major: "관리자 (사무직)",
  },
  HEUNGKUK_LIFE: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "12021",
    insurer_job_name: "경영지원 사무직 관리자",
    insurer_job_search_keyword: "사무직",
    injury_grade: "비위험",
    category_major: "관리자 (사무직)",
  },
  HANWHA_LIFE: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "12021",
    insurer_job_name: "경영지원 사무직 관리자",
    insurer_job_search_keyword: "사무직",
    injury_grade: "비위험",
    category_major: "관리자 (사무직)",
  },
  LINA_LIFE: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "120215",
    insurer_job_name: "경영지원 사무직 관리자",
    insurer_job_search_keyword: "사무직",
    injury_grade: "비위험",
    category_major: "관리자 (사무직)",
  },
  LINA_GENERAL: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "120211",
    insurer_job_name: "경영지원 사무직 관리자",
    insurer_job_search_keyword: "사무직",
    injury_grade: "1급",
    category_major: "관리자 (사무직)",
  },
  NH_LIFE: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "Q0378",
    insurer_job_name: "회사 사무직 종사자",
    insurer_job_search_keyword: "회사 사무직 종사자",
    injury_grade: "비위험",
    category_major: "사무 종사자",
  },
  TONGYANG_LIFE: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "C2021",
    insurer_job_name: "경영지원 사무직 관리자",
    insurer_job_search_keyword: "경영지원 사무직 관리자",
    injury_grade: "비위험",
    category_major: "관리자 (사무직)",
  },
  METLIFE_LIFE: {
    locked: false,
    job_preset: "OFFICE_WORKER",
    insurer_job_code: "31110",
    insurer_job_name: "회사 사무직 종사자",
    insurer_job_search_keyword: "회사 사무직 종사자",
    injury_grade: "비위험",
    category_major: "사무 종사자",
  },
};

function getPresetJobCodeFallback(insurerCode, jobPreset) {
  if (insurerCode === "KB_INSURE") {
    if (jobPreset === "OFFICE_WORKER") return "B616";
    if (jobPreset === "HOMEMAKER") return "B014";
    if (jobPreset === "PRESCHOOL_CHILD") return "B022";
  }
  if (
    insurerCode === "HYUNDAI_MARINE" ||
    insurerCode === "MERITZ_FIRE" ||
    insurerCode === "HANWHA_GENERAL" ||
    insurerCode === "LOTTE_INSURE" ||
    insurerCode === "NH_NONGHYUP" ||
    insurerCode === "HANA_INSURE" ||
    insurerCode === "DB_INSURE"
  ) {
    if (jobPreset === "OFFICE_WORKER") return "12021";
    if (jobPreset === "HOMEMAKER") return "B3200";
    if (jobPreset === "PRESCHOOL_CHILD") return "B6100";
  }
  if (insurerCode === "HEUNGKUK_FIRE") {
    if (jobPreset === "OFFICE_WORKER") return "31110A";
    if (jobPreset === "HOMEMAKER") return "B3200A";
    if (jobPreset === "PRESCHOOL_CHILD") return "B6100A";
  }
  if (insurerCode === "SAMSUNG_FIRE") {
    if (jobPreset === "OFFICE_WORKER") return "311109";
    if (jobPreset === "HOMEMAKER") return "B32000";
    if (jobPreset === "PRESCHOOL_CHILD") return "B60000";
  }
  if (insurerCode === "SAMSUNG_LIFE") {
    if (jobPreset === "OFFICE_WORKER") return "012212";
    if (jobPreset === "HOMEMAKER") return "113200";
    if (jobPreset === "PRESCHOOL_CHILD") return "116100";
  }
  if (insurerCode === "DB_LIFE") {
    if (jobPreset === "OFFICE_WORKER") return "031110";
    if (jobPreset === "HOMEMAKER") return "113200";
    if (jobPreset === "PRESCHOOL_CHILD") return "111102";
  }
  if (insurerCode === "HANWHA_LIFE") {
    if (jobPreset === "OFFICE_WORKER") return "12021";
    if (jobPreset === "HOMEMAKER") return "510201";
    if (jobPreset === "PRESCHOOL_CHILD") return "B6100";
  }
  if (insurerCode === "MIRAE_ASSET_LIFE" || insurerCode === "HEUNGKUK_LIFE") {
    if (jobPreset === "OFFICE_WORKER") return "12021";
    if (jobPreset === "HOMEMAKER") return "B3200";
    if (jobPreset === "PRESCHOOL_CHILD") return "B6100";
  }
  if (insurerCode === "LINA_LIFE") {
    if (jobPreset === "OFFICE_WORKER") return "120215";
    if (jobPreset === "HOMEMAKER") return "B32005";
    if (jobPreset === "PRESCHOOL_CHILD") return "B61005";
  }
  if (insurerCode === "LINA_GENERAL") {
    if (jobPreset === "OFFICE_WORKER") return "120211";
    if (jobPreset === "HOMEMAKER") return "B32001";
    if (jobPreset === "PRESCHOOL_CHILD") return "B61001";
  }
  if (insurerCode === "NH_LIFE") {
    if (jobPreset === "OFFICE_WORKER") return "Q0378";
    if (jobPreset === "HOMEMAKER") return "Q0988";
    if (jobPreset === "PRESCHOOL_CHILD") return "Q0984";
  }
  if (insurerCode === "TONGYANG_LIFE") {
    if (jobPreset === "OFFICE_WORKER") return "C2021";
    if (jobPreset === "HOMEMAKER") return "C3200";
    if (jobPreset === "PRESCHOOL_CHILD") return "C6100";
  }
  if (insurerCode === "METLIFE_LIFE") {
    if (jobPreset === "OFFICE_WORKER") return "31110";
    if (jobPreset === "HOMEMAKER") return "B3200";
    if (jobPreset === "PRESCHOOL_CHILD") return "B6100";
  }
  return "";
}

function formatShortDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}.${m}.${day}`;
}

function formatResidentNumberInput(raw) {
  const digits = String(raw || "").replace(/\D/g, "").slice(0, 13);
  if (digits.length <= 6) return digits;
  return `${digits.slice(0, 6)}-${digits.slice(6)}`;
}

function normalizeKoreanPhoneDigits(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 13 && digits.startsWith("8201")) {
    digits = digits.slice(2);
  } else if ((digits.length === 11 || digits.length === 12) && digits.startsWith("821")) {
    digits = `0${digits.slice(2)}`;
  } else if (
    digits.length === 10 &&
    ["10", "11", "16", "17", "18", "19"].includes(digits.slice(0, 2))
  ) {
    digits = `0${digits}`;
  }
  return digits;
}

function isValidKoreanPhone(raw) {
  const digits = normalizeKoreanPhoneDigits(raw);
  return (digits.length === 10 || digits.length === 11) && digits.startsWith("0");
}

function formatKoreanPhoneInput(raw) {
  const digits = normalizeKoreanPhoneDigits(raw).slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  if (digits.length <= 10) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}

function getCustomerInsurerStatusMap(jobs, name, rrn) {
  const trimmedName = String(name || "").trim();
  const rrnDigits = String(rrn || "").replace(/\D/g, "");
  if (!trimmedName || rrnDigits.length < 6) {
    return { matched: false, byCode: {}, customerKey: "" };
  }
  const rrnPrefix =
    rrnDigits.length >= 7 ? `${rrnDigits.slice(0, 6)}-${rrnDigits[6]}` : `${rrnDigits.slice(0, 6)}-`;
  const byCode = {};
  for (const job of jobs || []) {
    if (String(job.customer_name || "").trim() !== trimmedName) continue;
    if (!String(job.customer_rrn_masked || "").startsWith(rrnPrefix)) continue;
    const code = job.insurer_code;
    if (!code) continue;
    if (job.status === "COMPLETED") {
      const completedAt = job.completed_at || job.created_at || "";
      const prev = byCode[code];
      if (!prev || prev.state !== "COMPLETED" || (completedAt && completedAt > (prev.completedAt || ""))) {
        byCode[code] = {
          state: "COMPLETED",
          outcome: job.outcome || "SUCCESS",
          completedAt,
          jobId: job.job_id,
        };
      }
    } else if (ACTIVE_JOB_STATUSES.has(job.status) && !byCode[code]) {
      byCode[code] = {
        state: "ACTIVE",
        status: job.status,
        jobId: job.job_id,
      };
    }
  }
  return {
    matched: true,
    byCode,
    customerKey: `${trimmedName}|${rrnDigits.slice(0, 6)}`,
  };
}

function pickFallbackUncompletedInsurer(insurers, byCode, accountByCode) {
  return (
    insurers.find(
      (ins) =>
        ins.automation_ready &&
        byCode[ins.code]?.state !== "COMPLETED" &&
        Boolean(accountByCode[ins.code])
    ) ||
    insurers.find((ins) => ins.automation_ready && byCode[ins.code]?.state !== "COMPLETED") ||
    null
  );
}

function getDefaultOccupation(code) {
  return (
    DEFAULT_OCCUPATION_BY_INSURER[code] || {
      locked: false,
      job_preset: "OFFICE_WORKER",
      insurer_job_code: "",
      insurer_job_name: "회사 사무직 종사자",
      insurer_job_search_keyword: "사무직",
      injury_grade: "",
      category_major: "",
    }
  );
}

function isFreeDocumentOnlyJob(job) {
  return ["CLAIM_HISTORY_ONLY", "COVERAGE_ONLY"].includes(
    String(job?.coverage_analysis_status || "").toUpperCase()
  );
}

const SECTION_TABS = [
  { key: "apply", label: "고객등록 신청", mobileLabel: "신청", path: "/insurer-registration/apply", icon: <PersonAddAlt1OutlinedIcon fontSize="small" /> },
  { key: "history", label: "고객등록 현황", mobileLabel: "이력", path: "/insurer-registration/history", icon: <HistoryOutlinedIcon fontSize="small" /> },
  { key: "accounts", label: "보험사 계정 등록", mobileLabel: "계정", path: "/insurer-registration/accounts", icon: <AccountBalanceOutlinedIcon fontSize="small" /> },
];

const MOBILE_APPLY_STEPS = [
  { key: "customer", shortLabel: "고객" },
  { key: "insurer", shortLabel: "보험사" },
  { key: "occupation", shortLabel: "직업" },
  { key: "submit", shortLabel: "서명" },
];

function formatDateTime(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function InsurerRegistrationPage({ section: sectionProp = "apply" }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { section: routeSection } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const prefillCustomerId = searchParams.get("customerId");
  const { user } = useAuth();
  const userId = user?.id || null;
  const cachedData = getAutomationCacheForUser(userId);
  const section =
    routeSection === "apply" || routeSection === "history" || routeSection === "accounts"
      ? routeSection
      : sectionProp;

  useEffect(() => {
    if (routeSection && !["apply", "history", "accounts"].includes(routeSection)) {
      navigate("/insurer-registration/apply", { replace: true });
    }
  }, [routeSection, navigate]);

  const isMobile = useMediaQuery((theme) => theme.breakpoints.down("md"));
  const [applyStep, setApplyStep] = useState(0);
  const [loading, setLoading] = useState(() => !(cachedData.insurers && cachedData.accounts));
  const [jobsLoading, setJobsLoading] = useState(() => !cachedData.jobs);
  const [faxReceipt, setFaxReceipt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pushState, setPushState] = useState(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [submittingOtpIds, setSubmittingOtpIds] = useState({});
  const [resendingOtpIds, setResendingOtpIds] = useState({});
  const [schemaNotice, setSchemaNotice] = useState("");
  const [toast, setToast] = useState({ open: false, severity: "info", message: "" });

  const [insurers, setInsurers] = useState(() => cachedData.insurers || []);
  const [directoryItems, setDirectoryItems] = useState(() => cachedData.directoryItems || []);
  const [accounts, setAccounts] = useState(() => cachedData.accounts || []);
  const [jobs, setJobs] = useState(() => cachedData.jobs || []);
  const [pricing, setPricing] = useState(null);
  const [pointBalance, setPointBalance] = useState({ total_points: 0, free_points: 0, paid_points: 0 });
  const [pointBalanceLoaded, setPointBalanceLoaded] = useState(false);

  // Apply form state (up to 3 insurers simultaneously, mirroring INSUAI)
  const [selectedInsurers, setSelectedInsurers] = useState(["KB_INSURE"]);
  const [jobMappingsByInsurer, setJobMappingsByInsurer] = useState({
    KB_INSURE: getDefaultOccupation("KB_INSURE"),
  });
  const [occupationDialogInsurerCode, setOccupationDialogInsurerCode] = useState(null);
  const [sharedOccupationQuery, setSharedOccupationQuery] = useState("");
  const [crmOccupationHint, setCrmOccupationHint] = useState("");
  const [customerForm, setCustomerForm] = useState({
    name: "",
    rrn: "",
    phone: "",
    postal_code: "",
    address_base: "",
    address_detail: "",
    vehicle_type: "자가용 승용차",
    guardian_name: "",
    guardian_relationship: "모",
  });
  const customerIsMinor = useMemo(() => isUnder14FromRrn(customerForm.rrn), [customerForm.rrn]);
  const [signatureDataUrl, setSignatureDataUrl] = useState("");
  const [requireFaxConsent, setRequireFaxConsent] = useState(true);
  const [downloadKbCoverageAnalysis, setDownloadKbCoverageAnalysis] = useState(true);
  const [customerPickerOpen, setCustomerPickerOpen] = useState(false);
  const [addressSearchOpen, setAddressSearchOpen] = useState(false);
  const [loadedCrmCustomer, setLoadedCrmCustomer] = useState(null);
  const [checkingCrmCustomer, setCheckingCrmCustomer] = useState(false);
  const [crmRegisterModal, setCrmRegisterModal] = useState(null);
  const [handledCrmCustomerKey, setHandledCrmCustomerKey] = useState("");
  const [prefillingCrmCustomer, setPrefillingCrmCustomer] = useState(false);
  const prefilledCustomerIdRef = useRef("");
  const applyCrmCustomerRef = useRef(null);
  const lastAutoAdjustedCustomerKeyRef = useRef("");
  const occupationSectionRef = useRef(null);
  const [occupationRequiredModal, setOccupationRequiredModal] = useState(null);
  const [consents, setConsents] = useState({
    privacy: false,
    delegation: false,
    faxConsent: false,
  });

  // History filters & retry dialog
  const [historyFilter, setHistoryFilter] = useState("ALL");
  const [historySearch, setHistorySearch] = useState("");
  const [historyInsurer, setHistoryInsurer] = useState("ALL");
  const [retryTarget, setRetryTarget] = useState(null);
  const [retryRequireFax, setRetryRequireFax] = useState(true);
  const [retryDownloadCoverage, setRetryDownloadCoverage] = useState(true);
  const [retrySignatureUrl, setRetrySignatureUrl] = useState("");
  const [showRetrySignaturePad, setShowRetrySignaturePad] = useState(false);
  const [retryExternalChecked, setRetryExternalChecked] = useState(false);
  const [retryGuardianName, setRetryGuardianName] = useState("");
  const [retryGuardianRelationship, setRetryGuardianRelationship] = useState("모");
  const retryIsMinor = useMemo(
    () => isUnder14FromRrn(retryTarget?.customer_rrn_masked),
    [retryTarget]
  );
  const [applyOtherTarget, setApplyOtherTarget] = useState(null);
  const [applyOtherSelectedCodes, setApplyOtherSelectedCodes] = useState([]);
  const [applyOtherRequireFax, setApplyOtherRequireFax] = useState(true);
  const [applyOtherDownloadCoverage, setApplyOtherDownloadCoverage] = useState(true);
  const [applyOtherSignatureUrl, setApplyOtherSignatureUrl] = useState("");
  const [showApplyOtherSignaturePad, setShowApplyOtherSignaturePad] = useState(false);
  const [applyOtherGuardianName, setApplyOtherGuardianName] = useState("");
  const [applyOtherGuardianRelationship, setApplyOtherGuardianRelationship] = useState("모");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [selectedFailedJobIds, setSelectedFailedJobIds] = useState([]);

  // Accounts tab & modal
  const [accountCategory, setAccountCategory] = useState("ALL");
  const [editingInsurer, setEditingInsurer] = useState(null);
  const [accountForm, setAccountForm] = useState({
    agent_id: "",
    password: "",
    extra_fields: {},
  });
  const [agentSignature, setAgentSignature] = useState({
    has_signature: false,
    signature_data_url: null,
    updated_at: null,
    schema_ready: true,
  });
  const [agentSigDraft, setAgentSigDraft] = useState("");
  const [editingAgentSig, setEditingAgentSig] = useState(false);
  const [agentSigBusy, setAgentSigBusy] = useState(false);

  const notify = useCallback((severity, message) => {
    setToast({ open: true, severity, message });
  }, []);

  const handleCopySamsungLifeArsGuide = useCallback(
    async (job, agentIdOverride = "") => {
      const text = buildLifeInsurerCustomerArsGuideText(
        job?.insurer_code || "SAMSUNG_LIFE",
        {
          customerName: job?.customer_name,
          agentId: agentIdOverride || job?.agent_id || "",
          serialNumber: job?.consent_serial_number || "",
        }
      );
      try {
        if (navigator?.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          throw new Error("clipboard_unavailable");
        }
        notify("success", "고객 ARS 안내 문구를 복사했습니다. 카카오톡·문자로 바로 전달해 주세요.");
      } catch {
        notify("warning", "자동 복사에 실패했습니다. ARS 안내창에서 문구를 직접 선택해 복사해 주세요.");
      }
    },
    [notify]
  );

  useEffect(() => {
    let active = true;
    const syncPush = () => {
      getBrowserPushState()
        .then((state) => {
          if (active) setPushState(state);
        })
        .catch(() => {});
    };
    syncPush();
    window.addEventListener("bojogae:push-state-changed", syncPush);
    return () => {
      active = false;
      window.removeEventListener("bojogae:push-state-changed", syncPush);
    };
  }, []);

  const handleEnableBrowserPush = async () => {
    if ((!pushState?.native && !pushState?.publicKey) || pushBusy) return;
    setPushBusy(true);
    try {
      const next = await enableBrowserPush(pushState.publicKey);
      setPushState(next);
      if (userId && typeof window !== "undefined") {
        try {
          window.localStorage.removeItem(`bojogae.pushExplicitlyDisabled.v1:${userId}`);
        } catch {
          // ignore storage errors
        }
      }
      window.dispatchEvent(new Event("bojogae:push-state-changed"));
      notify("success", "브라우저·앱 알림이 등록되었습니다. OTP 요청·등록 완료·오류 알림을 기본으로 받습니다.");
    } catch (err) {
      const code = err?.response?.data?.detail || err?.message;
      if (code === "browser_push_permission_denied") {
        notify("warning", pushState?.native ? "내 정보에서 앱 알림 권한을 확인해 주세요." : "브라우저에서 알림 권한이 차단되었습니다. 브라우저 사이트 설정에서 권한을 허용해 주세요.");
      } else {
        notify("error", "브라우저·앱 알림 등록에 실패했습니다. 잠시 후 다시 시도해 주세요.");
      }
      getBrowserPushState().then(setPushState).catch(() => {});
    } finally {
      setPushBusy(false);
    }
  };

  const loadCore = useCallback(async ({ silent = false, force = false } = {}) => {
    const cache = getAutomationCacheForUser(userId);
    const hasCoreCache = Boolean(cache.insurers && cache.accounts);
    if (!silent && !hasCoreCache) setLoading(true);
    try {
      const [catalogRes, accountsRes, agentSigRes] = await Promise.all([
        !force && cache.insurers ? Promise.resolve(cache.insurers) : insurerAutomationApi.listInsurers(),
        insurerAutomationApi.listAccounts(),
        insurerAutomationApi.getAgentSignature().catch(() => null),
      ]);
      cache.insurers = catalogRes;
      cache.accounts = accountsRes;
      setInsurers(catalogRes);
      setAccounts(accountsRes);
      if (agentSigRes) {
        setAgentSignature(agentSigRes);
      }
      setSchemaNotice("");
    } catch (error) {
      const msg = extractAutomationError(error);
      if (error?.response?.status === 503) {
        setSchemaNotice(msg);
      } else if (!silent) {
        notify("error", msg);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [notify, userId]);

  const loadJobs = useCallback(async ({ silent = false } = {}) => {
    const cache = getAutomationCacheForUser(userId);
    if (!silent && !cache.jobs) setJobsLoading(true);
    try {
      const jobsRes = await insurerAutomationApi.listJobs({ limit: 100 });
      cache.jobs = jobsRes;
      setJobs(jobsRes);
    } catch (error) {
      const msg = extractAutomationError(error);
      if (error?.response?.status === 503) {
        setSchemaNotice(msg);
      } else if (!silent) {
        notify("error", msg);
      }
    } finally {
      setJobsLoading(false);
    }
  }, [notify, userId]);

  const loadDirectory = useCallback(async () => {
    const cache = getAutomationCacheForUser(userId);
    if (cache.directoryItems && cache.directoryItems.length > 0) return;
    try {
      const directoryRes = await getInsurers("");
      const items = directoryRes?.items || [];
      cache.directoryItems = items;
      setDirectoryItems(items);
    } catch {
      // 디렉터리 로고/CI 색상은 로컬 맵 폴백이 있으므로 비차단 처리
    }
  }, [userId]);

  const loadPointWallet = useCallback(async () => {
    try {
      const [balRes, priceRes] = await Promise.allSettled([
        getPointBalance(),
        insurerAutomationApi.getPricing(),
      ]);
      if (balRes.status === "fulfilled" && balRes.value) {
        setPointBalance(balRes.value);
        setPointBalanceLoaded(true);
      }
      if (priceRes.status === "fulfilled" && priceRes.value) {
        setPricing(priceRes.value);
      }
    } catch {
      // 잔액/단가 로드 실패 시 백엔드 검증으로 폴백
    }
  }, []);

  const loadAll = useCallback(async ({ silent = false, forceCatalog = false } = {}) => {
    loadDirectory();
    await Promise.all([
      loadCore({ silent, force: forceCatalog }),
      loadJobs({ silent }),
      loadPointWallet(),
    ]);
  }, [loadCore, loadJobs, loadDirectory, loadPointWallet]);

  useEffect(() => {
    const cache = getAutomationCacheForUser(userId);
    const hasCore = Boolean(cache.insurers && cache.accounts);
    const hasJobs = Boolean(cache.jobs);
    loadDirectory();
    loadCore({ silent: hasCore });
    loadJobs({ silent: hasJobs });
    loadPointWallet();
  }, [userId, loadDirectory, loadCore, loadJobs, loadPointWallet]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    }
  }, [section]);

  const hasActiveJobs = useMemo(
    () => jobs.some((job) => ACTIVE_JOB_STATUSES.has(job.status)),
    [jobs]
  );

  useEffect(() => {
    if (!hasActiveJobs && section !== "history") return undefined;
    const intervalMs = hasActiveJobs ? 3000 : 12000;
    const timer = setInterval(() => {
      loadJobs({ silent: true });
      if (section === "accounts") {
        loadCore({ silent: true });
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }, [hasActiveJobs, section, loadJobs, loadCore]);

  useEffect(() => {
    const onChanged = () => {
      loadJobs({ silent: true });
      loadPointWallet();
      if (section === "accounts") {
        loadCore({ silent: true });
      }
    };
    window.addEventListener(INSURER_JOBS_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(INSURER_JOBS_CHANGED_EVENT, onChanged);
  }, [loadJobs, loadCore, loadPointWallet, section]);

  const directoryByCode = useMemo(() => {
    const byId = {};
    for (const item of directoryItems) {
      if (item?.id) byId[item.id] = item;
    }
    const map = {};
    for (const [code, dirId] of Object.entries(INSURER_DIRECTORY_ID_MAP)) {
      if (byId[dirId]) map[code] = byId[dirId];
    }
    return map;
  }, [directoryItems]);

  const accountByCode = useMemo(() => {
    const map = {};
    for (const acct of accounts) {
      map[acct.insurer_code] = acct;
    }
    return map;
  }, [accounts]);

  const customerRegStatus = useMemo(
    () => getCustomerInsurerStatusMap(jobs, customerForm.name, customerForm.rrn),
    [jobs, customerForm.name, customerForm.rrn]
  );

  const completedInsurerNames = useMemo(() => {
    if (!customerRegStatus.matched) return [];
    return insurers
      .filter((ins) => customerRegStatus.byCode[ins.code]?.state === "COMPLETED")
      .map((ins) => ins.name);
  }, [customerRegStatus, insurers]);

  const selectedInsurerLabel = useMemo(() => {
    if (selectedInsurers.length === 0) return "선택 보험사";
    return selectedInsurers
      .map((code) => insurers.find((ins) => ins.code === code)?.name || code)
      .join(", ");
  }, [selectedInsurers, insurers]);

  const unconfirmedOccupationInsurers = useMemo(
    () =>
      selectedInsurers
        .map((code) => {
          if (OCCUPATION_OPTIONAL_INSURERS.has(code)) return null;
          const mapping = jobMappingsByInsurer[code] || getDefaultOccupation(code);
          const hasCode = Boolean(String(mapping?.insurer_job_code || "").trim());
          const isConfirmed = Boolean(mapping?.locked && hasCode);
          if (isConfirmed) return null;
          const name = insurers.find((ins) => ins.code === code)?.name || code;
          return {
            code,
            name,
            reason: hasCode ? "선택 고정 필요" : "직업 코드 미선택",
            currentJobName: String(mapping?.insurer_job_name || "").trim(),
          };
        })
        .filter(Boolean),
    [selectedInsurers, jobMappingsByInsurer, insurers]
  );

  const unitKkomakCost = useMemo(() => getInsurerRegistrationUnitCost(pricing), [pricing]);
  const betaFreeDays = Number(pricing?.beta_free_days) || 7;
  const isBetaFree = Boolean(pricing?.is_beta_free && unitKkomakCost === 0);
  const betaUntilMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(pricing?.beta_free_until || ""));
  const betaFreeUntilShort = betaUntilMatch
    ? `${Number(betaUntilMatch[2])}월 ${Number(betaUntilMatch[3])}일`
    : "베타 종료일";
  const betaFreeUntilFull = betaUntilMatch
    ? `${betaUntilMatch[1]}년 ${Number(betaUntilMatch[2])}월 ${Number(betaUntilMatch[3])}일`
    : "베타 기간 종료일";
  const totalRegistrationCost = selectedInsurers.length * unitKkomakCost;
  const currentTotalPoints = Number(pointBalance?.total_points || 0);
  const retryIsFreeDocOnly = isFreeDocumentOnlyJob(retryTarget);
  const insufficientPoints =
    pointBalanceLoaded && totalRegistrationCost > 0 && currentTotalPoints < totalRegistrationCost;
  const insufficientRetryPoints =
    !retryIsFreeDocOnly &&
    pointBalanceLoaded &&
    unitKkomakCost > 0 &&
    currentTotalPoints < unitKkomakCost;
  const retryNeedsExternalCheck =
    !retryIsFreeDocOnly && needsExternalVerificationBeforeRetry(retryTarget);

  const applyOtherStatusMap = useMemo(
    () =>
      getCustomerInsurerStatusMap(
        jobs,
        applyOtherTarget?.customer_name,
        applyOtherTarget?.customer_rrn_masked
      ),
    [jobs, applyOtherTarget]
  );
  const applyOtherCandidateInsurers = useMemo(
    () =>
      insurers.filter(
        (ins) => ins.automation_ready && ins.code !== applyOtherTarget?.insurer_code
      ),
    [insurers, applyOtherTarget]
  );
  const applyOtherSelectableCodes = useMemo(
    () =>
      applyOtherCandidateInsurers
        .filter((ins) => {
          const state = applyOtherStatusMap.byCode[ins.code]?.state;
          return Boolean(accountByCode[ins.code]) && state !== "COMPLETED" && state !== "ACTIVE";
        })
        .map((ins) => ins.code),
    [applyOtherCandidateInsurers, applyOtherStatusMap, accountByCode]
  );
  const applyOtherHasReusableSig = useMemo(() => {
    if (!applyOtherTarget) return false;
    if (applyOtherTarget.has_saved_signature) return true;
    const targetName = String(applyOtherTarget.customer_name || "").trim();
    const targetRrn = String(applyOtherTarget.customer_rrn_masked || "");
    if (!targetName || !targetRrn) return false;
    return jobs.some(
      (j) =>
        j.has_saved_signature &&
        String(j.customer_name || "").trim() === targetName &&
        String(j.customer_rrn_masked || "") === targetRrn
    );
  }, [applyOtherTarget, jobs]);
  const applyOtherIsMinor = useMemo(
    () => isUnder14FromRrn(applyOtherTarget?.customer_rrn_masked),
    [applyOtherTarget]
  );
  const applyOtherTotalCost = isBetaFree ? 0 : applyOtherSelectedCodes.length * unitKkomakCost;
  const insufficientApplyOtherPoints =
    !isBetaFree &&
    pointBalanceLoaded &&
    applyOtherTotalCost > 0 &&
    currentTotalPoints < applyOtherTotalCost;
  const applyOtherMissingSamsungLifeAgentSig =
    applyOtherRequireFax &&
    applyOtherSelectedCodes.includes("SAMSUNG_LIFE") &&
    agentSignature.schema_ready &&
    !agentSignature.has_signature;

  useEffect(() => {
    if (!customerRegStatus.matched || insurers.length === 0 || jobsLoading) return;
    if (lastAutoAdjustedCustomerKeyRef.current === customerRegStatus.customerKey) return;
    lastAutoAdjustedCustomerKeyRef.current = customerRegStatus.customerKey;

    const hasCompletedSelected = selectedInsurers.some(
      (code) => customerRegStatus.byCode[code]?.state === "COMPLETED"
    );
    if (!hasCompletedSelected) return;

    const remaining = selectedInsurers.filter(
      (code) => customerRegStatus.byCode[code]?.state !== "COMPLETED"
    );
    if (remaining.length > 0) {
      setSelectedInsurers(remaining);
      return;
    }
    const fallback = pickFallbackUncompletedInsurer(
      insurers,
      customerRegStatus.byCode,
      accountByCode
    );
    if (fallback) {
      setSelectedInsurers([fallback.code]);
      setJobMappingsByInsurer((prev) =>
        prev[fallback.code]
          ? prev
          : {
              ...prev,
              [fallback.code]: getDefaultOccupation(fallback.code),
            }
      );
    }
  }, [customerRegStatus, insurers, jobsLoading, selectedInsurers, accountByCode]);

  const handleSubmitOtp = async (jobId, challengeId, code) => {
    setSubmittingOtpIds((prev) => ({ ...prev, [jobId]: true }));
    try {
      await insurerAutomationApi.submitOtp(jobId, { challenge_id: challengeId, code });
      notifyInsurerJobsChanged();
      notify("success", "SMS 인증번호를 전달했습니다. 진행이 재개됩니다.");
      await loadAll({ silent: true });
    } catch (error) {
      notify("error", extractAutomationError(error));
    } finally {
      setSubmittingOtpIds((prev) => {
        const next = { ...prev };
        delete next[jobId];
        return next;
      });
    }
  };

  const handleResendOtp = async (jobId, challengeId) => {
    setResendingOtpIds((prev) => ({ ...prev, [jobId]: true }));
    try {
      await insurerAutomationApi.resendOtp(jobId, { challenge_id: challengeId });
      notifyInsurerJobsChanged();
      notify("info", "인증번호 재발송을 요청했습니다. 잠시 후 새로 도착한 번호를 입력해 주세요.");
      await loadAll({ silent: true });
    } catch (error) {
      notify("error", extractAutomationError(error));
    } finally {
      setResendingOtpIds((prev) => {
        const next = { ...prev };
        delete next[jobId];
        return next;
      });
    }
  };

  const toggleSelectedInsurer = (code) => {
    setSelectedInsurers((prev) => {
      if (prev.includes(code)) {
        return prev.filter((item) => item !== code);
      }
      if (prev.length >= 3) {
        notify("warning", "한 번에 최대 3개 보험사까지만 동시 선택할 수 있습니다.");
        return prev;
      }
      return [...prev, code];
    });
    setJobMappingsByInsurer((prev) =>
      prev[code]
        ? prev
        : {
            ...prev,
            [code]: getDefaultOccupation(code),
          }
    );
  };

  const updateJobMapping = (code, patch) => {
    setJobMappingsByInsurer((prev) => ({
      ...prev,
      [code]: {
        ...getDefaultOccupation(code),
        ...(prev[code] || {}),
        ...patch,
      },
    }));
  };

  const applyCrmCustomer = async (detail, { fromPicker = false } = {}) => {
    if (!detail) return;
    const {
      job_preset,
      insurer_job_name,
      insurer_job_code,
      ...baseFields
    } = mapCrmCustomerToAutomationForm(detail);
    const occHint = String(detail?.occupation || "").trim();
    setCrmOccupationHint(occHint);
    setSharedOccupationQuery(occHint);
    setCustomerForm((prev) => ({
      ...prev,
      postal_code: "",
      ...baseFields,
      rrn: formatResidentNumberInput(baseFields.rrn),
      phone: isValidKoreanPhone(baseFields.phone)
        ? formatKoreanPhoneInput(baseFields.phone)
        : String(baseFields.phone || "").trim(),
    }));
    setApplyStep(0);
    const crmRegStatus = getCustomerInsurerStatusMap(jobs, baseFields.name, baseFields.rrn);
    let targetSelected = selectedInsurers;
    if (crmRegStatus.matched && insurers.length > 0 && !jobsLoading) {
      lastAutoAdjustedCustomerKeyRef.current = crmRegStatus.customerKey;
      const remaining = selectedInsurers.filter(
        (code) => crmRegStatus.byCode[code]?.state !== "COMPLETED"
      );
      if (remaining.length > 0) {
        targetSelected = remaining;
      } else {
        const fallback = pickFallbackUncompletedInsurer(
          insurers,
          crmRegStatus.byCode,
          accountByCode
        );
        if (fallback) {
          targetSelected = [fallback.code];
        }
      }
      if (
        targetSelected.length !== selectedInsurers.length ||
        targetSelected.some((code, idx) => code !== selectedInsurers[idx])
      ) {
        setSelectedInsurers(targetSelected);
      }
    } else {
      lastAutoAdjustedCustomerKeyRef.current = "";
    }
    setJobMappingsByInsurer((prev) => {
      const next = { ...prev };
      for (const code of targetSelected) {
        next[code] = {
          ...getDefaultOccupation(code),
          locked: false,
          job_preset: job_preset === "CUSTOM" ? null : job_preset,
          insurer_job_name:
            insurer_job_name ||
            (job_preset === "HOMEMAKER"
              ? "전업주부"
              : job_preset === "PRESCHOOL_CHILD"
                ? "미취학 아동"
                : "회사 사무직 종사자"),
          insurer_job_code: insurer_job_code || getPresetJobCodeFallback(code, job_preset),
          insurer_job_search_keyword:
            occHint ||
            (job_preset === "HOMEMAKER"
              ? "주부"
              : job_preset === "PRESCHOOL_CHILD"
                ? "미취학"
                : "사무직"),
          injury_grade: "",
          category_major: "",
        };
      }
      return next;
    });
    setLoadedCrmCustomer(detail);
    setHandledCrmCustomerKey("");
    setCrmRegisterModal(null);
    setCustomerPickerOpen(false);
    if (fromPicker) {
      prefilledCustomerIdRef.current = String(detail?.id || "");
      if (searchParams.has("customerId")) {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete("customerId");
        setSearchParams(nextParams, { replace: true });
      }
    }
    notify(
      "success",
      `${detail.name} 고객 정보를 불러왔습니다. 주민등록번호 뒷자리와 보험사별 직업을 확인해 주세요.`
    );
    if (occHint) {
      await Promise.all(
        targetSelected
          .filter((code) => !OCCUPATION_OPTIONAL_INSURERS.has(code))
          .map(async (code) => {
            try {
              const res = await insurerAutomationApi.searchOccupations(code, {
                q: occHint,
                limit: 5,
              });
              const first = res?.items?.[0];
              if (first) {
                updateJobMapping(code, {
                  locked: false,
                  job_preset: first.preset_key || null,
                  insurer_job_code: first.job_code || "",
                  insurer_job_name: first.job_name || "",
                  insurer_job_search_keyword: first.search_keyword || first.job_name || "",
                  injury_grade: first.injury_grade || "",
                  category_major: first.category_major || "",
                });
              }
            } catch {
              // CRM 직업 자동 매칭 실패 시 기본/힌트 값 유지
            }
          })
      );
    }
  };
  applyCrmCustomerRef.current = applyCrmCustomer;

  useEffect(() => {
    if (section !== "apply" || !prefillCustomerId) return undefined;
    if (!/^[1-9]\d*$/.test(prefillCustomerId)) return undefined;
    if (prefilledCustomerIdRef.current === prefillCustomerId) return undefined;

    const controller = new AbortController();
    const stateCustomer =
      location.state?.crmCustomer &&
      String(location.state.crmCustomer.id) === prefillCustomerId
        ? location.state.crmCustomer
        : null;

    setPrefillingCrmCustomer(true);
    crmGet(`/customers/${prefillCustomerId}`, {}, { signal: controller.signal })
      .then((detail) => {
        if (controller.signal.aborted) return;
        prefilledCustomerIdRef.current = prefillCustomerId;
        applyCrmCustomerRef.current?.(detail);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (stateCustomer) {
          prefilledCustomerIdRef.current = prefillCustomerId;
          applyCrmCustomerRef.current?.(stateCustomer);
        } else {
          notify("error", crmError(err));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setPrefillingCrmCustomer(false);
        }
      });

    return () => controller.abort();
  }, [section, prefillCustomerId, location.state, notify]);

  const validateApplyStep = (stepIdx) => {
    if (stepIdx === 0) {
      if (!customerForm.name.trim()) {
        notify("warning", "고객 성명을 입력해 주세요.");
        return false;
      }
      const rrnDigits = customerForm.rrn.replace(/[-\s]/g, "");
      if (rrnDigits.length !== 13 || !/^\d{13}$/.test(rrnDigits)) {
        notify("warning", "주민등록번호 13자리를 정확히 입력해 주세요.");
        return false;
      }
      if (!customerForm.phone.trim()) {
        notify("warning", "휴대폰 번호를 입력해 주세요.");
        return false;
      }
      if (!isValidKoreanPhone(customerForm.phone)) {
        notify("warning", "휴대폰 번호는 숫자 10자리 또는 11자리(예: 010-1234-5678)로 정확히 입력해 주세요.");
        return false;
      }
    }
    if (stepIdx === 1) {
      if (selectedInsurers.length === 0) {
        notify("warning", "최소 1개 이상의 보험사를 선택해 주세요.");
        return false;
      }
      const missingAccounts = selectedInsurers.filter((code) => !accountByCode[code]);
      if (missingAccounts.length > 0) {
        notify("warning", "계정이 미등록된 보험사가 포함되어 있습니다. 먼저 계정을 등록해 주세요.");
        return false;
      }
    }
    if (stepIdx === 2) {
      if (unconfirmedOccupationInsurers.length > 0) {
        setOccupationRequiredModal({ missing: unconfirmedOccupationInsurers });
        return false;
      }
    }
    return true;
  };

  const goToApplyStep = (targetStep) => {
    if (targetStep === applyStep) return;
    if (targetStep > applyStep) {
      for (let i = applyStep; i < targetStep; i += 1) {
        if (!validateApplyStep(i)) return;
      }
    }
    setApplyStep(targetStep);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
    }
  };

  const handleNextApplyStep = () => goToApplyStep(Math.min(3, applyStep + 1));
  const handlePrevApplyStep = () => goToApplyStep(Math.max(0, applyStep - 1));

  const resolveSelectedOccupationName = () => {
    for (const code of selectedInsurers) {
      const jobName = String(jobMappingsByInsurer[code]?.insurer_job_name || "").trim();
      if (jobName) return jobName;
    }
    return String(crmOccupationHint || sharedOccupationQuery || "").trim();
  };

  const executeCreateJobs = async (crmCustomerId, registeredCustomerName = "") => {
    const rrnDigits = customerForm.rrn.replace(/[-\s]/g, "");
    setBusy(true);
    const succeeded = [];
    const failed = [];
    try {
      for (const code of selectedInsurers) {
        const mapping = jobMappingsByInsurer[code] || getDefaultOccupation(code);
        const insName = insurers.find((i) => i.code === code)?.name || code;
        try {
          await insurerAutomationApi.createJob({
            insurer_code: code,
            customer: {
              name: customerForm.name.trim(),
              rrn: rrnDigits,
              phone: normalizeKoreanPhoneDigits(customerForm.phone),
              postal_code: (customerForm.postal_code || "").trim(),
              address_base: customerForm.address_base.trim(),
              address_detail: customerForm.address_detail.trim(),
              vehicle_type: customerForm.vehicle_type,
              job_preset: mapping.job_preset || null,
              insurer_job_code: String(mapping.insurer_job_code || "").trim() || null,
              insurer_job_name: String(mapping.insurer_job_name || "").trim() || null,
              insurer_job_search_keyword:
                String(mapping.insurer_job_search_keyword || "").trim() || null,
              guardian_name: customerIsMinor ? (customerForm.guardian_name || "").trim() : "",
              guardian_relationship: customerIsMinor
                ? (customerForm.guardian_relationship || "친권자").trim()
                : "",
            },
            signature_data_url: signatureDataUrl || null,
            require_fax_consent: requireFaxConsent,
            download_coverage_analysis:
              code === "KB_INSURE" ? downloadKbCoverageAnalysis : false,
            crm_customer_id: crmCustomerId || null,
          });
          succeeded.push(insName);
        } catch (err) {
          failed.push(`${insName}: ${extractAutomationError(err)}`);
        }
      }

      if (succeeded.length > 0) {
        notifyInsurerJobsChanged();
        if (failed.length > 0) {
          const prefix = registeredCustomerName
            ? `'${registeredCustomerName}' 고객을 보조개 내 고객으로 등록했습니다. `
            : "";
          notify(
            "warning",
            `${prefix}${succeeded.length}건 신청 완료, ${failed.length}건 실패 (${failed.join(" / ")})`
          );
        } else {
          const prefix = registeredCustomerName
            ? `'${registeredCustomerName}' 고객을 보조개 내 고객으로 등록하고 `
            : "";
          notify(
            "success",
            `${prefix}${succeeded.length}개 보험사 고객등록 자동화가 신청되었습니다. 인증번호 발송 및 팩스 반영이 확인되면 어느 화면에서든 팝업으로 알려드리니 다른 업무를 보셔도 됩니다.`
          );
        }
        setApplyStep(0);
        navigate("/insurer-registration/history");
        if (typeof window !== "undefined") {
          window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
        }
        await loadAll({ silent: true });
      } else if (failed.length > 0) {
        notify("error", failed.join(" / "));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateJob = async (e) => {
    e.preventDefault();
    if (busy || checkingCrmCustomer) return;
    if (isMobile && applyStep === 2) {
      return;
    }
    if (isMobile && applyStep < 3) {
      handleNextApplyStep();
      return;
    }
    if (selectedInsurers.length === 0) {
      notify("warning", "STEP 2에서 최소 1개 이상의 보험사를 선택해 주세요.");
      return;
    }
    if (unconfirmedOccupationInsurers.length > 0) {
      setOccupationRequiredModal({ missing: unconfirmedOccupationInsurers });
      return;
    }
    if (insufficientPoints) {
      notify(
        "warning",
        `보유 꼬막(${currentTotalPoints.toLocaleString()}개)이 부족합니다. 필요 꼬막: ${totalRegistrationCost.toLocaleString()}개`
      );
      return;
    }
    if (!consents.privacy || !consents.delegation || (requireFaxConsent && !consents.faxConsent)) {
      notify("warning", "필수 동의 항목을 모두 체크해 주세요.");
      return;
    }
    const rrnDigits = customerForm.rrn.replace(/[-\s]/g, "");
    if (rrnDigits.length !== 13 || !/^\d{13}$/.test(rrnDigits)) {
      notify("warning", "주민등록번호 13자리를 정확히 입력해 주세요.");
      return;
    }
    if (!isValidKoreanPhone(customerForm.phone)) {
      notify("warning", "휴대폰 번호는 숫자 10자리 또는 11자리(예: 010-1234-5678)로 정확히 입력해 주세요.");
      return;
    }
    if (requireFaxConsent && customerIsMinor && !String(customerForm.guardian_name || "").trim()) {
      notify("warning", "만 14세 미만 미성년자는 법정대리인(친권자) 성함을 입력해 주세요.");
      return;
    }
    if (requireFaxConsent && !signatureDataUrl) {
      notify(
        "warning",
        customerIsMinor
          ? "서명 패드에 법정대리인(친권자) 자필 서명을 입력해 주세요."
          : "서명 패드에 고객 자필 서명을 입력해 주세요."
      );
      return;
    }
    const missingAccounts = selectedInsurers.filter((code) => !accountByCode[code]);
    if (missingAccounts.length > 0) {
      notify("warning", "계정이 미등록된 보험사가 포함되어 있습니다. 먼저 계정을 등록해 주세요.");
      navigate("/insurer-registration/accounts");
      return;
    }
    if (
      selectedInsurers.includes("SAMSUNG_LIFE") &&
      requireFaxConsent &&
      agentSignature.schema_ready !== false &&
      !agentSignature.has_signature
    ) {
      notify(
        "warning",
        "삼성생명 동의서 발송을 위해 [보험사 계정 등록] 탭에서 설계사 자필 서명을 먼저 등록해 주세요."
      );
      navigate("/insurer-registration/accounts");
      return;
    }

    for (const code of selectedInsurers) {
      if (OCCUPATION_OPTIONAL_INSURERS.has(code)) continue;
      const mapping = jobMappingsByInsurer[code] || getDefaultOccupation(code);
      if (!mapping?.locked || !String(mapping?.insurer_job_code || "").trim()) {
        setOccupationRequiredModal({ missing: unconfirmedOccupationInsurers });
        return;
      }
    }

    const matchedLoadedId = isLoadedInsurerCrmCustomerMatch(customerForm, loadedCrmCustomer)
      ? loadedCrmCustomer.id
      : null;

    if (
      shouldCheckInsurerCrmCustomer({
        customerForm,
        loadedCrmCustomer,
        handledCustomerKey: handledCrmCustomerKey,
      })
    ) {
      setCheckingCrmCustomer(true);
      let lookup;
      try {
        lookup = await checkRegisteredCrmCustomer({
          name: customerForm.name,
          phone: customerForm.phone,
          rrn: customerForm.rrn,
        });
      } finally {
        setCheckingCrmCustomer(false);
      }
      if (lookup.status === "registered") {
        setHandledCrmCustomerKey(
          claimCustomerKey(customerForm.name, customerForm.phone)
        );
        await executeCreateJobs(lookup.customer?.id || null);
        return;
      }
      if (lookup.status === "not_found") {
        setCrmRegisterModal("confirm");
        return;
      }
      await executeCreateJobs(null);
      return;
    }

    await executeCreateJobs(matchedLoadedId);
  };

  async function handleSaveAgentSignature() {
    if (!agentSigDraft) {
      notify("warning", "설계사 자필 서명을 입력하거나 이미지를 업로드해 주세요.");
      return;
    }
    setAgentSigBusy(true);
    try {
      const saved = await insurerAutomationApi.saveAgentSignature(agentSigDraft);
      setAgentSignature(saved);
      setAgentSigDraft("");
      setEditingAgentSig(false);
      notify("success", "설계사 자필 서명을 암호화하여 저장했습니다.");
    } catch (error) {
      notify("error", extractAutomationError(error));
    } finally {
      setAgentSigBusy(false);
    }
  }

  async function handleDeleteAgentSignature() {
    setAgentSigBusy(true);
    try {
      await insurerAutomationApi.deleteAgentSignature();
      setAgentSignature({
        has_signature: false,
        signature_data_url: null,
        updated_at: null,
        schema_ready: true,
      });
      setAgentSigDraft("");
      setEditingAgentSig(false);
      notify("info", "등록된 설계사 자필 서명을 삭제했습니다.");
    } catch (error) {
      notify("error", extractAutomationError(error));
    } finally {
      setAgentSigBusy(false);
    }
  }

  async function openFaxReceipt(job) {
    setBusy(true);
    try {
      const blob = await insurerAutomationApi.getFaxReceipt(job.job_id);
      setFaxReceipt({ blob, name: `${job.insurer_name} 동의서 팩스 회신` });
    } catch (error) {
      notify("error", extractAutomationError(error));
    } finally {
      setBusy(false);
    }
  }

  const handleCancelJob = async (jobId) => {
    setBusy(true);
    try {
      await insurerAutomationApi.cancelJob(jobId);
      notifyInsurerJobsChanged();
      notify("info", "작업을 취소했습니다.");
      await loadAll({ silent: true });
    } catch (error) {
      notify("error", extractAutomationError(error));
    } finally {
      setBusy(false);
    }
  };

  const handleRetryClaimHistory = async (job) => {
    if (!job?.job_id) return;
    setBusy(true);
    try {
      await insurerAutomationApi.retryClaimHistory(job.job_id);
      notifyInsurerJobsChanged();
      notify(
        "success",
        "KB손해보험 업계보상력 다운로드를 요청했습니다 (무료 · 꼬막 차감 없음). 완료되면 고객 문서함에 저장됩니다."
      );
      await loadAll({ silent: true });
    } catch (error) {
      notify("error", extractAutomationError(error));
    } finally {
      setBusy(false);
    }
  };

  const handleRetryCoverage = async (job) => {
    if (!job?.job_id) return;
    setBusy(true);
    try {
      await insurerAutomationApi.retryCoverage(job.job_id);
      notifyInsurerJobsChanged();
      notify(
        "success",
        "KB손해보험 보장분석 PDF 다운로드를 요청했습니다 (고객등록·팩스 없음 · 무료). 완료되면 고객 문서함에 저장됩니다."
      );
      await loadAll({ silent: true });
    } catch (error) {
      notify("error", extractAutomationError(error));
    } finally {
      setBusy(false);
    }
  };

  const openRetryDialog = (job) => {
    setRetryTarget(job);
    setRetryRequireFax(Boolean(job.require_fax_consent));
    setRetryDownloadCoverage(job.download_coverage_analysis ?? true);
    setRetrySignatureUrl("");
    setShowRetrySignaturePad(false);
    setRetryExternalChecked(false);
    setRetryGuardianName("");
    setRetryGuardianRelationship("모");
  };

  const handleConfirmRetry = async () => {
    if (!retryTarget) return;
    if (retryNeedsExternalCheck && !retryExternalChecked) {
      notify(
        "warning",
        "중복 등록·팩스 발송 방지를 위해 보험사 포털 반영 여부를 확인한 뒤 체크해 주세요."
      );
      return;
    }
    if (insufficientRetryPoints) {
      notify(
        "warning",
        `보유 꼬막(${currentTotalPoints.toLocaleString()}개)이 부족합니다. 재신청 시 ${unitKkomakCost}꼬막이 필요합니다.`
      );
      return;
    }
    if (retryRequireFax && retryIsMinor && !String(retryGuardianName || "").trim()) {
      notify("warning", "만 14세 미만 미성년자 동의서에는 법정대리인(친권자) 성함을 입력해 주세요.");
      return;
    }
    if (retryRequireFax && !retryTarget.has_saved_signature && !retrySignatureUrl) {
      notify(
        "warning",
        retryIsMinor
          ? "저장된 서명이 없어 법정대리인(친권자) 자필 서명을 입력해 주세요."
          : "저장된 서명이 없어 고객 자필 서명을 다시 입력해 주세요."
      );
      return;
    }
    setBusy(true);
    try {
      await insurerAutomationApi.retryJob(retryTarget.job_id, {
        require_fax_consent: retryRequireFax,
        download_coverage_analysis:
          retryTarget.insurer_code === "KB_INSURE" ? retryDownloadCoverage : undefined,
        signature_data_url:
          showRetrySignaturePad || !retryTarget.has_saved_signature
            ? retrySignatureUrl || null
            : null,
        confirm_external_check: retryNeedsExternalCheck ? retryExternalChecked : false,
        guardian_name: retryIsMinor ? retryGuardianName.trim() : undefined,
        guardian_relationship: retryIsMinor
          ? (retryGuardianRelationship || "친권자").trim()
          : undefined,
      });
      setRetryTarget(null);
      notifyInsurerJobsChanged();
      notify("success", "재신청 작업이 대기열에 등록되었습니다.");
      await loadAll({ silent: true });
    } catch (error) {
      notify("error", extractAutomationError(error));
    } finally {
      setBusy(false);
    }
  };

  const openApplyOtherDialog = (job) => {
    setApplyOtherTarget(job);
    setApplyOtherSelectedCodes([]);
    setApplyOtherRequireFax(true);
    setApplyOtherDownloadCoverage(true);
    setApplyOtherSignatureUrl("");
    setShowApplyOtherSignaturePad(false);
    setApplyOtherGuardianName("");
    setApplyOtherGuardianRelationship("모");
  };

  const toggleApplyOtherCode = (code) => {
    setApplyOtherSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]
    );
  };

  const handleConfirmApplyOther = async () => {
    if (!applyOtherTarget) return;
    if (applyOtherSelectedCodes.length === 0) {
      notify("warning", "신청할 다른 보험사를 1곳 이상 선택해 주세요.");
      return;
    }
    if (applyOtherMissingSamsungLifeAgentSig) {
      notify(
        "warning",
        "삼성생명 동의서 팩스 발송에는 [보험사 계정 등록] 탭에서 설계사 자필 서명을 먼저 등록해 주세요."
      );
      return;
    }
    if (insufficientApplyOtherPoints) {
      notify(
        "warning",
        `보유 꼬막(${currentTotalPoints.toLocaleString()}개)이 부족합니다. 총 ${applyOtherTotalCost.toLocaleString()}꼬막이 필요합니다.`
      );
      return;
    }
    if (applyOtherRequireFax && applyOtherIsMinor && !String(applyOtherGuardianName || "").trim()) {
      notify("warning", "만 14세 미만 미성년자 동의서에는 법정대리인(친권자) 성함을 입력해 주세요.");
      return;
    }
    if (applyOtherRequireFax && !applyOtherHasReusableSig && !applyOtherSignatureUrl) {
      notify(
        "warning",
        applyOtherIsMinor
          ? "저장된 서명이 없어 법정대리인(친권자) 자필 서명을 입력해 주세요."
          : "저장된 서명이 없어 고객 자필 서명을 입력해 주세요."
      );
      return;
    }
    setBusy(true);
    try {
      const res = await insurerAutomationApi.applyOtherInsurers(applyOtherTarget.job_id, {
        insurer_codes: applyOtherSelectedCodes,
        require_fax_consent: applyOtherRequireFax,
        download_coverage_analysis: applyOtherSelectedCodes.includes("KB_INSURE")
          ? applyOtherDownloadCoverage
          : false,
        signature_data_url:
          showApplyOtherSignaturePad || !applyOtherHasReusableSig
            ? applyOtherSignatureUrl || null
            : null,
        guardian_name: applyOtherIsMinor ? applyOtherGuardianName.trim() : undefined,
        guardian_relationship: applyOtherIsMinor
          ? (applyOtherGuardianRelationship || "친권자").trim()
          : undefined,
      });
      const createdCount = Number(res?.created_count || applyOtherSelectedCodes.length);
      setApplyOtherTarget(null);
      notifyInsurerJobsChanged();
      notify("success", `${createdCount}개 보험사 고객등록이 대기열에 등록되었습니다.`);
      await loadAll({ silent: true });
    } catch (error) {
      notify("error", extractAutomationError(error));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeleteFailed = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      let deletedCount = 0;
      let removedIds = null;
      if (deleteTarget.mode === "single") {
        await insurerAutomationApi.deleteFailedJob(deleteTarget.job.job_id);
        removedIds = new Set([deleteTarget.job.job_id]);
        deletedCount = 1;
      } else if (deleteTarget.mode === "selected") {
        const res = await insurerAutomationApi.deleteSelectedFailedJobs({
          job_ids: deleteTarget.jobIds,
        });
        deletedCount = Number(res?.deleted_count || 0);
        if (Array.isArray(res?.deleted_job_ids)) {
          removedIds = new Set(res.deleted_job_ids);
        } else {
          removedIds = new Set(deleteTarget.jobIds);
        }
      } else {
        const params = deleteTarget.insurerCode ? { insurer_code: deleteTarget.insurerCode } : {};
        const res = await insurerAutomationApi.deleteFailedJobs(params);
        deletedCount = Number(res?.deleted_count || 0);
        if (Array.isArray(res?.deleted_job_ids)) {
          removedIds = new Set(res.deleted_job_ids);
        }
      }
      setJobs((prev) => {
        const next = prev.filter((job) => {
          if (job.status !== "FAILED") return true;
          if (removedIds) return !removedIds.has(job.job_id);
          if (deleteTarget.insurerCode && job.insurer_code !== deleteTarget.insurerCode) return true;
          return false;
        });
        getAutomationCacheForUser(userId).jobs = next;
        return next;
      });
      setSelectedFailedJobIds((prev) => {
        if (prev.length === 0) return prev;
        if (removedIds) return prev.filter((id) => !removedIds.has(id));
        return [];
      });
      setDeleteTarget(null);
      notifyInsurerJobsChanged();
      notify(
        "success",
        deletedCount > 0
          ? `실패한 고객등록 이력 ${deletedCount}건을 삭제했습니다.`
          : "삭제할 실패 이력이 없습니다."
      );
      await loadJobs({ silent: true });
    } catch (error) {
      notify("error", extractAutomationError(error));
    } finally {
      setBusy(false);
    }
  };

  const openAccountDialog = (insurer) => {
    const existing = accountByCode[insurer.code];
    setEditingInsurer(insurer);
    setAccountForm({
      agent_id: existing?.agent_id || "",
      password: "",
      extra_fields: {},
    });
  };

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    if (!editingInsurer) return;
    setBusy(true);
    try {
      await insurerAutomationApi.saveAccount(editingInsurer.code, {
        insurer_code: editingInsurer.code,
        agent_id: accountForm.agent_id.trim(),
        password: accountForm.password,
        extra_fields: accountForm.extra_fields,
      });
      notify("success", `${editingInsurer.name} 계정이 암호화되어 저장되었습니다.`);
      setEditingInsurer(null);
      await loadAll({ silent: true });
    } catch (error) {
      notify("error", extractAutomationError(error));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async (insurer) => {
    setBusy(true);
    try {
      await insurerAutomationApi.deleteAccount(insurer.code);
      notify("info", `${insurer.name} 계정을 삭제했습니다.`);
      await loadAll({ silent: true });
    } catch (error) {
      notify("error", extractAutomationError(error));
    } finally {
      setBusy(false);
    }
  };

  const historyCounts = useMemo(() => {
    const summary = { ALL: jobs.length, ACTIVE: 0, WAITING_OTP: 0, COMPLETED: 0, FAILED: 0 };
    for (const j of jobs) {
      if (ACTIVE_JOB_STATUSES.has(j.status)) summary.ACTIVE += 1;
      if (j.status === "WAITING_OTP") summary.WAITING_OTP += 1;
      if (j.status === "COMPLETED") summary.COMPLETED += 1;
      if (j.status === "FAILED") summary.FAILED += 1;
    }
    return summary;
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return jobs.filter((job) => {
      if (historyFilter === "ACTIVE" && !ACTIVE_JOB_STATUSES.has(job.status)) return false;
      if (historyFilter === "WAITING_OTP" && job.status !== "WAITING_OTP") return false;
      if (historyFilter === "COMPLETED" && job.status !== "COMPLETED") return false;
      if (historyFilter === "FAILED" && job.status !== "FAILED") return false;
      if (historyInsurer !== "ALL" && job.insurer_code !== historyInsurer) return false;
      if (q && !job.customer_name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [jobs, historyFilter, historyInsurer, historySearch]);

  const bulkDeletableFailedCount = useMemo(
    () =>
      jobs.filter(
        (job) =>
          job.status === "FAILED" &&
          (historyInsurer === "ALL" || job.insurer_code === historyInsurer)
      ).length,
    [jobs, historyInsurer]
  );

  useEffect(() => {
    const validFailedIds = new Set(
      jobs.filter((job) => job.status === "FAILED").map((job) => job.job_id)
    );
    setSelectedFailedJobIds((prev) => {
      if (prev.length === 0) return prev;
      const next = prev.filter((id) => validFailedIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [jobs]);

  const activeClaimHistoryParentIds = useMemo(() => {
    const ids = new Set();
    for (const j of jobs) {
      if (
        ACTIVE_JOB_STATUSES.has(j.status) &&
        String(j.coverage_analysis_status || "").toUpperCase() === "CLAIM_HISTORY_ONLY" &&
        j.retry_of_job_id
      ) {
        ids.add(j.retry_of_job_id);
      }
    }
    return ids;
  }, [jobs]);

  const activeCoverageParentIds = useMemo(() => {
    const ids = new Set();
    for (const j of jobs) {
      if (
        ACTIVE_JOB_STATUSES.has(j.status) &&
        String(j.coverage_analysis_status || "").toUpperCase() === "COVERAGE_ONLY" &&
        j.retry_of_job_id
      ) {
        ids.add(j.retry_of_job_id);
      }
    }
    return ids;
  }, [jobs]);

  const visibleFailedJobIds = useMemo(
    () => filteredJobs.filter((job) => job.status === "FAILED").map((job) => job.job_id),
    [filteredJobs]
  );

  const selectedFailedIdSet = useMemo(
    () => new Set(selectedFailedJobIds),
    [selectedFailedJobIds]
  );

  const selectedVisibleFailedCount = useMemo(
    () => visibleFailedJobIds.filter((id) => selectedFailedIdSet.has(id)).length,
    [visibleFailedJobIds, selectedFailedIdSet]
  );

  const allVisibleFailedSelected =
    visibleFailedJobIds.length > 0 && selectedVisibleFailedCount === visibleFailedJobIds.length;
  const someVisibleFailedSelected =
    selectedVisibleFailedCount > 0 && !allVisibleFailedSelected;

  const toggleSelectFailedJob = useCallback((jobId) => {
    setSelectedFailedJobIds((prev) =>
      prev.includes(jobId) ? prev.filter((id) => id !== jobId) : [...prev, jobId]
    );
  }, []);

  const toggleSelectAllVisibleFailed = useCallback(() => {
    setSelectedFailedJobIds((prev) => {
      const prevSet = new Set(prev);
      const isAllSelected =
        visibleFailedJobIds.length > 0 && visibleFailedJobIds.every((id) => prevSet.has(id));
      if (isAllSelected) {
        const visibleSet = new Set(visibleFailedJobIds);
        return prev.filter((id) => !visibleSet.has(id));
      }
      const merged = [...prev];
      for (const id of visibleFailedJobIds) {
        if (!prevSet.has(id)) {
          merged.push(id);
        }
      }
      return merged;
    });
  }, [visibleFailedJobIds]);

  const filteredInsurers = useMemo(() => {
    if (accountCategory === "ALL") return insurers;
    return insurers.filter((item) => item.category === accountCategory);
  }, [insurers, accountCategory]);

  const insurerGroups = useMemo(() => {
    const general = insurers.filter((ins) => ins.category === "GENERAL");
    const life = insurers.filter((ins) => ins.category === "LIFE");
    const other = insurers.filter((ins) => ins.category !== "GENERAL" && ins.category !== "LIFE");
    const groups = [
      { key: "GENERAL", label: "손해보험", items: general },
      { key: "LIFE", label: "생명보험", items: life },
    ];
    if (other.length > 0) {
      groups.push({ key: "OTHER", label: "기타 보험사", items: other });
    }
    return groups.filter((group) => group.items.length > 0);
  }, [insurers]);

  const activeTabIdx = Math.max(0, SECTION_TABS.findIndex((t) => t.key === section));
  const showStep1 = !isMobile || applyStep === 0;
  const showInsurerStep = !isMobile || applyStep === 1;
  const showOccupationStep = isMobile && applyStep === 2;
  const showSubmitStep = !isMobile || applyStep === 3;

  const occupationSelectorNode = (
    <Box ref={occupationSectionRef}>
      <MultiInsurerOccupationSelector
        selectedInsurers={selectedInsurers}
        insurers={insurers}
        directoryByCode={directoryByCode}
        jobMappingsByInsurer={jobMappingsByInsurer}
        optionalOccupationCodes={OCCUPATION_OPTIONAL_INSURERS}
        sharedQuery={sharedOccupationQuery}
        onSharedQueryChange={setSharedOccupationQuery}
        crmOccupationHint={crmOccupationHint}
        busy={busy}
        onLockOccupation={(code, item) =>
          updateJobMapping(code, {
            locked: true,
            job_preset: item.preset_key || null,
            insurer_job_code: item.job_code || "",
            insurer_job_name: item.job_name || "",
            insurer_job_search_keyword: item.search_keyword || item.job_name || "",
            injury_grade: item.injury_grade || "",
            category_major: item.category_major || "",
          })
        }
        onUnlockOccupation={(code) => updateJobMapping(code, { locked: false })}
        onUnlockAll={() =>
          setJobMappingsByInsurer((prev) => {
            const next = { ...prev };
            for (const code of selectedInsurers) {
              next[code] = { ...getDefaultOccupation(code), ...(prev[code] || {}), locked: false };
            }
            return next;
          })
        }
        onOpenDetailDialog={(code) => setOccupationDialogInsurerCode(code)}
      />
    </Box>
  );

  return (
    <AdminPageContainer maxWidth={1240}>
      <AdminPageHeader
        icon={SmartToyOutlinedIcon}
        badge={user?.role === "ADMIN" ? "ADMIN BETA" : "BETA"}
        title="보험사 고객등록 자동화"
        description={
          isMobile
            ? "보험사 고객등록 신청·현황·계정 관리"
            : "보험사 설계사 전산 계정 연동, 고객 정보·자필 서명 동의서 자동 팩스 발송, 실시간 SMS 인증 중계 및 이력·재신청을 한곳에서 관리합니다."
        }
        actions={
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            {pushState?.supported && pushState?.configured && (
              pushState.subscribed ? (
                <Chip
                  clickable
                  size="small"
                  color="success"
                  variant="outlined"
                  icon={<NotificationsActiveOutlinedIcon fontSize="small" />}
                  label={isMobile ? "알림 ON" : "브라우저·앱 알림 수신중"}
                  onClick={() => navigate("/profile")}
                  sx={{ fontWeight: 700 }}
                />
              ) : pushState.permission === "denied" ? (
                <Chip
                  size="small"
                  color="default"
                  variant="outlined"
                  icon={<NotificationsOffOutlinedIcon fontSize="small" />}
                  label={isMobile ? "알림 차단됨" : "브라우저·앱 알림 차단됨"}
                  title={pushState.native ? "내 정보에서 앱 알림 권한을 확인해 주세요." : "브라우저 주소창 왼쪽 사이트 설정에서 알림 권한을 허용해 주세요."}
                  sx={{ fontWeight: 600 }}
                />
              ) : (
                <Button
                  variant="contained"
                  color="success"
                  size={isMobile ? "small" : "medium"}
                  startIcon={<NotificationsActiveOutlinedIcon />}
                  onClick={handleEnableBrowserPush}
                  aria-busy={Boolean(pushBusy)} disabled={pushBusy}
                  sx={{ fontWeight: 700 }}
                >
                  {pushBusy ? "등록 중..." : isMobile ? "알림 등록" : "브라우저·앱 알림 등록"}
                </Button>
              )
            )}
            <Button
              variant="outlined"
              size={isMobile ? "small" : "medium"}
              startIcon={<RefreshOutlinedIcon />}
              onClick={() => loadAll({ forceCatalog: true })}
              data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={loading || busy}
            >
              새로고침
            </Button>
          </Stack>
        }
      />

      {schemaNotice && (
        <Alert severity="warning" sx={{ mb: 2.5 }}>
          {schemaNotice}
        </Alert>
      )}

      {isBetaFree && (
        <Alert
          severity="success"
          variant="outlined"
          sx={{
            mb: 2.5,
            borderRadius: "16px",
            bgcolor: "#F0FDF4",
            borderColor: "success.main",
          }}
        >
          <Typography variant="body2" fontWeight={800}>
            베타테스트 기간 {betaFreeDays}일간({betaFreeUntilFull}까지) 꼬막 차감 없이 무료로 사용 가능합니다.
          </Typography>
          <Typography variant="caption" color="text.secondary" display="block">
            전체 오픈 베타 혜택으로, 기간 중 보험사 고객등록 신청 및 재신청 시 꼬막이 차감되지 않습니다.
            (베타 종료 후 12월 31일까지 건당 3꼬막, 내년 1월부터 5꼬막)
          </Typography>
        </Alert>
      )}

      <Paper variant="outlined" sx={{ mb: 2.5, borderRadius: "16px", overflow: "hidden" }}>
        <Tabs
          value={activeTabIdx}
          onChange={(_e, nextIdx) => {
            const target = SECTION_TABS[nextIdx];
            if (target) navigate(target.path);
          }}
          variant={isMobile ? "fullWidth" : "scrollable"}
          scrollButtons={isMobile ? false : "auto"}
        >
          {SECTION_TABS.map((tab) => {
            const baseLabel = isMobile ? tab.mobileLabel : tab.label;
            const label =
              tab.key === "history" && historyCounts.WAITING_OTP > 0
                ? isMobile
                  ? `${baseLabel} (${historyCounts.WAITING_OTP})`
                  : `${baseLabel} (OTP ${historyCounts.WAITING_OTP})`
                : baseLabel;
            return (
              <Tab
                key={tab.key}
                icon={tab.icon}
                iconPosition="start"
                label={label}
                sx={{
                  fontWeight: 700,
                  minHeight: { xs: 44, sm: 52 },
                  minWidth: 0,
                  px: { xs: 0.75, sm: 2 },
                  fontSize: { xs: "0.82rem", sm: "0.875rem" },
                }}
              />
            );
          })}
        </Tabs>
      </Paper>

      <ActiveOtpBanner
        jobs={jobs}
        directoryByCode={directoryByCode}
        onSubmitOtp={handleSubmitOtp}
        onResendOtp={handleResendOtp}
        busy={busy}
        submittingJobIds={submittingOtpIds}
        resendingJobIds={resendingOtpIds}
        onOpenModal={(jobId) => requestOpenInsurerOtpDialog(jobId)}
      />

      {loading ? (
        <Paper variant="outlined" sx={{ p: 6, textAlign: "center", borderRadius: "16px" }}>
          <CircularProgress size={32} />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
            자동화 데이터를 불러오는 중입니다...
          </Typography>
        </Paper>
      ) : (
        <>
          {section === "apply" && (
            <Box component="form" onSubmit={handleCreateJob}>
              <Stack spacing={isMobile ? 2 : 3}>
                {isMobile && (
                  <Paper variant="outlined" sx={{ p: 0.75, borderRadius: "16px", bgcolor: "#F8FAFC" }}>
                    <Box
                      sx={{
                        display: "grid",
                        gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                        gap: 0.5,
                      }}
                    >
                      {MOBILE_APPLY_STEPS.map((step, idx) => {
                        const active = applyStep === idx;
                        const completed = applyStep > idx;
                        return (
                          <Box
                            key={step.key}
                            component="button"
                            type="button"
                            onClick={() => goToApplyStep(idx)}
                            sx={{
                              border: "1px solid",
                              borderColor: active
                                ? "primary.main"
                                : completed
                                  ? "success.light"
                                  : "divider",
                              bgcolor: active
                                ? "primary.main"
                                : completed
                                  ? "#F0FDF4"
                                  : "#fff",
                              color: active ? "#fff" : "text.primary",
                              borderRadius: 2,
                              py: 0.85,
                              px: 0.25,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 0.4,
                              cursor: "pointer",
                              fontFamily: "inherit",
                              minWidth: 0,
                            }}
                          >
                            <Box
                              sx={{
                                width: 17,
                                height: 17,
                                borderRadius: "50%",
                                display: "grid",
                                placeItems: "center",
                                fontSize: "0.68rem",
                                fontWeight: 800,
                                flexShrink: 0,
                                bgcolor: active
                                  ? "rgba(255,255,255,0.24)"
                                  : completed
                                    ? "success.main"
                                    : "#E2E8F0",
                                color: active || completed ? "#fff" : "#475569",
                              }}
                            >
                              {completed ? "✓" : idx + 1}
                            </Box>
                            <Typography
                              variant="caption"
                              noWrap
                              sx={{
                                fontWeight: active ? 800 : 700,
                                fontSize: "0.73rem",
                                color: "inherit",
                              }}
                            >
                              {step.shortLabel}
                            </Typography>
                          </Box>
                        );
                      })}
                    </Box>
                  </Paper>
                )}

                {/* STEP 1 */}
                {showStep1 && (
                <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: { xs: 2.5, sm: 3 } }}>
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    justifyContent="space-between"
                    alignItems={{ xs: "flex-start", sm: "center" }}
                    spacing={1.5}
                    sx={{ mb: 2 }}
                  >
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                      <Chip size="small" color="primary" label="STEP 1" />
                      <Typography variant="h6" fontWeight={800}>
                        고객 기본정보 입력
                      </Typography>
                      {prefillingCrmCustomer && !loadedCrmCustomer && (
                        <Chip
                          size="small"
                          variant="outlined"
                          label="고객 정보 불러오는 중…"
                        />
                      )}
                      {loadedCrmCustomer && (
                        <Chip
                          size="small"
                          color="success"
                          variant="outlined"
                          label={`불러온 고객: ${loadedCrmCustomer.name}`}
                          onDelete={() => setLoadedCrmCustomer(null)}
                        />
                      )}
                    </Stack>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<PeopleOutlineIcon />}
                      onClick={() => setCustomerPickerOpen(true)}
                      aria-busy={Boolean(busy || prefillingCrmCustomer)} disabled={busy || prefillingCrmCustomer}
                      sx={{ width: { xs: "100%", sm: "auto" } }}
                    >
                      내 고객 불러오기
                    </Button>
                  </Stack>
                  <Alert
                    severity="info"
                    sx={{
                      mb: { xs: 2, sm: 2.5 },
                      py: { xs: 0.75, sm: 1 },
                      fontSize: { xs: "0.8rem", sm: "0.875rem" },
                    }}
                  >
                    보험사 전산 보안 정책상 <strong>설계사 본인의 주소·연락처와 동일하면 등록이 거절</strong>될 수 있습니다. 실제 고객 정보를 입력해 주세요.
                  </Alert>

                  <Grid container spacing={{ xs: 1.5, sm: 2 }}>
                    <Grid item xs={12} sm={4}>
                      <TextField
                        required
                        fullWidth
                        size={isMobile ? "small" : "medium"}
                        label="고객 성명"
                        placeholder="예: 홍길동"
                        value={customerForm.name}
                        onChange={(e) => setCustomerForm((p) => ({ ...p, name: e.target.value }))}
                      />
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <TextField
                        required
                        fullWidth
                        size={isMobile ? "small" : "medium"}
                        label="주민등록번호 (13자리)"
                        placeholder="예: 800101-1234567"
                        value={customerForm.rrn}
                        inputProps={{ inputMode: "numeric", maxLength: 14 }}
                        helperText={
                          loadedCrmCustomer && customerForm.rrn.replace(/\D/g, "").length < 13
                            ? "CRM에서 앞자리까지 불러왔습니다. 나머지 숫자를 마저 입력해 주세요."
                            : ""
                        }
                        onChange={(e) =>
                          setCustomerForm((p) => ({
                            ...p,
                            rrn: formatResidentNumberInput(e.target.value),
                          }))
                        }
                      />
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      {(() => {
                        const phoneHasValue = Boolean(String(customerForm.phone || "").trim());
                        const phoneInvalid = phoneHasValue && !isValidKoreanPhone(customerForm.phone);
                        return (
                          <TextField
                            required
                            fullWidth
                            size={isMobile ? "small" : "medium"}
                            label="휴대폰 번호"
                            placeholder="예: 010-1234-5678"
                            value={customerForm.phone}
                            error={phoneInvalid}
                            helperText={
                              phoneInvalid
                                ? "휴대폰 번호는 숫자 10~11자리(예: 010-1234-5678)여야 합니다. 신청 전 확인해 주세요."
                                : ""
                            }
                            inputProps={{ inputMode: "tel", maxLength: 16 }}
                            onChange={(e) =>
                              setCustomerForm((p) => ({
                                ...p,
                                phone: formatKoreanPhoneInput(e.target.value),
                              }))
                            }
                          />
                        );
                      })()}
                    </Grid>

                    {customerIsMinor && (
                      <>
                        <Grid item xs={12}>
                          <Alert severity="info" sx={{ py: { xs: 0.75, sm: 1 } }}>
                            <strong>만 14세 미만 미성년자</strong>입니다. 보험사 가입설계동의서에는{" "}
                            <strong>법정대리인(친권자) 성함 및 자필 서명</strong>이 기재됩니다. STEP 4 서명란에도
                            법정대리인이 직접 서명해 주세요.
                          </Alert>
                        </Grid>
                        <Grid item xs={12} sm={6}>
                          <TextField
                            required={requireFaxConsent}
                            fullWidth
                            size={isMobile ? "small" : "medium"}
                            label="법정대리인(친권자) 성함"
                            placeholder="예: 홍길동 (부모 성함)"
                            value={customerForm.guardian_name}
                            onChange={(e) =>
                              setCustomerForm((p) => ({ ...p, guardian_name: e.target.value }))
                            }
                          />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                          <TextField
                            select
                            fullWidth
                            size={isMobile ? "small" : "medium"}
                            label="고객과의 관계"
                            value={customerForm.guardian_relationship}
                            onChange={(e) =>
                              setCustomerForm((p) => ({ ...p, guardian_relationship: e.target.value }))
                            }
                          >
                            {GUARDIAN_RELATIONSHIP_OPTIONS.map((rel) => (
                              <MenuItem key={rel} value={rel}>
                                {rel}
                              </MenuItem>
                            ))}
                          </TextField>
                        </Grid>
                      </>
                    )}

                    <Grid item xs={12} sm={7}>
                      <Stack direction="row" spacing={1} alignItems="flex-start">
                        <TextField
                          fullWidth
                          size={isMobile ? "small" : "medium"}
                          label="도로명 주소"
                          placeholder={isMobile ? "주소 검색 버튼으로 조회" : "우측 [주소 검색] 버튼을 눌러 도로명 주소를 조회해 주세요"}
                          value={customerForm.address_base}
                          onChange={(e) =>
                            setCustomerForm((p) => ({ ...p, address_base: e.target.value }))
                          }
                        />
                        <Button
                          variant="outlined"
                          startIcon={<SearchOutlinedIcon />}
                          onClick={() => setAddressSearchOpen(true)}
                          aria-busy={busy} disabled={busy}
                          sx={{ height: { xs: 40, sm: 56 }, px: { xs: 1.5, sm: 2 }, whiteSpace: "nowrap", flexShrink: 0 }}
                        >
                          주소 검색
                        </Button>
                      </Stack>
                    </Grid>
                    <Grid item xs={12} sm={5}>
                      <TextField
                        fullWidth
                        size={isMobile ? "small" : "medium"}
                        label="상세 주소"
                        placeholder="예: 102동 301호"
                        value={customerForm.address_detail}
                        onChange={(e) => setCustomerForm((p) => ({ ...p, address_detail: e.target.value }))}
                      />
                    </Grid>

                    <Grid item xs={12} sm={6}>
                      <TextField
                        select
                        fullWidth
                        size={isMobile ? "small" : "medium"}
                        label="운행 차량"
                        value={customerForm.vehicle_type}
                        onChange={(e) => setCustomerForm((p) => ({ ...p, vehicle_type: e.target.value }))}
                      >
                        {VEHICLE_TYPES.map((vt) => (
                          <MenuItem key={vt} value={vt}>
                            {vt}
                          </MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                  </Grid>
                </Paper>
                )}

                {/* STEP 2 */}
                {showInsurerStep && (
                <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: { xs: 2.5, sm: 3 } }}>
                  {isMobile && customerForm.name.trim() && (
                    <Paper
                      variant="outlined"
                      sx={{
                        px: 1.25,
                        py: 0.75,
                        mb: 1.5,
                        borderRadius: 2,
                        bgcolor: "#F8FAFC",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 1,
                      }}
                    >
                      <Typography variant="caption" noWrap sx={{ fontWeight: 700, color: "text.secondary" }}>
                        고객: <strong style={{ color: "#0F172A" }}>{customerForm.name.trim()}</strong>
                        {customerForm.phone ? ` · ${customerForm.phone}` : ""}
                      </Typography>
                      <Button
                        size="small"
                        type="button"
                        onClick={() => goToApplyStep(0)}
                        sx={{ py: 0, px: 0.75, minWidth: "auto", fontSize: "0.75rem", flexShrink: 0 }}
                      >
                        정보 수정
                      </Button>
                    </Paper>
                  )}
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    justifyContent="space-between"
                    alignItems={{ xs: "flex-start", sm: "center" }}
                    spacing={1}
                    sx={{ mb: 2 }}
                  >
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                      <Chip size="small" color="primary" label="STEP 2" />
                      <Typography variant="h6" fontWeight={800}>
                        {isMobile ? "대상 보험사 선택" : "대상 보험사 선택 & 직업 매핑"}
                      </Typography>
                      <Chip
                        size="small"
                        variant="outlined"
                        color="primary"
                        label={`최대 3개사 동시 신청 · ${selectedInsurers.length}개 선택 (${totalRegistrationCost}꼬막)`}
                      />
                    </Stack>
                    <Button
                      size="small"
                      variant="text"
                      onClick={() => navigate("/insurer-registration/accounts")}
                    >
                      보험사 계정 관리로 이동 →
                    </Button>
                  </Stack>

                  <Alert
                    severity={isBetaFree ? "success" : insufficientPoints ? "warning" : "info"}
                    variant="outlined"
                    sx={{ mb: 2, borderRadius: 2 }}
                    action={
                      insufficientPoints ? (
                        <Button size="small" color="inherit" onClick={() => navigate("/my-coins")}>
                          내꼬막 확인
                        </Button>
                      ) : null
                    }
                  >
                    {isBetaFree ? (
                      <>
                        <Typography variant="body2" fontWeight={700}>
                          베타테스트 {betaFreeDays}일간 무료 ({betaFreeUntilShort}까지) · 선택 {selectedInsurers.length}개사 ={" "}
                          <strong>0꼬막 차감</strong>
                          {pointBalanceLoaded ? ` (현재 보유 ${currentTotalPoints.toLocaleString()}꼬막)` : ""}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" display="block">
                          베타테스트 기간 {betaFreeDays}일간은 꼬막 차감 없이 무료로 이용하실 수 있습니다. (종료 후
                          2026년 12월 31일까지 건당 3꼬막, 2027년 1월 1일부터 5꼬막)
                        </Typography>
                      </>
                    ) : (
                      <>
                        <Typography variant="body2" fontWeight={700}>
                          보험사 1건당 {unitKkomakCost}꼬막 차감 · 선택 {selectedInsurers.length}개사 = 총{" "}
                          <strong>{totalRegistrationCost.toLocaleString()}꼬막</strong>
                          {pointBalanceLoaded ? ` (현재 보유 ${currentTotalPoints.toLocaleString()}꼬막)` : ""}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" display="block">
                          {pricing?.is_promo !== false
                            ? "2026년 12월 31일까지 건당 3꼬막 할인 적용 (2027년 1월 1일부터 건당 5꼬막) · "
                            : "2027년 1월 1일부터 건당 5꼬막 적용 · "}
                          고객등록 실패 또는 취소 시 차감된 꼬막은 즉시 자동 환불됩니다.
                        </Typography>
                      </>
                    )}
                  </Alert>

                  {selectedInsurers.some((code) => !accountByCode[code]) && (
                    <Alert
                      severity="warning"
                      sx={{ mb: 2 }}
                      action={
                        <Button
                          color="inherit"
                          size="small"
                          onClick={() => navigate("/insurer-registration/accounts")}
                        >
                          계정 등록하기
                        </Button>
                      }
                    >
                      선택한 보험사 중 계정이 아직 등록되지 않은 곳이 있습니다. 먼저 설계사 포털 계정을 등록해 주세요.
                    </Alert>
                  )}

                  {customerRegStatus.matched && completedInsurerNames.length > 0 && (
                    <Alert severity="success" sx={{ mb: 2 }}>
                      {customerForm.name.trim()} 고객은 {completedInsurerNames.join(", ")}에 이미 등록
                      완료되었습니다. 미등록 자동화 보험사를 선택해 신청할 수 있습니다.
                    </Alert>
                  )}

                  <Stack spacing={2} sx={{ mb: 2.5 }}>
                    {insurerGroups.map((group) => {
                      const readyCount = group.items.filter((ins) => ins.automation_ready).length;
                      const selectedInGroupCount = group.items.filter((ins) =>
                        selectedInsurers.includes(ins.code)
                      ).length;
                      return (
                        <Box key={group.key}>
                          <Stack direction="row" alignItems="center" spacing={0.75} sx={{ mb: 0.75 }}>
                            <Typography variant="subtitle2" fontWeight={800} color="text.primary">
                              {group.label}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {readyCount > 0
                                ? `${group.items.length}개사 · 자동화 ${readyCount}`
                                : `${group.items.length}개사 · 연동 준비중`}
                            </Typography>
                            {selectedInGroupCount > 0 && (
                              <Chip
                                size="small"
                                color="primary"
                                variant="outlined"
                                label={`${selectedInGroupCount}개 선택`}
                                sx={{ height: 18, fontSize: "0.66rem", "& .MuiChip-label": { px: 0.75 } }}
                              />
                            )}
                          </Stack>
                          <Box
                            sx={{
                              display: "grid",
                              gridTemplateColumns: {
                                xs: "repeat(2, minmax(0, 1fr))",
                                sm: "repeat(3, minmax(0, 1fr))",
                                md: "repeat(5, minmax(0, 1fr))",
                                lg: "repeat(6, minmax(0, 1fr))",
                              },
                              gap: 1,
                            }}
                          >
                            {group.items.map((ins) => {
                              const acct = accountByCode[ins.code];
                              const dirItem = directoryByCode[ins.code];
                              const ciColor = getInsurerCiColor(ins.code, dirItem);
                              const isSelected = selectedInsurers.includes(ins.code);
                              const disabled = !ins.automation_ready;
                              const regInfo = customerRegStatus.byCode[ins.code];
                              const isCompletedForCustomer = regInfo?.state === "COMPLETED";
                              const isActiveForCustomer = regInfo?.state === "ACTIVE";
                              let borderColor = "divider";
                              let borderWidth = 1;
                              let bgcolor = "#fff";
                              let boxShadow = "none";
                              if (isSelected) {
                                borderColor = "primary.main";
                                borderWidth = 2;
                                bgcolor = "rgba(3, 199, 90, 0.07)";
                                boxShadow = "0 2px 8px rgba(3, 199, 90, 0.16)";
                              } else if (isCompletedForCustomer) {
                                borderColor = "divider";
                                borderWidth = 1;
                                bgcolor = "#F8FAFC";
                              } else if (isActiveForCustomer) {
                                borderColor = "info.main";
                                borderWidth = 1.5;
                                bgcolor = "rgba(107, 56, 251, 0.05)";
                              }
                              const completedHintText = isSelected
                                ? "재등록 선택됨"
                                : `${formatShortDate(regInfo?.completedAt) || "이전"} 완료 · 클릭 재등록`;
                              return (
                                <Paper
                                  key={ins.code}
                                  variant="outlined"
                                  onClick={() => {
                                    if (!disabled) toggleSelectedInsurer(ins.code);
                                  }}
                                  sx={{
                                    borderRadius: 2,
                                    overflow: "hidden",
                                    cursor: disabled ? "not-allowed" : "pointer",
                                    opacity: disabled ? 0.56 : 1,
                                    borderColor,
                                    borderWidth,
                                    bgcolor,
                                    boxShadow,
                                    transition: "border-color 0.15s, background-color 0.15s, box-shadow 0.15s",
                                    ...(!disabled && {
                                      "&:hover": {
                                        borderColor: isSelected ? "primary.main" : "rgba(3, 199, 90, 0.5)",
                                      },
                                    }),
                                  }}
                                >
                                  <Box sx={{ height: 3, bgcolor: ciColor }} />
                                  <Stack spacing={0.75} sx={{ px: 1.15, py: 1 }}>
                                    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={0.5}>
                                      <Box title={ins.name} sx={{ minWidth: 0 }}>
                                        <InsurerLogoBadge logo={dirItem?.logo} insurer={ins} size={isMobile ? "sm" : "md"} />
                                      </Box>
                                      {isSelected && (
                                        <CheckCircleIcon color="primary" sx={{ fontSize: 20, flexShrink: 0 }} />
                                      )}
                                    </Stack>
                                    <Stack direction="row" spacing={0.4} flexWrap="wrap" useFlexGap>
                                      <Chip
                                        size="small"
                                        label={ins.automation_ready ? "자동화" : "준비중"}
                                        color={ins.automation_ready ? "primary" : "default"}
                                        variant={ins.automation_ready ? "filled" : "outlined"}
                                        sx={{
                                          height: 20,
                                          fontSize: "0.7rem",
                                          "& .MuiChip-label": { px: 0.7 },
                                        }}
                                      />
                                      {(ins.automation_ready || acct) && (
                                        <Chip
                                          size="small"
                                          label={acct ? "계정등록" : "계정없음"}
                                          color={acct ? "success" : "default"}
                                          variant="outlined"
                                          sx={{
                                            height: 20,
                                            fontSize: "0.7rem",
                                            "& .MuiChip-label": { px: 0.7 },
                                          }}
                                        />
                                      )}
                                      {customerRegStatus.matched && ins.automation_ready && (
                                        isCompletedForCustomer ? (
                                          <Chip
                                            size="small"
                                            icon={<CheckCircleOutlineIcon sx={{ fontSize: "13px !important" }} />}
                                            label={
                                              regInfo.outcome === "ALREADY_REGISTERED"
                                                ? "기등록"
                                                : "등록완료"
                                            }
                                            color="success"
                                            variant="filled"
                                            sx={{
                                              height: 20,
                                              fontSize: "0.7rem",
                                              fontWeight: 700,
                                              "& .MuiChip-label": { px: 0.7 },
                                            }}
                                          />
                                        ) : isActiveForCustomer ? (
                                          <Chip
                                            size="small"
                                            label={JOB_STATUS_META[regInfo.status]?.label || "진행중"}
                                            color="info"
                                            variant="filled"
                                            sx={{
                                              height: 20,
                                              fontSize: "0.7rem",
                                              fontWeight: 700,
                                              "& .MuiChip-label": { px: 0.7 },
                                            }}
                                          />
                                        ) : (
                                          <Chip
                                            size="small"
                                            label="미등록"
                                            color="default"
                                            variant="outlined"
                                            sx={{
                                              height: 20,
                                              fontSize: "0.7rem",
                                              "& .MuiChip-label": { px: 0.7 },
                                            }}
                                          />
                                        )
                                      )}
                                    </Stack>
                                    {isCompletedForCustomer && (
                                      <Typography
                                        variant="caption"
                                        noWrap
                                        title={
                                          isSelected
                                            ? "이미 등록 완료됨 · 재등록 선택됨"
                                            : `${formatShortDate(regInfo.completedAt) || "이전"} 등록 완료 (클릭 시 재등록)`
                                        }
                                        color={isSelected ? "warning.dark" : "text.secondary"}
                                        sx={{ fontSize: "0.66rem", fontWeight: 600, lineHeight: 1.2 }}
                                      >
                                        {completedHintText}
                                      </Typography>
                                    )}
                                  </Stack>
                                </Paper>
                              );
                            })}
                          </Box>
                        </Box>
                      );
                    })}
                  </Stack>

                  {!isMobile && (
                    <>
                      <Divider sx={{ my: 2 }} />
                      {occupationSelectorNode}
                    </>
                  )}
                </Paper>
                )}

                {/* MOBILE STEP 3: 직업 선택 분리 */}
                {showOccupationStep && (
                  <Paper variant="outlined" sx={{ p: 2, borderRadius: "16px" }}>
                    <Paper
                      variant="outlined"
                      sx={{
                        px: 1.25,
                        py: 0.75,
                        mb: 1.5,
                        borderRadius: 2,
                        bgcolor: "#F8FAFC",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 1,
                      }}
                    >
                      <Typography variant="caption" noWrap sx={{ fontWeight: 700, color: "text.secondary" }}>
                        선택 보험사: <strong style={{ color: "#0F172A" }}>{selectedInsurerLabel}</strong>
                      </Typography>
                      <Button
                        size="small"
                        type="button"
                        onClick={() => goToApplyStep(1)}
                        sx={{ py: 0, px: 0.75, minWidth: "auto", fontSize: "0.75rem", flexShrink: 0 }}
                      >
                        보험사 변경
                      </Button>
                    </Paper>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                      <Chip size="small" color="primary" label="STEP 3" />
                      <Typography variant="h6" fontWeight={800}>
                        보험사별 직업 매핑
                      </Typography>
                    </Stack>
                    {occupationSelectorNode}
                  </Paper>
                )}

                {/* STEP 3 (Mobile STEP 4) */}
                {showSubmitStep && (
                <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: { xs: 2.5, sm: 3 } }}>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
                    <Chip size="small" color="primary" label={isMobile ? "STEP 4" : "STEP 3"} />
                    <Typography variant="h6" fontWeight={800}>
                      고객 자필 서명 & 자동 동의서 팩스 동의
                    </Typography>
                  </Stack>

                  {isMobile && (
                    <Paper variant="outlined" sx={{ p: 1.5, mb: 2, borderRadius: 2, bgcolor: "#F8FAFC" }}>
                      <Stack spacing={0.5}>
                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                          <Typography variant="caption" color="text.secondary" fontWeight={700}>
                            신청 요약
                          </Typography>
                          <Stack direction="row" spacing={0.5}>
                            <Button
                              size="small"
                              type="button"
                              onClick={() => goToApplyStep(1)}
                              sx={{ py: 0, px: 0.75, minWidth: "auto", fontSize: "0.75rem" }}
                            >
                              보험사 변경
                            </Button>
                            <Button
                              size="small"
                              type="button"
                              onClick={() => goToApplyStep(2)}
                              sx={{ py: 0, px: 0.75, minWidth: "auto", fontSize: "0.75rem" }}
                            >
                              직업 변경
                            </Button>
                          </Stack>
                        </Stack>
                        <Typography variant="body2" fontWeight={700}>
                          {customerForm.name.trim() || "고객 미입력"}
                          {customerForm.phone ? ` · ${customerForm.phone}` : ""}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          대상 보험사: {selectedInsurerLabel}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          직업 매핑:{" "}
                          {selectedInsurers
                            .map((code) => {
                              const name = insurers.find((i) => i.code === code)?.name || code;
                              const mapping = jobMappingsByInsurer[code] || getDefaultOccupation(code);
                              const jobCode = String(mapping.insurer_job_code || "").trim();
                              const isConfirmed = Boolean(mapping.locked && jobCode);
                              if (!isConfirmed) {
                                return OCCUPATION_OPTIONAL_INSURERS.has(code)
                                  ? `${name}(직업 불필요)`
                                  : `${name}(미확정)`;
                              }
                              const jobName = mapping.insurer_job_name || jobCode;
                              return `${name}([${jobCode}] ${jobName})`;
                            })
                            .join(", ")}
                        </Typography>
                      </Stack>
                    </Paper>
                  )}

                  <FormControlLabel
                    control={
                      <Switch
                        checked={requireFaxConsent}
                        onChange={(e) => setRequireFaxConsent(e.target.checked)}
                      />
                    }
                    label="서명된 가입설계동의서 PDF를 보조개 팩스로 자동 발송 후 반영 확인(Y)까지 대기"
                    sx={{
                      mb: selectedInsurers.includes("KB_INSURE") ? 1.5 : 2,
                      display: "flex",
                      alignItems: "flex-start",
                      "& .MuiFormControlLabel-label": {
                        fontSize: { xs: "0.85rem", sm: "0.95rem" },
                        lineHeight: 1.4,
                      },
                    }}
                  />

                  {selectedInsurers.includes("SAMSUNG_LIFE") && requireFaxConsent && (
                    <Alert
                      severity="info"
                      variant="outlined"
                      sx={{ mb: 2 }}
                      action={
                        <Button
                          size="small"
                          color="info"
                          variant="outlined"
                          startIcon={<PhoneInTalkOutlinedIcon />}
                          onClick={() =>
                            requestOpenInsurerArsDialog({
                              insurer_code: "SAMSUNG_LIFE",
                              insurer_name: "삼성생명",
                              status: "PREVIEW",
                              customer_name: customerForm.name.trim() || "고객",
                              agent_id: accountByCode.SAMSUNG_LIFE?.agent_id || "",
                            })
                          }
                          sx={{ fontWeight: 700, whiteSpace: "nowrap" }}
                        >
                          ARS 안내 미리보기
                        </Button>
                      }
                    >
                      <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.5 }}>
                        삼성생명 동의 절차 안내 (팩스 + 고객 ARS 필수)
                      </Typography>
                      <Typography variant="body2">
                        동의서 팩스({SAMSUNG_LIFE_FAX_PHONE}) 자동 발송 후,{" "}
                        <strong>
                          고객이 직접 ARS(
                          <Box
                            component="a"
                            href={`tel:${SAMSUNG_LIFE_ARS_PHONE.replace(/[^0-9+*#]/g, "")}`}
                            sx={{ color: "inherit", fontWeight: 800, textDecoration: "underline" }}
                          >
                            {SAMSUNG_LIFE_ARS_PHONE}
                          </Box>
                          )로 전화해{" "}
                          {accountByCode.SAMSUNG_LIFE?.agent_id
                            ? `컨설턴트 코드(${accountByCode.SAMSUNG_LIFE.agent_id}#) · 일련번호(#) · `
                            : "컨설턴트 코드(#) · 일련번호(#) · "}
                          주민등록번호를 입력
                        </strong>
                        해야 최종 승인됩니다. (발송 후 최대 {SAMSUNG_LIFE_ARS_WAIT_MINUTES}분 자동 확인 대기 ·{" "}
                        <strong>당일 내 완료 필수</strong>, 미완료 시 다음 날 삭제 후 재발행 필요)
                      </Typography>
                    </Alert>
                  )}

                  {selectedInsurers.includes("AIA_LIFE") && requireFaxConsent && (
                    <Alert
                      severity="info"
                      variant="outlined"
                      sx={{ mb: 2 }}
                      action={
                        <Button
                          size="small"
                          color="info"
                          variant="outlined"
                          startIcon={<PhoneInTalkOutlinedIcon />}
                          onClick={() =>
                            requestOpenInsurerArsDialog({
                              insurer_code: "AIA_LIFE",
                              insurer_name: "AIA생명",
                              status: "PREVIEW",
                              customer_name: customerForm.name.trim() || "고객",
                              agent_id: accountByCode.AIA_LIFE?.agent_id || "",
                            })
                          }
                          sx={{ fontWeight: 700, whiteSpace: "nowrap" }}
                        >
                          ARS 안내 미리보기
                        </Button>
                      }
                    >
                      <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.5 }}>
                        AIA생명 동의 절차 안내 (팩스 + 고객 ARS 필수)
                      </Typography>
                      <Typography variant="body2">
                        동의서 팩스({AIA_LIFE_FAX_PHONE}) 자동 발송 후,{" "}
                        <strong>
                          고객이 직접 ARS(
                          <Box
                            component="a"
                            href={`tel:${AIA_LIFE_ARS_PHONE.replace(/[^0-9+*#]/g, "")}`}
                            sx={{ color: "inherit", fontWeight: 800, textDecoration: "underline" }}
                          >
                            {AIA_LIFE_ARS_PHONE}
                          </Box>
                          )로 전화해 발행번호(6자리) 및 주민등록번호를 입력
                        </strong>
                        해야 최종 승인됩니다. (발송 후 최대 {AIA_LIFE_ARS_WAIT_MINUTES}분 자동 확인 대기 ·{" "}
                        <strong>동의일로부터 1영업일 이내 완료 필수</strong>, 미승인 시 자동 삭제)
                      </Typography>
                    </Alert>
                  )}

                  {selectedInsurers.includes("SAMSUNG_LIFE") &&
                    requireFaxConsent &&
                    !agentSignature.has_signature && (
                      <Alert
                        severity="warning"
                        sx={{ mb: 2 }}
                        action={
                          <Button
                            size="small"
                            color="warning"
                            variant="contained"
                            onClick={() => navigate("/insurer-registration/accounts")}
                            sx={{ fontWeight: 700, whiteSpace: "nowrap" }}
                          >
                            설계사 서명 등록하기
                          </Button>
                        }
                      >
                        삼성생명 동의서 하단 <strong>&apos;요청 컨설턴트 (서명)&apos;</strong> 칸에 들어갈{" "}
                        <strong>설계사 자필 서명</strong>이 아직 등록되지 않았습니다. [보험사 계정 등록] 탭에서
                        1회만 등록해 두면 자동으로 함께 발송됩니다.
                      </Alert>
                    )}

                  {selectedInsurers.includes("KB_INSURE") && (
                    <Paper
                      variant="outlined"
                      sx={{
                        p: 1.5,
                        mb: 2,
                        borderRadius: 2,
                        borderColor: downloadKbCoverageAnalysis ? "primary.main" : "divider",
                        bgcolor: downloadKbCoverageAnalysis ? "rgba(25, 118, 210, 0.04)" : "#F8FAFC",
                      }}
                    >
                      <FormControlLabel
                        control={
                          <Switch
                            checked={downloadKbCoverageAnalysis}
                            onChange={(e) => setDownloadKbCoverageAnalysis(e.target.checked)}
                          />
                        }
                        label="KB손해보험 보장분석 PDF 자동 다운로드 (고객 문서함 저장)"
                        sx={{
                          display: "flex",
                          alignItems: "flex-start",
                          m: 0,
                          "& .MuiFormControlLabel-label": {
                            fontWeight: 700,
                            fontSize: { xs: "0.85rem", sm: "0.95rem" },
                            lineHeight: 1.4,
                          },
                        }}
                      />
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5, pl: 0.5 }}>
                        KB 고객등록 완료 후 보장분석(표지 1-1 + 가입현황 6종) PDF를 내려받아 [고객관리 &gt; 고객 문서함]에 자동 보관합니다.
                      </Typography>
                    </Paper>
                  )}

                  <Box sx={{ mb: 2.5 }}>
                    {customerIsMinor && requireFaxConsent && (
                      <Alert severity="info" sx={{ mb: 1.5 }}>
                        만 14세 미만 미성년자 동의서에는{" "}
                        <strong>법정대리인({customerForm.guardian_name.trim() || "친권자"})</strong> 자필 서명이
                        기재됩니다. 아래 서명 패드에 법정대리인이 직접 서명해 주세요.
                      </Alert>
                    )}
                    <SignaturePad
                      label={customerIsMinor ? "법정대리인(친권자) 자필 서명" : "고객 자필 서명"}
                      value={signatureDataUrl}
                      onChange={setSignatureDataUrl}
                      disabled={busy}
                    />
                  </Box>

                  <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2, bgcolor: "#F8FAFC", mb: { xs: 1, sm: 2.5 } }}>
                    <Stack spacing={0.75}>
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={consents.privacy}
                            onChange={(e) =>
                              setConsents((p) => ({ ...p, privacy: e.target.checked }))
                            }
                          />
                        }
                        label="[필수] 고객 개인(신용)정보의 암호화 저장 및 선택 보험사 고객등록 위임에 동의합니다."
                        sx={{
                          alignItems: "flex-start",
                          "& .MuiCheckbox-root": { pt: 0.25 },
                          "& .MuiFormControlLabel-label": {
                            fontSize: { xs: "0.84rem", sm: "0.95rem" },
                            lineHeight: 1.45,
                          },
                        }}
                      />
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={consents.delegation}
                            onChange={(e) =>
                              setConsents((p) => ({ ...p, delegation: e.target.checked }))
                            }
                          />
                        }
                        label="[필수] 설계사 계정 1세션 FIFO 실행 및 실시간 SMS OTP 중계 방식(5회 오류 잠금 주의)을 확인했습니다."
                        sx={{
                          alignItems: "flex-start",
                          "& .MuiCheckbox-root": { pt: 0.25 },
                          "& .MuiFormControlLabel-label": {
                            fontSize: { xs: "0.84rem", sm: "0.95rem" },
                            lineHeight: 1.45,
                          },
                        }}
                      />
                      {requireFaxConsent && (
                        <FormControlLabel
                          control={
                            <Checkbox
                              checked={consents.faxConsent}
                              onChange={(e) =>
                                setConsents((p) => ({ ...p, faxConsent: e.target.checked }))
                              }
                            />
                          }
                          label={`[필수] 입력한 서명으로 ${selectedInsurerLabel} 가입설계동의서 서명·날인 및 팩스 자동 전송을 진행합니다.`}
                          sx={{
                            alignItems: "flex-start",
                            "& .MuiCheckbox-root": { pt: 0.25 },
                            "& .MuiFormControlLabel-label": {
                              fontSize: { xs: "0.84rem", sm: "0.95rem" },
                              lineHeight: 1.45,
                            },
                          }}
                        />
                      )}
                    </Stack>
                  </Paper>

                  <Paper
                    variant="outlined"
                    sx={{
                      p: { xs: 1.5, sm: 2 },
                      borderRadius: 2,
                      bgcolor: insufficientPoints ? "#FFFBEB" : "#F0FDF4",
                      borderColor: insufficientPoints ? "warning.main" : "success.light",
                      mb: 2,
                    }}
                  >
                    <Stack
                      direction={{ xs: "column", sm: "row" }}
                      justifyContent="space-between"
                      alignItems={{ xs: "flex-start", sm: "center" }}
                      spacing={1}
                    >
                      <Box>
                        {isBetaFree ? (
                          <>
                            <Typography variant="body2" fontWeight={800}>
                              차감 예정 꼬막: 무료 (베타테스트 {betaFreeDays}일간 0꼬막)
                            </Typography>
                            <Typography variant="caption" color="text.secondary" display="block">
                              베타테스트 기간 {betaFreeDays}일간({betaFreeUntilFull}까지) 꼬막 차감 없이 무료로
                              진행됩니다. (종료 후 12월 31일까지 건당 3꼬막, 내년 1월부터 5꼬막)
                            </Typography>
                          </>
                        ) : (
                          <>
                            <Typography variant="body2" fontWeight={800}>
                              차감 예정 꼬막: {selectedInsurers.length}개 보험사 × {unitKkomakCost}꼬막 ={" "}
                              {totalRegistrationCost.toLocaleString()}꼬막
                            </Typography>
                            <Typography variant="caption" color="text.secondary" display="block">
                              신청 시 즉시 차감되며, 등록 실패·취소 시 차감된 꼬막이 즉시 환불됩니다.
                              {pricing?.is_promo !== false ? " (12월 31일까지 건당 3꼬막, 내년 1월부터 5꼬막)" : ""}
                            </Typography>
                          </>
                        )}
                      </Box>
                      <Stack direction="row" spacing={1} alignItems="center">
                        {isBetaFree && (
                          <Chip
                            size="small"
                            color="success"
                            label={`베타 무료 (${betaFreeUntilShort}까지)`}
                            sx={{ fontWeight: 800 }}
                          />
                        )}
                        <Chip
                          size="small"
                          color={insufficientPoints ? "warning" : "success"}
                          variant={isBetaFree ? "outlined" : "filled"}
                          label={
                            pointBalanceLoaded
                              ? `보유 ${currentTotalPoints.toLocaleString()}꼬막`
                              : "잔액 확인 중"
                          }
                          sx={{ fontWeight: 800 }}
                        />
                        {insufficientPoints && (
                          <Button size="small" variant="outlined" onClick={() => navigate("/my-coins")}>
                            충전/내꼬막
                          </Button>
                        )}
                      </Stack>
                    </Stack>
                  </Paper>

                  {!isMobile && (
                    <Stack direction="row" justifyContent="flex-end" spacing={1.5}>
                      <Button
                        variant="contained"
                        size="large"
                        type="submit"
                        aria-busy={Boolean(busy || checkingCrmCustomer)} data-disabled-reason="보유 꼬막이 부족합니다."
                        disabled={busy || checkingCrmCustomer || insufficientPoints}
                        startIcon={<SmartToyOutlinedIcon />}
                        sx={{ px: 4, fontWeight: 800 }}
                      >
                        {checkingCrmCustomer
                          ? "고객 등록 여부 확인 중..."
                          : busy
                            ? "신청 처리 중..."
                            : isBetaFree
                              ? "고객등록 자동화 신청 (베타 무료)"
                              : `고객등록 자동화 신청 (${totalRegistrationCost}꼬막)`}
                      </Button>
                    </Stack>
                  )}
                </Paper>
                )}

                {isMobile && (
                  <Paper
                    elevation={3}
                    sx={{
                      position: "sticky",
                      bottom: "calc(68px + env(safe-area-inset-bottom, 0px))",
                      zIndex: (theme) => theme.zIndex.appBar - 1,
                      p: 1.25,
                      borderRadius: "16px",
                      bgcolor: "rgba(255, 255, 255, 0.96)",
                      backdropFilter: "blur(8px)",
                      border: "1px solid",
                      borderColor: "divider",
                    }}
                  >
                    <Stack direction="row" spacing={1}>
                      {applyStep > 0 && (
                        <Button
                          type="button"
                          variant="outlined"
                          startIcon={<ArrowBackOutlinedIcon />}
                          onClick={handlePrevApplyStep}
                          aria-busy={busy} disabled={busy}
                          sx={{ flexShrink: 0, fontWeight: 700 }}
                        >
                          이전
                        </Button>
                      )}
                      {applyStep < 3 ? (
                        <Button
                          type="button"
                          variant="contained"
                          size="large"
                          endIcon={<ArrowForwardOutlinedIcon />}
                          onClick={handleNextApplyStep}
                          aria-busy={busy} disabled={busy}
                          sx={{ flex: 1, fontWeight: 800 }}
                        >
                          {applyStep === 0
                            ? "다음 · 보험사 선택"
                            : applyStep === 1
                              ? `다음 · 직업 선택 (${selectedInsurers.length}개사)`
                              : "다음 · 서명 및 신청"}
                        </Button>
                      ) : (
                        <Button
                          type="submit"
                          variant="contained"
                          size="large"
                          aria-busy={Boolean(busy || checkingCrmCustomer)} data-disabled-reason="보유 꼬막이 부족합니다."
                          disabled={busy || checkingCrmCustomer || insufficientPoints}
                          startIcon={<SmartToyOutlinedIcon />}
                          sx={{ flex: 1, fontWeight: 800 }}
                        >
                          {checkingCrmCustomer
                            ? "고객 등록 여부 확인 중..."
                            : busy
                              ? "신청 처리 중..."
                              : isBetaFree
                                ? "고객등록 신청 (베타 무료)"
                                : `고객등록 신청 (${totalRegistrationCost}꼬막)`}
                        </Button>
                      )}
                    </Stack>
                  </Paper>
                )}
              </Stack>
            </Box>
          )}

          {section === "history" && (
            <Stack spacing={2}>
              <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: "16px" }}>
                <Stack
                  direction={{ xs: "column", md: "row" }}
                  spacing={{ xs: 1.25, md: 2 }}
                  justifyContent="space-between"
                  alignItems={{ xs: "stretch", md: "center" }}
                >
                  <Stack
                    direction="row"
                    spacing={0.75}
                    sx={{
                      flexWrap: { xs: "nowrap", sm: "wrap" },
                      overflowX: { xs: "auto", sm: "visible" },
                      pb: { xs: 0.5, sm: 0 },
                      "& .MuiChip-root": { flexShrink: 0 },
                    }}
                  >
                    {[
                      { key: "ALL", label: `전체 (${historyCounts.ALL})` },
                      { key: "ACTIVE", label: `진행중 (${historyCounts.ACTIVE})`, color: "primary" },
                      { key: "WAITING_OTP", label: `OTP 대기 (${historyCounts.WAITING_OTP})`, color: "warning" },
                      { key: "COMPLETED", label: `성공 (${historyCounts.COMPLETED})`, color: "success" },
                      { key: "FAILED", label: `실패 (${historyCounts.FAILED})`, color: "error" },
                    ].map((chip) => (
                      <Chip
                        key={chip.key}
                        clickable
                        size={isMobile ? "small" : "medium"}
                        label={chip.label}
                        color={historyFilter === chip.key ? chip.color || "primary" : "default"}
                        variant={historyFilter === chip.key ? "filled" : "outlined"}
                        onClick={() => setHistoryFilter(chip.key)}
                      />
                    ))}
                  </Stack>

                  <Stack direction="row" spacing={1} sx={{ width: { xs: "100%", md: "auto" } }}>
                    <TextField
                      size="small"
                      placeholder="고객명 검색"
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      sx={{ flex: { xs: 1, md: "0 0 auto" }, width: { md: 170 }, minWidth: 0 }}
                    />
                    <TextField
                      select
                      size="small"
                      value={historyInsurer}
                      onChange={(e) => setHistoryInsurer(e.target.value)}
                      sx={{ flex: { xs: 1, md: "0 0 auto" }, width: { md: 160 }, minWidth: 0 }}
                    >
                      <MenuItem value="ALL">전체 보험사</MenuItem>
                      {insurers.map((ins) => (
                        <MenuItem key={ins.code} value={ins.code}>
                          {ins.name}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Stack>
                </Stack>

                {(bulkDeletableFailedCount > 0 ||
                  visibleFailedJobIds.length > 0 ||
                  selectedFailedJobIds.length > 0) && (
                  <>
                    <Divider sx={{ my: 1.25 }} />
                    <Stack
                      direction={{ xs: "column", sm: "row" }}
                      spacing={1}
                      justifyContent="space-between"
                      alignItems={{ xs: "stretch", sm: "center" }}
                    >
                      <FormControlLabel
                        sx={{ m: 0 }}
                        control={
                          <Checkbox
                            size="small"
                            color="error"
                            checked={allVisibleFailedSelected}
                            indeterminate={someVisibleFailedSelected}
                            onChange={toggleSelectAllVisibleFailed}
                            disabled={busy || visibleFailedJobIds.length === 0}
                          />
                        }
                        label={
                          <Typography variant="body2" fontWeight={600}>
                            {selectedFailedJobIds.length > selectedVisibleFailedCount
                              ? `실패 항목 전체 선택 (총 ${selectedFailedJobIds.length}건 선택됨)`
                              : `실패 항목 전체 선택 (${selectedFailedJobIds.length}/${visibleFailedJobIds.length}건)`}
                          </Typography>
                        }
                      />

                      <Stack
                        direction="row"
                        spacing={1}
                        flexWrap="wrap"
                        useFlexGap
                        justifyContent={{ xs: "flex-end", sm: "flex-end" }}
                      >
                        <Button
                          size="small"
                          color="error"
                          variant="contained"
                          startIcon={<DeleteOutlineIcon />}
                          aria-busy={Boolean(busy)} data-disabled-reason="처리할 항목을 한 개 이상 선택해 주세요."
                          disabled={busy || selectedFailedJobIds.length === 0}
                          onClick={() =>
                            setDeleteTarget({
                              mode: "selected",
                              jobIds: [...selectedFailedJobIds],
                              count: selectedFailedJobIds.length,
                            })
                          }
                          sx={{ whiteSpace: "nowrap" }}
                        >
                          {`선택 삭제 (${selectedFailedJobIds.length})`}
                        </Button>
                        {selectedFailedJobIds.length > 0 && (
                          <Button
                            size="small"
                            aria-busy={busy} disabled={busy}
                            onClick={() => setSelectedFailedJobIds([])}
                            sx={{ whiteSpace: "nowrap" }}
                          >
                            선택 해제
                          </Button>
                        )}
                        {bulkDeletableFailedCount > 0 && (
                          <Button
                            size="small"
                            color="error"
                            variant="outlined"
                            startIcon={<DeleteOutlineIcon />}
                            aria-busy={busy} disabled={busy}
                            onClick={() => {
                              const insurerName =
                                historyInsurer === "ALL"
                                  ? ""
                                  : insurers.find((ins) => ins.code === historyInsurer)?.name || historyInsurer;
                              setDeleteTarget({
                                mode: "bulk",
                                count: bulkDeletableFailedCount,
                                insurerCode: historyInsurer === "ALL" ? "" : historyInsurer,
                                insurerName,
                              });
                            }}
                            sx={{ whiteSpace: "nowrap" }}
                          >
                            {historyInsurer === "ALL"
                              ? `실패 전체 삭제 (${bulkDeletableFailedCount})`
                              : `선택 보험사 실패 삭제 (${bulkDeletableFailedCount})`}
                          </Button>
                        )}
                      </Stack>
                    </Stack>
                  </>
                )}
              </Paper>

              {jobsLoading && jobs.length === 0 ? (
                <Paper variant="outlined" sx={{ p: 5, textAlign: "center", borderRadius: "16px" }}>
                  <CircularProgress size={28} />
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                    고객등록 현황을 불러오는 중입니다...
                  </Typography>
                </Paper>
              ) : filteredJobs.length === 0 ? (
                <Paper variant="outlined" sx={{ p: { xs: 3.5, sm: 5 }, textAlign: "center", borderRadius: "16px" }}>
                  <FactCheckOutlinedIcon color="disabled" sx={{ fontSize: 42, mb: 1 }} />
                  <Typography variant="subtitle1" fontWeight={700}>
                    조건에 해당하는 자동화 신청 이력이 없습니다
                  </Typography>
                  <Button
                    variant="contained"
                    sx={{ mt: 2 }}
                    onClick={() => navigate("/insurer-registration/apply")}
                  >
                    첫 고객등록 자동화 신청하기
                  </Button>
                </Paper>
              ) : (
                filteredJobs.map((job) => {
                  const isCancelled = job.status === "FAILED" && job.error_code === "CANCELLED_BY_USER";
                  const isAdminTerminated =
                    job.status === "FAILED" && job.error_code === "TERMINATED_BY_ADMIN";
                  const statusMeta = isCancelled
                    ? { label: "취소됨", color: "default" }
                    : isAdminTerminated
                      ? { label: "관리자 종료", color: "warning" }
                      : JOB_STATUS_META[job.status] || {
                          label: job.status,
                          color: "default",
                        };
                  const customerMsg = getCustomerFriendlyJobMessage(job);
                  const arsGuide = getLifeInsurerArsGuide(job.insurer_code);
                  const isSamsungArsWaiting = isLifeInsurerArsWaitingJob(job);
                  const resolvedAgentId = String(
                    job.agent_id || accountByCode[job.insurer_code]?.agent_id || ""
                  ).trim();
                  const showArsGuideButton = Boolean(arsGuide && !isCancelled);
                  const isMetlifeEsmapGuide =
                    job.insurer_code === "METLIFE_LIFE" &&
                    job.status === "COMPLETED" &&
                    job.outcome !== "ALREADY_REGISTERED" &&
                    !String(job.message || "").includes("기존 승인된 동의");
                  const metlifeConsentDocId = isMetlifeEsmapGuide
                    ? job.claim_history_document_ids?.[0] || ""
                    : "";
                  const showNoticeBox =
                    job.status === "FAILED" ||
                    job.status === "WAITING_OTP" ||
                    isSamsungArsWaiting ||
                    isMetlifeEsmapGuide;
                  const isSelectedFailed =
                    job.status === "FAILED" && selectedFailedIdSet.has(job.job_id);

                  return (
                    <Paper
                      key={job.job_id}
                      variant="outlined"
                      sx={{
                        p: { xs: 1.5, sm: 2 },
                        borderRadius: "16px",
                        borderColor: isSelectedFailed ? "error.main" : "divider",
                        bgcolor: isSelectedFailed ? "rgba(211, 47, 47, 0.03)" : "background.paper",
                      }}
                    >
                      <Stack spacing={1.25}>
                        <Stack
                          direction={{ xs: "column", sm: "row" }}
                          justifyContent="space-between"
                          alignItems={{ xs: "stretch", sm: "center" }}
                          spacing={1}
                        >
                          <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap>
                            {job.status === "FAILED" && (
                              <Checkbox
                                size="small"
                                color="error"
                                checked={isSelectedFailed}
                                onChange={() => toggleSelectFailedJob(job.job_id)}
                                disabled={busy}
                                inputProps={{
                                  "aria-label": `${job.customer_name} ${job.insurer_name} 실패 이력 선택`,
                                }}
                                sx={{ p: 0.5, ml: -0.5 }}
                              />
                            )}
                            <InsurerLogoBadge
                              logo={directoryByCode[job.insurer_code]?.logo}
                              code={job.insurer_code}
                              name={job.insurer_name}
                              size={isMobile ? "sm" : "md"}
                            />
                            <Box sx={{ minWidth: 0, flex: 1 }}>
                              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                                <Typography variant="subtitle1" fontWeight={800}>
                                  {job.customer_name}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  ({job.customer_rrn_masked})
                                </Typography>
                                {!isMobile && (
                                  <Chip size="small" variant="outlined" label={job.insurer_name} />
                                )}
                                <Chip size="small" color={statusMeta.color} label={statusMeta.label} />
                                {job.outcome === "ALREADY_REGISTERED" && (
                                  <Chip size="small" color="info" label="기등록 고객" />
                                )}
                                {String(job.coverage_analysis_status || "").toUpperCase() ===
                                  "CLAIM_HISTORY_ONLY" && (
                                  <Chip
                                    size="small"
                                    variant="outlined"
                                    color="secondary"
                                    label="업계보상력 다운로드"
                                  />
                                )}
                                {String(job.coverage_analysis_status || "").toUpperCase() ===
                                  "COVERAGE_ONLY" && (
                                  <Chip
                                    size="small"
                                    variant="outlined"
                                    color="primary"
                                    label="보장분석 PDF 다운로드"
                                  />
                                )}
                                {job.download_coverage_analysis &&
                                  String(job.coverage_analysis_status || "").toUpperCase() !== "COVERAGE_ONLY" &&
                                  job.coverage_analysis_status !== "SAVED" &&
                                  job.coverage_analysis_status !== "FAILED" && (
                                    <Chip size="small" variant="outlined" color="primary" label="보장분석 PDF 포함" />
                                  )}
                                {job.coverage_analysis_status === "FAILED" && (
                                  <Tooltip title={job.coverage_analysis_message || "보장분석 PDF 다운로드에 실패했습니다."}>
                                    <Chip size="small" color="warning" variant="outlined" label="보장분석 저장 실패" />
                                  </Tooltip>
                                )}
                                {job.point_cost > 0 ? (
                                  <Chip
                                    size="small"
                                    variant="outlined"
                                    color={
                                      job.point_status === "REFUNDED"
                                        ? "info"
                                        : job.point_status === "RESERVED"
                                          ? "warning"
                                          : "default"
                                    }
                                    label={
                                      job.point_status === "REFUNDED"
                                        ? `${job.point_cost}꼬막 즉시 환불`
                                        : job.point_status === "RESERVED"
                                          ? `${job.point_cost}꼬막 차감 (진행중)`
                                          : `${job.point_cost}꼬막 차감`
                                    }
                                  />
                                ) : !job.point_status ? (
                                  <Chip
                                    size="small"
                                    variant="outlined"
                                    color="success"
                                    label={
                                      isFreeDocumentOnlyJob(job)
                                        ? "무료 (팩스 미발송 · 0꼬막)"
                                        : "베타 무료 (0꼬막)"
                                    }
                                  />
                                ) : null}
                              </Stack>
                              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.25 }}>
                                신청 {formatDateTime(job.created_at)}
                                {job.completed_at ? ` · 완료 ${formatDateTime(job.completed_at)}` : ""}
                                {!showNoticeBox && customerMsg ? ` · ${customerMsg}` : ""}
                              </Typography>
                            </Box>
                          </Stack>

                          <Stack
                            direction="row"
                            spacing={1}
                            flexWrap="wrap"
                            useFlexGap
                            sx={{
                              width: { xs: "100%", sm: "auto" },
                              flexShrink: 0,
                              "& .MuiButton-root": { flex: { xs: "1 1 auto", sm: "0 0 auto" } },
                            }}
                          >
                            {job.status === "WAITING_OTP" &&
                              job.otp_challenge?.status === "PENDING" && (
                                <Button
                                  size="small"
                                  color="warning"
                                  variant="contained"
                                  aria-busy={busy} disabled={busy}
                                  onClick={() => requestOpenInsurerOtpDialog(job.job_id)}
                                >
                                  인증번호 입력
                                </Button>
                              )}
                            {showArsGuideButton && (
                              <Button
                                size="small"
                                color={isSamsungArsWaiting ? "warning" : "info"}
                                variant={isSamsungArsWaiting ? "contained" : "outlined"}
                                startIcon={<PhoneInTalkOutlinedIcon />}
                                onClick={() =>
                                  requestOpenInsurerArsDialog({
                                    ...job,
                                    agent_id: resolvedAgentId,
                                  })
                                }
                              >
                                {isSamsungArsWaiting ? "ARS 안내 다시 보기" : "ARS 안내 보기"}
                              </Button>
                            )}
                            {isMetlifeEsmapGuide && metlifeConsentDocId && (
                              <Button
                                size="small"
                                color="primary"
                                variant="contained"
                                startIcon={<PictureAsPdfOutlinedIcon />}
                                aria-busy={busy}
                                disabled={busy}
                                onClick={() =>
                                  navigate(`/crm/documents?docId=${metlifeConsentDocId}`)
                                }
                              >
                                동의서 PDF 보기
                              </Button>
                            )}
                            {job.coverage_analysis_document_id &&
                            job.coverage_analysis_status === "SAVED" ? (
                              <Button
                                size="small"
                                color="primary"
                                variant="outlined"
                                startIcon={<PictureAsPdfOutlinedIcon />}
                                aria-busy={busy} disabled={busy}
                                onClick={() =>
                                  navigate(`/crm/documents?docId=${job.coverage_analysis_document_id}`)
                                }
                              >
                                보장분석 PDF 보기
                              </Button>
                            ) : job.insurer_code === "KB_INSURE" &&
                              job.status === "COMPLETED" &&
                              !["CLAIM_HISTORY_ONLY", "COVERAGE_ONLY"].includes(
                                String(job.coverage_analysis_status || "").toUpperCase()
                              ) ? (
                              <Button
                                size="small"
                                color="primary"
                                variant="contained"
                                startIcon={
                                  activeCoverageParentIds.has(job.job_id) ? (
                                    <CircularProgress size={14} color="inherit" />
                                  ) : (
                                    <DownloadOutlinedIcon />
                                  )
                                }
                                aria-busy={busy}
                                disabled={busy || activeCoverageParentIds.has(job.job_id)}
                                onClick={() => handleRetryCoverage(job)}
                              >
                                {activeCoverageParentIds.has(job.job_id)
                                  ? "보장분석 진행중"
                                  : "보장분석 PDF 다운로드"}
                              </Button>
                            ) : null}
                            {job.insurer_code === "KB_INSURE" &&
                              job.status === "COMPLETED" &&
                              ((job.claim_history_count || 0) > 0 ? (
                                <Button
                                  size="small"
                                  color="info"
                                  variant="outlined"
                                  startIcon={<DescriptionOutlinedIcon />}
                                  aria-busy={busy}
                                  disabled={busy}
                                  onClick={() =>
                                    navigate(
                                      job.crm_customer_id
                                        ? `/crm/documents?customerId=${job.crm_customer_id}`
                                        : `/crm/documents?docId=${job.claim_history_document_ids?.[0] || ""}`
                                    )
                                  }
                                >
                                  업계보상력 보기
                                </Button>
                              ) : String(job.coverage_analysis_status || "").toUpperCase() !==
                                  "CLAIM_HISTORY_ONLY" && (
                                <Button
                                  size="small"
                                  color="secondary"
                                  variant="outlined"
                                  startIcon={
                                    activeClaimHistoryParentIds.has(job.job_id) ? (
                                      <CircularProgress size={14} color="inherit" />
                                    ) : (
                                      <DownloadOutlinedIcon />
                                    )
                                  }
                                  aria-busy={busy}
                                  disabled={busy || activeClaimHistoryParentIds.has(job.job_id)}
                                  onClick={() => handleRetryClaimHistory(job)}
                                >
                                  {activeClaimHistoryParentIds.has(job.job_id)
                                    ? "업계보상력 진행중"
                                    : "업계보상력 다운로드"}
                                </Button>
                              ))}
                            {!isFreeDocumentOnlyJob(job) && (
                              <Button
                                size="small"
                                color="primary"
                                variant="outlined"
                                startIcon={<PersonAddAlt1OutlinedIcon />}
                                aria-busy={busy}
                                disabled={busy}
                                onClick={() => openApplyOtherDialog(job)}
                              >
                                다른 보험사 신청
                              </Button>
                            )}
                            {job.fax_status?.receipt_received_at && (
                              <Button
                                size="small"
                                variant="outlined"
                                aria-busy={Boolean(busy)} data-disabled-reason="발송 확인증이 아직 준비되지 않았습니다."
                                disabled={busy || !job.fax_status.receipt_available}
                                onClick={() => openFaxReceipt(job)}
                              >
                                {job.fax_status.receipt_available ? "회신 PDF 보기" : "회신 보관기간 만료"}
                              </Button>
                            )}
                            {(job.status === "QUEUED" || job.status === "WAITING_OTP") && (
                              <Button
                                size="small"
                                color="error"
                                variant="outlined"
                                aria-busy={busy} disabled={busy}
                                onClick={() => handleCancelJob(job.job_id)}
                              >
                                요청 취소
                              </Button>
                            )}
                            {job.status === "FAILED" && (
                              <>
                                <Button
                                  size="small"
                                  color={needsExternalVerificationBeforeRetry(job) ? "warning" : "primary"}
                                  variant="contained"
                                  startIcon={<ReplayOutlinedIcon />}
                                  aria-busy={busy} disabled={busy}
                                  onClick={() => openRetryDialog(job)}
                                >
                                  {needsExternalVerificationBeforeRetry(job) ? "확인 후 재신청" : "다시 신청"}
                                </Button>
                                <Button
                                  size="small"
                                  color="error"
                                  variant="outlined"
                                  startIcon={<DeleteOutlineIcon />}
                                  aria-busy={busy} disabled={busy}
                                  onClick={() => setDeleteTarget({ mode: "single", job })}
                                >
                                  삭제
                                </Button>
                              </>
                            )}
                          </Stack>
                        </Stack>

                        {isSamsungArsWaiting ? (() => {
                          const arsPhone = arsGuide?.arsPhone || SAMSUNG_LIFE_ARS_PHONE;
                          const faxPhone = arsGuide?.faxPhone || SAMSUNG_LIFE_FAX_PHONE;
                          const telHref = `tel:${String(arsPhone).replace(/[^0-9+*#]/g, "")}`;
                          const needsConsultant = Boolean(arsGuide?.requiresConsultantCode);
                          const consultantLabel = arsGuide?.consultantCodeLabel || "컨설턴트 코드";
                          const consultantSuffix = arsGuide?.consultantCodeSuffix ?? "#";
                          const serialLabel = arsGuide?.serialNumberLabel || "동의서 일련번호";
                          const serialSuffix = arsGuide?.serialNumberSuffix ?? "";
                          const serialVal = String(job.consent_serial_number || "").trim();
                          const deadlineShort = arsGuide?.deadlineShort || "당일 완료 필수";
                          const postTimeoutHint =
                            arsGuide?.postTimeoutHint ||
                            "시간 초과 후에도 기한 내에 ARS 입력을 마치면 '다시 신청' 시 팩스 재발송 없이 승인 확인됩니다.";
                          return (
                            <Alert
                              severity="warning"
                              variant="outlined"
                              sx={{
                                py: 1,
                                "& .MuiAlert-message": { width: "100%", minWidth: 0 },
                              }}
                            >
                              <Stack spacing={1} sx={{ width: "100%" }}>
                                <Typography
                                  variant="subtitle2"
                                  fontWeight={800}
                                  sx={{ wordBreak: "keep-all", lineHeight: 1.45 }}
                                >
                                  고객 ARS 전화 입력 필요 ·{" "}
                                  <Box
                                    component="a"
                                    href={telHref}
                                    sx={{
                                      color: "inherit",
                                      fontWeight: 800,
                                      textDecoration: "underline",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    {arsPhone}
                                  </Box>
                                  {needsConsultant && resolvedAgentId
                                    ? ` · ${consultantLabel} ${resolvedAgentId}${consultantSuffix}`
                                    : ""}
                                  {serialVal ? ` · ${serialLabel} ${serialVal}${serialSuffix}` : ""}{" "}
                                  ({deadlineShort})
                                </Typography>
                                <Typography
                                  variant="body2"
                                  sx={{ wordBreak: "keep-all", lineHeight: 1.55 }}
                                >
                                  동의서 팩스({faxPhone}) 발송 완료 · 고객에게{" "}
                                  <Box
                                    component="a"
                                    href={telHref}
                                    sx={{
                                      color: "inherit",
                                      fontWeight: 800,
                                      textDecoration: "underline",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    {arsPhone}
                                  </Box>
                                  으로 전화해{" "}
                                  {needsConsultant ? (
                                    resolvedAgentId ? (
                                      <>
                                        <strong>
                                          {consultantLabel} {resolvedAgentId}
                                          {consultantSuffix}
                                        </strong>{" "}
                                        ·{" "}
                                      </>
                                    ) : (
                                      `${consultantLabel}${consultantSuffix} · `
                                    )
                                  ) : null}
                                  {arsGuide?.requiresSerialNumber !== false ? (
                                    serialVal ? (
                                      <>
                                        <strong>
                                          {serialLabel} {serialVal}
                                          {serialSuffix}
                                        </strong>{" "}
                                        →{" "}
                                      </>
                                    ) : (
                                      `${serialLabel}${serialSuffix} → `
                                    )
                                  ) : null}
                                  주민등록번호를 입력하도록 안내해 주세요. {postTimeoutHint}
                                </Typography>
                                {arsGuide?.operatingHoursNote && (
                                  <Typography
                                    variant="caption"
                                    color="text.secondary"
                                    sx={{ display: "block", wordBreak: "keep-all", lineHeight: 1.5 }}
                                  >
                                    ※ {arsGuide.operatingHoursNote}
                                  </Typography>
                                )}
                                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ pt: 0.25 }}>
                                  <Button
                                    size="small"
                                    color="warning"
                                    variant="contained"
                                    startIcon={<ContentCopyOutlinedIcon />}
                                    onClick={() => handleCopySamsungLifeArsGuide(job, resolvedAgentId)}
                                    sx={{
                                      fontWeight: 700,
                                      whiteSpace: "nowrap",
                                      alignSelf: { xs: "stretch", sm: "flex-start" },
                                    }}
                                  >
                                    고객 안내 문구 복사
                                  </Button>
                                </Stack>
                              </Stack>
                            </Alert>
                          );
                        })() : isMetlifeEsmapGuide ? (
                          <Alert
                            severity="info"
                            variant="outlined"
                            sx={{
                              py: 1.25,
                              "& .MuiAlert-message": { width: "100%", minWidth: 0 },
                            }}
                          >
                            <Stack spacing={1} sx={{ width: "100%" }}>
                              <Typography
                                variant="subtitle2"
                                fontWeight={800}
                                sx={{ wordBreak: "keep-all", lineHeight: 1.45 }}
                              >
                                메트라이프생명 후속 진행 안내 (esMAP 동의서 전송 · ARS 실주민번호 등록)
                              </Typography>
                              <Typography
                                variant="body2"
                                color="text.secondary"
                                sx={{ wordBreak: "keep-all", lineHeight: 1.55 }}
                              >
                                <strong>보조개 처리 완료:</strong> MetPlus 고객정보(성명·생년월일·성별·직업·운전·연락처·주소) 사전등록과 필수 9개 항목 체크 및 고객 자필서명이 날인된 가입설계동의서 PDF 문서함 저장이 끝났습니다.
                              </Typography>
                              <Box component="ul" sx={{ m: 0, pl: 2.25, "& li": { mb: 0.5 } }}>
                                <li>
                                  <Typography variant="body2" sx={{ wordBreak: "keep-all", lineHeight: 1.55 }}>
                                    <strong>1단계 · esMAP 모바일 앱으로 동의서 전송 (발행일로부터 5영업일 이내):</strong>{" "}
                                    메트라이프생명의 팩스(WebFAX) 접수 종료로 서면동의서는 esMAP 앱에서만 접수됩니다.{" "}
                                    <strong>「동의서 PDF 보기」</strong>에서 날인 완료된 동의서를 열어 스마트폰 esMAP 앱으로 이미지 전송/촬영해 주세요. (자동승인 반영 시간: 매일 08:00~21:00)
                                  </Typography>
                                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.25, wordBreak: "keep-all", lineHeight: 1.5 }}>
                                    ※ esMAP 미설치 시 스마트폰 브라우저(안드로이드 크롬 / 아이폰 사파리)에서 설치 링크 접속 → MetPlus 동일 계정 로그인 (안드로이드: 출처 알 수 없는 앱 허용 / 아이폰: 설정 → 일반 → VPN 및 기기 관리 → 기업용 앱 신뢰)
                                  </Typography>
                                </li>
                                <li>
                                  <Typography variant="body2" sx={{ wordBreak: "keep-all", lineHeight: 1.55 }}>
                                    <strong>2단계 · 실주민등록번호 등록 (가입설계·청약 시):</strong>{" "}
                                    고객 직접 등록{" "}
                                    <Box component="a" href="tel:0805220700" sx={{ color: "inherit", fontWeight: 700, textDecoration: "underline", whiteSpace: "nowrap" }}>
                                      080-522-0700
                                    </Box>{" "}
                                    (무료) / 설계사 경유 등록{" "}
                                    <Box component="a" href="tel:15220700" sx={{ color: "inherit", fontWeight: 700, textDecoration: "underline", whiteSpace: "nowrap" }}>
                                      1522-0700
                                    </Box>
                                  </Typography>
                                </li>
                              </Box>
                              <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ pt: 0.25 }}>
                                {metlifeConsentDocId && (
                                  <Button
                                    size="small"
                                    color="primary"
                                    variant="contained"
                                    startIcon={<PictureAsPdfOutlinedIcon />}
                                    onClick={() => navigate(`/crm/documents?docId=${metlifeConsentDocId}`)}
                                    sx={{ fontWeight: 700, whiteSpace: "nowrap", alignSelf: { xs: "stretch", sm: "flex-start" } }}
                                  >
                                    동의서 PDF 보기
                                  </Button>
                                )}
                                <Button
                                  size="small"
                                  color="info"
                                  variant="outlined"
                                  component="a"
                                  href="https://tip.metlife.co.kr/share?share=T5094"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  sx={{ fontWeight: 700, whiteSpace: "nowrap", alignSelf: { xs: "stretch", sm: "flex-start" } }}
                                >
                                  esMAP 설치 링크 열기
                                </Button>
                              </Stack>
                            </Stack>
                          </Alert>
                        ) : (
                          showNoticeBox &&
                          customerMsg && (
                            <Alert
                              severity={isCancelled ? "info" : job.status === "FAILED" ? "error" : "warning"}
                              variant="outlined"
                              sx={{ py: 0.5 }}
                            >
                              {customerMsg}
                            </Alert>
                          )
                        )}
                      </Stack>
                    </Paper>
                  );
                })
              )}
            </Stack>
          )}

          {section === "accounts" && (
            <Stack spacing={{ xs: 2, sm: 2.5 }}>
              <Alert
                severity="warning"
                sx={{ py: { xs: 0.75, sm: 1 }, fontSize: { xs: "0.8rem", sm: "0.875rem" } }}
              >
                <strong>계정 보안 및 잠금 방지 안내:</strong> 모든 포털 비밀번호와 생년월일은 Fernet 대칭 암호화 후 DB에 저장되며, Windows 워커 실행 직전에만 복호화됩니다. <strong>KB손해보험 등은 1차 로그인 5회 연속 실패 시 계정이 잠기므로</strong> 실패 시 자동 재시도를 수행하지 않습니다.
              </Alert>

              <Paper variant="outlined" sx={{ p: { xs: 1.75, sm: 2.25 }, borderRadius: "16px" }}>
                <Stack spacing={1.5}>
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    justifyContent="space-between"
                    alignItems={{ xs: "flex-start", sm: "center" }}
                    spacing={1}
                  >
                    <Box>
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Typography variant="subtitle1" fontWeight={800}>
                          설계사 자필 서명 등록 (동의서 요청 컨설턴트 서명)
                        </Typography>
                        <Chip
                          size="small"
                          color={agentSignature.has_signature ? "success" : "warning"}
                          label={agentSignature.has_signature ? "등록 완료" : "미등록 · 삼성생명 필수"}
                        />
                        {agentSignature.has_signature && agentSignature.updated_at && (
                          <Typography variant="caption" color="text.secondary">
                            저장일 {formatDateTime(agentSignature.updated_at)}
                          </Typography>
                        )}
                      </Stack>
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.35 }}>
                        삼성생명 등 설계사 서명란이 있는 가입설계동의서 팩스 발송 시 자동으로 함께 날인됩니다. (Fernet 암호화 보관)
                      </Typography>
                    </Box>
                    {agentSignature.has_signature && !editingAgentSig && (
                      <Stack direction="row" spacing={1} flexShrink={0}>
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<EditOutlinedIcon />}
                          disabled={agentSigBusy}
                          onClick={() => {
                            setAgentSigDraft("");
                            setEditingAgentSig(true);
                          }}
                        >
                          서명 변경
                        </Button>
                        <Button
                          size="small"
                          color="error"
                          variant="outlined"
                          startIcon={<DeleteOutlineIcon />}
                          disabled={agentSigBusy}
                          onClick={handleDeleteAgentSignature}
                        >
                          서명 삭제
                        </Button>
                      </Stack>
                    )}
                  </Stack>

                  {agentSignature.schema_ready === false ? (
                    <Alert severity="info" variant="outlined">
                      설계사 자필 서명 DB 스키마(<code>147_insurer_agent_signatures.sql</code>) 적용 후 등록할 수 있습니다.
                    </Alert>
                  ) : agentSignature.has_signature && !editingAgentSig ? (
                    <Box
                      sx={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        p: 1.5,
                        border: "1px solid",
                        borderColor: "divider",
                        borderRadius: 2,
                        bgcolor: "#fff",
                        maxWidth: 320,
                        minHeight: 88,
                      }}
                    >
                      {agentSignature.signature_data_url ? (
                        <Box
                          component="img"
                          src={agentSignature.signature_data_url}
                          alt="등록된 설계사 자필 서명"
                          sx={{ maxWidth: "100%", maxHeight: 76, objectFit: "contain" }}
                        />
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          설계사 자필 서명이 등록되어 있습니다.
                        </Typography>
                      )}
                    </Box>
                  ) : (
                    <Stack spacing={1.25}>
                      <SignaturePad
                        label="설계사 자필 서명"
                        value={agentSigDraft}
                        onChange={setAgentSigDraft}
                        disabled={agentSigBusy}
                      />
                      <Stack direction="row" spacing={1}>
                        <Button
                          variant="contained"
                          size="small"
                          disabled={!agentSigDraft || agentSigBusy}
                          onClick={handleSaveAgentSignature}
                        >
                          {agentSigBusy ? "저장 중..." : "설계사 서명 저장"}
                        </Button>
                        {editingAgentSig && (
                          <Button
                            variant="outlined"
                            size="small"
                            disabled={agentSigBusy}
                            onClick={() => {
                              setEditingAgentSig(false);
                              setAgentSigDraft("");
                            }}
                          >
                            취소
                          </Button>
                        )}
                      </Stack>
                    </Stack>
                  )}
                </Stack>
              </Paper>

              <Paper variant="outlined" sx={{ px: { xs: 0.5, sm: 2 }, borderRadius: "16px" }}>
                <Tabs
                  value={accountCategory}
                  onChange={(_e, val) => setAccountCategory(val)}
                  variant={isMobile ? "fullWidth" : "standard"}
                >
                  <Tab
                    value="ALL"
                    label={`전체 (${insurers.length})`}
                    sx={{ minWidth: 0, minHeight: { xs: 42, sm: 48 }, px: { xs: 1, sm: 2 }, fontSize: { xs: "0.8rem", sm: "0.875rem" } }}
                  />
                  <Tab
                    value="GENERAL"
                    label={`손해보험 (${insurers.filter((i) => i.category === "GENERAL").length})`}
                    sx={{ minWidth: 0, minHeight: { xs: 42, sm: 48 }, px: { xs: 1, sm: 2 }, fontSize: { xs: "0.8rem", sm: "0.875rem" } }}
                  />
                  <Tab
                    value="LIFE"
                    label={`생명보험 (${insurers.filter((i) => i.category === "LIFE").length})`}
                    sx={{ minWidth: 0, minHeight: { xs: 42, sm: 48 }, px: { xs: 1, sm: 2 }, fontSize: { xs: "0.8rem", sm: "0.875rem" } }}
                  />
                </Tabs>
              </Paper>

              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "1fr",
                    sm: "repeat(2, minmax(0, 1fr))",
                    md: "repeat(3, minmax(0, 1fr))",
                  },
                  gap: { xs: 1.5, sm: 2 },
                }}
              >
                {filteredInsurers.map((ins) => {
                  const acct = accountByCode[ins.code];
                  const dirItem = directoryByCode[ins.code];
                  const ciColor = getInsurerCiColor(ins.code, dirItem);
                  const checkMeta = acct
                    ? LOGIN_CHECK_META[acct.login_check_state] || {
                        label: acct.login_check_state,
                        color: "default",
                      }
                    : null;

                  return (
                    <Paper
                      key={ins.code}
                      variant="outlined"
                      sx={{
                        borderRadius: { xs: 2.5, sm: 3 },
                        overflow: "hidden",
                        height: "100%",
                        minWidth: 0,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                      }}
                    >
                      <Box>
                        <Box sx={{ height: { xs: 4, sm: 6 }, bgcolor: ciColor }} />
                        <Box sx={{ p: { xs: 1.5, sm: 2.5 }, pb: 0 }}>
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                            spacing={1}
                            sx={{ mb: { xs: 1, sm: 1.25 } }}
                          >
                            <Box title={ins.name} sx={{ minWidth: 0, flexShrink: 0 }}>
                              <InsurerLogoBadge logo={dirItem?.logo} insurer={ins} size={isMobile ? "sm" : "md"} />
                            </Box>
                            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ minWidth: 0, justifyContent: "flex-end" }}>
                              <Chip
                                size="small"
                                label={ins.category_label}
                                variant="outlined"
                                sx={{ height: 22 }}
                              />
                              <Chip
                                size="small"
                                label={ins.automation_ready ? "자동화 지원" : "준비중"}
                                color={ins.automation_ready ? "primary" : "default"}
                                variant={ins.automation_ready ? "filled" : "outlined"}
                                sx={{ height: 22 }}
                              />
                              {checkMeta && (
                                <Chip
                                  size="small"
                                  label={checkMeta.label}
                                  color={checkMeta.color}
                                  sx={{ height: 22 }}
                                />
                              )}
                            </Stack>
                          </Stack>

                          <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{
                              mb: { xs: 1, sm: 1.5 },
                              minHeight: { xs: "auto", sm: 38 },
                              fontSize: { xs: "0.8rem", sm: "0.875rem" },
                            }}
                          >
                            {ins.note}
                          </Typography>

                          {acct ? (
                            <Paper variant="outlined" sx={{ p: { xs: 1.25, sm: 1.5 }, borderRadius: 2, bgcolor: "#F8FAFC" }}>
                              <Typography variant="body2" fontWeight={700}>
                                ID: {acct.agent_id}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" display="block">
                                비밀번호: 저장됨 (암호화)
                              </Typography>
                              {Object.entries(acct.extra_masked || {}).map(([k, v]) => (
                                <Typography key={k} variant="caption" color="text.secondary" display="block">
                                  추가필드({k}): {v}
                                </Typography>
                              ))}
                              {acct.login_checked_at && (
                                <Typography variant="caption" color="text.secondary" display="block">
                                  최근 실행: {formatDateTime(acct.login_checked_at)}
                                </Typography>
                              )}
                            </Paper>
                          ) : (
                            <Alert
                              severity="info"
                              variant="outlined"
                              sx={{ py: { xs: 0.25, sm: 0.75 }, fontSize: { xs: "0.8rem", sm: "0.875rem" } }}
                            >
                              아직 등록된 계정이 없습니다.
                            </Alert>
                          )}
                        </Box>
                      </Box>

                      <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ p: { xs: 1.5, sm: 2.5 }, pt: { xs: 1.25, sm: 2 } }}>
                        {acct && (
                          <Button
                            size="small"
                            color="error"
                            startIcon={<DeleteOutlineIcon />}
                            aria-busy={busy} disabled={busy}
                            onClick={() => handleDeleteAccount(ins)}
                            sx={{ minHeight: { xs: 36, sm: "auto" } }}
                          >
                            삭제
                          </Button>
                        )}
                        <Button
                          size="small"
                          variant={acct ? "outlined" : "contained"}
                          startIcon={<EditOutlinedIcon />}
                          aria-busy={busy} disabled={busy}
                          onClick={() => openAccountDialog(ins)}
                          sx={{ flex: { xs: 1, sm: "0 0 auto" }, minHeight: { xs: 36, sm: "auto" } }}
                        >
                          {acct ? "수정" : "계정 등록"}
                        </Button>
                      </Stack>
                    </Paper>
                  );
                })}
              </Box>
            </Stack>
          )}
        </>
      )}

      {/* Account Upsert Dialog */}
      <Dialog
        open={Boolean(editingInsurer)}
        onClose={() => !busy && setEditingInsurer(null)}
        maxWidth="xs"
        fullWidth
        fullScreen={isMobile}
      >
        <Box component="form" onSubmit={handleSaveAccount}>
          <DialogTitle fontWeight={800}>
            <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap>
              {editingInsurer && (
                <InsurerLogoBadge
                  logo={directoryByCode[editingInsurer.code]?.logo}
                  insurer={editingInsurer}
                  size={isMobile ? "sm" : "md"}
                />
              )}
              <span>
                {editingInsurer?.name} 포털 계정 {accountByCode[editingInsurer?.code] ? "수정" : "등록"}
              </span>
            </Stack>
          </DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField
                required
                fullWidth
                label="설계사 포털 ID"
                value={accountForm.agent_id}
                onChange={(e) => setAccountForm((p) => ({ ...p, agent_id: e.target.value }))}
              />
              <TextField
                required
                fullWidth
                type="password"
                label="포털 비밀번호"
                placeholder="변경 또는 신규 입력"
                value={accountForm.password}
                onChange={(e) => setAccountForm((p) => ({ ...p, password: e.target.value }))}
              />
              {(editingInsurer?.extra_fields || []).map((field) => {
                const hasOptions = Array.isArray(field.options) && field.options.length > 0;
                const isNumeric = Boolean(field.digits) && !hasOptions;
                return (
                  <TextField
                    key={field.key}
                    select={hasOptions}
                    required={Boolean(field.required)}
                    fullWidth
                    label={field.label}
                    placeholder={field.placeholder}
                    value={accountForm.extra_fields[field.key] || ""}
                    inputProps={
                      hasOptions
                        ? undefined
                        : {
                            inputMode: isNumeric ? "numeric" : "text",
                            maxLength: field.digits || field.max_length || undefined,
                          }
                    }
                    onChange={(e) => {
                      const raw = e.target.value;
                      const nextVal = isNumeric ? raw.replace(/\D/g, "") : raw;
                      setAccountForm((p) => ({
                        ...p,
                        extra_fields: {
                          ...p.extra_fields,
                          [field.key]: nextVal,
                        },
                      }));
                    }}
                    InputProps={
                      field.digits && !hasOptions
                        ? {
                            endAdornment: (
                              <InputAdornment position="end">{field.digits}자리</InputAdornment>
                            ),
                          }
                        : undefined
                    }
                  >
                    {hasOptions
                      ? field.options.map((opt) => (
                          <MenuItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </MenuItem>
                        ))
                      : null}
                  </TextField>
                );
              })}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={() => setEditingInsurer(null)} aria-busy={busy} disabled={busy}>
              취소
            </Button>
            <Button type="submit" variant="contained" aria-busy={busy} disabled={busy}>
              {busy ? "저장 중..." : "암호화 저장"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Retry Dialog */}
      <Dialog
        open={Boolean(retryTarget)}
        onClose={() => !busy && setRetryTarget(null)}
        maxWidth="sm"
        fullWidth
        fullScreen={isMobile}
      >
        <DialogTitle fontWeight={800}>
          <Stack direction="row" spacing={1.25} alignItems="center">
            {retryTarget && (
              <InsurerLogoBadge
                logo={directoryByCode[retryTarget.insurer_code]?.logo}
                code={retryTarget.insurer_code}
                name={retryTarget.insurer_name}
                size="md"
              />
            )}
            <span>
              {String(retryTarget?.coverage_analysis_status || "").toUpperCase() ===
              "CLAIM_HISTORY_ONLY"
                ? `업계보상력 다운로드 재시도 (${retryTarget?.customer_name})`
                : String(retryTarget?.coverage_analysis_status || "").toUpperCase() ===
                    "COVERAGE_ONLY"
                  ? `보장분석 PDF 재다운로드 (${retryTarget?.customer_name})`
                  : `고객등록 자동화 재신청 (${retryTarget?.customer_name})`}
            </span>
          </Stack>
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {retryTarget && (
              <Alert severity={retryNeedsExternalCheck ? "warning" : "info"} variant="outlined">
                안내: {getCustomerFriendlyJobMessage(retryTarget)}
              </Alert>
            )}
            {retryTarget?.insurer_code === "SAMSUNG_LIFE" &&
              retryTarget?.error_code === "FAX_CONSENT_TIMEOUT" && (
                <Alert severity="info" variant="outlined">
                  고객이 <strong>오늘(당일) 안에 {SAMSUNG_LIFE_ARS_PHONE} ARS 입력</strong>을 완료했다면
                  다시 신청 시 팩스 재발송 없이 승인 여부만 바로 확인합니다. 날짜가 넘어간 경우 기존
                  미승인 건을 정리하고 새 동의서를 재발행합니다.
                </Alert>
              )}
            {retryNeedsExternalCheck && (
              <Box>
                <Alert severity="warning" sx={{ mb: 1 }}>
                  중단 직전 단계에서 이미 고객 등록 또는 동의서 팩스 발송이 보험사에 반영되었을 가능성이
                  있습니다. 포털에서 반영 여부를 먼저 확인하지 않고 재신청하면 중복 등록·중복 팩스가
                  발생할 수 있습니다.
                </Alert>
                <FormControlLabel
                  control={
                    <Checkbox data-guide-field="confirm"
                      checked={retryExternalChecked}
                      onChange={(e) => setRetryExternalChecked(e.target.checked)}
                    />
                  }
                  label="보험사 포털에서 고객 등록 및 동의서 팩스 중복 여부를 직접 확인했습니다."
                />
              </Box>
            )}
            <Alert
              severity={
                retryIsFreeDocOnly || isBetaFree
                  ? "success"
                  : insufficientRetryPoints
                    ? "warning"
                    : "info"
              }
              variant="outlined"
            >
              {retryIsFreeDocOnly ? (
                <>팩스 발송 없이 진행되므로 꼬막이 차감되지 않습니다 (무료 · 0꼬막).</>
              ) : isBetaFree ? (
                <>
                  베타테스트 기간({betaFreeDays}일간 · {betaFreeUntilFull}까지) 동안 재신청도{" "}
                  <strong>꼬막 차감 없이 무료</strong>로 진행됩니다.
                </>
              ) : (
                <>
                  재신청 시 <strong>{unitKkomakCost}꼬막</strong>이 차감되며, 실패·취소 시 즉시 자동 환불됩니다.
                  {pointBalanceLoaded ? ` (현재 보유 ${currentTotalPoints.toLocaleString()}꼬막)` : ""}
                </>
              )}
            </Alert>
            {!retryIsFreeDocOnly && (
              <FormControlLabel
                control={
                  <Checkbox
                    checked={retryRequireFax}
                    onChange={(e) => setRetryRequireFax(e.target.checked)}
                  />
                }
                label="서명 동의서 자동 팩스 발송 포함 (이미 팩스가 정상 접수되었다면 체크 해제 가능)"
              />
            )}
            {!retryIsFreeDocOnly && retryTarget?.insurer_code === "KB_INSURE" && (
              <FormControlLabel
                control={
                  <Checkbox
                    checked={retryDownloadCoverage}
                    onChange={(e) => setRetryDownloadCoverage(e.target.checked)}
                  />
                }
                label="KB손해보험 보장분석 PDF 자동 다운로드 (고객 문서함 저장)"
              />
            )}
            {!retryIsFreeDocOnly && retryRequireFax && (
              <Box>
                {retryIsMinor && (
                  <Stack spacing={1.5} sx={{ mb: 1.5 }}>
                    <Alert severity="info">
                      <strong>만 14세 미만 미성년자</strong> 동의서에는{" "}
                      <strong>법정대리인(친권자) 성함 및 자필 서명</strong>이 기재됩니다. 기존 서명이
                      미성년자 본인 이름이었다면 &apos;다른 서명으로 변경하기&apos;로 법정대리인 서명을 입력해
                      주세요.
                    </Alert>
                    <Grid container spacing={1.5}>
                      <Grid item xs={12} sm={7}>
                        <TextField
                          required
                          fullWidth
                          size="small"
                          label="법정대리인(친권자) 성함"
                          placeholder="예: 홍길동 (부모 성함)"
                          value={retryGuardianName}
                          onChange={(e) => setRetryGuardianName(e.target.value)}
                          disabled={busy}
                        />
                      </Grid>
                      <Grid item xs={12} sm={5}>
                        <TextField
                          select
                          fullWidth
                          size="small"
                          label="고객과의 관계"
                          value={retryGuardianRelationship}
                          onChange={(e) => setRetryGuardianRelationship(e.target.value)}
                          disabled={busy}
                        >
                          {GUARDIAN_RELATIONSHIP_OPTIONS.map((rel) => (
                            <MenuItem key={rel} value={rel}>
                              {rel}
                            </MenuItem>
                          ))}
                        </TextField>
                      </Grid>
                    </Grid>
                  </Stack>
                )}
                {retryTarget?.has_saved_signature ? (
                  <>
                    <Alert
                      severity="success"
                      sx={{ mb: showRetrySignaturePad ? 1.5 : 0 }}
                      action={
                        <Button
                          size="small"
                          color="inherit"
                          aria-busy={busy} disabled={busy}
                          onClick={() => {
                            if (showRetrySignaturePad) {
                              setShowRetrySignaturePad(false);
                              setRetrySignatureUrl("");
                            } else {
                              setShowRetrySignaturePad(true);
                            }
                          }}
                          sx={{ fontWeight: 700, whiteSpace: "nowrap" }}
                        >
                          {showRetrySignaturePad ? "저장된 서명 그대로 사용" : "다른 서명으로 변경하기"}
                        </Button>
                      }
                    >
                      이전 신청 시 저장된 {retryIsMinor ? "서명" : "고객 자필 서명"}으로 그대로 진행합니다.
                    </Alert>
                    {showRetrySignaturePad && (
                      <SignaturePad
                        label={
                          retryIsMinor
                            ? "새 법정대리인(친권자) 자필 서명 (변경 시에만 입력)"
                            : "새 자필 서명 (변경 시에만 입력)"
                        }
                        value={retrySignatureUrl}
                        onChange={setRetrySignatureUrl}
                        disabled={busy}
                      />
                    )}
                  </>
                ) : (
                  <>
                    <Alert severity="warning" sx={{ mb: 1.5 }}>
                      저장된 서명이 없어 아래에{" "}
                      {retryIsMinor ? "법정대리인(친권자) 자필 서명" : "고객 자필 서명"}을 입력해 주세요.
                    </Alert>
                    <SignaturePad
                      label={retryIsMinor ? "법정대리인(친권자) 자필 서명" : "고객 자필 서명"}
                      value={retrySignatureUrl}
                      onChange={setRetrySignatureUrl}
                      disabled={busy}
                    />
                  </>
                )}
              </Box>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setRetryTarget(null)} aria-busy={busy} disabled={busy}>
            취소
          </Button>
          <Button
            variant="contained"
            onClick={handleConfirmRetry}
            aria-busy={Boolean(busy)} data-disabled-reason={insufficientRetryPoints ? '재시도에 필요한 꼬막이 부족합니다.' : '외부 처리 여부를 확인하고 체크해 주세요.'} data-focus-field={insufficientRetryPoints?null:'confirm'}
            disabled={
              busy ||
              insufficientRetryPoints ||
              (retryNeedsExternalCheck && !retryExternalChecked)
            }
          >
            {busy
              ? "재신청 중..."
              : retryIsFreeDocOnly
                ? "다시 다운로드 요청 (무료 · 0꼬막)"
                : isBetaFree
                  ? "재신청 대기열 등록 (베타 무료)"
                  : `재신청 대기열 등록 (${unitKkomakCost}꼬막)`}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Apply to Other Insurers Modal Dialog */}
      <Dialog
        open={Boolean(applyOtherTarget)}
        onClose={() => !busy && setApplyOtherTarget(null)}
        maxWidth="sm"
        fullWidth
        fullScreen={isMobile}
      >
        <DialogTitle fontWeight={800}>
          다른 보험사 고객등록 신청 · {applyOtherTarget?.customer_name}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <Typography variant="body2" color="text.secondary">
              기존 <strong>{applyOtherTarget?.insurer_name}</strong> 이력의 고객 정보(주민번호·연락처·주소 등)를
              그대로 사용해 선택한 보험사에 바로 신청합니다. 직업은 대상 보험사 기본 분류로 자동 매핑됩니다.
            </Typography>

            <Box>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                <Typography variant="subtitle2" fontWeight={700}>
                  신청할 보험사 선택 ({applyOtherSelectedCodes.length}개 선택)
                </Typography>
                {applyOtherSelectableCodes.length > 0 && (
                  <Button
                    size="small"
                    disabled={busy}
                    onClick={() => {
                      const allSelected = applyOtherSelectableCodes.every((code) =>
                        applyOtherSelectedCodes.includes(code)
                      );
                      setApplyOtherSelectedCodes(allSelected ? [] : applyOtherSelectableCodes);
                    }}
                  >
                    {applyOtherSelectableCodes.every((code) =>
                      applyOtherSelectedCodes.includes(code)
                    )
                      ? "선택 해제"
                      : "신청 가능 전체 선택"}
                  </Button>
                )}
              </Stack>

              {applyOtherSelectableCodes.length === 0 && (
                <Alert severity="info" sx={{ mb: 1 }}>
                  추가로 신청할 수 있는 등록된 보험사가 없습니다. [보험사 계정 등록] 탭에서 계정을 먼저 등록해
                  주세요.
                </Alert>
              )}

              <Grid container spacing={1}>
                {applyOtherCandidateInsurers.map((ins) => {
                  const hasAccount = Boolean(accountByCode[ins.code]);
                  const regState = applyOtherStatusMap.byCode[ins.code]?.state;
                  const disabled = busy || !hasAccount || regState === "COMPLETED" || regState === "ACTIVE";
                  const checked = applyOtherSelectedCodes.includes(ins.code);
                  const badgeLabel = !hasAccount
                    ? "계정 미등록"
                    : regState === "COMPLETED"
                      ? "등록 완료"
                      : regState === "ACTIVE"
                        ? "진행중"
                        : null;
                  const badgeColor = !hasAccount
                    ? "default"
                    : regState === "COMPLETED"
                      ? "success"
                      : "info";

                  return (
                    <Grid item xs={12} sm={6} key={ins.code}>
                      <Paper
                        variant="outlined"
                        onClick={() => {
                          if (!disabled) toggleApplyOtherCode(ins.code);
                        }}
                        sx={{
                          px: 1.25,
                          py: 0.75,
                          borderRadius: 2,
                          cursor: disabled ? "not-allowed" : "pointer",
                          opacity: disabled ? 0.6 : 1,
                          borderColor: checked ? "primary.main" : "divider",
                          bgcolor: checked ? "action.selected" : "background.paper",
                        }}
                      >
                        <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="space-between">
                          <Stack direction="row" spacing={0.5} alignItems="center" sx={{ minWidth: 0 }}>
                            <Checkbox
                              size="small"
                              checked={checked}
                              disabled={disabled}
                              onClick={(e) => e.stopPropagation()}
                              onChange={() => {
                                if (!disabled) toggleApplyOtherCode(ins.code);
                              }}
                              sx={{ p: 0.5 }}
                            />
                            <Box sx={{ minWidth: 0 }}>
                              <Typography variant="body2" fontWeight={700} noWrap>
                                {ins.name}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" noWrap>
                                {ins.category_label}
                              </Typography>
                            </Box>
                          </Stack>
                          {badgeLabel && (
                            <Chip
                              size="small"
                              label={badgeLabel}
                              color={badgeColor}
                              variant="outlined"
                              sx={{ fontSize: "0.7rem", height: 20, flexShrink: 0 }}
                            />
                          )}
                        </Stack>
                      </Paper>
                    </Grid>
                  );
                })}
              </Grid>
            </Box>

            {applyOtherMissingSamsungLifeAgentSig && (
              <Alert severity="warning">
                <strong>삼성생명</strong> 동의서 팩스 발송에는 [보험사 계정 등록] 탭에서{" "}
                <strong>설계사 자필 서명</strong>을 먼저 등록해 주세요.
              </Alert>
            )}

            <Alert severity={insufficientApplyOtherPoints ? "error" : isBetaFree ? "success" : "info"}>
              {isBetaFree ? (
                <>
                  베타 무료 기간 중 <strong>0꼬막(무료)</strong>으로 신청됩니다.
                  {betaFreeUntilFull ? ` (${betaFreeUntilFull}까지)` : ""}
                </>
              ) : (
                <>
                  {applyOtherSelectedCodes.length}개 보험사 × <strong>{unitKkomakCost}꼬막</strong> ={" "}
                  <strong>{applyOtherTotalCost.toLocaleString()}꼬막</strong>이 차감되며, 실패·취소 시 즉시 자동
                  환불됩니다.
                  {pointBalanceLoaded ? ` (현재 보유 ${currentTotalPoints.toLocaleString()}꼬막)` : ""}
                  {insufficientApplyOtherPoints ? " — 보유 꼬막이 부족합니다." : ""}
                </>
              )}
            </Alert>

            <FormControlLabel
              control={
                <Checkbox
                  checked={applyOtherRequireFax}
                  onChange={(e) => setApplyOtherRequireFax(e.target.checked)}
                />
              }
              label="서명 동의서 자동 팩스 발송 포함 (이미 동의가 완료된 경우 체크 해제 가능)"
            />

            {applyOtherSelectedCodes.includes("KB_INSURE") && (
              <FormControlLabel
                control={
                  <Checkbox
                    checked={applyOtherDownloadCoverage}
                    onChange={(e) => setApplyOtherDownloadCoverage(e.target.checked)}
                  />
                }
                label="KB손해보험 보장분석 PDF 자동 다운로드 (고객 문서함 저장)"
              />
            )}

            {applyOtherRequireFax && (
              <Box>
                {applyOtherIsMinor && (
                  <Stack spacing={1.5} sx={{ mb: 1.5 }}>
                    <Alert severity="info">
                      <strong>만 14세 미만 미성년자</strong> 동의서에는{" "}
                      <strong>법정대리인(친권자) 성함 및 자필 서명</strong>이 기재됩니다. 기존 서명이
                      미성년자 본인 이름이었다면 &apos;다른 서명으로 변경하기&apos;로 법정대리인 서명을 입력해
                      주세요.
                    </Alert>
                    <Grid container spacing={1.5}>
                      <Grid item xs={12} sm={7}>
                        <TextField
                          required
                          fullWidth
                          size="small"
                          label="법정대리인(친권자) 성함"
                          placeholder="예: 홍길동 (부모 성함)"
                          value={applyOtherGuardianName}
                          onChange={(e) => setApplyOtherGuardianName(e.target.value)}
                          disabled={busy}
                        />
                      </Grid>
                      <Grid item xs={12} sm={5}>
                        <TextField
                          select
                          fullWidth
                          size="small"
                          label="고객과의 관계"
                          value={applyOtherGuardianRelationship}
                          onChange={(e) => setApplyOtherGuardianRelationship(e.target.value)}
                          disabled={busy}
                        >
                          {GUARDIAN_RELATIONSHIP_OPTIONS.map((rel) => (
                            <MenuItem key={rel} value={rel}>
                              {rel}
                            </MenuItem>
                          ))}
                        </TextField>
                      </Grid>
                    </Grid>
                  </Stack>
                )}

                {applyOtherHasReusableSig ? (
                  <>
                    <Alert
                      severity="success"
                      sx={{ mb: showApplyOtherSignaturePad ? 1.5 : 0 }}
                      action={
                        <Button
                          size="small"
                          color="inherit"
                          aria-busy={busy}
                          disabled={busy}
                          onClick={() => {
                            if (showApplyOtherSignaturePad) {
                              setShowApplyOtherSignaturePad(false);
                              setApplyOtherSignatureUrl("");
                            } else {
                              setShowApplyOtherSignaturePad(true);
                            }
                          }}
                          sx={{ fontWeight: 700, whiteSpace: "nowrap" }}
                        >
                          {showApplyOtherSignaturePad ? "저장된 서명 그대로 사용" : "다른 서명으로 변경하기"}
                        </Button>
                      }
                    >
                      이전 신청 시 저장된 서명으로 그대로 진행합니다.
                    </Alert>
                    {showApplyOtherSignaturePad && (
                      <SignaturePad
                        label={
                          applyOtherIsMinor
                            ? "새 법정대리인(친권자) 자필 서명 (변경 시에만 입력)"
                            : "새 자필 서명 (변경 시에만 입력)"
                        }
                        value={applyOtherSignatureUrl}
                        onChange={setApplyOtherSignatureUrl}
                        disabled={busy}
                      />
                    )}
                  </>
                ) : (
                  <>
                    <Alert severity="warning" sx={{ mb: 1.5 }}>
                      완료된 이력은 보안상 서명이 폐기되어, 아래에{" "}
                      {applyOtherIsMinor ? "법정대리인(친권자) 자필 서명" : "자필 서명"}을 1회 입력해 주세요.
                    </Alert>
                    <SignaturePad
                      label={applyOtherIsMinor ? "법정대리인(친권자) 자필 서명" : "고객 자필 서명"}
                      value={applyOtherSignatureUrl}
                      onChange={setApplyOtherSignatureUrl}
                      disabled={busy}
                    />
                  </>
                )}
              </Box>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setApplyOtherTarget(null)} aria-busy={busy} disabled={busy}>
            취소
          </Button>
          <Button
            variant="contained"
            onClick={handleConfirmApplyOther}
            aria-busy={Boolean(busy)}
            disabled={
              busy ||
              applyOtherSelectedCodes.length === 0 ||
              insufficientApplyOtherPoints ||
              applyOtherMissingSamsungLifeAgentSig
            }
          >
            {busy
              ? "신청 중..."
              : applyOtherSelectedCodes.length === 0
                ? "보험사를 선택해 주세요"
                : isBetaFree
                  ? `${applyOtherSelectedCodes.length}개 보험사 신청 (베타 무료)`
                  : `${applyOtherSelectedCodes.length}개 보험사 신청 (${applyOtherTotalCost.toLocaleString()}꼬막)`}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Occupation Required Confirmation Modal Dialog */}
      <Dialog
        open={Boolean(occupationRequiredModal)}
        onClose={() => setOccupationRequiredModal(null)}
        maxWidth="sm"
        fullWidth
        fullScreen={isMobile}
      >
        <DialogTitle fontWeight={800}>
          <Stack direction="row" spacing={1} alignItems="center">
            <WarningAmberOutlinedIcon color="warning" />
            <span>직업 코드를 정확하게 선택해 주세요</span>
          </Stack>
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 0.5 }}>
            <Alert severity="warning" variant="outlined">
              보험사별 피보험자 <strong>직업 코드가 확정되지 않으면</strong> 고객등록을 신청할 수 없습니다.
              아래 보험사의 직업을 정확하게 조회·선택하여 고정한 뒤 다시 신청해 주세요.
            </Alert>
            <Stack spacing={1}>
              {(occupationRequiredModal?.missing || []).map((item) => (
                <Paper
                  key={item.code}
                  variant="outlined"
                  sx={{
                    p: 1.25,
                    borderRadius: 2,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1.5,
                    flexWrap: "wrap",
                  }}
                >
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                    <InsurerLogoBadge
                      logo={directoryByCode[item.code]?.logo}
                      code={item.code}
                      name={item.name}
                      size="sm"
                    />
                    <Box sx={{ minWidth: 0 }}>
                      <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Typography variant="subtitle2" fontWeight={800}>
                          {item.name}
                        </Typography>
                        <Chip
                          size="small"
                          color="warning"
                          variant="outlined"
                          label={item.reason}
                          sx={{ height: 22, fontWeight: 700 }}
                        />
                      </Stack>
                      {item.currentJobName && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          현재 입력값: {item.currentJobName}
                        </Typography>
                      )}
                    </Box>
                  </Stack>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => {
                      setOccupationRequiredModal(null);
                      if (isMobile) {
                        setApplyStep(2);
                      }
                      setOccupationDialogInsurerCode(item.code);
                    }}
                  >
                    직업 조회
                  </Button>
                </Paper>
              ))}
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setOccupationRequiredModal(null)}>닫기</Button>
          <Button
            variant="contained"
            onClick={() => {
              setOccupationRequiredModal(null);
              if (isMobile) {
                setApplyStep(2);
                if (typeof window !== "undefined") {
                  window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
                }
              } else {
                occupationSectionRef.current?.scrollIntoView({
                  behavior: "smooth",
                  block: "center",
                });
              }
            }}
          >
            직업 선택하러 가기
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Failed History Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => !busy && setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle fontWeight={800}>실패한 고객등록 이력 삭제</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 0.5 }}>
            <Typography variant="body2">
              {deleteTarget?.mode === "single" ? (
                <>
                  <strong>{deleteTarget.job.customer_name}</strong> ({deleteTarget.job.insurer_name})
                  실패 이력을 내 고객등록 현황에서 삭제하시겠습니까?
                </>
              ) : deleteTarget?.mode === "selected" ? (
                <>
                  선택한 실패한 고객등록 이력 <strong>{deleteTarget.count}건</strong>을 내 현황에서
                  삭제하시겠습니까?
                </>
              ) : deleteTarget?.insurerCode ? (
                <>
                  선택한 <strong>{deleteTarget.insurerName}</strong>의 실패한 고객등록 이력{" "}
                  <strong>{deleteTarget.count}건</strong>을 내 현황에서 모두 삭제하시겠습니까?
                </>
              ) : (
                <>
                  실패한 고객등록 이력 <strong>{deleteTarget?.count || 0}건</strong>을 내 현황에서 모두
                  삭제하시겠습니까?
                </>
              )}
            </Typography>
            <Alert severity="info" variant="outlined">
              내 고객등록 현황 목록에서만 삭제되며, 꼬막 환불·정산 내역에는 영향을 주지 않습니다.
            </Alert>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setDeleteTarget(null)} aria-busy={busy} disabled={busy}>
            취소
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleConfirmDeleteFailed}
            aria-busy={busy} disabled={busy}
          >
            {busy ? "삭제 중..." : "삭제"}
          </Button>
        </DialogActions>
      </Dialog>

      <Suspense fallback={null}>
        {customerPickerOpen && (
          <CrmCustomerPickerDialog
            open={customerPickerOpen}
            onClose={() => setCustomerPickerOpen(false)}
            onSelect={(detail) => applyCrmCustomer(detail, { fromPicker: true })}
          />
        )}

        {Boolean(occupationDialogInsurerCode) && (
          <InsurerOccupationSearchDialog
            open={Boolean(occupationDialogInsurerCode)}
        insurer={insurers.find((i) => i.code === occupationDialogInsurerCode) || null}
        directoryLogo={directoryByCode[occupationDialogInsurerCode]?.logo}
        initialQuery={sharedOccupationQuery || crmOccupationHint || ""}
        selectedCode={jobMappingsByInsurer[occupationDialogInsurerCode]?.insurer_job_code || ""}
        onClose={() => setOccupationDialogInsurerCode(null)}
        onSelect={(item) => {
          if (!occupationDialogInsurerCode) return;
          updateJobMapping(occupationDialogInsurerCode, {
            locked: true,
            job_preset: item.preset_key || null,
            insurer_job_code: item.job_code || "",
            insurer_job_name: item.job_name || "",
            insurer_job_search_keyword: item.search_keyword || item.job_name || "",
            injury_grade: item.injury_grade || "",
            category_major: item.category_major || "",
          });
            setOccupationDialogInsurerCode(null);
          }}
        />
        )}

        {addressSearchOpen && (
          <AddressSearchDialog
            open={addressSearchOpen}
        onClose={() => setAddressSearchOpen(false)}
        onSelect={({ address_base, building_name, postal_code }) => {
          setCustomerForm((prev) => ({
            ...prev,
            address_base: address_base || prev.address_base,
            address_detail:
              !prev.address_detail && building_name ? building_name : prev.address_detail,
            postal_code: postal_code || prev.postal_code,
          }));
          setAddressSearchOpen(false);
          notify("success", "도로명 주소를 입력했습니다. 동·호수 등 상세 주소를 확인해 주세요.");
        }}
      />
        )}
      </Suspense>

      <Dialog open={Boolean(faxReceipt)} onClose={() => setFaxReceipt(null)} fullWidth maxWidth="md" fullScreen={isMobile}>
        <DialogTitle>{faxReceipt?.name}</DialogTitle>
        <DialogContent>
          {faxReceipt && (
            <Suspense fallback={<Box sx={{ p: 4, textAlign: "center" }}><CircularProgress size={28} /></Box>}>
              <ClaimPdfPreview blob={faxReceipt.blob} name={faxReceipt.name} />
            </Suspense>
          )}
        </DialogContent>
        <DialogActions><Button onClick={() => setFaxReceipt(null)}>닫기</Button></DialogActions>
      </Dialog>
      {crmRegisterModal && (
        <InsurerCrmQuickRegisterDialog
          open={Boolean(crmRegisterModal)}
          mode={crmRegisterModal || "confirm"}
          customerForm={customerForm}
          occupation={resolveSelectedOccupationName()}
          onClose={() => setCrmRegisterModal(null)}
          onSelectRegister={() => setCrmRegisterModal("form")}
          onSkipAndProceed={async () => {
            setHandledCrmCustomerKey(
              claimCustomerKey(customerForm.name, customerForm.phone)
            );
            setCrmRegisterModal(null);
            await executeCreateJobs(null);
          }}
          onRegisteredAndProceed={async (created, savedDraft) => {
            const finalName = String(
              created?.name || savedDraft?.name || customerForm.name || ""
            ).trim();
            setLoadedCrmCustomer(created || null);
            setHandledCrmCustomerKey(
              claimCustomerKey(customerForm.name, customerForm.phone)
            );
            setCrmRegisterModal(null);
            await executeCreateJobs(created?.id || null, finalName);
          }}
        />
      )}
      <Snackbar
        open={toast.open}
        autoHideDuration={4500}
        onClose={() => setToast((p) => ({ ...p, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        sx={{ bottom: { xs: "calc(136px + env(safe-area-inset-bottom, 0px))", md: 24 } }}
      >
        <Alert
          severity={toast.severity}
          variant="filled"
          onClose={() => setToast((p) => ({ ...p, open: false }))}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </AdminPageContainer>
  );
}
