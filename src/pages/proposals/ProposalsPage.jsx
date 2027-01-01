import ProposalApplicationDialog, {
  applicationButtonStyle,
  applicationCompletedButtonStyle,
} from "./ProposalApplicationDialog";
import ProposalFeatureAnnouncementDialog from "./ProposalFeatureAnnouncementDialog";
import PortalEngagementBanner from "./PortalEngagementBanner";
import { PortalCustomerInviteDialog } from "@/pages/crm/PortalCustomerInviteButton";
import {
  crmPortalDownloadPensionIntakeFile,
  crmPortalGetPensionIntake,
  crmPortalGetProfile,
  crmPortalMarkPensionIntakeLinked,
} from "@/services/customer-portal-service";
import ProposalLatestNewsWidget from "./ProposalLatestNewsWidget";
import ProposalPopupNoticeDialog from "./ProposalPopupNoticeDialog";
import ProposalVideoGuideColumn from "./ProposalVideoGuideColumn";
import PromptAutoRecommendPanel from "./PromptAutoRecommendPanel";
import PensionQuickHelper, { QUICK_ONLY_PENSION_KEYS, buildQuickSummaryMemo, isPensionBriefingPrompt } from "./PensionQuickHelper";
import {
  areAutoRecommendFilesDirty,
  buildHydratedPromptState,
  persistCreationMode,
  readStoredCreationMode,
  resolveInitialCreationMode,
  resolveRecommendedCustomerSelection,
} from "@/services/prompt-auto-recommend-utils";
import {
  isVideoColumnHidden,
  persistVideoColumnHidden,
} from "@/services/proposal-video-column-storage";
import { crmGet, crmPost, crmError } from "@/services/crm-service";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import { reportGradient, reportHero, reportHeroBadge, reportHeroIcon } from "@/styles/reportTheme";
import { brand } from "@/styles/palette";
import KkomakIcon from "@/pages/components/KkomakIcon";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import ErrorNoticeDialog from "@/components/ErrorNoticeDialog";
import ReportHelpTour from "@/pages/components/ReportHelpTour";
import CanvasHelpTour from "@/pages/components/CanvasHelpTour";
import {
  hasSeenReportHelp,
  markReportHelpSeen,
  hasSeenCanvasGuide,
  markCanvasGuideSeen,
  hasSeenReportListGuide,
  markReportListGuideSeen,
  hasSeenRemodelingGuide,
  markRemodelingGuideSeen,
  hasSeenRemodelingNoProposalGuide,
  markRemodelingNoProposalGuideSeen,
} from "@/services/report-help-storage";
import {
  getUnseenAnnouncements,
  markAnnouncementsDismissed,
  PROPOSAL_FEATURE_ANNOUNCEMENTS,
} from "@/services/proposal-feature-announcements";
import {
  filterVisibleTodayNotices,
  getActivePopupNotices,
  hideNoticesForToday,
} from "@/services/proposal-popup-notice-service";
import PreviewImageCarousel from "@/pages/components/PreviewImageCarousel";
import PromptInputForm from "@/pages/components/PromptInputForm";
import ProposalCustomerField from "./ProposalCustomerField";
import ProposalCustomerLinkDialog from "./ProposalCustomerLinkDialog";
import ProposalKbDocsPicker from "./ProposalKbDocsPicker";
import MissingFilesWarningDialog from "./MissingFilesWarningDialog";
import {
  evaluatePromptMissingFiles,
  getKbAutoAttachPolicy,
  resolveKbFieldOverrides,
} from "./proposal-missing-files-utils";
import {
  getCustomerFriendlyJobMessage,
  insurerAutomationApi,
  notifyInsurerJobsChanged,
  requestOpenInsurerOtpDialog,
} from "@/services/insurer-automation-service";
import { formatCustomerShortName } from "./proposal-customer-utils";
import PdfPasswordInput from "@/pages/components/PdfPasswordInput";
import usePdfPasswords from "@/pages/components/usePdfPasswords";
import {
  downloadPromptPreviewImages,
  getPromptPreviewSlides,
  promptPreviewImageUrl,
} from "@/services/prompt-service";
import {
  defaultPromptTab,
  promptsForTab,
  filterPromptCategories,
  selectSingleCategory,
  categoryIdsFromSingle,
} from "@/services/prompt-list-utils";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import StarBorderRoundedIcon from "@mui/icons-material/StarBorderRounded";
import { groupPromptCategories, isCompactCategoryGroup } from "@/services/prompt-category-utils";
import { acceptsFile, fileAccept, fileTypeLabel, missingInputGroup } from "@/services/prompt-input-utils";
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
  Drawer,
  FormControl,
  FormControlLabel,
  IconButton,
  InputAdornment,
  MenuItem,
  Pagination,
  Paper,
  Radio,
  RadioGroup,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import CloudUploadRoundedIcon from "@mui/icons-material/CloudUploadRounded";
import ChevronLeftRoundedIcon from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import DescriptionRoundedIcon from "@mui/icons-material/DescriptionRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import FolderOpenRoundedIcon from "@mui/icons-material/FolderOpenRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import PersonAddAlt1RoundedIcon from "@mui/icons-material/PersonAddAlt1Rounded";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import PlayCircleFilledRoundedIcon from "@mui/icons-material/PlayCircleFilledRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import ReplayRoundedIcon from "@mui/icons-material/ReplayRounded";
import SummarizeOutlinedIcon from "@mui/icons-material/SummarizeOutlined";
import TaskAltRoundedIcon from "@mui/icons-material/TaskAltRounded";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import ZoomInRoundedIcon from "@mui/icons-material/ZoomInRounded";
import ZoomOutRoundedIcon from "@mui/icons-material/ZoomOutRounded";
import IosShareRoundedIcon from "@mui/icons-material/IosShareRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import RadioButtonUncheckedRoundedIcon from "@mui/icons-material/RadioButtonUncheckedRounded";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import HelpOutlineRoundedIcon from "@mui/icons-material/HelpOutlineRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "@mui/material/styles";
import MobileCollapsibleInfo from "@/components/MobileCollapsibleInfo";
import ExpiringPoints from "@/pages/components/ExpiringPoints";

import {
  cancelProposal,
  createIdempotencyKey,
  createProposal,
  deleteProposal,
  getPromptOptions,
  getKbRecentCustomers,
  getPromptVersions,
  getSimplePromptPreviewHtml,
  setPromptFavorite,
  getPointBalance,
  getProposal,
  getProposals,
  proposalEventSource,
  proposalFileUrl,
  proposalRawResponseUrl,
  matchProposalCustomers,
  recommendPrompts,
  retryProposal,
  updateShareSummary,
  saveProposalDocument,
} from "@/services/proposal-service";


const MAX_FILE_BYTES = 100 * 1024 * 1024;
const buildFileMatchSignature = (fileList, getPdfState) => (fileList || [])
  .map((file) => {
    const state = getPdfState?.(file) || {};
    return `${file?.name || ""}:${file?.size || 0}:${file?.lastModified || 0}:${state.password || ""}`;
  })
  .join("|");
const ACTIVE = new Set(["QUEUED", "RUNNING", "CANCEL_REQUESTED"]);
const CANVAS_DOC_WIDTH = 860;
const REMODELING_VIDEO_URL = "https://youtu.be/wkNfG7Eq6QI";
const SIMPLE_SECTION_OPTIONS = [
  { key: "card_comments", label: "담보별 핵심 코멘트" },
  { key: "waiver_support", label: "납입면제 · 납입지원" },
  { key: "claim_simulations", label: "보험금 수령 시뮬레이션 · 사례" },
  { key: "deep_dive_guides", label: "질병·치료 배경 및 심층 가이드" },
  { key: "extra_services", label: "할인 · 부가서비스 안내" },
  { key: "contract_conversion", label: "계약전환 제도 안내" },
];
const buildDefaultSimpleOptions = (specs = SIMPLE_SECTION_OPTIONS) => Object.fromEntries(
  specs.map((item) => [item.key, typeof item.default === "boolean" ? item.default : true]),
);
const buildAllCheckedSimpleOptions = (specs = SIMPLE_SECTION_OPTIONS) => Object.fromEntries(
  specs.map((item) => [item.key, true]),
);
const DEFAULT_SIMPLE_OPTIONS = buildDefaultSimpleOptions();

function sanitizeSimplePreviewHtml(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const csp = doc.createElement("meta");
  csp.httpEquiv = "Content-Security-Policy";
  csp.content = "default-src 'none'; script-src 'unsafe-inline' https://cdnjs.cloudflare.com; style-src 'unsafe-inline' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net; font-src data: https://cdnjs.cloudflare.com https://cdn.jsdelivr.net; img-src data: blob:; base-uri 'none'; form-action 'none'";
  doc.head.prepend(csp);
  return "<!doctype html>\n" + doc.documentElement.outerHTML;
}

// eslint-disable-next-line react/prop-types
function PreviewIconButton({ variant = "detailed", title, ariaLabel, disabled, onClick }) {
  const isSimple = variant === "simple";
  return (
    <Tooltip
      title={title}
      arrow
      placement="top"
      enterDelay={0}
      enterNextDelay={0}
      disableInteractive
    >
      <span style={{ display: "inline-flex" }}>
        <IconButton
          size="small"
          aria-label={ariaLabel}
          data-disabled-reason="미리보기가 준비되지 않았습니다."
          disabled={disabled}
          onClick={onClick}
          sx={{
            width: 30,
            height: 30,
            border: 1,
            borderRadius: "8px",
            ...(isSimple
              ? {
                  color: "success.main",
                  borderColor: "rgba(22, 163, 74, 0.4)",
                  bgcolor: "rgba(236, 253, 245, 0.75)",
                  "&:hover": { bgcolor: "#D1FAE5" },
                }
              : {
                  color: "text.primary",
                  borderColor: "divider",
                  bgcolor: "background.paper",
                  "&:hover": { bgcolor: "action.hover" },
                }),
          }}
        >
          {isSimple ? (
            <SummarizeOutlinedIcon sx={{ fontSize: 18 }} />
          ) : (
            <VisibilityOutlinedIcon sx={{ fontSize: 18 }} />
          )}
        </IconButton>
      </span>
    </Tooltip>
  );
}

// eslint-disable-next-line react/prop-types
function PromptCardDescription({ description }) {
  const text = String(description || "");
  const [expanded, setExpanded] = useState(false);
  const [truncated, setTruncated] = useState(null);
  const textRef = useRef(null);

  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el || expanded || !text) {
      if (!text) setTruncated(null);
      return undefined;
    }

    const measure = () => {
      const width = el.clientWidth;
      if (!width) return;

      const cs = window.getComputedStyle(el);
      const fontSize = parseFloat(cs.fontSize) || 12;
      const lineHeight = parseFloat(cs.lineHeight) || fontSize * 1.45;
      const maxH = lineHeight * 3 + 1;

      const probe = document.createElement("div");
      probe.style.position = "fixed";
      probe.style.left = "-99999px";
      probe.style.top = "0";
      probe.style.visibility = "hidden";
      probe.style.pointerEvents = "none";
      probe.style.boxSizing = "border-box";
      probe.style.width = `${width}px`;
      probe.style.fontFamily = cs.fontFamily;
      probe.style.fontSize = cs.fontSize;
      probe.style.fontWeight = cs.fontWeight;
      probe.style.letterSpacing = cs.letterSpacing;
      probe.style.lineHeight = cs.lineHeight;
      probe.style.whiteSpace = "pre-line";
      probe.style.wordBreak = cs.wordBreak;
      probe.style.overflowWrap = cs.overflowWrap;

      document.body.appendChild(probe);
      try {
        probe.textContent = text;
        if (probe.scrollHeight <= maxH) {
          setTruncated(null);
          return;
        }

        const btnSpan = document.createElement("span");
        btnSpan.textContent = "더보기";
        btnSpan.style.fontFamily = cs.fontFamily;
        btnSpan.style.fontSize = "11.5px";
        btnSpan.style.fontWeight = "800";
        btnSpan.style.lineHeight = cs.lineHeight;
        btnSpan.style.whiteSpace = "nowrap";

        let lo = 0;
        let hi = text.length;
        let best = 0;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          const prefix = text.slice(0, mid).replace(/\s+$/, "");
          probe.textContent = `${prefix}... `;
          probe.appendChild(btnSpan);
          if (probe.scrollHeight <= maxH) {
            best = mid;
            lo = mid + 1;
          } else {
            hi = mid - 1;
          }
        }
        setTruncated(text.slice(0, best).replace(/\s+$/, ""));
      } finally {
        probe.remove();
      }
    };

    measure();
    let observer;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(measure);
      observer.observe(el);
    }
    return () => {
      if (observer) observer.disconnect();
    };
  }, [text, expanded]);

  const inlineButtonSx = {
    display: "inline",
    p: 0,
    border: 0,
    bgcolor: "transparent",
    color: "primary.main",
    fontFamily: "inherit",
    fontSize: 11.5,
    fontWeight: 800,
    lineHeight: "inherit",
    verticalAlign: "baseline",
    whiteSpace: "nowrap",
    cursor: "pointer",
    "&:hover": { textDecoration: "underline" },
  };

  return (
    <Typography
      ref={textRef}
      component="div"
      variant="caption"
      color="text.secondary"
      sx={{ mt: 0.65, display: "block", lineHeight: 1.45, whiteSpace: "pre-line" }}
    >
      {expanded ? (
        <>
          {description}{" "}
          <Box
            component="button"
            type="button"
            aria-expanded={true}
            onClick={(event) => {
              event.stopPropagation();
              setExpanded(false);
            }}
            sx={inlineButtonSx}
          >
            접기
          </Box>
        </>
      ) : truncated !== null ? (
        <>
          {truncated}...{" "}
          <Box
            component="button"
            type="button"
            aria-expanded={false}
            onClick={(event) => {
              event.stopPropagation();
              setExpanded(true);
            }}
            sx={inlineButtonSx}
          >
            더보기
          </Box>
        </>
      ) : (
        description
      )}
    </Typography>
  );
}

// eslint-disable-next-line react/prop-types
function PromptCardCategories({ categories }) {
  const [expanded, setExpanded] = useState(false);
  const list = categories || [];
  const collapsible = list.length >= 3;
  const visible = collapsible && !expanded ? list.slice(0, 2) : list;

  return (
    <>
      {visible.map((category) => (
        <Chip key={category.id} label={`${category.parent_name} · ${category.name}`} size="small" />
      ))}
      {!list.length && <Chip label="미분류" size="small" />}
      {collapsible && (
        <Chip
          size="small"
          clickable
          variant="outlined"
          label={expanded ? "접기" : `+${list.length - 2} 더보기`}
          onClick={(event) => {
            event.stopPropagation();
            setExpanded((current) => !current);
          }}
          sx={{
            fontWeight: 800,
            fontSize: 11,
            borderColor: "divider",
            bgcolor: "#F8FAFC",
            color: "text.secondary",
            "&:hover": { bgcolor: "#F1F5F9", color: "text.primary" },
          }}
        />
      )}
    </>
  );
}

const CATEGORY_ACCENTS = {
  "알릴의무": "#e11d48",
  "고객관리": "#0284c7",
  "보고서": "#2563eb",
  "건강": "#16a34a",
  "간병/시니어": "#7c3aed",
  "종신/연금": "#ea580c",
  "실손": "#0891b2",
  "태아": "#db2777",
  "재물/운전자": "#4f46e5",
  "펫보험": "#92400e",
};

const STATUS_LABELS = {
  QUEUED: "대기 중",
  RUNNING: "생성 중",
  CANCEL_REQUESTED: "취소 중",
  COMPLETED: "완료",
  FAILED: "실패",
  CANCELLED: "취소됨",
};

function formatBytes(value) {
  if (!value) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  return `${(value / 1024 ** index).toFixed(index ? 1 : 0)} ${units[index]}`;
}

function formatDate(value) {
  return value
    ? new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
    : "-";
}

function statusColor(status) {
  if (status === "COMPLETED") return "success";
  if (status === "FAILED") return "error";
  if (ACTIVE.has(status)) return "primary";
  return "default";
}

function isCompletedStatus(status) {
  return String(status || "").trim().toUpperCase() === "COMPLETED";
}


function ProposalsPage() {
  const [application, setApplication] = useState(null);
  const applicationBusy = useRef(false);
  async function prepareApplication(item) {
    if (!item?.customer_id || applicationBusy.current) return;
    applicationBusy.current = true;
    setApplication({ item, loading: true });
    try {
      const { drafts = [], empty_draft: emptyDraft = null } = await crmGet(
        `/documents/${item.id}/contract-draft`,
        { mode: "application" },
      );
      setApplication({
        item,
        drafts,
        draft: drafts.length === 1 ? drafts[0] : null,
        emptyDraft,
      });
    } catch (error) {
      setApplication({ item, error: crmError(error) });
    } finally {
      applicationBusy.current = false;
    }
  }

  const [searchParams, setSearchParams] = useSearchParams();
  const promptQuery = (searchParams.get("promptQuery") || "").trim().slice(0, 100);
  const { user } = useAuth();
  const helpRootRef = useRef(null);
  const helpStartedRef = useRef(false);
  const pendingAnnouncementAfterTour = useRef(false);
  const [helpStep, setHelpStep] = useState(null);
  const [announcementOpen, setAnnouncementOpen] = useState(false);
  const [unseenAnnouncementIds, setUnseenAnnouncementIds] = useState([]);
  const [popupNotices, setPopupNotices] = useState([]);
  const [popupNoticeOpen, setPopupNoticeOpen] = useState(false);
  const popupShownRef = useRef(false);
  const theme = useTheme();
  const mobilePreview = useMediaQuery(theme.breakpoints.down("sm"));
  const listPageSize = mobilePreview ? 5 : 10;
  const [promptOptions, setPromptOptions] = useState([]);
  const [promptTab, setPromptTab] = useState("recommended");
  const [creationMode, setCreationMode] = useState(() => (
    resolveInitialCreationMode(searchParams, readStoredCreationMode())
  ));
  const [autoFiles, setAutoFiles] = useState([]);
  const [autoStage, setAutoStage] = useState("upload");
  const [autoRecommendLoading, setAutoRecommendLoading] = useState(false);
  const [autoRecommendResult, setAutoRecommendResult] = useState(null);
  const [autoRecommendError, setAutoRecommendError] = useState("");
  const [lastAnalyzedAutoSignature, setLastAnalyzedAutoSignature] = useState("");
  const [selectedAutoRecommendation, setSelectedAutoRecommendation] = useState(null);
  const [customerMatchResult, setCustomerMatchResult] = useState(null);
  const [customerMatchLoading, setCustomerMatchLoading] = useState(false);
  const [customerTouched, setCustomerTouched] = useState(() => {
    const id = Number(searchParams.get("customerId"));
    return Number.isSafeInteger(id) && id > 0;
  });
  const [customerAutoMatched, setCustomerAutoMatched] = useState(false);
  const pendingAutoApplyRef = useRef(null);
  const appliedPensionIntakeRef = useRef("");
  const [pensionIntakeBanner, setPensionIntakeBanner] = useState(null);
  const [pensionMode, setPensionMode] = useState("quick");
  const autoRecommendAbortRef = useRef(null);
  const customerMatchAbortRef = useRef(null);
  const lastCustomerMatchKeyRef = useRef("");
  const [favoriteSavingId, setFavoriteSavingId] = useState(null);
  const favoriteRequest = useRef(false);
  const [pointBalance, setPointBalance] = useState({ free_points: 0, paid_points: 0, total_points: 0 });
  const [pointBalanceLoaded, setPointBalanceLoaded] = useState(false);
  const [promptId, setPromptId] = useState("");
  const [versionChoice, setVersionChoice] = useState(null);
  const [promptVersionsById, setPromptVersionsById] = useState({});
  const requestedVersionsRef = useRef(new Set());
  const lastSyncedSearchKeyRef = useRef(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const selectedCategoryIds = useMemo(() => categoryIdsFromSingle(selectedCategoryId), [selectedCategoryId]);
  const [title, setTitle] = useState("");
  const [customerId, setCustomerId] = useState(() => {
    const id = Number(searchParams.get("customerId"));
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  });
  const [customerNames, setCustomerNames] = useState({});
  const requestedCustomerIds = useRef(new Set());
  const registerLoadedCustomers = useCallback((list) => {
    if (!list?.length) return;
    setCustomerNames((current) => {
      let changed = false;
      const next = { ...current };
      for (const customer of list) {
        if (!customer?.id) continue;
        const shortName = formatCustomerShortName(customer);
        if (shortName && next[customer.id] !== shortName) {
          next[customer.id] = shortName;
          changed = true;
        }
      }
      return changed ? next : current;
    });
  }, []);
  const [titleTouched, setTitleTouched] = useState(false);
  const [files, setFiles] = useState([]);
  const [filesDragging, setFilesDragging] = useState(false);
  const [inputValues, setInputValues] = useState({});
  const [fieldUploads, setFieldUploads] = useState({});
  const [fieldDocuments, setFieldDocuments] = useState({});
  const [generatedDocumentOptions, setGeneratedDocumentOptions] = useState([]);
  const [generatedDocumentsLoading, setGeneratedDocumentsLoading] = useState(false);
  const generatedDocumentsLoadedRef = useRef(false);
  const [items, setItems] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [includeFailed, setIncludeFailed] = useState(false);
  const [listQuery, setListQuery] = useState("");
  const [draftListQuery, setDraftListQuery] = useState("");
  const listRequest = useRef(0);
  const listFilters = useRef({ query: "", includeFailed: false });
  listFilters.current = { query: listQuery, includeFailed };
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [activeId, setActiveId] = useState(null);
  const [failureModal, setFailureModal] = useState(null);
  const [detail, setDetail] = useState(null);
  const [promptPreviewOption, setPromptPreviewOption] = useState(null);
  const [promptPreviewVariant, setPromptPreviewVariant] = useState("detailed");
  const [promptPreviewDownload, setPromptPreviewDownload] = useState(null);
  const [promptPreviewDownloadError, setPromptPreviewDownloadError] = useState("");
  const promptPreviewDownloadAbortRef = useRef(null);
  const [customerLinkTarget, setCustomerLinkTarget] = useState(null);
  const [simplePreviewHtml, setSimplePreviewHtml] = useState("");
  const [simplePreviewLoading, setSimplePreviewLoading] = useState(false);
  const [simplePreviewError, setSimplePreviewError] = useState("");
  const [reportVariant, setReportVariant] = useState("detailed");
  const [simpleOptions, setSimpleOptions] = useState(() => ({ ...DEFAULT_SIMPLE_OPTIONS }));
  const simplePreviewRequest = useRef(0);
  const [statusItem, setStatusItem] = useState(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [previewItem, setPreviewItem] = useState(null);
  const [canvasOpen, setCanvasOpen] = useState(false);
  const [copiedShareId, setCopiedShareId] = useState(null);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [shareDraft, setShareDraft] = useState("");
  const [shareSaving, setShareSaving] = useState(false);
  const [shareSaveError, setShareSaveError] = useState("");
  const [sharePreparing, setSharePreparing] = useState(false);
  const [shareAgentProfile, setShareAgentProfile] = useState(null);
  const [portalInviteTarget, setPortalInviteTarget] = useState(null);
  const [portalInviteNotice, setPortalInviteNotice] = useState("");
  const [openedDocument, setOpenedDocument] = useState(null);
  const [previewZoom, setPreviewZoom] = useState(1);
  const [canvasStageWidth, setCanvasStageWidth] = useState(0);
  const [canvasGuideDismissed, setCanvasGuideDismissed] = useState(() => hasSeenCanvasGuide(user?.id));
  const [canvasGuideStep, setCanvasGuideStep] = useState(0);
  const [canvasGuideReady, setCanvasGuideReady] = useState(false);
  const [reportListGuideDismissed, setReportListGuideDismissed] = useState(() => hasSeenReportListGuide(user?.id));
  const [reportListGuideReady, setReportListGuideReady] = useState(false);
  const [remodelingGuideDismissed, setRemodelingGuideDismissed] = useState(() => hasSeenRemodelingGuide(user?.id));
  const [remodelingGuideStep, setRemodelingGuideStep] = useState(0);
  const [remodelingGuideReady, setRemodelingGuideReady] = useState(false);
  const [remodelingGuideArmed, setRemodelingGuideArmed] = useState(false);
  const [remodelingNoProposalGuideDismissed, setRemodelingNoProposalGuideDismissed] = useState(() => hasSeenRemodelingNoProposalGuide(user?.id));
  const [remodelingNoProposalGuideOpen, setRemodelingNoProposalGuideOpen] = useState(false);
  const [videoColumnHidden, setVideoColumnHidden] = useState(() => isVideoColumnHidden(user?.id));
  const [videoDrawerOpen, setVideoDrawerOpen] = useState(false);
  const isWideForVideoColumn = useMediaQuery(theme.breakpoints.up("lg"));
  const isMobileProposal = useMediaQuery(theme.breakpoints.down("md"));
  const [mobileMode, setMobileMode] = useState("create");
  const [mobileStep, setMobileStep] = useState(1);
  const [mobilePromptFilter, setMobilePromptFilter] = useState("");
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [kbRecentData, setKbRecentData] = useState(null);
  const [kbRecentLoading, setKbRecentLoading] = useState(false);
  const [kbRecentError, setKbRecentError] = useState("");
  const kbRecentLoadedRef = useRef(false);
  const [selectedKbCustomerKey, setSelectedKbCustomerKey] = useState(null);
  const [attachedVaultDocs, setAttachedVaultDocs] = useState([]);
  const [kbCollecting, setKbCollecting] = useState({ coverage: null, claim_history: null });
  const [missingFilesWarningOpen, setMissingFilesWarningOpen] = useState(false);
  const [pendingMissingEvaluation, setPendingMissingEvaluation] = useState(null);
  const showInlineVideoColumn = isWideForVideoColumn && !videoColumnHidden;
  useEffect(() => {
    if (isMobileProposal && promptQuery) {
      setMobileMode("create");
      setMobileStep(2);
    }
  }, [isMobileProposal, promptQuery]);
  useEffect(() => {
    setVideoColumnHidden(isVideoColumnHidden(user?.id));
  }, [user?.id]);
  useEffect(() => {
    if (isWideForVideoColumn) {
      setVideoDrawerOpen(false);
    }
  }, [isWideForVideoColumn]);
  const hideVideoColumn = useCallback(() => {
    persistVideoColumnHidden(user?.id, true);
    setVideoColumnHidden(true);
    setVideoDrawerOpen(false);
  }, [user?.id]);
  const showVideoColumn = useCallback(() => {
    if (isWideForVideoColumn) {
      persistVideoColumnHidden(user?.id, false);
      setVideoColumnHidden(false);
    } else {
      setVideoDrawerOpen(true);
    }
  }, [isWideForVideoColumn, user?.id]);
  const canvasPanelRef = useRef(null);
  const canvasStageRef = useRef(null);
  const submissionKey = useRef(null);
  const fileInputRef = useRef(null);
  const statusPanelRef = useRef(null);
  const documentRequest = useRef(0);
  const detailRequest = useRef(0);
  const previewFrameRef = useRef(null);
  const snapshotRequests = useRef(new Map());
  const promptScrollerRef = useRef(null);
  const pendingPromptScrollId = useRef(null);
  const [promptSlide, setPromptSlide] = useState(0);

  const startHelp = () => {
    helpStartedRef.current = true;
    pendingAnnouncementAfterTour.current = false;
    markReportHelpSeen(user.id);
    setHelpStep(0);
  };

  const openHelpDialog = () => {
    setUnseenAnnouncementIds(getUnseenAnnouncements(user?.id).map((entry) => entry.id));
    setAnnouncementOpen(true);
  };

  const closeAnnouncementDialog = () => {
    if (user?.id) {
      markAnnouncementsDismissed(user.id);
    }
    setUnseenAnnouncementIds([]);
    setAnnouncementOpen(false);
  };

  useEffect(() => {
    if (loading || error || !user?.id || helpStartedRef.current) return;
    helpStartedRef.current = true;
    const unseenIds = getUnseenAnnouncements(user.id).map((entry) => entry.id);
    setUnseenAnnouncementIds(unseenIds);
    if (!hasSeenReportHelp(user.id)) {
      markReportHelpSeen(user.id);
      pendingAnnouncementAfterTour.current = unseenIds.length > 0;
      setHelpStep(0);
    } else if (unseenIds.length > 0) {
      setAnnouncementOpen(true);
    }
  }, [loading, error, user?.id]);

  useEffect(() => {
    if (loading || error || !user?.id || popupShownRef.current) return;
    if (helpStep !== null || announcementOpen) return;
    let active = true;
    getActivePopupNotices("proposals")
      .then((res) => {
        if (!active || popupShownRef.current) return;
        const visible = filterVisibleTodayNotices(user.id, res?.items || []);
        if (visible.length > 0) {
          popupShownRef.current = true;
          setPopupNotices(visible);
          setPopupNoticeOpen(true);
        }
      })
      .catch(() => {
        // Popup notices are optional; ignore network errors silently.
      });
    return () => { active = false; };
  }, [loading, error, user?.id, helpStep, announcementOpen]);

  const closePopupNoticeDialog = () => setPopupNoticeOpen(false);

  const hidePopupNoticesToday = (ids) => {
    if (user?.id) {
      hideNoticesForToday(user.id, ids);
    }
    setPopupNoticeOpen(false);
  };

  const tabPromptOptions = useMemo(() => promptsForTab(promptOptions, promptTab), [promptOptions, promptTab]);
  const categoryGroups = useMemo(() => groupPromptCategories(promptOptions), [promptOptions]);
  const mobileCategories = useMemo(() => categoryGroups.flatMap((group) => (
    group.children.map((child) => ({ ...child, parentName: group.name }))
  )), [categoryGroups]);
  const selectedCategory = mobileCategories.find((category) => category.id === selectedCategoryId) || null;
  const filteredPromptOptions = useMemo(
    () => {
      const categorized = filterPromptCategories(tabPromptOptions, selectedCategoryIds);
      const term = promptQuery.toLocaleLowerCase("ko-KR");
      return term ? categorized.filter(option => (
        [option.title, option.description, ...(option.categories || []).flatMap(category => [category.name, category.parent_name])]
          .some(text => text?.toLocaleLowerCase("ko-KR").includes(term))
      )) : categorized;
    },
    [tabPromptOptions, selectedCategoryIds, promptQuery],
  );

  const changePromptTab = (_, tab) => {
    setPromptTab(tab);
    setSelectedCategoryId(null);
  };

  const chooseCategory = (categoryId) => {
    const nextId = selectSingleCategory(selectedCategoryId, categoryId);
    if (nextId !== null) setPromptTab("recommended");
    setSelectedCategoryId(nextId);
  };

  const handleCategoryRadioKeyDown = (event) => {
    if (!["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(event.key)) return;
    const radios = Array.from(event.currentTarget.querySelectorAll('[role="radio"]'))
      .filter((element) => element.offsetParent !== null);
    if (!radios.length) return;
    const currentIndex = radios.indexOf(document.activeElement);
    if (currentIndex === -1) return;
    event.preventDefault();
    const delta = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
    const nextRadio = radios[(currentIndex + delta + radios.length) % radios.length];
    nextRadio.focus();
    const rawId = nextRadio.dataset.categoryId;
    if (rawId === "all") {
      setSelectedCategoryId(null);
    } else if (rawId) {
      setPromptTab("recommended");
      setSelectedCategoryId(Number(rawId));
    }
  };

  const toggleFavorite = async (option) => {
    if (favoriteRequest.current) return;
    favoriteRequest.current = true;
    setFavoriteSavingId(option.id);
    try {
      const result = await setPromptFavorite(option.id, !option.is_favorite);
      setPromptOptions((current) => current.map((item) => item.id === result.prompt_id
        ? { ...item, is_favorite: result.is_favorite } : item));
    } catch (err) {
      setError(err.response?.data?.detail === "prompt_favorites_schema_required"
        ? "즐겨찾기 DB 설정이 필요합니다."
        : "즐겨찾기 변경에 실패했습니다. 다시 시도해 주세요.");
    } finally {
      favoriteRequest.current = false;
      setFavoriteSavingId(null);
    }
  };

  const promptOption = promptOptions.find((option) => option.id === promptId);
  const activePromptVersions = useMemo(
    () => (promptOption?.versions?.length ? promptOption.versions : promptVersionsById[promptId]) || [],
    [promptOption?.versions, promptVersionsById, promptId],
  );
  const chosenVersion = versionChoice?.promptId === promptId
    ? activePromptVersions.find((version) => version.id === versionChoice.versionId)
    : null;
  const selectedPrompt = useMemo(() => (chosenVersion ? {
    ...promptOption,
    title: chosenVersion.title,
    current_version_id: chosenVersion.id,
    current_version_no: chosenVersion.version_no,
    input_schema: chosenVersion.input_schema,
    max_input_files: chosenVersion.max_input_files,
    simple_template_available: Boolean(chosenVersion.simple_template_available),
    simple_options_configurable: Boolean(chosenVersion.simple_options_configurable),
    simple_option_specs: chosenVersion.simple_option_specs || [],
  } : promptOption), [chosenVersion, promptOption]);
  const activeSimpleOptionSpecs = useMemo(() => (
    selectedPrompt?.simple_option_specs?.length
      ? selectedPrompt.simple_option_specs
      : SIMPLE_SECTION_OPTIONS
  ), [selectedPrompt?.simple_option_specs]);
  const selectedReport = statusItem || openedDocument;
  const displayedPromptOptions = filteredPromptOptions;
  const mobileFilteredPrompts = useMemo(() => {
    const keyword = mobilePromptFilter.trim().toLowerCase();
    if (!keyword) return displayedPromptOptions;
    return displayedPromptOptions.filter((option) => (
      (option.title || "").toLowerCase().includes(keyword)
      || (option.description || "").toLowerCase().includes(keyword)
    ));
  }, [displayedPromptOptions, mobilePromptFilter]);
  const maxInputFiles = selectedPrompt?.max_input_files ?? 10;
  // Legacy prompts used an ordinary text/number field for this secret.
  // Passwords now belong to individual files and never to prompt input values.
  const inputSchema = useMemo(() => (selectedPrompt?.input_schema || []).filter(
    (field) => field.label !== "진료 기록 파일에 걸린 암호",
  ), [selectedPrompt?.input_schema]);
  const customInputs = inputSchema.length > 0;
  const selectedUploads = useMemo(() => customInputs
    ? inputSchema.flatMap((field) => fieldUploads[field.key] || [])
    : files, [customInputs, inputSchema, fieldUploads, files]);
  const allTrackedUploads = useMemo(
    () => Array.from(new Set([...selectedUploads, ...autoFiles])),
    [selectedUploads, autoFiles],
  );
  const pdfPasswords = usePdfPasswords(allTrackedUploads);

  const movePromptSlide = (nextIndex) => {
    const boundedIndex = Math.max(0, Math.min(nextIndex, displayedPromptOptions.length - 1));
    const card = promptScrollerRef.current?.querySelector(`[data-prompt-index="${boundedIndex}"]`);
    card?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    setPromptSlide(boundedIndex);
  };

  const updatePromptSlide = () => {
    const scroller = promptScrollerRef.current;
    if (!scroller) return;
    const center = scroller.scrollLeft + scroller.clientWidth / 2;
    const cards = [...scroller.querySelectorAll("[data-prompt-index]")];
    const closest = cards.reduce((best, card, index) => (
      Math.abs(card.offsetLeft + card.offsetWidth / 2 - center)
        < Math.abs(cards[best].offsetLeft + cards[best].offsetWidth / 2 - center) ? index : best
    ), 0);
    setPromptSlide(closest);
  };

  useEffect(() => {
    const pending = pendingAutoApplyRef.current;
    if (pending && pending.promptId === promptId) {
      setInputValues(pending.inputValues || {});
      setFieldUploads(pending.fieldUploads || {});
      setFiles(pending.files || []);
      setFieldDocuments({});
      setReportVariant(pending.reportVariant || "detailed");
      setSimpleOptions(pending.simpleOptions || buildDefaultSimpleOptions(activeSimpleOptionSpecs));
      if (pending.suggestedTitle) {
        setTitle(pending.suggestedTitle);
        setTitleTouched(false);
      }
      pendingAutoApplyRef.current = null;
      submissionKey.current = null;
      return;
    }
    setInputValues({});
    setFieldUploads({});
    setFieldDocuments({});
    setSelectedKbCustomerKey(null);
    setAttachedVaultDocs([]);
    setKbCollecting({ coverage: null, claim_history: null });
    setMissingFilesWarningOpen(false);
    setPendingMissingEvaluation(null);
    setReportVariant("detailed");
    setSimpleOptions(buildDefaultSimpleOptions(activeSimpleOptionSpecs));
    submissionKey.current = null;
  }, [promptId, selectedPrompt?.current_version_id, activeSimpleOptionSpecs]);

  const isCustomerLinkLocked = (item) => Boolean(item?.contract_id) || Number(item?.contract_count || 0) > 0;

  const handleProposalCustomerSaved = (updated) => {
    if (!updated?.id) return;
    const patchItem = (entry) => (
      entry?.id === updated.id ? { ...entry, ...updated } : entry
    );
    setItems((current) => current.map(patchItem));
    setStatusItem((current) => (current?.id === updated.id ? { ...current, ...updated } : current));
    setPreviewItem((current) => (current?.id === updated.id ? { ...current, ...updated } : current));
    setDetail((current) => (current?.id === updated.id ? { ...current, ...updated } : current));
  };

  const applyCustomerMatchResult = useCallback((matchData, { currentCustomerId, touched }) => {
    const normalized = {
      detected_customer_names: Array.isArray(matchData?.detected_customer_names)
        ? matchData.detected_customer_names
        : [],
      customer_matches: Array.isArray(matchData?.customer_matches)
        ? matchData.customer_matches
        : [],
      recommended_customer_id: Number.isInteger(matchData?.recommended_customer_id)
        ? matchData.recommended_customer_id
        : null,
    };
    setCustomerMatchResult(normalized);
    if (normalized.customer_matches.length) {
      registerLoadedCustomers(
        normalized.customer_matches.map((match) => ({
          id: match.customer_id,
          name: match.name,
          alias: match.alias || "",
          phone: match.phone || "",
        })),
      );
    }
    const { autoSelectedId } = resolveRecommendedCustomerSelection(normalized, {
      currentCustomerId,
      customerTouched: touched,
    });
    if (autoSelectedId) {
      setCustomerId(autoSelectedId);
      setCustomerAutoMatched(true);
      submissionKey.current = null;
    }
  }, [registerLoadedCustomers]);

  const customerIdRef = useRef(customerId);
  customerIdRef.current = customerId;
  const customerTouchedRef = useRef(customerTouched);
  customerTouchedRef.current = customerTouched;
  const customerAutoMatchedRef = useRef(customerAutoMatched);
  customerAutoMatchedRef.current = customerAutoMatched;
  const pdfPasswordsStateForRef = useRef(pdfPasswords.stateFor);
  pdfPasswordsStateForRef.current = pdfPasswords.stateFor;

  const isManualOrConfigureMode = creationMode === "manual" || autoStage === "configure";
  const selectedUploadsReady = (() => {
    if (!selectedUploads.length) return false;
    return selectedUploads.every((file) => {
      if (!/\.pdf$/i.test(file?.name || "")) return true;
      const state = pdfPasswords.stateFor(file);
      if (!state || state.checking) return false;
      if (state.error || state.serverError) return false;
      if (state.encrypted && !state.password) return false;
      return true;
    });
  })();
  const selectedUploadsSignature = selectedUploads.length
    ? buildFileMatchSignature(selectedUploads, pdfPasswords.stateFor)
    : "";
  const currentAutoFilesSignature = autoFiles.length
    ? buildFileMatchSignature(autoFiles, pdfPasswords.stateFor)
    : "";
  const autoFilesDirty = areAutoRecommendFilesDirty(
    Boolean(autoRecommendResult),
    lastAnalyzedAutoSignature,
    currentAutoFilesSignature,
  );

  useEffect(() => {
    if (!isManualOrConfigureMode) return undefined;
    if (!selectedUploads.length) {
      customerMatchAbortRef.current?.abort();
      setCustomerMatchLoading(false);
      setCustomerMatchResult(null);
      lastCustomerMatchKeyRef.current = "";
      if (!attachedVaultDocs.length && customerAutoMatchedRef.current && !customerTouchedRef.current) {
        setCustomerId(null);
        setCustomerAutoMatched(false);
      }
      return undefined;
    }
    if (!selectedUploadsReady) return undefined;
    if (selectedUploadsSignature === lastCustomerMatchKeyRef.current) return undefined;
    if (selectedUploads.length > 10) return undefined;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      customerMatchAbortRef.current?.abort();
      const controller = new AbortController();
      customerMatchAbortRef.current = controller;
      setCustomerMatchLoading(true);
      try {
        const result = await matchProposalCustomers({
          files: selectedUploads,
          pdfPasswords: selectedUploads.map((file) => pdfPasswordsStateForRef.current(file).password || ""),
          signal: controller.signal,
        });
        if (cancelled || controller.signal.aborted) return;
        lastCustomerMatchKeyRef.current = selectedUploadsSignature;
        applyCustomerMatchResult(result, {
          currentCustomerId: customerIdRef.current,
          touched: customerTouchedRef.current,
        });
      } catch {
        // Non-blocking: customer matching never interrupts proposal creation.
      } finally {
        if (!cancelled && !controller.signal.aborted) {
          setCustomerMatchLoading(false);
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    isManualOrConfigureMode,
    selectedUploads,
    selectedUploadsReady,
    selectedUploadsSignature,
    attachedVaultDocs.length,
    applyCustomerMatchResult,
  ]);

  useEffect(() => () => {
    promptPreviewDownloadAbortRef.current?.abort();
    autoRecommendAbortRef.current?.abort();
    customerMatchAbortRef.current?.abort();
  }, []);

  const closePromptPreview = () => {
    simplePreviewRequest.current += 1;
    promptPreviewDownloadAbortRef.current?.abort();
    promptPreviewDownloadAbortRef.current = null;
    setPromptPreviewDownload(null);
    setPromptPreviewDownloadError("");
    setPromptPreviewOption(null);
    setSimplePreviewLoading(false);
    setSimplePreviewError("");
  };

  const startPromptPreviewDownload = async (variant) => {
    if (!promptPreviewOption || promptPreviewDownload) return;
    const slides = getPromptPreviewSlides(promptPreviewOption, variant);
    if (!slides.length) return;
    promptPreviewDownloadAbortRef.current?.abort();
    const controller = new AbortController();
    promptPreviewDownloadAbortRef.current = controller;
    setPromptPreviewDownloadError("");
    setPromptPreviewDownload({ variant, current: 0, total: slides.length });
    try {
      const result = await downloadPromptPreviewImages(promptPreviewOption, variant, {
        signal: controller.signal,
        onProgress: ({ current, total }) => {
          if (!controller.signal.aborted) {
            setPromptPreviewDownload({ variant, current, total });
          }
        },
      });
      if (!controller.signal.aborted && result.failed > 0) {
        setPromptPreviewDownloadError(
          result.downloaded > 0
            ? `${result.total}장 중 ${result.downloaded}장을 받았고 ${result.failed}장은 불러오지 못했습니다.`
            : "미리보기 이미지를 다운로드하지 못했습니다.",
        );
      }
    } finally {
      if (promptPreviewDownloadAbortRef.current === controller) {
        promptPreviewDownloadAbortRef.current = null;
        setPromptPreviewDownload(null);
      }
    }
  };

  const openPromptPreview = async (option, variant = "detailed", versionId = null) => {
    if (!option) return;
    const nextVariant = variant === "simple" && option.simple_template_available ? "simple" : "detailed";
    if (promptPreviewOption?.id !== option.id) {
      promptPreviewDownloadAbortRef.current?.abort();
      promptPreviewDownloadAbortRef.current = null;
      setPromptPreviewDownload(null);
    }
    setPromptPreviewDownloadError("");
    setPromptPreviewOption(option);
    setPromptPreviewVariant(nextVariant);
    setSimplePreviewHtml("");
    setSimplePreviewError("");
    if (nextVariant !== "simple" || option.simple_preview_image_available || !option.simple_preview_html_available) {
      setSimplePreviewLoading(false);
      return;
    }
    const requestId = ++simplePreviewRequest.current;
    setSimplePreviewLoading(true);
    try {
      const resolvedVersionId = versionId ?? (option.id === promptId && chosenVersion ? chosenVersion.id : null);
      const html = await getSimplePromptPreviewHtml(option.id, resolvedVersionId);
      if (simplePreviewRequest.current !== requestId) return;
      setSimplePreviewHtml(sanitizeSimplePreviewHtml(html));
    } catch {
      if (simplePreviewRequest.current !== requestId) return;
      setSimplePreviewError("간소화 미리보기를 불러오지 못했습니다.");
    } finally {
      if (simplePreviewRequest.current === requestId) setSimplePreviewLoading(false);
    }
  };

  const selectedPointCost = useMemo(
    () => promptOptions.find((option) => option.id === promptId)?.point_cost || 0,
    [promptId, promptOptions],
  );
  const isPensionPromptSelected = useMemo(
    () => isPensionBriefingPrompt(selectedPrompt),
    [selectedPrompt],
  );
  const isPensionQuickFree = Boolean(
    customInputs && isPensionPromptSelected && pensionMode === "quick",
  );
  const visibleInputSchema = useMemo(
    () => (isPensionPromptSelected
      ? inputSchema.filter((field) => !QUICK_ONLY_PENSION_KEYS.has(field.key))
      : inputSchema),
    [inputSchema, isPensionPromptSelected],
  );
  const effectivePointCost = isPensionQuickFree ? 0 : selectedPointCost;
  const kbPolicy = useMemo(
    () => getKbAutoAttachPolicy(selectedPrompt, visibleInputSchema),
    [selectedPrompt, visibleInputSchema],
  );
  const kbFieldOverridesState = useMemo(
    () => resolveKbFieldOverrides({ kbPolicy, attachedVaultDocs, fieldUploads, files }),
    [kbPolicy, attachedVaultDocs, fieldUploads, files],
  );
  const selectedKbCustomer = useMemo(
    () => (kbRecentData?.items || []).find((item) => item.customer_key === selectedKbCustomerKey) || null,
    [kbRecentData?.items, selectedKbCustomerKey],
  );
  const liveFilesEvaluation = useMemo(() => {
    if (isPensionQuickFree || !selectedPrompt) return null;
    return evaluatePromptMissingFiles({
      prompt: selectedPrompt,
      visibleInputSchema,
      files,
      fieldUploads,
      attachedVaultDocs,
      inputValues,
    });
  }, [isPensionQuickFree, selectedPrompt, visibleInputSchema, files, fieldUploads, attachedVaultDocs, inputValues]);

  const refreshKbRecentCustomers = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setKbRecentLoading(true);
    setKbRecentError("");
    try {
      const data = await getKbRecentCustomers(30);
      kbRecentLoadedRef.current = true;
      setKbRecentData(data);
      return data;
    } catch {
      kbRecentLoadedRef.current = true;
      if (!silent) {
        setKbRecentError("최근 KB 고객등록 자료 목록을 불러오지 못했습니다.");
      }
      return null;
    } finally {
      if (!silent) setKbRecentLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!kbPolicy || !isManualOrConfigureMode || kbRecentLoadedRef.current) return;
    refreshKbRecentCustomers();
  }, [kbPolicy, isManualOrConfigureMode, refreshKbRecentCustomers]);

  const toAttachedVaultEntry = useCallback((doc, fieldKey) => ({
    id: doc.id,
    kind: doc.kind,
    fieldKey: fieldKey || "",
    title: doc.title || doc.original_filename || "",
    original_filename: doc.original_filename || doc.title || "",
    content_type: doc.content_type || "",
    file_size: doc.file_size || 0,
    created_at: doc.created_at || null,
    age_days: doc.age_days || 0,
    is_stale: Boolean(doc.is_stale),
  }), []);

  const handleSelectKbCustomer = useCallback((customer) => {
    if (!customer || !kbPolicy) return;
    const targetKey = kbPolicy.targetFieldKey || "";
    const docsToAttach = [];
    if (kbPolicy.includeCoverage && customer.coverage_doc) {
      docsToAttach.push(toAttachedVaultEntry(customer.coverage_doc, targetKey));
    }
    if (kbPolicy.includeClaimHistory && Array.isArray(customer.claim_history_docs)) {
      for (const doc of customer.claim_history_docs) {
        docsToAttach.push(toAttachedVaultEntry(doc, targetKey));
      }
    }
    const localCountForTarget = targetKey ? (fieldUploads[targetKey] || []).length : files.length;
    const maxForTarget = kbPolicy.maxFiles || maxInputFiles;
    if (localCountForTarget + docsToAttach.length > maxForTarget) {
      setError(`선택한 항목은 최대 ${maxForTarget}개까지 첨부할 수 있습니다. 기존 첨부 파일을 먼저 제거한 뒤 다시 선택해 주세요.`);
      return;
    }
    const otherFieldCount = targetKey
      ? Object.entries(fieldUploads).reduce((sum, [k, list]) => sum + (k === targetKey ? 0 : list.length), 0)
        + Object.values(fieldDocuments).reduce((sum, list) => sum + list.length, 0)
      : 0;
    if (otherFieldCount + localCountForTarget + docsToAttach.length > maxInputFiles) {
      setError(`전체 입력 자료 최대 ${maxInputFiles}개 제한을 초과합니다.`);
      return;
    }
    setError("");
    clearReportSelection();
    setSelectedKbCustomerKey(customer.customer_key);
    setAttachedVaultDocs(docsToAttach);
    setKbCollecting({ coverage: null, claim_history: null });
    if (customer.crm_customer_id && !customerTouched) {
      registerLoadedCustomers([{ id: customer.crm_customer_id, name: customer.customer_name }]);
      setCustomerId(customer.crm_customer_id);
      setCustomerAutoMatched(true);
    }
    if (!titleTouched && selectedPrompt?.title) {
      const safePromptLabel = selectedPrompt.title.replace(/\s*\(.*?\)\s*/g, "").trim().slice(0, 24);
      setTitle(`${customer.customer_name}님_${safePromptLabel || "보고서"}`);
    }
    submissionKey.current = null;
  }, [kbPolicy, toAttachedVaultEntry, fieldUploads, files.length, maxInputFiles, fieldDocuments, customerTouched, registerLoadedCustomers, titleTouched, selectedPrompt?.title]);

  const handleClearKbCustomer = useCallback(() => {
    setSelectedKbCustomerKey(null);
    setAttachedVaultDocs([]);
    setKbCollecting({ coverage: null, claim_history: null });
    if (customerAutoMatched && !customerTouched) {
      setCustomerId(null);
      setCustomerAutoMatched(false);
    }
    submissionKey.current = null;
  }, [customerAutoMatched, customerTouched]);

  const handleRemoveVaultDoc = useCallback((docId) => {
    setAttachedVaultDocs((current) => current.filter((d) => d.id !== docId));
    submissionKey.current = null;
  }, []);

  const handleReattachVaultDoc = useCallback((doc) => {
    if (!doc || !kbPolicy) return;
    const targetKey = kbPolicy.targetFieldKey || "";
    setAttachedVaultDocs((current) => {
      if (current.some((d) => d.id === doc.id)) return current;
      const localCountForTarget = targetKey ? (fieldUploads[targetKey] || []).length : files.length;
      const maxForTarget = kbPolicy.maxFiles || maxInputFiles;
      if (localCountForTarget + current.length + 1 > maxForTarget) {
        setError(`선택한 항목은 최대 ${maxForTarget}개까지 첨부할 수 있습니다.`);
        return current;
      }
      setError("");
      return [...current, toAttachedVaultEntry(doc, targetKey)];
    });
    submissionKey.current = null;
  }, [kbPolicy, fieldUploads, files.length, maxInputFiles, toAttachedVaultEntry]);

  const handleStartKbAutoCollect = useCallback(async (kind) => {
    if (!selectedKbCustomer?.source_job_id) return;
    setKbCollecting((current) => ({
      ...current,
      [kind]: { jobId: null, status: "QUEUED", error: "" },
    }));
    try {
      const job = kind === "coverage"
        ? await insurerAutomationApi.retryCoverage(selectedKbCustomer.source_job_id)
        : await insurerAutomationApi.retryClaimHistory(selectedKbCustomer.source_job_id);
      notifyInsurerJobsChanged();
      setKbCollecting((current) => ({
        ...current,
        [kind]: { jobId: job.job_id, status: job.status || "QUEUED", error: "" },
      }));
      await refreshKbRecentCustomers({ silent: true });
    } catch (err) {
      const msg = err?.response?.data?.detail || "자동 수집 요청에 실패했습니다.";
      setKbCollecting((current) => ({
        ...current,
        [kind]: { jobId: null, status: null, error: typeof msg === "string" ? msg : "자동 수집 요청에 실패했습니다." },
      }));
    }
  }, [selectedKbCustomer, refreshKbRecentCustomers]);

  const activeCoveragePollId = kbCollecting.coverage?.jobId || selectedKbCustomer?.active_coverage_job_id || null;
  const activeClaimPollId = kbCollecting.claim_history?.jobId || selectedKbCustomer?.active_claim_history_job_id || null;

  useEffect(() => {
    const targets = [];
    if (activeCoveragePollId) targets.push({ kind: "coverage", jobId: activeCoveragePollId });
    if (activeClaimPollId) targets.push({ kind: "claim_history", jobId: activeClaimPollId });
    if (!targets.length || !selectedKbCustomerKey) return undefined;

    let cancelled = false;
    const poll = async () => {
      for (const { kind, jobId } of targets) {
        try {
          const job = await insurerAutomationApi.getJob(jobId);
          if (cancelled) return;
          const status = String(job?.status || "").toUpperCase();
          if (status === "COMPLETED") {
            setKbCollecting((current) => ({ ...current, [kind]: null }));
            notifyInsurerJobsChanged();
            const refreshed = await refreshKbRecentCustomers({ silent: true });
            if (cancelled) return;
            const updatedCustomer = (refreshed?.items || []).find((i) => i.customer_key === selectedKbCustomerKey);
            if (updatedCustomer && kbPolicy) {
              const targetKey = kbPolicy.targetFieldKey || "";
              const incomingDocs = kind === "coverage"
                ? (updatedCustomer.coverage_doc ? [updatedCustomer.coverage_doc] : [])
                : (updatedCustomer.claim_history_docs || []);
              if (incomingDocs.length) {
                setAttachedVaultDocs((current) => {
                  const kept = current.filter((d) => d.kind !== kind);
                  const added = incomingDocs.map((doc) => toAttachedVaultEntry(doc, targetKey));
                  const localCountForTarget = targetKey ? (fieldUploads[targetKey] || []).length : files.length;
                  const maxForTarget = kbPolicy.maxFiles || maxInputFiles;
                  if (localCountForTarget + kept.length + added.length > maxForTarget) {
                    return current;
                  }
                  return [...kept, ...added];
                });
                submissionKey.current = null;
              }
            }
          } else if (status === "FAILED") {
            setKbCollecting((current) => ({
              ...current,
              [kind]: { jobId: null, status: null, error: getCustomerFriendlyJobMessage(job) || "자동 수집에 실패했습니다." },
            }));
            notifyInsurerJobsChanged();
            await refreshKbRecentCustomers({ silent: true });
          } else {
            setKbCollecting((current) => ({
              ...current,
              [kind]: { jobId, status, error: "" },
            }));
          }
        } catch {
          // Ignore transient poll errors; next tick retries.
        }
      }
    };
    const timer = window.setInterval(poll, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [
    activeCoveragePollId,
    activeClaimPollId,
    selectedKbCustomerKey,
    kbPolicy,
    refreshKbRecentCustomers,
    toAttachedVaultEntry,
    fieldUploads,
    files.length,
    maxInputFiles,
  ]);

  useEffect(() => {
    if (!filteredPromptOptions.some((option) => option.id === promptId)) {
      setPromptId(filteredPromptOptions[0]?.id || "");
      setRemodelingGuideArmed(false);
      submissionKey.current = null;
    }
  }, [filteredPromptOptions, promptId]);

  useEffect(() => {
    const selectedIndex = displayedPromptOptions.findIndex((option) => option.id === promptId);
    setPromptSlide(Math.max(0, selectedIndex));
  }, [displayedPromptOptions, promptId]);

  useEffect(() => {
    if (pendingPromptScrollId.current !== promptId) return undefined;

    const selectedIndex = displayedPromptOptions.findIndex((option) => option.id === promptId);
    if (selectedIndex < 0) return undefined;

    const frame = requestAnimationFrame(() => {
      const card = promptScrollerRef.current?.querySelector(`[data-prompt-index="${selectedIndex}"]`);
      card?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
      pendingPromptScrollId.current = null;
    });

    return () => cancelAnimationFrame(frame);
  }, [displayedPromptOptions, promptId]);

  const loadList = useCallback(async (targetPage = page, query = listQuery) => {
    const request = ++listRequest.current;
    const result = await getProposals(targetPage, listPageSize, includeFailed, query);
    if (request !== listRequest.current) return result;
    setListQuery(query);
    setItems(result.items);
    setGeneratedDocumentOptions((current) => {
      const completed = result.items.filter((item) => item.status === "COMPLETED");
      const completedIds = new Set(completed.map((item) => item.id));
      return [...completed, ...current.filter((item) => !completedIds.has(item.id))].slice(0, 100);
    });
    setPage(result.page);
    setTotalPages(result.total_pages);
    const active = result.items.find((item) => ACTIVE.has(item.status));
    if (active) setActiveId((current) => current || active.id);
    return result;
  }, [includeFailed, listPageSize, page, listQuery]);

  const toggleFailedItems = async () => {
    const nextValue = !includeFailed;
    setIncludeFailed(nextValue);
    const request = ++listRequest.current;
    try {
      const result = await getProposals(1, listPageSize, nextValue, listQuery);
      if (request !== listRequest.current) return;
      setItems(result.items);
      setPage(result.page);
      setTotalPages(result.total_pages);
    } catch {
      setIncludeFailed(!nextValue);
      setError("보고서 목록을 불러오지 못했습니다.");
    }
  };

  const searchReports = async (query) => {
    try {
      await loadList(1, query.trim());
    } catch {
      setError("보고서 검색에 실패했습니다.");
    }
  };

  const loadDocumentIntoWorkspace = useCallback(async (item, loadedDocument, { openDetail = false } = {}) => {
    const request = ++documentRequest.current;
    const document = loadedDocument || await getProposal(item.id);
    if (request !== documentRequest.current) return;
    setStatusItem(null);
    setStatusMessage("");
    setPreviewItem({
      id: item.id,
      title: document.title || item.title,
      share_uuid: document.share_uuid ?? item.share_uuid ?? null,
      share_status: document.share_status ?? item.share_status ?? null,
      summary: document.summary ?? item.summary ?? "",
    });
    setCanvasOpen(true);
    setOpenedDocument(openDetail ? document : null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    getPromptOptions({ includeVersions: false })
      .then((options) => {
        if (cancelled) return;
        setPromptOptions(options);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.response?.data?.detail === "prompt_favorites_schema_required"
          ? "즐겨찾기 DB 설정이 필요합니다. 관리자에게 문의해 주세요."
          : "문서 화면을 불러오지 못했습니다.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    getPointBalance()
      .then((balance) => {
        if (cancelled) return;
        setPointBalance(balance);
        setPointBalanceLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setPointBalanceLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!promptOptions.length) return;
    const searchKey = `${searchParams.get("promptId") || ""}|${searchParams.get("promptQuery") || ""}|${searchParams.get("tab") || ""}`;
    if (lastSyncedSearchKeyRef.current === searchKey) return;
    lastSyncedSearchKeyRef.current = searchKey;
    const requestedPromptId = Number(searchParams.get("promptId"));
    const requestedPrompt = promptOptions.find((option) => option.id === requestedPromptId);
    const initialTab = requestedPrompt || searchParams.get("promptQuery")
      ? "recommended"
      : searchParams.get("tab") === "favorites"
        ? "favorites"
        : searchParams.get("tab") === "all"
          ? "recommended"
          : defaultPromptTab(promptOptions);
    pendingPromptScrollId.current = requestedPrompt?.id || null;
    setPromptTab(initialTab);
    setSelectedCategoryId(requestedPrompt?.categories?.[0]?.id ?? null);
    setPromptId(requestedPrompt?.id || promptsForTab(promptOptions, initialTab)[0]?.id || "");
    setRemodelingGuideArmed(false);
  }, [promptOptions, searchParams]);

  useEffect(() => {
    const intakeIdRaw = searchParams.get("pensionIntakeId");
    if (!intakeIdRaw || !promptOptions.length) return;
    if (appliedPensionIntakeRef.current === intakeIdRaw) return;
    const pensionPrompt = promptOptions.find((opt) => isPensionBriefingPrompt(opt));
    if (!pensionPrompt) return;
    appliedPensionIntakeRef.current = intakeIdRaw;

    let cancelled = false;
    (async () => {
      try {
        const intake = await crmPortalGetPensionIntake(Number(intakeIdRaw));
        if (cancelled || !intake) return;
        const downloaded = await Promise.all(
          (intake.files || []).map((f) =>
            crmPortalDownloadPensionIntakeFile(intake.id, f.id, f.filename, f.content_type).catch(() => null),
          ),
        );
        const validFiles = downloaded.filter(Boolean);
        const incomeLabel = intake.income_bracket === "under_55m"
          ? "총급여 5,500만 / 종합소득 4,500만 이하 (16.5%)"
          : intake.income_bracket === "over_55m"
            ? "총급여 5,500만 / 종합소득 4,500만 초과 (13.2%)"
            : "모름 (13.2% 기준)";
        const nextValues = {
          customer_name: intake.customer_name || "",
          birth_year: intake.birth_year ? String(intake.birth_year) : "",
          household_type: intake.household_type || "부부",
          retire_age: String(intake.retire_age || 60),
          target_monthly_cost: String(intake.target_monthly_cost_man || 300),
          income_bracket: incomeLabel,
          quick_pension_info: intake.memo || "",
        };
        const nextFieldUploads = validFiles.length ? { pension_docs: validFiles } : {};
        const suggestedTitle = `${intake.customer_name || "고객"} 은퇴·연금 통합 브리핑`;

        setCustomerId(intake.customer_id || null);
        setPromptTab("recommended");
        setSelectedCategoryId(pensionPrompt.categories?.[0]?.id ?? null);
        pendingAutoApplyRef.current = {
          promptId: pensionPrompt.id,
          inputValues: nextValues,
          fieldUploads: nextFieldUploads,
          files: [],
          reportVariant: "detailed",
          simpleOptions: buildDefaultSimpleOptions(pensionPrompt.simple_option_specs || SIMPLE_SECTION_OPTIONS),
          suggestedTitle,
        };
        if (promptId === pensionPrompt.id) {
          setInputValues(nextValues);
          setFieldUploads(nextFieldUploads);
          setFiles([]);
          setTitle(suggestedTitle);
          setTitleTouched(false);
          pendingAutoApplyRef.current = null;
          submissionKey.current = null;
        } else {
          setPromptId(pensionPrompt.id);
        }
        setPensionIntakeBanner({
          id: intake.id,
          customerName: intake.customer_name || "고객",
          fileCount: validFiles.length,
        });
        setPensionMode(validFiles.length > 0 ? "precision" : "quick");
      } catch {
        // Ignore invalid or unauthorized intakeId
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [promptOptions, searchParams, promptId]);

  useEffect(() => {
    let cancelled = false;
    const request = ++listRequest.current;
    setListLoading(true);
    getProposals(1, listPageSize, listFilters.current.includeFailed, listFilters.current.query)
      .then((result) => {
        if (cancelled || request !== listRequest.current) return;
        setItems(result.items);
        setGeneratedDocumentOptions((current) => {
          const completed = result.items.filter((item) => item.status === "COMPLETED");
          const completedIds = new Set(completed.map((item) => item.id));
          return [...completed, ...current.filter((item) => !completedIds.has(item.id))].slice(0, 100);
        });
        setPage(result.page);
        setTotalPages(result.total_pages);
        const active = result.items.find((item) => ACTIVE.has(item.status));
        if (active) setActiveId((current) => current || active.id);
      })
      .catch(() => {
        if (!cancelled && request === listRequest.current) {
          setError("보고서 목록을 불러오지 못했습니다.");
        }
      })
      .finally(() => {
        if (!cancelled && request === listRequest.current) {
          setListLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [listPageSize]);

  useEffect(() => {
    if (user?.role !== "ADMIN" || !promptId) return undefined;
    if (promptOption?.versions?.length || requestedVersionsRef.current.has(promptId)) return undefined;
    requestedVersionsRef.current.add(promptId);
    let cancelled = false;
    getPromptVersions(promptId)
      .then((versions) => {
        if (cancelled) {
          requestedVersionsRef.current.delete(promptId);
          return;
        }
        setPromptVersionsById((current) => ({ ...current, [promptId]: versions }));
      })
      .catch(() => {
        requestedVersionsRef.current.delete(promptId);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.role, promptId, promptOption?.versions]);

  useEffect(() => {
    setPreviewZoom(mobilePreview ? 0.4 : 1);
  }, [mobilePreview]);

  useEffect(() => {
    if (!activeId) return undefined;
    let disposed = false;
    let finishing = false;
    const source = proposalEventSource(activeId);
    const eventTypes = ["status", "uploading", "generating", "thought_summary", "completed", "failed", "cancelled"];
    const refresh = async () => {
      if (disposed || finishing) return;
      try {
        const job = await getProposal(activeId);
        if (disposed || finishing || ACTIVE.has(job.status)) return;
        finishing = true;
        source.close();
        window.clearInterval(poll);
        if (isCompletedStatus(job.status)) {
          await loadDocumentIntoWorkspace(job, job);
        } else if (job.status === "FAILED") {
          setFailureModal(job);
        }
        setActiveId((current) => current === activeId ? null : current);
        try {
          await loadList(1);
          setPointBalance(await getPointBalance());
        } catch {
          setError("목록을 갱신하지 못했습니다.");
        }
      } catch {
        // 일시적인 조회 실패는 다음 이벤트 또는 폴링에서 다시 확인합니다.
      }
    };
    const handler = (event) => {
      if (["completed", "failed", "cancelled"].includes(event.type)) refresh();
    };
    eventTypes.forEach((type) => source.addEventListener(type, handler));
    const poll = window.setInterval(refresh, 5000);
    refresh();
    return () => {
      disposed = true;
      source.close();
      window.clearInterval(poll);
    };
  }, [activeId, loadList, loadDocumentIntoWorkspace]);

  const statusItemId = statusItem?.id;
  useEffect(() => {
    if (!statusItemId) return undefined;
    statusPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    let disposed = false;
    const source = proposalEventSource(statusItemId);
    const refresh = async () => {
      try {
        const job = await getProposal(statusItemId);
        if (disposed) return;
        setStatusItem((current) => current?.id === statusItemId ? job : current);
        if (!ACTIVE.has(job.status)) {
          source.close();
          window.clearInterval(poll);
          setStatusMessage(job.error_message || STATUS_LABELS[job.status] || job.status);
        }
      } catch {
        if (!disposed) setStatusMessage("진행 상태를 불러오지 못했습니다. 다시 확인하고 있습니다.");
      }
    };
    const handler = (event) => {
      if (disposed) return;
      try {
        const data = JSON.parse(event.data || "{}");
        setStatusMessage(data.message || STATUS_LABELS[data.status] || "생성 중입니다.");
      } catch {
        setStatusMessage("생성 중입니다.");
      }
      refresh();
    };
    ["status", "uploading", "generating", "thought_summary", "completed", "failed", "cancelled"]
      .forEach((type) => source.addEventListener(type, handler));
    const poll = window.setInterval(refresh, 5000);
    refresh();
    return () => {
      disposed = true;
      source.close();
      window.clearInterval(poll);
    };
  }, [statusItemId]);

  const previewItemId = previewItem?.id;
  const previewShareUuid = previewItem?.share_uuid;
  const previewShareStatus = previewItem?.share_status;
  useEffect(() => {
    const pendingRequests = snapshotRequests.current;
    const onMessage = (event) => {
      const frame = previewFrameRef.current;
      if (!frame || event.source !== frame.contentWindow || event.origin !== new URL(frame.src).origin) return;
      const message = event.data;
      if (message?.source !== "bojogae-editor" || message.generationId !== previewItemId) return;
      if (message.type === "snapshot") {
        const pending = pendingRequests.get(message.requestId);
        if (pending) {
          window.clearTimeout(pending.timeout);
          pendingRequests.delete(message.requestId);
          pending.resolve(message);
        }
      } else if (message.type === "saved") {
        setPreviewItem((current) => current?.id === message.generationId
          ? { ...current, share_status: message.shareStatus || "RENDERING" }
          : current);
      }
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      pendingRequests.forEach((pending) => {
        window.clearTimeout(pending.timeout);
        pending.reject(new Error("문서가 닫혔습니다."));
      });
      pendingRequests.clear();
    };
  }, [previewItemId]);

  const requestDocumentSnapshot = () => new Promise((resolve, reject) => {
    const frame = previewFrameRef.current;
    if (!frame?.contentWindow) {
      reject(new Error("문서를 불러오지 못했습니다."));
      return;
    }
    const requestId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    const timeout = window.setTimeout(() => {
      snapshotRequests.current.delete(requestId);
      reject(new Error("편집 상태를 확인하지 못했습니다. 문서를 다시 열어 주세요."));
    }, 4000);
    snapshotRequests.current.set(requestId, { resolve, reject, timeout });
    frame.contentWindow.postMessage(
      { source: "bojogae-parent", type: "snapshot-request", requestId },
      new URL(frame.src).origin,
    );
  });
  useEffect(() => {
    if (!canvasOpen || !previewItemId || !previewShareUuid) return undefined;
    if (previewShareStatus === "READY" || previewShareStatus === "FAILED") return undefined;
    let disposed = false;
    const refresh = async () => {
      try {
        const job = await getProposal(previewItemId);
        if (disposed) return;
        setPreviewItem((current) => (
          current && current.id === previewItemId
            ? {
                ...current,
                share_uuid: job.share_uuid ?? current.share_uuid,
                share_status: job.share_status ?? current.share_status,
                summary: job.summary ?? current.summary,
              }
            : current
        ));
      } catch {
        // 일시적인 조회 실패는 다음 폴링에서 다시 확인합니다.
      }
    };
    const poll = window.setInterval(refresh, 3000);
    return () => {
      disposed = true;
      window.clearInterval(poll);
    };
  }, [canvasOpen, previewItemId, previewShareUuid, previewShareStatus]);

  useEffect(() => {
    const missing = [...new Set(
      items
        .map((item) => item.customer_id)
        .filter((id) => id && !customerNames[id] && !requestedCustomerIds.current.has(id)),
    )];
    if (!missing.length) return undefined;
    missing.forEach((id) => requestedCustomerIds.current.add(id));
    let cancelled = false;
    Promise.all(
      missing.map((id) => crmGet(`/customers/${id}`).catch(() => null)),
    ).then((customers) => {
      if (!cancelled) registerLoadedCustomers(customers.filter(Boolean));
    });
    return () => {
      cancelled = true;
    };
  }, [items, customerNames, registerLoadedCustomers]);

  const clearReportSelection = () => {
    documentRequest.current += 1;
    setStatusItem(null);
    setStatusMessage("");
    setOpenedDocument(null);
    setPreviewItem(null);
  };

  const acceptFiles = (selected) => {
    if (!selected.length) return;
    const nextFiles = [...files, ...selected];
    if (nextFiles.length + attachedVaultDocs.length > maxInputFiles) {
      setError(`첨부 자료는 최대 ${maxInputFiles}개까지 선택할 수 있습니다.`);
      return;
    }
    const invalid = selected.find(
      (file) => !acceptsFile({}, file) || file.size > MAX_FILE_BYTES,
    );
    if (invalid) {
      setError("PDF·이미지(JPG/JPEG, PNG, WEBP)·HTML·엑셀(XLSX, XLS) 파일만 가능하며 파일당 크기는 100MB 이하여야 합니다.");
      return;
    }
    setError("");
    const replacingOpenedDocument = Boolean(openedDocument);
    clearReportSelection();
    setFiles(nextFiles);
    if (nextFiles[0] && (!titleTouched || replacingOpenedDocument)) {
      setTitle(nextFiles[0].name.replace(/\.[^.]+$/, ""));
      setTitleTouched(false);
    }
    submissionKey.current = null;
  };

  const chooseFiles = (event) => {
    const selected = Array.from(event.target.files || []);
    event.target.value = "";
    acceptFiles(selected);
  };

  const submit = async ({ skipMissingFileCheck = false } = {}) => {
    clearReportSelection();
    const effectiveFieldUploads = { ...fieldUploads };
    if (customInputs && attachedVaultDocs.length) {
      for (const doc of attachedVaultDocs) {
        const key = doc.fieldKey;
        if (!key) continue;
        effectiveFieldUploads[key] = [...(effectiveFieldUploads[key] || []), doc];
      }
    }
    if (!isPensionQuickFree) {
      const groupError = missingInputGroup(visibleInputSchema, inputValues, effectiveFieldUploads);
      if (groupError) { setError(groupError); return; }
    }
    const selectedFiles = selectedUploads;
    const fileFields = customInputs ? inputSchema.flatMap((field) => (fieldUploads[field.key] || []).map(() => field.key)) : [];
    const selectedDocuments = inputSchema.flatMap((field) => (
      field.type === "generated_document" ? fieldDocuments[field.key] || [] : []
    ));
    const documentFields = inputSchema.flatMap((field) => (
      field.type === "generated_document"
        ? (fieldDocuments[field.key] || []).map(() => field.key)
        : []
    ));
    const values = {};
    const effectiveTitle = title.trim() || (
      isPensionQuickFree
        ? `${String(inputValues.customer_name || "").trim() || "고객님"} 은퇴·연금 퀵 브리핑`
        : ""
    );
    if (isPensionQuickFree) {
      if (!String(inputValues.birth_year || "").trim()) {
        setError("출생연도 (4자리) 항목을 입력해 주세요.");
        return;
      }
      if (!String(inputValues.target_monthly_cost || "").trim()) {
        setError("은퇴 후 희망 월 생활비 (만원) 항목을 입력해 주세요.");
        return;
      }
      for (const field of inputSchema) {
        if (field.type === "file" || field.type === "generated_document") continue;
        const raw = inputValues[field.key] ?? "";
        if (raw === "") continue;
        values[field.key] = field.type === "number" ? Number(raw) : raw;
        if (field.type === "number" && !Number.isFinite(values[field.key])) {
          setError(`${field.label}: 올바른 숫자를 입력해 주세요.`);
          return;
        }
      }
      if (!String(values.quick_pension_info || "").trim()) {
        values.quick_pension_info = buildQuickSummaryMemo(inputValues);
      }
    } else {
      for (const field of visibleInputSchema) {
        if (field.type === "file") {
          const count = (effectiveFieldUploads[field.key] || []).length;
          if ((field.required && !count) || count > field.max_files) {
            const evalHint = evaluatePromptMissingFiles({
              prompt: selectedPrompt,
              visibleInputSchema,
              files,
              fieldUploads,
              attachedVaultDocs,
              inputValues,
            });
            setError(
              count === 0 && evalHint.summaryMessage
                ? `${field.label}: ${fileTypeLabel(field)} 파일을 첨부해 주세요. (누락: ${evalHint.summaryMessage})`
                : `${field.label}: ${fileTypeLabel(field)} 파일을 ${field.required ? "1" : "0"}~${field.max_files}개 선택해 주세요.`,
            );
            return;
          }
        } else if (field.type === "generated_document") {
          const count = (fieldDocuments[field.key] || []).length;
          if ((field.required && !count) || count > field.max_files) {
            setError(`${field.label}: 기존 생성 문서를 ${field.required ? "1" : "0"}~${field.max_files}개 선택해 주세요.`);
            return;
          }
        } else {
          const value = inputValues[field.key] ?? "";
          if (field.required && !String(value).trim()) {
            setError(`${field.label} 항목을 입력해 주세요.`);
            return;
          }
          if (value !== "") {
            values[field.key] = field.type === "number" ? Number(value) : value;
            if (field.type === "number" && !Number.isFinite(values[field.key])) {
              setError(`${field.label}: 올바른 숫자를 입력해 주세요.`);
              return;
            }
          }
        }
      }
    }
    const submitFiles = isPensionQuickFree ? [] : selectedFiles;
    const submitFileFields = isPensionQuickFree ? [] : fileFields;
    const submitVaultDocs = isPensionQuickFree ? [] : attachedVaultDocs;
    const submitVaultFields = isPensionQuickFree || !customInputs ? [] : attachedVaultDocs.map((doc) => doc.fieldKey);
    const submitDocuments = isPensionQuickFree ? [] : selectedDocuments;
    const submitDocumentFields = isPensionQuickFree ? [] : documentFields;
    if (submitFiles.length + submitVaultDocs.length + submitDocuments.length > maxInputFiles) {
      setError(`전체 입력 자료(파일·기존 생성 문서)는 최대 ${maxInputFiles}개까지 선택할 수 있습니다.`);
      return;
    }
    if (!promptId || !effectiveTitle || (!customInputs && submitFiles.length + submitVaultDocs.length === 0)) {
      setError("프롬프트, 문서 제목, 첨부파일을 모두 입력해 주세요.");
      return;
    }
    if (!isPensionQuickFree && !skipMissingFileCheck) {
      const evaluation = evaluatePromptMissingFiles({
        prompt: selectedPrompt,
        visibleInputSchema,
        files,
        fieldUploads,
        attachedVaultDocs,
        inputValues,
      });
      if (evaluation.hasWarning) {
        setPendingMissingEvaluation(evaluation);
        setMissingFilesWarningOpen(true);
        return;
      }
    }
    setWorking(true);
    setError("");
    try {
      const resolvedPdfStates = await pdfPasswords.ensureChecked(submitFiles);
      for (const file of submitFiles) {
        const state = resolvedPdfStates.get(file) || pdfPasswords.stateFor(file);
        if (state.error || (state.encrypted && !state.password)) {
          setError(state.error || `${file.name}: PDF 암호를 입력해 주세요.`);
          return;
        }
      }
      submissionKey.current ||= createIdempotencyKey();
      const buildPayload = (promptVersionId) => ({
        title: effectiveTitle,
        customerId,
        promptId,
        files: submitFiles,
        inputValues: values,
        fileFields: submitFileFields,
        pdfPasswords: submitFiles.map((file) => (resolvedPdfStates.get(file) || pdfPasswords.stateFor(file)).password || ""),
        attachedGenerationIds: submitDocuments.map((doc) => doc.id),
        attachedGenerationFields: submitDocumentFields,
        attachedVaultDocumentIds: submitVaultDocs.map((doc) => doc.id),
        attachedVaultDocumentFields: submitVaultFields,
        promptVersionId,
        quickMode: isPensionQuickFree,
        reportVariant: selectedPrompt?.simple_template_available ? reportVariant : "detailed",
        simpleOptions:
          selectedPrompt?.simple_template_available
          && selectedPrompt?.simple_options_configurable
          && reportVariant === "simple"
            ? Object.fromEntries(activeSimpleOptionSpecs.map((item) => [item.key, Boolean(simpleOptions[item.key] ?? true)]))
            : null,
        idempotencyKey: submissionKey.current,
      });
      let job;
      try {
        job = await createProposal(buildPayload(selectedPrompt.current_version_id));
      } catch (requestError) {
        if (requestError.response?.data?.detail === "prompt_version_changed") {
          setPromptOptions(await getPromptOptions());
        }
        throw requestError;
      }
      if (pensionIntakeBanner?.id && job?.id) {
        crmPortalMarkPensionIntakeLinked(pensionIntakeBanner.id, job.id).catch(() => {});
        setPensionIntakeBanner(null);
      }
      submissionKey.current = null;
      setActiveId(job.id);
      setStatusItem(job.status === "COMPLETED" ? job : null);
      setStatusMessage(job.status === "COMPLETED" ? "무료 퀵 진단 보고서가 완성되었습니다." : "");
      setFiles([]);
      setFilesDragging(false);
      setInputValues({});
      setFieldUploads({});
      setFieldDocuments({});
      setSelectedKbCustomerKey(null);
      setAttachedVaultDocs([]);
      setKbCollecting({ coverage: null, claim_history: null });
      setMissingFilesWarningOpen(false);
      setPendingMissingEvaluation(null);
      setAutoFiles([]);
      setAutoRecommendResult(null);
      setAutoRecommendError("");
      setLastAnalyzedAutoSignature("");
      setSelectedAutoRecommendation(null);
      setAutoStage("upload");
      customerMatchAbortRef.current?.abort();
      if (customerAutoMatched) {
        setCustomerId(null);
      }
      setCustomerMatchResult(null);
      setCustomerAutoMatched(false);
      setCustomerTouched(false);
      lastCustomerMatchKeyRef.current = "";
      setOpenedDocument(null);
      setPreviewItem(null);
      setCanvasOpen(false);
      setTitle("");
      setTitleTouched(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      await Promise.all([loadList(1), getPointBalance().then(setPointBalance)]);
      if (isMobileProposal) {
        setMobileMode("list");
        setMobileStep(1);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch (requestError) {
      const detail = requestError.response?.data?.detail;
      const detailCode = typeof detail === "string" ? detail : detail?.code;
      const pdfError = {
        pdf_password_required: "암호가 설정된 PDF입니다. 파일의 암호를 입력해 주세요.",
        pdf_password_invalid: "PDF 암호가 올바르지 않습니다. 다시 입력해 주세요.",
        invalid_pdf_file: "PDF를 읽지 못했습니다. 파일을 확인하고 다시 첨부해 주세요.",
        file_too_large: "암호 해제 후 PDF 크기가 100MB를 초과합니다.",
      }[detailCode];
      if (pdfError && Number.isInteger(detail?.file_index) && selectedFiles[detail.file_index]) {
        const file = selectedFiles[detail.file_index];
        if (detailCode.startsWith("pdf_password_")) pdfPasswords.setFileError(file, pdfError);
        setError(`${file.name}: ${pdfError}`);
        return;
      }
      setError(
        detailCode === "active_job_limit_exceeded"
          ? "동시에 진행할 수 있는 작업 수를 초과했습니다."
          : detailCode === "insufficient_points"
            ? "꼬막이 부족합니다. 잔액을 확인해 주세요."
          : detailCode === "proposal_customer_unavailable"
            ? "선택한 고객을 연결할 수 없습니다. 고객 목록에서 다시 선택해 주세요."
          : detailCode === "prompt_version_changed"
            ? "프롬프트가 변경되었습니다. 페이지를 새로고침한 후 입력해 주세요."
          : detailCode === "simple_template_not_available"
            ? "선택한 프롬프트 버전에서는 간소화 버전을 사용할 수 없습니다."
          : ["unsupported_input_file_type", "invalid_input_values", "invalid_input_files", "required_input_missing", "required_input_group_missing", "invalid_input_file_type", "invalid_attached_generation_fields"].includes(detailCode)
            ? "입력 항목과 필수 자료, 파일 형식을 확인해 주세요."
          : detailCode === "invalid_image_file"
            ? "정상적인 JPG/JPEG, PNG, WEBP 이미지 파일을 첨부해 주세요."
          : detailCode === "invalid_excel_document"
            ? "암호가 없는 정상적인 엑셀(.xlsx, .xls) 파일을 첨부해 주세요."
          : detailCode === "excel_text_too_large"
            ? "엑셀 내용이 너무 큽니다. 필요한 시트와 행만 남겨 10만 셀·20만 자 이하로 줄여 주세요."
          : ["invalid_html_document", "html_utf8_required", "html_text_too_large"].includes(detailCode)
            ? "본문이 있는 UTF-8 HTML 파일을 첨부해 주세요. HTML의 본문은 20만 자 이하여야 합니다."
          : "보고서 생성 작업을 등록하지 못했습니다.",
      );
    } finally {
      setWorking(false);
    }
  };

  const executeAction = async (action, item) => {
    setError("");
    try {
      if (action === "cancel") {
        await cancelProposal(item.id);
      } else if (action === "retry") {
        const job = await retryProposal(item.id);
        setActiveId(job.id);
      } else if (action === "delete") {
        await deleteProposal(item.id);
        if (previewItem?.id === item.id) {
          setPreviewItem(null);
          setOpenedDocument(null);
          setTitle("");
          setTitleTouched(false);
        }
      }
      await loadList(page);
      setPointBalance(await getPointBalance());
    } catch {
      setError("요청을 처리하지 못했습니다.");
    }
  };

  const runAction = async (action, item) => {
    if (action === "cancel") {
      setConfirmDialog({
        title: "생성 취소 확인",
        message: "생성을 취소해도 이미 처리된 비용은 환불되지 않습니다. 취소할까요?",
        confirmLabel: "취소하기",
        confirmColor: "warning",
        onConfirm: () => executeAction("cancel", item),
      });
      return;
    }
    if (action === "delete") {
      setConfirmDialog({
        title: "문서 삭제 확인",
        message: "이 문서를 목록에서 삭제할까요?",
        confirmLabel: "삭제",
        confirmColor: "error",
        onConfirm: () => executeAction("delete", item),
      });
      return;
    }
    await executeAction(action, item);
  };

  const toggleReportDetail = async (item) => {
    setError("");
    if (selectedReport?.id === item.id) {
      detailRequest.current += 1;
      setStatusItem(null);
      setStatusMessage("");
      setOpenedDocument(null);
      return;
    }
    const requestId = ++detailRequest.current;
    if (!isCompletedStatus(item.status)) {
      setOpenedDocument(null);
      setStatusMessage(item.error_message || "");
      setStatusItem(item);
      return;
    }
    setStatusItem(null);
    setStatusMessage("");
    setOpenedDocument(item);
    requestAnimationFrame(() => {
      statusPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    try {
      const detailDoc = await getProposal(item.id);
      if (detailRequest.current === requestId) {
        setOpenedDocument(detailDoc);
      }
    } catch {
      if (detailRequest.current === requestId) {
        setError("선택한 문서 정보를 불러오지 못했습니다.");
      }
    }
  };

  const openPreview = async (item) => {
    setError("");
    if (!isCompletedStatus(item.status)) {
      documentRequest.current += 1;
      setPreviewItem(null);
      setCanvasOpen(false);
      setOpenedDocument(null);
      setStatusMessage(item.error_message || "");
      setStatusItem(item);
      return;
    }
    setStatusItem(null);
    setStatusMessage("");
    try {
      await loadDocumentIntoWorkspace(item);
    } catch {
      setError("선택한 문서 정보를 불러오지 못했습니다.");
    }
  };

  const notificationGenerationId = searchParams.get('generationId');
  useEffect(() => {
    if (loading || !/^[1-9]\d*$/.test(notificationGenerationId || '')) return;
    let active = true;
    getProposal(notificationGenerationId).then(async (item) => {
      if (!active) return;
      setItems((current) => [item, ...current.filter((row) => row.id !== item.id)]);
      if (isCompletedStatus(item.status)) await loadDocumentIntoWorkspace(item, item, { openDetail: true });
      else { setStatusItem(item); setStatusMessage(item.error_message || ''); }
    }).catch(() => { if (active) setError('대상이 삭제되었거나 접근 권한이 없습니다.'); });
    return () => { active = false; };
  }, [loading, notificationGenerationId, loadDocumentIntoWorkspace]);

  const changeZoom = (amount) => {
    setPreviewZoom((current) => Math.min(1.3, Math.max(0.4, Number((current + amount).toFixed(2)))));
  };

  const previewHasItem = Boolean(previewItem);
  const previewHasShare = Boolean(previewItem?.share_uuid);
  const isRemodelingPrompt = /리모델링/.test(selectedPrompt?.title || "");

  useEffect(() => {
    if (!selectedPrompt) return undefined;
    const needsGeneratedDocuments = inputSchema.some((field) => field.type === "generated_document") || isRemodelingPrompt;
    if (!needsGeneratedDocuments || generatedDocumentsLoadedRef.current) return undefined;
    let cancelled = false;
    generatedDocumentsLoadedRef.current = true;
    setGeneratedDocumentsLoading(true);
    getProposals(1, 100, false)
      .then((documentResult) => {
        if (cancelled) return;
        setGeneratedDocumentOptions(
          (documentResult?.items || []).filter((item) => item.status === "COMPLETED"),
        );
      })
      .catch(() => {
        if (!cancelled) generatedDocumentsLoadedRef.current = false;
      })
      .finally(() => {
        if (!cancelled) setGeneratedDocumentsLoading(false);
      });
    return () => { cancelled = true; };
  }, [selectedPrompt, inputSchema, isRemodelingPrompt]);

  const canvasGuideSteps = useMemo(() => {
    if (!previewHasItem) return [];
    const steps = [
      {
        target: "fullscreen",
        title: "전체보기",
        message: "새 창에서 큰 화면으로 보고서를 확인하고, PDF 인쇄 · 고화질 JPG 저장 · 편집 작업을 쾌적하게 진행할 수 있어요.",
      },
    ];
    if (previewHasShare) {
      steps.push({
        target: "share",
        title: "공유 링크",
        message: "카카오톡이나 문자로 고객에게 바로 전달할 수 있는 전용 웹 보고서 링크와 미리보기 요약을 복사할 수 있어요.",
      });
    }
    steps.push(
      {
        target: "canvas-toolbar-band",
        iframeTextMatch: /EDIT\s*모드|편집\s*모드/i,
        title: "기본 편집 (EDIT 모드)",
        message: "문서 상단의 [EDIT 모드]를 열면 보고서 문구·수치 수정, 항목 정리, 현재 상태 저장 등 다양한 편집 작업을 바로 할 수 있어요.",
        note: "A4 자동 맞춤 안내: 기본 편집 기능에서 페이지 용량을 초과하는 내용이 나오면 출력 시 A4 용지 크기에 맞게 자동으로 조정됩니다.",
      },
      {
        target: "canvas-toolbar-band",
        iframeTextMatch: /고급\s*편집/i,
        title: "고급 편집 기능",
        message: "[고급 편집]을 열면 섹션 구성 변경, 문단·표 세부 조정, 스타일 다듬기 등 더욱 세밀한 맞춤 편집 작업을 진행할 수 있어요.",
      },
    );
    return steps;
  }, [previewHasItem, previewHasShare]);

  const reportListGuideSteps = useMemo(() => ([
    {
      target: "first-title",
      title: "보고서 제목 클릭 · 상세 보기 & 환불 신청",
      message: "최초로 생성된 보고서의 제목을 누르면 아래로 상세 영역이 확장되어 첨부파일과 진행 상태를 확인할 수 있고, 보고서에 문제가 있다면 [환불 요청]을 신청할 수 있어요.",
      note: "환불 가능 기준: 보고서 내용상에 오류가 명백하거나, 레이아웃·내용이 심하게 깨진 경우에 환불을 신청하실 수 있습니다.",
    },
  ]), []);

  const remodelingGuideSteps = useMemo(() => ([
    {
      target: "kb-pdf",
      fallbackSelector: '[data-report-help="inputs"]',
      title: "1. KB보장분석 PDF 첨부",
      message: "고객의 기존 가입 내역이 담긴 KB보장분석 PDF 파일을 업로드해 주세요.",
      actionLabel: "리모델링 리포트 영상 보기",
      actionHref: REMODELING_VIDEO_URL,
    },
    {
      target: "generated-doc",
      fallbackSelector: '[data-report-help="inputs"]',
      title: "2. 생성한 제안서 선택",
      message: "보조개에서 미리 생성해 둔 신규 보험 가입제안서 보고서를 선택해 주세요. 아직 만든 제안서가 없다면 먼저 가입시킬 보험의 제안서 요약 보고서부터 생성해 주세요.",
      actionLabel: "리모델링 리포트 영상 보기",
      actionHref: REMODELING_VIDEO_URL,
    },
    {
      target: "cancel-text",
      fallbackSelector: '[data-report-help="inputs"]',
      title: "3. 해지할 보험이 있는 경우",
      message: "해지(정리)할 기존 보험이 있다면 KB보장분석 PDF를 열어 [가입상세페이지] 내용을 드래그해 복사한 뒤 이 입력칸에 붙여넣기 해 주세요.",
      note: "해지할 보험이 없다면 입력칸을 비워두시면 됩니다. 기존 계약을 모두 유지한 채 보완하는 모드로 작성됩니다.",
      actionLabel: "리모델링 리포트 영상 보기",
      actionHref: REMODELING_VIDEO_URL,
    },
  ]), []);

  const remodelingNoProposalGuideSteps = useMemo(() => ([
    {
      target: "generated-doc",
      fallbackSelector: '[data-report-help="inputs"]',
      title: "먼저 가입시킬 보험 제안서 요약부터 만들어 주세요",
      message: "만들어진 제안서 보고서가 없는 상태에서는 리모델링 비교가 어렵습니다. 먼저 고객에게 가입시킬 신규 보험 제안서 PDF로 [제안서 요약 보고서]를 생성한 뒤, 리모델링 리포트에서 해당 제안서를 선택해 주세요.",
      note: "진행 순서: ① 가입시킬 보험 제안서 요약 생성 → ② 리모델링 리포트에서 KB보장분석 PDF 첨부 + 생성한 제안서 선택",
      actionLabel: "리모델링 리포트 영상 보기",
      actionHref: REMODELING_VIDEO_URL,
    },
  ]), []);

  useEffect(() => {
    setCanvasGuideDismissed(hasSeenCanvasGuide(user?.id));
    setReportListGuideDismissed(hasSeenReportListGuide(user?.id));
    setRemodelingGuideDismissed(hasSeenRemodelingGuide(user?.id));
    setRemodelingNoProposalGuideDismissed(hasSeenRemodelingNoProposalGuide(user?.id));
  }, [user?.id]);

  useEffect(() => {
    if (!(canvasOpen && helpStep === null && previewHasItem && !canvasGuideDismissed && canvasGuideSteps.length > 0)) {
      setCanvasGuideReady(false);
      setCanvasGuideStep(0);
      return undefined;
    }
    const timer = window.setTimeout(() => setCanvasGuideReady(true), 260);
    return () => window.clearTimeout(timer);
  }, [canvasOpen, helpStep, previewHasItem, canvasGuideDismissed, canvasGuideSteps.length]);

  useEffect(() => {
    if (!(
      !loading
      && !error
      && Boolean(user?.id)
      && items.length > 0
      && !reportListGuideDismissed
      && helpStep === null
      && !announcementOpen
      && !popupNoticeOpen
      && !canvasOpen
      && !remodelingNoProposalGuideOpen
      && !(remodelingGuideArmed && isRemodelingPrompt && !remodelingGuideDismissed)
      && !shareDialogOpen
      && !application
      && !promptPreviewOption
      && !detail
      && !failureModal
    )) {
      setReportListGuideReady(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setReportListGuideReady(true), 300);
    return () => window.clearTimeout(timer);
  }, [
    loading,
    error,
    user?.id,
    items.length,
    reportListGuideDismissed,
    helpStep,
    announcementOpen,
    popupNoticeOpen,
    canvasOpen,
    remodelingNoProposalGuideOpen,
    remodelingGuideArmed,
    isRemodelingPrompt,
    remodelingGuideDismissed,
    shareDialogOpen,
    application,
    promptPreviewOption,
    detail,
    failureModal,
  ]);

  useEffect(() => {
    if (!(
      !loading
      && !error
      && Boolean(user?.id)
      && remodelingGuideArmed
      && isRemodelingPrompt
      && !remodelingGuideDismissed
      && helpStep === null
      && !announcementOpen
      && !popupNoticeOpen
      && !canvasOpen
      && !remodelingNoProposalGuideOpen
      && !shareDialogOpen
      && !application
      && !promptPreviewOption
      && !detail
      && !failureModal
    )) {
      setRemodelingGuideReady(false);
      if (!isRemodelingPrompt) setRemodelingGuideStep(0);
      return undefined;
    }
    const timer = window.setTimeout(() => setRemodelingGuideReady(true), 260);
    return () => window.clearTimeout(timer);
  }, [
    loading,
    error,
    user?.id,
    remodelingGuideArmed,
    isRemodelingPrompt,
    remodelingGuideDismissed,
    helpStep,
    announcementOpen,
    popupNoticeOpen,
    canvasOpen,
    remodelingNoProposalGuideOpen,
    shareDialogOpen,
    application,
    promptPreviewOption,
    detail,
    failureModal,
  ]);

  const dismissCanvasGuide = () => {
    markCanvasGuideSeen(user?.id);
    setCanvasGuideDismissed(true);
    setCanvasGuideReady(false);
    setCanvasGuideStep(0);
  };

  const replayCanvasGuide = () => {
    if (!previewItem || !canvasGuideSteps.length) return;
    setCanvasGuideStep(0);
    setCanvasGuideDismissed(false);
    setCanvasGuideReady(true);
  };

  const dismissReportListGuide = () => {
    markReportListGuideSeen(user?.id);
    setReportListGuideDismissed(true);
    setReportListGuideReady(false);
  };

  const dismissRemodelingGuide = () => {
    markRemodelingGuideSeen(user?.id);
    setRemodelingGuideDismissed(true);
    setRemodelingGuideReady(false);
    setRemodelingGuideArmed(false);
    setRemodelingGuideStep(0);
  };

  const dismissRemodelingNoProposalGuide = () => {
    markRemodelingNoProposalGuideSeen(user?.id);
    setRemodelingNoProposalGuideDismissed(true);
    setRemodelingNoProposalGuideOpen(false);
  };

  useEffect(() => {
    if (!canvasOpen || helpStep !== null) return undefined;
    const updateWidth = () => {
      const el = canvasStageRef.current;
      if (!el) return;
      const style = window.getComputedStyle(el);
      const padX = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
      setCanvasStageWidth(Math.max(240, el.clientWidth - padX));
    };
    const frame = window.requestAnimationFrame(updateWidth);
    const el = canvasStageRef.current;
    const observer = el && typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateWidth) : null;
    if (el) observer?.observe(el);
    window.addEventListener("resize", updateWidth);
    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", updateWidth);
    };
  }, [canvasOpen, helpStep, previewItem]);

  const canvasFitScale = canvasStageWidth > 0 ? Math.min(1, canvasStageWidth / CANVAS_DOC_WIDTH) : 1;
  const effectiveCanvasScale = Number(Math.max(0.3, canvasFitScale * previewZoom).toFixed(4));

  const openShareDialog = async (item) => {
    if (!item?.share_uuid) return;
    setSharePreparing(true);
    try {
      const snapshot = await requestDocumentSnapshot();
      if (snapshot.dirty) {
        const result = await saveProposalDocument(item.id, snapshot.html, snapshot.revision);
        previewFrameRef.current?.contentWindow?.postMessage(
          { source: "bojogae-parent", type: "mark-saved", html: snapshot.html, revision: result.revision },
          new URL(previewFrameRef.current.src).origin,
        );
        setPreviewItem((current) => current?.id === item.id
          ? { ...current, share_status: result.share_status }
          : current);
      }
      setShareDraft(item.summary || "");
      setShareSaveError("");
      setPortalInviteNotice("");
      setShareDialogOpen(true);
      crmPortalGetProfile()
        .then((profile) => setShareAgentProfile(profile || null))
        .catch(() => setShareAgentProfile(null));
    } catch (cause) {
      setError(cause?.response?.status === 409
        ? "다른 창에서 문서가 변경되었습니다. 문서를 다시 열어 주세요."
        : cause?.message || "문서를 저장하지 못했습니다.");
    } finally {
      setSharePreparing(false);
    }
  };

  const closeShareDialog = () => setShareDialogOpen(false);

  const copyShareDraft = async () => {
    if (!previewItem?.share_uuid) return;
    const url = `${window.location.origin}/s/${previewItem.share_uuid}`;
    const trimmed = shareDraft.trim();
    if (trimmed && trimmed !== (previewItem.summary || "")) {
      setShareSaving(true);
      setShareSaveError("");
      try {
        const updated = await updateShareSummary(previewItem.id, trimmed);
        setPreviewItem((current) => (
          current && current.id === previewItem.id
            ? { ...current, summary: updated.summary ?? trimmed }
            : current
        ));
      } catch {
        setShareSaveError("요약 저장에 실패했어요. 이번 복사에는 적용되지만 다음에 다시 열면 원래 요약으로 보일 수 있어요.");
      } finally {
        setShareSaving(false);
      }
    }
    const text = trimmed ? `${trimmed}\n${url}` : url;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedShareId(previewItem.id);
      window.setTimeout(() => setCopiedShareId((current) => (current === previewItem.id ? null : current)), 1500);
    } catch {
      // 클립보드 접근이 막힌 환경 - 조용히 무시
    }
  };

  const switchCreationMode = (nextMode) => {
    if (nextMode !== "auto" && nextMode !== "manual") return;
    setCreationMode(nextMode);
    persistCreationMode(nextMode);
    setError("");
    if (nextMode === "auto") {
      setAutoRecommendError("");
    } else if (promptId) {
      pendingPromptScrollId.current = promptId;
    }
    if (isMobileProposal) {
      setMobileStep(nextMode === "manual" ? 1 : autoStage === "configure" ? 3 : 1);
    }
  };

  const handleQuickSelectPrompt = (option) => {
    if (!option?.id) return;
    clearReportSelection();
    setError("");
    setSelectedAutoRecommendation(null);
    pendingAutoApplyRef.current = null;
    setPromptTab("recommended");
    setSelectedCategoryId(option.categories?.[0]?.id ?? null);
    pendingPromptScrollId.current = option.id;
    if (promptQuery) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete("promptQuery");
      lastSyncedSearchKeyRef.current = `${nextParams.get("promptId") || ""}||${nextParams.get("tab") || ""}`;
      setSearchParams(nextParams, { replace: true });
    }
    setInputValues({});
    setFieldUploads({});
    setFieldDocuments({});
    setFiles([]);
    if (isPensionBriefingPrompt(option)) {
      setPensionMode("quick");
    }
    setRemodelingGuideArmed(/리모델링/.test(option.title || ""));
    setPromptId(option.id);
    setCreationMode("auto");
    persistCreationMode("auto");
    setAutoStage("configure");
    submissionKey.current = null;
    if (isMobileProposal) {
      setMobileStep(3);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const addAutoFiles = (incoming) => {
    if (!incoming.length) return;
    const nextFiles = [...autoFiles, ...incoming];
    if (nextFiles.length > 10) {
      setAutoRecommendError("자동 추천은 한 번에 최대 10개 파일까지 첨부할 수 있습니다.");
      return;
    }
    const invalid = incoming.find(
      (file) => !acceptsFile({}, file) || file.size > MAX_FILE_BYTES,
    );
    if (invalid) {
      setAutoRecommendError("PDF·이미지(JPG/JPEG, PNG, WEBP)·HTML·엑셀(XLSX, XLS) 파일만 가능하며 파일당 100MB 이하여야 합니다.");
      return;
    }
    setAutoRecommendError("");
    setAutoFiles(nextFiles);
    setSelectedAutoRecommendation(null);
  };

  const removeAutoFile = (index) => {
    const nextFiles = autoFiles.filter((_, idx) => idx !== index);
    setAutoFiles(nextFiles);
    setAutoRecommendError("");
    setSelectedAutoRecommendation(null);
    if (!nextFiles.length) {
      setAutoRecommendResult(null);
      setLastAnalyzedAutoSignature("");
      setAutoStage("upload");
      if (customerAutoMatchedRef.current && !customerTouchedRef.current) {
        setCustomerId(null);
        setCustomerAutoMatched(false);
      }
    }
  };

  const runAutoRecommend = async () => {
    if (!autoFiles.length) {
      setAutoRecommendError("분석할 파일을 1개 이상 추가해 주세요.");
      return;
    }
    setAutoRecommendLoading(true);
    setAutoRecommendError("");
    try {
      const resolvedPdfStates = await pdfPasswords.ensureChecked(autoFiles);
      for (const file of autoFiles) {
        const state = resolvedPdfStates.get(file) || pdfPasswords.stateFor(file);
        if (state.error || (state.encrypted && !state.password)) {
          setAutoRecommendError(state.error || `${file.name}: PDF 암호를 입력해 주세요.`);
          return;
        }
      }
      autoRecommendAbortRef.current?.abort();
      const controller = new AbortController();
      autoRecommendAbortRef.current = controller;
      const analyzedSignature = buildFileMatchSignature(
        autoFiles,
        (file) => resolvedPdfStates.get(file) || pdfPasswords.stateFor(file),
      );
      const result = await recommendPrompts({
        files: autoFiles,
        pdfPasswords: autoFiles.map((file) => (resolvedPdfStates.get(file) || pdfPasswords.stateFor(file)).password || ""),
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setLastAnalyzedAutoSignature(analyzedSignature);
      setAutoRecommendResult(result);
      applyCustomerMatchResult(result, {
        currentCustomerId: customerIdRef.current,
        touched: customerTouchedRef.current,
      });
      setAutoStage("results");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (requestError) {
      if (requestError?.name === "CanceledError" || requestError?.name === "AbortError") return;
      const detail = requestError.response?.data?.detail;
      const detailCode = typeof detail === "string" ? detail : detail?.code;
      const pdfError = {
        pdf_password_required: "암호가 설정된 PDF입니다. 파일의 암호를 입력해 주세요.",
        pdf_password_invalid: "PDF 암호가 올바르지 않습니다. 다시 입력해 주세요.",
        invalid_pdf_file: "PDF를 읽지 못했습니다. 파일을 확인하고 다시 첨부해 주세요.",
        file_too_large: "암호 해제 후 PDF 크기가 100MB를 초과합니다.",
      }[detailCode];
      if (pdfError && Number.isInteger(detail?.file_index) && autoFiles[detail.file_index]) {
        const file = autoFiles[detail.file_index];
        if (detailCode.startsWith("pdf_password_")) pdfPasswords.setFileError(file, pdfError);
        setAutoRecommendError(`${file.name}: ${pdfError}`);
        return;
      }
      setAutoRecommendError(
        detailCode === "recommend_rate_limited"
          ? "잠시 요청이 많았습니다. 1분 후 다시 시도해 주세요."
          : typeof detail === "object" && detail?.message
            ? detail.message
            : "자동 추천 분석에 실패했습니다. 잠시 후 다시 시도하거나 수동 선택을 이용해 주세요.",
      );
    } finally {
      setAutoRecommendLoading(false);
    }
  };

  const applyAutoRecommendation = (recommendation) => {
    const targetPrompt = promptOptions.find((option) => option.id === recommendation.prompt_id);
    if (!targetPrompt) {
      setAutoRecommendError("선택한 프롬프트 정보를 찾지 못했습니다. 수동 선택을 이용해 주세요.");
      return;
    }
    const hydrated = buildHydratedPromptState(
      recommendation,
      targetPrompt,
      autoFiles,
      SIMPLE_SECTION_OPTIONS,
    );
    const targetSchema = (targetPrompt?.input_schema || []).filter(
      (field) => field.label !== "진료 기록 파일에 걸린 암호",
    );
    const hydratedFiles = hydrated.customInputs
      ? targetSchema.flatMap((field) => hydrated.fieldUploads[field.key] || [])
      : hydrated.files;
    lastCustomerMatchKeyRef.current = buildFileMatchSignature(hydratedFiles, pdfPasswords.stateFor);
    clearReportSelection();
    setError("");
    setSelectedAutoRecommendation(recommendation);
    setPromptTab("recommended");
    setSelectedCategoryId(null);
    if (promptQuery) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete("promptQuery");
      setSearchParams(nextParams, { replace: true });
    }
    setRemodelingGuideArmed(/리모델링/.test(targetPrompt.title || ""));
    if (promptId === targetPrompt.id) {
      pendingAutoApplyRef.current = null;
      setInputValues({});
      setFieldUploads(hydrated.fieldUploads);
      setFiles(hydrated.files);
      setFieldDocuments({});
      setReportVariant(hydrated.reportVariant);
      setSimpleOptions(hydrated.simpleOptions);
      if (hydrated.suggestedTitle) {
        setTitle(hydrated.suggestedTitle);
        setTitleTouched(false);
      }
      submissionKey.current = null;
    } else {
      pendingAutoApplyRef.current = { promptId: targetPrompt.id, ...hydrated };
      setPromptId(targetPrompt.id);
    }
    setAutoStage("configure");
    if (isMobileProposal) {
      setMobileStep(3);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetWorkspace = () => {
    documentRequest.current += 1;
    setStatusItem(null);
    setStatusMessage("");
    setPreviewItem(null);
    setCanvasOpen(false);
    setOpenedDocument(null);
    setFiles([]);
    setInputValues({});
    setFieldUploads({});
    setSelectedKbCustomerKey(null);
    setAttachedVaultDocs([]);
    setKbCollecting({ coverage: null, claim_history: null });
    setMissingFilesWarningOpen(false);
    setPendingMissingEvaluation(null);
    setAutoFiles([]);
    setAutoRecommendResult(null);
    setAutoRecommendError("");
    setLastAnalyzedAutoSignature("");
    setSelectedAutoRecommendation(null);
    setAutoStage("upload");
    pendingAutoApplyRef.current = null;
    customerMatchAbortRef.current?.abort();
    if (customerAutoMatched) {
      setCustomerId(null);
    }
    setCustomerMatchResult(null);
    setCustomerAutoMatched(false);
    setCustomerTouched(false);
    lastCustomerMatchKeyRef.current = "";
    setTitle("");
    setTitleTouched(false);
    setError("");
    setReportVariant("detailed");
    const initialTab = defaultPromptTab(promptOptions);
    setPromptTab(initialTab);
    setPromptId(promptsForTab(promptOptions, initialTab)[0]?.id || "");
    setRemodelingGuideArmed(false);
    setSelectedCategoryId(null);
    setMobileStep(1);
    submissionKey.current = null;
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (loading) {
    return <Box sx={{ py: 12, display: "grid", placeItems: "center" }}><CircularProgress /></Box>;
  }

  return (
    <Box ref={helpRootRef} sx={{ p: { xs: 1.75, sm: 2.5, lg: 3.5 }, width: "100%", maxWidth: showInlineVideoColumn ? 1720 : 1440, mx: "auto", boxSizing: "border-box", overflowX: "clip" }}>
      <MobileCollapsibleInfo
        title="보고서 만들기"
        sx={{ mb: 1.5 }}
        badge={(
          <Link
            to="/my-coins"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              padding: "2px 8px",
              borderRadius: 99,
              backgroundColor: "#FFFBEB",
              border: "1px solid #FDE68A",
              color: "#854D0E",
              fontSize: 11,
              fontWeight: 800,
              textDecoration: "none",
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            {pointBalanceLoaded ? `${pointBalance.total_points.toLocaleString()}꼬막` : "잔액 확인 중..."}
            {pointBalanceLoaded && Boolean(pointBalance?.expiring_points && pointBalance?.next_expiration) && (
              <Box component="span" sx={{ color: "#D97706", fontWeight: 900 }}>·만료예정</Box>
            )}
          </Link>
        )}
      >
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, mb: 2.5 }}>
          <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", sm: "center" }} gap={1.5}>
            <Box>
              <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
                <Typography variant="h4" component="h1" sx={{ fontSize: { xs: 20, sm: 24 }, fontWeight: 900, letterSpacing: "-0.025em" }}>보고서 만들기</Typography>
                <Button size="small" startIcon={<HelpOutlineRoundedIcon />} onClick={openHelpDialog}
                  sx={{ bgcolor: "background.default", px: 1, fontSize: 12, fontWeight: 800, borderRadius: "8px" }}>도움말 보기</Button>
                {!showInlineVideoColumn && (
                  <Button
                    size="small"
                    variant="outlined"
                    data-report-help="guide-video"
                    startIcon={<PlayCircleFilledRoundedIcon />}
                    onClick={showVideoColumn}
                    sx={{
                      borderColor: "rgba(220, 38, 38, 0.45)",
                      color: "#B91C1C",
                      bgcolor: "#FFF5F5",
                      px: 1.25,
                      fontSize: 12,
                      fontWeight: 800,
                      borderRadius: "999px",
                      "&:hover": { borderColor: "#DC2626", bgcolor: "#FEE2E2" },
                    }}
                  >
                    {isWideForVideoColumn ? "영상 컬럼 다시 보기" : "영상 가이드 열기"}
                  </Button>
                )}
              </Stack>
              <Typography color="text.secondary" sx={{ mt: 0.5, fontSize: 12, fontWeight: 500, lineHeight: 1.55 }}>
                문서 유형을 선택하고 필요한 자료를 입력하면, 선택한 프롬프트로 문서를 생성합니다.
              </Typography>
            </Box>
            <Button component={Link} to="/my-coins" startIcon={<KkomakIcon />} sx={{
              flexShrink: 0, justifyContent: "flex-start", gap: 0.75, px: 1.5, py: 0.75, bgcolor: "#FFFBEB", color: "#854D0E",
              border: "2px solid #FDE68A", borderRadius: "16px", fontWeight: 900, "&:hover": { bgcolor: "#FEF3C7" },
            }}>
              {pointBalanceLoaded ? `보유 ${pointBalance.total_points.toLocaleString()}꼬막` : "보유 꼬막 확인 중..."}
              <Box component="span" sx={{ ml: "auto", px: 0.75, borderRadius: 99, border: "1px solid #FCD34D", bgcolor: "white", fontSize: 10 }}>내역</Box>
            </Button>
          </Stack>
        </Paper>

        <ExpiringPoints balance={pointBalance} />
      </MobileCollapsibleInfo>

      {isMobileProposal && (
        <Stack spacing={1.75} sx={{ pb: 3, minWidth: 0 }}>
          <Paper
            variant="outlined"
            sx={{
              p: 0.6,
              borderRadius: 3,
              bgcolor: "#F1F5F9",
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 0.6,
            }}
          >
            {[
              { key: "create", label: "보고서 만들기" },
              {
                key: "list",
                label: `보고서 리스트 (${items.length})`,
                hasActive: items.some((entry) => ACTIVE.has(entry.status)),
              },
            ].map((modeOption) => {
              const active = mobileMode === modeOption.key;
              return (
                <Button
                  key={modeOption.key}
                  type="button"
                  onClick={() => setMobileMode(modeOption.key)}
                  sx={{
                    minHeight: 40,
                    borderRadius: 2.5,
                    fontWeight: active ? 850 : 700,
                    fontSize: 13.5,
                    color: active ? "#006E43" : "#475569",
                    bgcolor: active ? "#FFFFFF" : "transparent",
                    border: "1px solid",
                    borderColor: active ? "#03C75A" : "transparent",
                    boxShadow: active ? "0 1px 4px rgba(15, 23, 42, 0.08)" : "none",
                    gap: 0.75,
                    "&:hover": { bgcolor: active ? "#FFFFFF" : "#E2E8F0" },
                  }}
                >
                  {modeOption.label}
                  {modeOption.hasActive && (
                    <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "#03C75A", flexShrink: 0 }} />
                  )}
                </Button>
              );
            })}
          </Paper>

          {previewItem && (
            <Button
              variant="outlined"
              size="small"
              startIcon={<VisibilityOutlinedIcon />}
              onClick={() => setCanvasOpen(true)}
              sx={{
                borderRadius: 2.5,
                fontWeight: 800,
                bgcolor: "#ECFDF5",
                borderColor: "#86EFAC",
                color: "#006E43",
                justifyContent: "space-between",
              }}
            >
              <Box component="span" noWrap sx={{ minWidth: 0, textAlign: "left" }}>
                캔버스 열기 · {previewItem.title}
              </Box>
              <ChevronRightRoundedIcon fontSize="small" />
            </Button>
          )}

          {mobileMode === "create" && (
            <>
              <Paper
                variant="outlined"
                sx={{
                  p: 0.6,
                  borderRadius: 3,
                  bgcolor: "#FFFFFF",
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 0.6,
                }}
              >
                {[
                  { key: "auto", label: "AI 자동 추천", icon: <AutoAwesomeRoundedIcon sx={{ fontSize: 16 }} /> },
                  { key: "manual", label: "수동 선택", icon: <TuneRoundedIcon sx={{ fontSize: 16 }} /> },
                ].map((modeOpt) => {
                  const active = creationMode === modeOpt.key;
                  return (
                    <Button
                      key={modeOpt.key}
                      type="button"
                      size="small"
                      startIcon={modeOpt.icon}
                      onClick={() => switchCreationMode(modeOpt.key)}
                      sx={{
                        minHeight: 38,
                        borderRadius: 2.25,
                        fontSize: 13,
                        fontWeight: active ? 900 : 700,
                        bgcolor: active ? (modeOpt.key === "auto" ? "#03C75A" : "#0F172A") : "transparent",
                        color: active ? "#FFFFFF" : "#475569",
                        "&:hover": {
                          bgcolor: active ? (modeOpt.key === "auto" ? "#02B14F" : "#1E293B") : "#F1F5F9",
                        },
                      }}
                    >
                      {modeOpt.label}
                    </Button>
                  );
                })}
              </Paper>

              {creationMode === "auto" && autoStage !== "configure" ? (
                <PromptAutoRecommendPanel
                  stage={autoStage}
                  files={autoFiles}
                  pdfPasswords={pdfPasswords}
                  loading={autoRecommendLoading}
                  error={autoRecommendError}
                  result={autoRecommendResult}
                  promptOptions={promptOptions}
                  disabled={working}
                  onAddFiles={addAutoFiles}
                  onRemoveFile={removeAutoFile}
                  onAnalyze={runAutoRecommend}
                  onSelectRecommendation={applyAutoRecommendation}
                  onSwitchToManual={() => switchCreationMode("manual")}
                  onQuickSelectPrompt={handleQuickSelectPrompt}
                  onOpenPreview={openPromptPreview}
                  filesDirty={autoFilesDirty}
                  selectedCustomerId={customerId}
                  onSelectCustomer={(id) => {
                    setCustomerId(id);
                    setCustomerTouched(true);
                    setCustomerAutoMatched(false);
                    submissionKey.current = null;
                  }}
                />
              ) : (
            <>
              {creationMode === "manual" && (
              <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 0.75 }}>
                {[
                  { step: 1, title: "1. 카테고리", disabled: false },
                  { step: 2, title: "2. 프롬프트", disabled: false },
                  { step: 3, title: "3. 자료 입력", disabled: !promptId },
                ].map((stepMeta) => {
                  const current = mobileStep === stepMeta.step;
                  const completed = mobileStep > stepMeta.step;
                  return (
                    <Button
                      key={stepMeta.step}
                      type="button"
                      variant={current ? "contained" : "outlined"}
                      data-disabled-reason="자료 입력 전에 프롬프트를 선택해 주세요." disabled={stepMeta.disabled}
                      onClick={() => {
                        setMobileStep(stepMeta.step);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      sx={{
                        minWidth: 0,
                        minHeight: 38,
                        px: 0.75,
                        borderRadius: 2.5,
                        fontSize: 12,
                        fontWeight: 800,
                        whiteSpace: "nowrap",
                        bgcolor: current ? "#03C75A" : completed ? "#ECFDF5" : "#FFFFFF",
                        color: current ? "#FFFFFF" : completed ? "#006E43" : "text.secondary",
                        borderColor: current ? "#03C75A" : completed ? "#86EFAC" : "divider",
                        "&:hover": {
                          bgcolor: current ? "#02B14F" : "#ECFDF5",
                        },
                      }}
                    >
                      {stepMeta.title}
                    </Button>
                  );
                })}
              </Box>
              )}

              {creationMode === "manual" && mobileStep === 1 ? (
                <Stack spacing={1.5}>
                  <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
                    <Button
                      variant={promptTab === "favorites" && selectedCategoryId === null ? "contained" : "outlined"}
                      startIcon={<StarRoundedIcon sx={{ color: "#f59e0b" }} />}
                      onClick={() => {
                        setPromptTab("favorites");
                        setSelectedCategoryId(null);
                        setMobilePromptFilter("");
                        setMobileStep(2);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      sx={{
                        minHeight: 44,
                        borderRadius: 2.5,
                        fontWeight: 800,
                        fontSize: 13,
                        bgcolor: "#FFFFFF",
                        color: "text.primary",
                        borderColor: "divider",
                        "&:hover": { bgcolor: "#FFFBEB", borderColor: "#F59E0B" },
                      }}
                    >
                      즐겨찾기 ({promptOptions.filter((o) => o.is_favorite).length})
                    </Button>
                    <Button
                      variant="outlined"
                      onClick={() => {
                        setPromptTab("recommended");
                        setSelectedCategoryId(null);
                        setMobilePromptFilter("");
                        setMobileStep(2);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      sx={{
                        minHeight: 44,
                        borderRadius: 2.5,
                        fontWeight: 800,
                        fontSize: 13,
                        bgcolor: "#FFFFFF",
                        color: brand.accentInk,
                        borderColor: "divider",
                        "&:hover": { bgcolor: "#ECFDF5", borderColor: "#03C75A" },
                      }}
                    >
                      전체 프롬프트 ({promptOptions.length})
                    </Button>
                  </Box>

                  <Paper
                    component="form"
                    variant="outlined"
                    onSubmit={(event) => {
                      event.preventDefault();
                      setPromptTab("recommended");
                      setSelectedCategoryId(null);
                      setMobileStep(2);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    sx={{ p: 1, borderRadius: 3, display: "flex", gap: 0.75, alignItems: "center" }}
                  >
                    <TextField
                      size="small"
                      fullWidth
                      placeholder="프롬프트 이름으로 바로 찾기"
                      value={mobilePromptFilter}
                      onChange={(e) => setMobilePromptFilter(e.target.value)}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <SearchRoundedIcon fontSize="small" />
                          </InputAdornment>
                        ),
                      }}
                    />
                    <Button type="submit" variant="contained" size="small" sx={{ minHeight: 38, px: 2, borderRadius: 2, flexShrink: 0 }}>
                      검색
                    </Button>
                  </Paper>

                  <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.25 }}>
                      <Stack direction="row" spacing={0.75} alignItems="center">
                        <FolderOpenRoundedIcon color="primary" fontSize="small" />
                        <Typography variant="subtitle2" fontWeight={850}>보험 카테고리 전체</Typography>
                      </Stack>
                      <Typography variant="caption" color="text.secondary" fontWeight={700}>
                        눌러서 바로 선택
                      </Typography>
                    </Stack>

                    <Box
                      sx={{
                        display: "grid",
                        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                        gridAutoFlow: "row dense",
                        gap: 1,
                      }}
                    >
                      {categoryGroups.map((group) => {
                        const groupSelected = group.children.some((child) => child.id === selectedCategoryId);
                        const compact = isCompactCategoryGroup(group);
                        const accent = CATEGORY_ACCENTS[group.name] || "#03C75A";
                        return (
                          <Paper
                            key={group.id}
                            variant="outlined"
                            sx={{
                              gridColumn: compact ? "span 1" : "1 / -1",
                              p: 1.15,
                              borderRadius: 2.5,
                              borderColor: groupSelected ? brand.accent : "divider",
                              bgcolor: groupSelected ? "rgba(236, 253, 245, 0.55)" : "#FFFFFF",
                            }}
                          >
                            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.75 }}>
                              <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: accent, flexShrink: 0 }} />
                              <Typography variant="caption" fontWeight={850} sx={{ fontSize: 12.5, color: groupSelected ? brand.accentInk : "text.primary", lineHeight: 1.25 }}>
                                {group.name}
                              </Typography>
                            </Stack>
                            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.6 }}>
                              {group.children.map((child) => {
                                const selected = selectedCategoryId === child.id;
                                return (
                                  <Box
                                    key={child.id}
                                    component="button"
                                    type="button"
                                    onClick={() => {
                                      setPromptTab("recommended");
                                      setSelectedCategoryId(child.id);
                                      setMobilePromptFilter("");
                                      setMobileStep(2);
                                      window.scrollTo({ top: 0, behavior: "smooth" });
                                    }}
                                    sx={{
                                      appearance: "none",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      justifyContent: "center",
                                      px: 1.15,
                                      py: 0.5,
                                      minHeight: 34,
                                      borderRadius: "8px",
                                      border: "1px solid",
                                      borderColor: selected ? brand.accentInk : "#DCE2E8",
                                      bgcolor: selected ? brand.accentInk : "#F8FAFC",
                                      color: selected ? "#FFFFFF" : "text.primary",
                                      fontFamily: "inherit",
                                      fontSize: 12.5,
                                      fontWeight: selected ? 800 : 650,
                                      lineHeight: 1.25,
                                      wordBreak: "keep-all",
                                      textAlign: "left",
                                      cursor: "pointer",
                                      "&:hover": {
                                        bgcolor: selected ? brand.deep : brand.tint,
                                        borderColor: brand.accent,
                                        color: selected ? "#FFFFFF" : brand.accentInk,
                                      },
                                    }}
                                  >
                                    {child.name}
                                  </Box>
                                );
                              })}
                            </Box>
                          </Paper>
                        );
                      })}
                      {!categoryGroups.length && (
                        <Alert severity="info" sx={{ gridColumn: "1 / -1" }}>등록된 프롬프트 카테고리가 없습니다.</Alert>
                      )}
                    </Box>
                  </Paper>
                </Stack>
              ) : creationMode === "manual" && mobileStep === 2 ? (
                <Stack spacing={1.5}>
                  <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 3, bgcolor: "#F8FAFC" }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 750, display: "block" }}>
                          선택된 카테고리
                        </Typography>
                        <Typography variant="body2" fontWeight={850} noWrap>
                          {selectedCategory
                            ? `${selectedCategory.parentName} · ${selectedCategory.name}`
                            : promptTab === "favorites"
                              ? "즐겨찾기 프롬프트"
                              : "전체 프롬프트"}
                        </Typography>
                      </Box>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => {
                          setMobileStep(1);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        sx={{ flexShrink: 0, bgcolor: "#FFFFFF", borderRadius: 2 }}
                      >
                        카테고리 변경
                      </Button>
                    </Stack>
                  </Paper>

                  <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
                    <Stack spacing={1.25}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                        <Tabs
                          value={promptTab}
                          onChange={changePromptTab}
                          aria-label="프롬프트 목록"
                          variant="scrollable"
                          scrollButtons={false}
                          sx={{
                            minWidth: 0,
                            flex: 1,
                            minHeight: 36,
                            "& .MuiTabs-indicator": { display: "none" },
                            "& .MuiTabs-list": { gap: 0.75 },
                            "& .MuiTab-root": { minHeight: 34, px: 1.5, fontSize: 12.5, fontWeight: 850, borderRadius: 99, bgcolor: "background.default" },
                            "& .MuiTab-root.Mui-selected": { color: "#00452B", bgcolor: "#D1FAE5" },
                          }}
                        >
                          <Tab value="favorites" label="즐겨찾기" icon={<StarRoundedIcon fontSize="small" sx={{ color: "#f59e0b" }} />} iconPosition="start" />
                          <Tab value="recommended" label="추천 프롬프트" />
                        </Tabs>
                        <Chip label={`${mobileFilteredPrompts.length}개`} size="small" color="primary" variant="outlined" sx={{ flexShrink: 0 }} />
                      </Stack>

                      <TextField
                        size="small"
                        fullWidth
                        placeholder="프롬프트 이름 또는 설명 검색"
                        value={mobilePromptFilter}
                        onChange={(e) => setMobilePromptFilter(e.target.value)}
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              <SearchRoundedIcon fontSize="small" />
                            </InputAdornment>
                          ),
                          endAdornment: mobilePromptFilter ? (
                            <InputAdornment position="end">
                              <IconButton size="small" aria-label="검색어 지우기" onClick={() => setMobilePromptFilter("")}>
                                <CloseRoundedIcon fontSize="small" />
                              </IconButton>
                            </InputAdornment>
                          ) : null,
                        }}
                      />

                      <Stack spacing={1.1}>
                        {mobileFilteredPrompts.map((option, index) => {
                          const selected = promptId === option.id;
                          return (
                            <Paper
                              key={option.id} data-guide-field="prompt" tabIndex={-1}
                              variant="outlined"
                              onClick={() => {
                                if (promptId !== option.id || selectedReport) {
                                  clearReportSelection();
                                }
                                setPromptId(option.id);
                                setRemodelingGuideArmed(/리모델링/.test(option.title || ""));
                                submissionKey.current = null;
                              }}
                              sx={{
                                p: 1.4,
                                borderRadius: 3,
                                borderWidth: selected ? 2 : 1,
                                borderColor: selected ? "#03C75A" : "divider",
                                bgcolor: selected ? "#F0FDF4" : "background.paper",
                                cursor: "pointer",
                              }}
                            >
                              <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={0.75}>
                                <Stack direction="row" alignItems="flex-start" gap={0.65} sx={{ minWidth: 0, flex: 1 }}>
                                  <Chip
                                    label={`${index + 1}순위`}
                                    size="small"
                                    sx={{ ...(index < 3 && { bgcolor: "#F04452", color: "white" }), height: 22, fontSize: 10.5, fontWeight: 850, borderRadius: "6px", flexShrink: 0, mt: 0.1 }}
                                  />
                                  <IconButton
                                    size="small"
                                    aria-label={`${option.title} ${option.is_favorite ? "즐겨찾기 해제" : "즐겨찾기 등록"}`}
                                    data-disabled-reason={favoriteSavingId !== null ? '즐겨찾기를 저장 중입니다.' : '현재 목록에 없는 프롬프트는 즐겨찾기에 추가할 수 없습니다.'} disabled={favoriteSavingId !== null || !promptOptions.some((item) => item.id === option.id)}
                                    onClick={(event) => { event.stopPropagation(); toggleFavorite(option); }}
                                    sx={{ p: 0.25, color: option.is_favorite ? "#f59e0b" : "text.disabled", flexShrink: 0 }}
                                  >
                                    {favoriteSavingId === option.id ? <CircularProgress size={16} /> : option.is_favorite ? <StarRoundedIcon fontSize="small" /> : <StarBorderRoundedIcon fontSize="small" />}
                                  </IconButton>
                                  <Typography variant="body2" fontWeight={850} sx={{ minWidth: 0, flex: 1, overflowWrap: "anywhere", pt: 0.1 }}>
                                    {option.title} <Typography component="span" variant="caption" color="text.secondary">v{option.current_version_no}</Typography>
                                  </Typography>
                                </Stack>
                                <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }} onClick={(event) => event.stopPropagation()}>
                                  <PreviewIconButton
                                    variant="detailed"
                                    title={option.preview_image_available ? "결과 미리보기" : "미리보기 없음"}
                                    ariaLabel={`${option.title} 결과 미리보기`}
                                    disabled={!option.preview_image_available}
                                    onClick={(event) => { event.stopPropagation(); openPromptPreview(option, "detailed"); }}
                                  />
                                  {option.simple_template_available && (
                                    <PreviewIconButton
                                      variant="simple"
                                      title={(option.simple_preview_image_available || option.simple_preview_html_available) ? "간소화 미리보기" : "간소화 미리보기 없음"}
                                      ariaLabel={`${option.title} 간소화 미리보기`}
                                      disabled={!option.simple_preview_image_available && !option.simple_preview_html_available}
                                      onClick={(event) => { event.stopPropagation(); openPromptPreview(option, "simple"); }}
                                    />
                                  )}
                                </Stack>
                              </Stack>
                              {option.description && (
                                <PromptCardDescription key={`${option.id}:${option.description}`} description={option.description} />
                              )}
                              <Stack direction="row" alignItems="center" gap={0.6} flexWrap="wrap" sx={{ mt: 0.75 }}>
                                <Chip
                                  icon={<KkomakIcon size={16} />}
                                  label={isPensionBriefingPrompt(option) ? `퀵 무료 · 정밀 ${option.point_cost.toLocaleString()}꼬막` : `${option.point_cost.toLocaleString()}꼬막`}
                                  size="small"
                                  color={isPensionBriefingPrompt(option) ? "success" : "warning"}
                                  variant="outlined"
                                />
                                {option.simple_template_available && (
                                  <Chip label="간소화 BETA" size="small" color="success" variant="outlined" />
                                )}
                                <PromptCardCategories key={option.id} categories={option.categories} />
                              </Stack>
                              {selected && (
                                <Button
                                  fullWidth
                                  variant="contained"
                                  size="small"
                                  endIcon={<ArrowForwardRoundedIcon />}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    setMobileStep(3);
                                    window.scrollTo({ top: 0, behavior: "smooth" });
                                  }}
                                  sx={{ mt: 1.25, borderRadius: 2, fontWeight: 850, minHeight: 38 }}
                                >
                                  이 프롬프트로 자료 입력하기
                                </Button>
                              )}
                            </Paper>
                          );
                        })}
                        {!mobileFilteredPrompts.length && (
                          <Alert severity="info">
                            {promptTab === "favorites" && !tabPromptOptions.length
                              ? "즐겨찾기한 프롬프트가 없습니다. 추천 프롬프트에서 별표를 눌러 등록해 주세요."
                              : "조건에 맞는 프롬프트가 없습니다."}
                          </Alert>
                        )}
                      </Stack>
                    </Stack>
                  </Paper>

                  <Paper
                    variant="outlined"
                    sx={{
                      p: 1.5,
                      borderRadius: 3,
                      bgcolor: "#FFFFFF",
                    }}
                  >
                    <Stack direction="row" alignItems="center" gap={1}>
                      <Button
                        variant="outlined"
                        startIcon={<ArrowBackRoundedIcon />}
                        onClick={() => {
                          setMobileStep(1);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        sx={{ flexShrink: 0, borderRadius: 2.5, minHeight: 42, px: 1.75 }}
                      >
                        카테고리
                      </Button>
                      <Button
                        fullWidth
                        variant="contained"
                        data-disabled-reason="프롬프트를 선택해 주세요." data-focus-field="prompt"
                        disabled={!promptId}
                        endIcon={<ArrowForwardRoundedIcon />}
                        onClick={() => {
                          setMobileStep(3);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        sx={{ borderRadius: 2.5, fontWeight: 850, minHeight: 42 }}
                      >
                        다음: 자료 입력
                      </Button>
                    </Stack>
                  </Paper>
                </Stack>
              ) : (
                <Stack spacing={1.5}>
                  {selectedPrompt && (
                    <Paper variant="outlined" sx={{ p: 1.4, borderRadius: 3, bgcolor: "#ECFDF5", borderColor: "#86EFAC" }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="caption" sx={{ color: "#006E43", fontWeight: 800, display: "block" }}>
                            {creationMode === "auto" && selectedAutoRecommendation
                              ? `AI 추천 선택됨 (일치도 ${selectedAutoRecommendation.match_percent}%) · ${effectivePointCost.toLocaleString()}꼬막`
                              : isPensionQuickFree
                                ? "1분 무료 퀵 진단 모드 · 0꼬막 (AI 미사용)"
                                : `선택된 프롬프트 · ${selectedPointCost.toLocaleString()}꼬막`}
                          </Typography>
                          <Typography variant="subtitle2" fontWeight={850} noWrap>
                            {selectedPrompt.title} v{selectedPrompt.current_version_no}
                          </Typography>
                        </Box>
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => {
                            if (creationMode === "auto") {
                              setAutoStage(autoRecommendResult ? "results" : "upload");
                            } else {
                              setMobileStep(2);
                            }
                          }}
                          sx={{ flexShrink: 0, bgcolor: "#fff", borderRadius: 2 }}
                        >
                          {creationMode === "auto" && selectedAutoRecommendation ? "추천 목록" : "변경"}
                        </Button>
                      </Stack>
                    </Paper>
                  )}

                  <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 3 }}>
                    {user?.role === "ADMIN" && Boolean(activePromptVersions.length) && selectedPrompt && (
                      <TextField
                        select
                        fullWidth
                        size="small"
                        label="생성 버전"
                        disabled={working}
                        value={selectedPrompt.current_version_id}
                        sx={{ mb: 2 }}
                        onChange={(event) => {
                          setVersionChoice({ promptId, versionId: Number(event.target.value) });
                          setFiles([]);
                          clearReportSelection();
                        }}
                      >
                        {activePromptVersions.map((version) => (
                          <MenuItem key={version.id} value={version.id}>
                            v{version.version_no} · {version.template_based ? "템플릿" : "HTML 전체"}
                            {version.simple_template_available ? " · 간소화" : ""}
                            {version.id === promptOption.published_version_id ? " · 제공 중" : ""}
                          </MenuItem>
                        ))}
                      </TextField>
                    )}

                    {selectedPrompt?.simple_template_available && (
                      <Paper variant="outlined" sx={{ p: 1.25, mb: 2, borderRadius: 2.5, bgcolor: "#F8FAFC" }}>
                        <FormControl component="fieldset" disabled={working} sx={{ width: "100%" }}>
                          <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ mb: 1 }}>
                            <Typography component="legend" variant="subtitle2" fontWeight={800}>보고서 버전 선택</Typography>
                            <PreviewIconButton
                              variant="simple"
                              title={(selectedPrompt.simple_preview_image_available || selectedPrompt.simple_preview_html_available)
                                ? "간소화 버전 미리보기"
                                : "간소화 버전 미리보기 없음"}
                              ariaLabel={`${selectedPrompt.title} 간소화 버전 미리보기`}
                              disabled={!selectedPrompt.simple_preview_image_available && !selectedPrompt.simple_preview_html_available}
                              onClick={() => openPromptPreview(selectedPrompt, "simple", selectedPrompt.current_version_id)}
                            />
                          </Stack>
                          <RadioGroup
                            value={reportVariant}
                            onChange={(event) => {
                              setReportVariant(event.target.value);
                              submissionKey.current = null;
                            }}
                            sx={{ display: "grid", gridTemplateColumns: "1fr", gap: 1 }}
                          >
                            <Paper variant="outlined" sx={{ px: 1.25, py: 0.75, borderRadius: 2, borderWidth: reportVariant === "detailed" ? 2 : 1, borderColor: reportVariant === "detailed" ? "primary.main" : "divider", bgcolor: reportVariant === "detailed" ? "#ECFDF5" : "background.paper" }}>
                              <FormControlLabel
                                value="detailed"
                                control={<Radio size="small" />}
                                sx={{ m: 0, width: "100%" }}
                                label={<Typography variant="body2" fontWeight={800}>상세 버전 (기본)</Typography>}
                              />
                            </Paper>
                            <Paper variant="outlined" sx={{ px: 1.25, py: 0.75, borderRadius: 2, borderWidth: reportVariant === "simple" ? 2 : 1, borderColor: reportVariant === "simple" ? "success.main" : "divider", bgcolor: reportVariant === "simple" ? "#ECFDF5" : "background.paper" }}>
                              <FormControlLabel
                                value="simple"
                                control={<Radio size="small" color="success" />}
                                sx={{ m: 0, width: "100%" }}
                                label={<Typography variant="body2" fontWeight={800}>간소화 버전 (BETA)</Typography>}
                              />
                            </Paper>
                          </RadioGroup>
                          {reportVariant === "simple" && selectedPrompt?.simple_options_configurable && (
                            <Box sx={{ mt: 1.25, p: 1.25, borderRadius: 1.5, bgcolor: "#fff", border: "1px dashed rgba(21,128,61,0.35)" }}>
                              <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} sx={{ mb: 0.5 }}>
                                <Typography variant="caption" fontWeight={800} sx={{ color: "#15803d" }}>포함할 항목 선택</Typography>
                                {activeSimpleOptionSpecs.some((item) => (simpleOptions[item.key] ?? (typeof item.default === "boolean" ? item.default : true)) === false) && (
                                  <Button
                                    size="small"
                                    aria-busy={working} disabled={working}
                                    onClick={() => {
                                      setSimpleOptions(buildAllCheckedSimpleOptions(activeSimpleOptionSpecs));
                                      submissionKey.current = null;
                                    }}
                                    sx={{ minWidth: "auto", px: 0.75, py: 0, fontSize: "0.72rem", fontWeight: 700 }}
                                  >
                                    전체 선택
                                  </Button>
                                )}
                              </Stack>
                              <Stack>
                                {activeSimpleOptionSpecs.map((item) => (
                                  <FormControlLabel
                                    key={item.key}
                                    sx={{ m: 0 }}
                                    control={(
                                      <Checkbox
                                        size="small"
                                        color="success"
                                        disabled={working}
                                        checked={simpleOptions[item.key] ?? (typeof item.default === "boolean" ? item.default : true)}
                                        onChange={(event) => {
                                          const checked = event.target.checked;
                                          setSimpleOptions((current) => ({ ...current, [item.key]: checked }));
                                          submissionKey.current = null;
                                        }}
                                      />
                                    )}
                                    label={<Typography variant="caption" fontWeight={600}>{item.label}</Typography>}
                                  />
                                ))}
                              </Stack>
                            </Box>
                          )}
                        </FormControl>
                      </Paper>
                    )}

                    {customInputs && isPensionBriefingPrompt(selectedPrompt) && (
                      <>
                        {pensionIntakeBanner && (
                          <Alert
                            severity="info"
                            onClose={() => setPensionIntakeBanner(null)}
                            sx={{ mb: 1.5, borderRadius: "12px" }}
                          >
                            <strong>{pensionIntakeBanner.customerName}</strong> 고객이 포털로 제출한 은퇴·연금 설문
                            {pensionIntakeBanner.fileCount > 0 ? ` 및 첨부파일 ${pensionIntakeBanner.fileCount}건` : ""}을 자동으로 불러왔어요. 내용만 확인하고 바로 생성하세요.
                          </Alert>
                        )}
                        <PensionQuickHelper
                          mode={pensionMode}
                          onModeChange={(next) => {
                            setPensionMode(next);
                            setError("");
                            submissionKey.current = null;
                          }}
                          precisionPointCost={selectedPointCost}
                          values={inputValues}
                          disabled={working}
                          onPatchValues={(patch) => {
                            setInputValues((current) => ({ ...current, ...patch }));
                            clearReportSelection();
                            submissionKey.current = null;
                          }}
                        />
                      </>
                    )}
                    {!isPensionQuickFree && kbPolicy && (
                      <ProposalKbDocsPicker
                        policy={kbPolicy}
                        kbData={kbRecentData}
                        loading={kbRecentLoading}
                        error={kbRecentError}
                        selectedCustomerKey={selectedKbCustomerKey}
                        attachedVaultDocs={attachedVaultDocs}
                        disabled={working}
                        onSelectCustomer={handleSelectKbCustomer}
                        onClearCustomer={handleClearKbCustomer}
                        onRemoveVaultDoc={handleRemoveVaultDoc}
                        onReattachVaultDoc={handleReattachVaultDoc}
                        onRefresh={() => refreshKbRecentCustomers()}
                        onStartAutoCollect={handleStartKbAutoCollect}
                        collectingState={kbCollecting}
                        onOpenOtpDialog={(jobId) => requestOpenInsurerOtpDialog(jobId)}
                        uploadFieldHidden={Boolean(
                          kbFieldOverridesState.hideLegacyDropzone
                          || (kbPolicy.targetFieldKey && kbFieldOverridesState.fieldOverrides[kbPolicy.targetFieldKey]?.hidden),
                        )}
                      />
                    )}
                    {!isPensionQuickFree && liveFilesEvaluation?.statusItems?.length > 0 && (
                      <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
                        {liveFilesEvaluation.statusItems.map((item) => (
                          <Chip
                            key={item.key}
                            size="small"
                            icon={item.present ? <CheckCircleRoundedIcon /> : <RadioButtonUncheckedRoundedIcon />}
                            label={`${item.label}${item.present ? "" : item.required ? " (필수)" : " (권장)"}`}
                            color={item.present ? "success" : item.required ? "error" : "default"}
                            variant={item.present ? "filled" : "outlined"}
                            sx={{ height: 24, fontSize: 11, fontWeight: 750 }}
                          />
                        ))}
                      </Stack>
                    )}
                    {isPensionQuickFree ? null : customInputs ? (
                      <PromptInputForm
                        maxInputFiles={maxInputFiles}
                        fields={visibleInputSchema}
                        values={inputValues}
                        uploads={fieldUploads}
                        fieldOverrides={kbFieldOverridesState.fieldOverrides}
                        pdfPasswords={pdfPasswords}
                        documents={fieldDocuments}
                        documentOptions={generatedDocumentOptions}
                        documentOptionsLoading={generatedDocumentsLoading}
                        disabled={working}
                        onValue={(key, value) => {
                          setInputValues((current) => ({ ...current, [key]: value }));
                          clearReportSelection();
                          submissionKey.current = null;
                        }}
                        onFiles={(key, selected) => {
                          const field = inputSchema.find((item) => item.key === key);
                          const documentCount = Object.values(fieldDocuments).reduce((sum, documents) => sum + documents.length, 0);
                          const vaultForKey = attachedVaultDocs.filter((doc) => doc.fieldKey === key).length;
                          const total = Object.entries(fieldUploads).reduce(
                            (sum, [id, list]) => sum + (id === key ? 0 : list.length),
                            selected.length + documentCount + attachedVaultDocs.length,
                          );
                          if (selected.length + vaultForKey > field.max_files || total > maxInputFiles) {
                            setError(`항목별 첨부 개수와 전체 입력 자료 최대 ${maxInputFiles}개 제한을 확인해 주세요.`);
                            return;
                          }
                          if (selected.some((file) => !acceptsFile(field, file) || file.size > MAX_FILE_BYTES)) {
                            setError(`${fileTypeLabel(field)} 파일만 가능하며 파일당 크기는 100MB 이하여야 합니다.`);
                            return;
                          }
                          setError("");
                          setFieldUploads((current) => ({ ...current, [key]: selected }));
                          if (
                            isRemodelingPrompt
                            && !generatedDocumentsLoading
                            && generatedDocumentOptions.length === 0
                            && !remodelingNoProposalGuideDismissed
                            && selected.some((file) => /\.pdf$/i.test(file.name) || file.type === "application/pdf")
                          ) {
                            setRemodelingNoProposalGuideOpen(true);
                          }
                          clearReportSelection();
                          const firstFile = selected[0];
                          if (firstFile && !titleTouched) {
                            setTitle(firstFile.name.replace(/\.[^.]+$/, ""));
                          }
                          submissionKey.current = null;
                        }}
                        onDocuments={(key, selected) => {
                          const field = inputSchema.find((item) => item.key === key);
                          const otherFileCount = Object.values(fieldUploads).reduce((sum, list) => sum + list.length, 0) + attachedVaultDocs.length;
                          const otherDocumentCount = Object.entries(fieldDocuments).reduce(
                            (sum, [id, documents]) => sum + (id === key ? 0 : documents.length),
                            0,
                          );
                          if (selected.length > field.max_files || otherFileCount + otherDocumentCount + selected.length > maxInputFiles) {
                            setError(`항목별 선택 개수와 전체 입력 자료 최대 ${maxInputFiles}개 제한을 확인해 주세요.`);
                            return;
                          }
                          setError("");
                          setFieldDocuments((current) => ({ ...current, [key]: selected }));
                          clearReportSelection();
                          submissionKey.current = null;
                        }}
                      />
                    ) : kbFieldOverridesState.hideLegacyDropzone ? null : (
                      <>
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.25 }}>
                          <CloudUploadRoundedIcon color="primary" fontSize="small" />
                          <Typography variant="subtitle2" fontWeight={800}>PDF·이미지·HTML·엑셀 첨부</Typography>
                        </Stack>
                        <Paper
                          component="label"
                          variant="outlined"
                          sx={{
                            p: 1.75,
                            borderRadius: 3,
                            borderStyle: "dashed",
                            borderWidth: 2,
                            borderColor: files.length ? "success.main" : "divider",
                            bgcolor: files.length ? "rgba(22, 163, 74, 0.06)" : "background.default",
                            cursor: working ? "not-allowed" : "pointer",
                            opacity: working ? 0.6 : 1,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 1,
                          }}
                        >
                          <CloudUploadRoundedIcon color="primary" />
                          <Box>
                            <Typography variant="body2" fontWeight={750}>PDF·이미지·HTML·엑셀 선택</Typography>
                            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                              최대 {maxInputFiles}개 · 파일당 100MB
                            </Typography>
                          </Box>
                          <input ref={fileInputRef} hidden type="file" accept={fileAccept({})} multiple disabled={working} onChange={chooseFiles} />
                        </Paper>
                        <Stack spacing={0.75} sx={{ mt: 1.25 }}>
                          {files.map((file, index) => (
                            <Stack key={`${file.name}-${file.lastModified}-${index}`} spacing={0.75}>
                              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ px: 1.25, py: 0.75, borderRadius: 1.5, bgcolor: "action.hover" }}>
                                <Typography variant="caption" noWrap sx={{ minWidth: 0, mr: 1, flex: 1 }}>
                                  <b>{fileTypeLabel({ file_types: [/[.](jpe?g|png|webp)$/i.test(file.name) ? "image" : /[.]html?$/i.test(file.name) ? "html" : "pdf"] })}</b> {file.name} · {formatBytes(file.size)}
                                </Typography>
                                <Button size="small" color="error" aria-busy={working} disabled={working} onClick={() => { setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index)); submissionKey.current = null; }}>제거</Button>
                              </Stack>
                              <PdfPasswordInput file={file} state={pdfPasswords.stateFor(file)} onChange={pdfPasswords.setPassword} disabled={working} />
                            </Stack>
                          ))}
                        </Stack>
                      </>
                    )}

                    <TextField
                      fullWidth
                      size="small"
                      label="문서 제목"
                      value={title}
                      disabled={working}
                      inputProps={{ maxLength: 300 }}
                      onChange={(event) => {
                        setTitle(event.target.value);
                        setTitleTouched(true);
                        submissionKey.current = null;
                      }}
                      sx={{ mt: 2 }}
                    />
                    <Box sx={{ mt: 2 }}>
                      <ProposalCustomerField
                        value={customerId}
                        disabled={working}
                        onCustomersLoaded={registerLoadedCustomers}
                        recommendedMatches={customerMatchResult?.customer_matches || []}
                        detectedCustomerNames={customerMatchResult?.detected_customer_names || []}
                        matchLoading={customerMatchLoading}
                        autoMatched={customerAutoMatched}
                        onChange={(id) => {
                          setCustomerId(id);
                          setCustomerTouched(true);
                          setCustomerAutoMatched(false);
                          submissionKey.current = null;
                        }}
                      />
                    </Box>
                  </Paper>

                  <Paper
                    variant="outlined"
                    sx={{
                      p: 1.5,
                      borderRadius: 3,
                      bgcolor: "#FFFFFF",
                    }}
                  >
                    <Stack direction="row" spacing={1}>
                      <Button
                        variant="outlined"
                        startIcon={<ArrowBackRoundedIcon />}
                        aria-busy={working} disabled={working}
                        onClick={() => {
                          if (creationMode === "auto") {
                            setAutoStage(autoRecommendResult ? "results" : "upload");
                          } else {
                            setMobileStep(2);
                          }
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        sx={{ flexShrink: 0, borderRadius: 2.5, minHeight: 44 }}
                      >
                        이전
                      </Button>
                      <Button
                        fullWidth
                        variant="contained"
                        onClick={() => submit()}
                        aria-busy={Boolean(working)} data-focus-field={!promptId ? "prompt" : undefined}
            data-disabled-reason={!pointBalanceLoaded ? "보유 꼬막을 확인하고 있습니다." : !filteredPromptOptions.length ? "선택 가능한 프롬프트가 없습니다." : !promptId ? "프롬프트를 선택해 주세요." : "보유 꼬막이 부족합니다."}
                        disabled={working || (!isPensionQuickFree && !pointBalanceLoaded) || !promptId || !filteredPromptOptions.length || (!isPensionQuickFree && pointBalance.total_points < effectivePointCost)}
                        startIcon={working ? <CircularProgress size={16} color="inherit" /> : <AutoAwesomeRoundedIcon />}
                        sx={{ ...reportHero, borderRadius: 2.5, fontWeight: 900, minHeight: 44, fontSize: 14.5 }}
                      >
                        {working
                          ? "생성 중..."
                          : isPensionQuickFree
                            ? "⚡ 무료 퀵 진단 만들기 · 0꼬막"
                            : !pointBalanceLoaded
                              ? "꼬막 잔액 확인 중..."
                              : pointBalance.total_points < effectivePointCost
                                ? `꼬막 부족 (${effectivePointCost.toLocaleString()}꼬막 필요)`
                                : `보고서 생성 · ${effectivePointCost.toLocaleString()}꼬막`}
                      </Button>
                    </Stack>
                  </Paper>
                </Stack>
              )}
            </>
              )}
            </>
          )}

          {mobileMode === "list" && (
            <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 3 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} sx={{ mb: 1.5, pb: 1, borderBottom: 1, borderColor: "divider" }}>
                <Stack direction="row" alignItems="center" spacing={1}>
                  <Typography variant="h6" fontWeight={850}>보고서 리스트</Typography>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<AddRoundedIcon />}
                    onClick={() => {
                      resetWorkspace();
                      setMobileMode("create");
                    }}
                  >
                    신규
                  </Button>
                </Stack>
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <Button size="small" variant={includeFailed ? "contained" : "outlined"} onClick={toggleFailedItems}>
                    {includeFailed ? "실패 포함 중" : "실패 포함"}
                  </Button>
                  <IconButton size="small" aria-label="보고서 목록 새로고침" onClick={() => loadList(page)}>
                    <RefreshRoundedIcon fontSize="small" />
                  </IconButton>
                </Stack>
              </Stack>

              <Stack component="form" direction="row" spacing={0.75} sx={{ mb: 1.75 }} onSubmit={(event) => { event.preventDefault(); searchReports(draftListQuery); }}>
                <TextField
                  size="small"
                  fullWidth
                  label="보고서 검색"
                  placeholder="제목·고객·프롬프트 검색"
                  value={draftListQuery}
                  inputProps={{ maxLength: 100 }}
                  onChange={(event) => setDraftListQuery(event.target.value)}
                />
                <Button type="submit" variant="outlined" sx={{ flexShrink: 0 }}>검색</Button>
                {listQuery && <Button size="small" onClick={() => { setDraftListQuery(""); searchReports(""); }}>초기화</Button>}
              </Stack>

              {!items.length && (
                <Typography color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
                  {listLoading ? "보고서 목록을 불러오는 중..." : listQuery ? "검색 결과가 없습니다." : "생성한 보고서가 없습니다."}
                </Typography>
              )}

              <Stack spacing={1.25}>
                {items.map((item) => (
                  <Paper
                    key={item.id}
                    variant="outlined"
                    sx={{
                      p: 1.5,
                      borderRadius: 2.5,
                      bgcolor: (selectedReport?.id ?? previewItem?.id) === item.id ? "primary.light" : "#FFFFFF",
                      borderColor: (selectedReport?.id ?? previewItem?.id) === item.id ? "var(--bojogae-accent-ink)" : "divider",
                    }}
                  >
                    <Stack spacing={0.75}>
                      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                        <Typography
                          component="button"
                          type="button"
                          variant="subtitle2"
                          onClick={() => toggleReportDetail(item)}
                          sx={{ p: 0, border: 0, background: "none", font: "inherit", fontWeight: 850, textAlign: "left", overflowWrap: "anywhere", flex: 1, cursor: "pointer" }}
                        >
                          {item.title}
                        </Typography>
                        <Chip size="small" color={statusColor(item.status)} label={STATUS_LABELS[item.status] || item.status} sx={{ flexShrink: 0 }} />
                      </Stack>
                      {item.customer_id && (
                        <Chip
                          size="small"
                          component={Link}
                          to={`/crm/customers/${item.customer_id}?tab=files`}
                          clickable
                          icon={<PersonOutlineRoundedIcon sx={{ fontSize: "14px !important", color: "#006E43 !important" }} />}
                          label={customerNames[item.customer_id] || `고객 #${item.customer_id}`}
                          sx={{ alignSelf: "flex-start", bgcolor: "#ECFDF5", color: "#006E43", fontWeight: 750 }}
                        />
                      )}
                      {item.summary && (
                        <Typography variant="body2" sx={{ fontWeight: 650, color: "#1E293B", fontSize: 12.5 }}>
                          {item.summary}
                        </Typography>
                      )}
                      <Typography variant="caption" color="text.secondary">
                        {item.prompt_title} · {formatDate(item.created_at)}{item.point_status === "REFUNDED" ? " · 꼬막 반환" : ""}
                      </Typography>
                      {item.error_message && <Typography color="error" variant="caption">{item.error_message}</Typography>}

                      <Stack spacing={0.85} sx={{ pt: 1, borderTop: "1px solid #F1F5F9" }}>
                        {((isCompletedStatus(item.status) && (Boolean(item.contract_id) || Number(item.contract_count || 0) > 0 || Boolean(item.is_contract_application_enabled))) || !isCustomerLinkLocked(item) || (item.status === "FAILED" && item.retryable)) && (
                          <Stack
                            direction="row"
                            spacing={0.75}
                            flexWrap="wrap"
                            useFlexGap
                            justifyContent="flex-end"
                            alignItems="center"
                            sx={{
                              "& .MuiButton-root": {
                                minWidth: "auto",
                                minHeight: 34,
                                px: 1.2,
                                py: 0.35,
                                fontSize: 12.5,
                                fontWeight: 700,
                                borderRadius: "10px",
                                whiteSpace: "nowrap",
                                lineHeight: 1.2,
                              },
                              "& .MuiButton-startIcon": {
                                mr: 0.5,
                                "& > *:nth-of-type(1)": { fontSize: 15 },
                              },
                            }}
                          >
                            {isCompletedStatus(item.status) && (Boolean(item.contract_id) || Number(item.contract_count || 0) > 0) ? (
                              <Button size="small" component={item.contract_id ? Link : undefined} to={item.contract_id ? `/crm/contracts/${item.contract_id}` : undefined} data-disabled-reason="연결된 계약이 없습니다." disabled={!item.contract_id} startIcon={<TaskAltRoundedIcon />} sx={applicationCompletedButtonStyle}>
                                청약 완료
                              </Button>
                            ) : isCompletedStatus(item.status) && Boolean(item.is_contract_application_enabled) && (
                              <Button size="small" startIcon={<AutoAwesomeRoundedIcon />} sx={applicationButtonStyle} data-disabled-reason={!item.customer_id ? '연결된 고객이 없습니다.' : '고객 정보를 불러오고 있습니다.'} disabled={!item.customer_id || !!application?.loading} onClick={() => prepareApplication(item)}>
                                청약
                              </Button>
                            )}
                            {!isCustomerLinkLocked(item) && (
                              <Button
                                size="small"
                                variant="outlined"
                                color={item.customer_id ? "inherit" : "primary"}
                                startIcon={<PersonAddAlt1RoundedIcon />}
                                onClick={() => setCustomerLinkTarget(item)}
                                sx={item.customer_id ? { borderColor: "#E2E8F0", color: "#334155", bgcolor: "#F8FAFC" } : undefined}
                              >
                                {item.customer_id ? "고객 변경" : "고객 연결"}
                              </Button>
                            )}
                            {item.status === "FAILED" && item.retryable && (
                              <Button size="small" variant="outlined" startIcon={<ReplayRoundedIcon />} onClick={() => runAction("retry", item)}>
                                재시도
                              </Button>
                            )}
                          </Stack>
                        )}
                        <Stack
                          direction="row"
                          spacing={0.75}
                          alignItems="center"
                          sx={{
                            "& .MuiButton-root": {
                              minHeight: 38,
                              fontWeight: 750,
                              borderRadius: 2,
                              whiteSpace: "nowrap",
                            },
                          }}
                        >
                          <Button
                            size="small"
                            variant={isCompletedStatus(item.status) ? "contained" : "outlined"}
                            startIcon={<VisibilityOutlinedIcon />}
                            onClick={() => openPreview(item)}
                            sx={{ flex: 1 }}
                          >
                            열기
                          </Button>
                          {ACTIVE.has(item.status) ? (
                            <Button
                              size="small"
                              variant="outlined"
                              color="warning"
                              startIcon={<CancelOutlinedIcon />}
                              onClick={() => runAction("cancel", item)}
                              sx={{ flexShrink: 0, px: 1.5 }}
                            >
                              취소
                            </Button>
                          ) : (
                            <IconButton
                              size="small"
                              aria-label="삭제"
                              color="error"
                              onClick={() => runAction("delete", item)}
                              sx={{
                                flexShrink: 0,
                                width: 38,
                                height: 38,
                                borderRadius: 2,
                                border: "1px solid rgba(239, 68, 68, 0.35)",
                                bgcolor: "#FEF2F2",
                                "&:hover": { borderColor: "error.main", bgcolor: "#FEE2E2" },
                              }}
                            >
                              <DeleteOutlineRoundedIcon fontSize="small" />
                            </IconButton>
                          )}
                        </Stack>
                      </Stack>

                      {selectedReport?.id === item.id && (
                        <Paper variant="outlined" sx={{ p: 1.5, mt: 0.75, borderRadius: 2, bgcolor: "#F8FAFC" }}>
                          <Stack spacing={1.25}>
                            <Stack direction="row" justifyContent="space-between" alignItems="center">
                              <Typography variant="subtitle2" fontWeight={800}>상세 정보</Typography>
                              <IconButton size="small" onClick={() => { setStatusItem(null); setOpenedDocument(null); }}>
                                <CloseRoundedIcon fontSize="small" />
                              </IconButton>
                            </Stack>
                            {selectedReport.files?.map((file) => (
                              <Stack key={file.id} direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                                <Typography variant="caption" sx={{ overflowWrap: "anywhere", flex: 1 }}>{file.original_filename}</Typography>
                                <Button size="small" href={proposalFileUrl(selectedReport.id, "input", { fileId: file.id, download: true })}>다운로드</Button>
                              </Stack>
                            ))}
                            {selectedReport.point_status === "REFUNDED" && <Alert severity="success">꼬막 반환 완료</Alert>}
                            {["COMPLETED", "FAILED"].includes(selectedReport.status) && ["CONSUMED", "REVIEW_REQUIRED"].includes(selectedReport.point_status) && (
                              <Button variant="outlined" color="warning" size="small" component={Link} to={`/proposals/${selectedReport.id}/refund`}>환불 요청</Button>
                            )}
                            {statusItem && <Typography variant="body2">{statusMessage || STATUS_LABELS[statusItem.status]}</Typography>}
                          </Stack>
                        </Paper>
                      )}
                    </Stack>
                  </Paper>
                ))}
              </Stack>

              {totalPages > 1 && (
                <Stack alignItems="center" sx={{ mt: 2.5 }}>
                  <Pagination count={totalPages} page={page} onChange={(_, value) => loadList(value)} />
                </Stack>
              )}
            </Paper>
          )}
        </Stack>
      )}

      {!isMobileProposal && (
      <>
      <Paper
        variant="outlined"
        sx={{
          mb: 2,
          p: 0.75,
          borderRadius: "16px",
          bgcolor: "#FFFFFF",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
          flexWrap: "wrap",
          boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
        }}
      >
        <Stack direction="row" spacing={0.75} alignItems="center">
          <Button
            type="button"
            startIcon={<AutoAwesomeRoundedIcon fontSize="small" />}
            onClick={() => switchCreationMode("auto")}
            sx={{
              minHeight: 40,
              px: 2.25,
              borderRadius: "12px",
              fontWeight: creationMode === "auto" ? 900 : 700,
              fontSize: 13.5,
              bgcolor: creationMode === "auto" ? "#03C75A" : "transparent",
              color: creationMode === "auto" ? "#FFFFFF" : "#475569",
              "&:hover": {
                bgcolor: creationMode === "auto" ? "#02B14F" : "#F1F5F9",
              },
            }}
          >
            AI 자동 추천 모드
          </Button>
          <Button
            type="button"
            startIcon={<TuneRoundedIcon fontSize="small" />}
            onClick={() => switchCreationMode("manual")}
            sx={{
              minHeight: 40,
              px: 2.25,
              borderRadius: "12px",
              fontWeight: creationMode === "manual" ? 900 : 700,
              fontSize: 13.5,
              bgcolor: creationMode === "manual" ? "#0F172A" : "transparent",
              color: creationMode === "manual" ? "#FFFFFF" : "#475569",
              "&:hover": {
                bgcolor: creationMode === "manual" ? "#1E293B" : "#F1F5F9",
              },
            }}
          >
            기존 수동 선택 모드
          </Button>
        </Stack>
        <Typography variant="caption" color="text.secondary" sx={{ px: 1, fontWeight: 650 }}>
          {creationMode === "auto"
            ? "파일만 올리면 AI가 어울리는 보고서와 입력 화면을 자동으로 준비해요"
            : "카테고리에서 원하는 보고서 프롬프트를 직접 고를 수 있어요"}
        </Typography>
      </Paper>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: creationMode === "auto"
            ? (showInlineVideoColumn
              ? { xs: "minmax(0, 1fr)", lg: "minmax(0, 3.9fr) minmax(190px, 1fr)" }
              : "minmax(0, 1fr)")
            : (showInlineVideoColumn
              ? { xs: "minmax(0, 1fr)", md: "minmax(220px, 1fr) minmax(0, 3fr)", lg: "minmax(200px, 1fr) minmax(0, 2.9fr) minmax(190px, 1fr)" }
              : { xs: "minmax(0, 1fr)", md: "minmax(220px, 1fr) minmax(0, 3fr)" }),
          gap: { xs: 2, md: 2.5 },
          alignItems: "start",
        }}
      >

        {creationMode === "manual" && (
        <Stack spacing={2} sx={{ minWidth: 0, minHeight: 0 }}>
          <Paper
            data-report-help="categories"
            variant="outlined"
            role="radiogroup"
            aria-label="보험 카테고리 선택"
            onKeyDown={handleCategoryRadioKeyDown}
            sx={{ borderRadius: "16px", boxSizing: "border-box", flexShrink: 0, display: "flex", flexDirection: "column", overflow: "hidden", boxShadow: "0 1px 3px rgba(15, 23, 42, 0.05)" }}
          >
            <Box
              sx={{
                px: 1.75,
                py: 1.25,
                flexShrink: 0,
                borderBottom: 1,
                borderColor: "divider",
                bgcolor: "#F8FAFC",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1,
              }}
            >
              <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                <FolderOpenRoundedIcon color="primary" fontSize="small" />
                <Typography variant="subtitle2" fontWeight={800}>보험 카테고리</Typography>
              </Stack>
              <Box
                component="button"
                type="button"
                role="radio"
                aria-checked={selectedCategoryId === null}
                data-category-id="all"
                onClick={() => chooseCategory(null)}
                sx={{
                  appearance: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  px: 1.25,
                  py: 0.45,
                  minHeight: 28,
                  borderRadius: "999px",
                  border: "1px solid",
                  borderColor: selectedCategoryId === null ? brand.accentInk : "#DCE2E8",
                  bgcolor: selectedCategoryId === null ? brand.accentInk : "#FFFFFF",
                  color: selectedCategoryId === null ? "#FFFFFF" : "text.secondary",
                  fontFamily: "inherit",
                  fontSize: 12,
                  fontWeight: selectedCategoryId === null ? 800 : 700,
                  lineHeight: 1.2,
                  letterSpacing: "-0.02em",
                  whiteSpace: "nowrap",
                  cursor: "pointer",
                  boxShadow: selectedCategoryId === null ? "0 1px 3px rgba(0, 110, 67, 0.24)" : "none",
                  transition: "background-color 120ms ease, border-color 120ms ease, color 120ms ease, box-shadow 120ms ease",
                  "&:hover": {
                    bgcolor: selectedCategoryId === null ? brand.deep : brand.tint,
                    borderColor: selectedCategoryId === null ? brand.deep : brand.accent,
                    color: selectedCategoryId === null ? "#FFFFFF" : brand.accentInk,
                  },
                  "&:focus-visible": {
                    outline: `2px solid ${brand.accentInk}`,
                    outlineOffset: 2,
                  },
                }}
              >
                전체
              </Box>
            </Box>
            <Box
              sx={{
                display: { xs: "grid", md: "none" },
                gridTemplateRows: "repeat(3, auto)",
                gridAutoFlow: "column",
                gridAutoColumns: "max-content",
                gap: 0.75,
                p: 1.25,
                overflowX: "auto",
                overscrollBehaviorX: "contain",
                scrollbarWidth: "none",
                "&::-webkit-scrollbar": { display: "none" },
              }}
            >
              {mobileCategories.map((category) => {
                const selected = selectedCategoryId === category.id;
                const accent = CATEGORY_ACCENTS[category.parentName] || "#64748b";
                return (
                  <Chip
                    key={category.id}
                    role="radio"
                    aria-checked={selected}
                    data-category-id={String(category.id)}
                    label={`${category.parentName} · ${category.name}`}
                    variant="outlined"
                    onClick={() => chooseCategory(category.id)}
                    sx={{
                      justifyContent: "flex-start",
                      borderWidth: 2,
                      borderColor: accent,
                      color: selected ? accent : "text.primary",
                      backgroundColor: selected ? `${accent}2e` : "background.paper",
                      fontWeight: selected ? 800 : 650,
                      "&&:hover": {
                        borderWidth: 2,
                        borderColor: accent,
                        backgroundColor: selected ? `${accent}38` : `${accent}0d`,
                      },
                    }}
                  />
                );
              })}
              {!mobileCategories.length && <Typography variant="body2" color="text.secondary">등록된 카테고리가 없습니다.</Typography>}
            </Box>
            <Box
              sx={{
                display: { xs: "none", md: "grid" },
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gridAutoFlow: "row dense",
                gap: 1,
                p: 1.15,
              }}
            >
              {categoryGroups.map((group) => {
                const groupSelected = group.children.some((child) => child.id === selectedCategoryId);
                const compact = isCompactCategoryGroup(group);
                return (
                  <Paper
                    key={group.id}
                    data-category-group={group.name}
                    variant="outlined"
                    sx={{
                      gridColumn: compact ? "span 1" : "1 / -1",
                      px: 1.1,
                      py: 0.9,
                      borderRadius: "12px",
                      display: "flex",
                      flexDirection: "column",
                      borderColor: groupSelected ? brand.accent : "divider",
                      bgcolor: groupSelected ? "rgba(236, 253, 245, 0.4)" : "background.paper",
                      transition: "border-color 150ms ease, background-color 150ms ease",
                    }}
                  >
                    <Typography
                      variant="caption"
                      component="div"
                      sx={{
                        fontSize: 12,
                        fontWeight: 800,
                        color: groupSelected ? brand.accentInk : "text.primary",
                        mb: 0.6,
                        lineHeight: 1.25,
                      }}
                    >
                      {group.name}
                    </Typography>
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.55 }}>
                      {group.children.map((child) => {
                        const selected = selectedCategoryId === child.id;
                        return (
                          <Box
                            key={child.id}
                            component="button"
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            data-category-id={String(child.id)}
                            onClick={() => chooseCategory(child.id)}
                            sx={{
                              appearance: "none",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              maxWidth: "100%",
                              px: 1,
                              py: 0.45,
                              minHeight: 28,
                              borderRadius: "7px",
                              border: "1px solid",
                              borderColor: selected ? brand.accentInk : "#DCE2E8",
                              bgcolor: selected ? brand.accentInk : "#F8FAFC",
                              color: selected ? "#FFFFFF" : "text.primary",
                              fontFamily: "inherit",
                              fontSize: 12,
                              fontWeight: selected ? 800 : 600,
                              lineHeight: 1.25,
                              letterSpacing: "-0.02em",
                              whiteSpace: "normal",
                              wordBreak: "keep-all",
                              overflowWrap: "anywhere",
                              textAlign: "left",
                              cursor: "pointer",
                              boxShadow: selected ? "0 1px 3px rgba(0, 110, 67, 0.24)" : "none",
                              transition: "background-color 120ms ease, border-color 120ms ease, color 120ms ease, box-shadow 120ms ease",
                              "&:hover": {
                                bgcolor: selected ? brand.deep : brand.tint,
                                borderColor: selected ? brand.deep : brand.accent,
                                color: selected ? "#FFFFFF" : brand.accentInk,
                              },
                              "&:focus-visible": {
                                outline: `2px solid ${brand.accentInk}`,
                                outlineOffset: 2,
                              },
                            }}
                          >
                            {child.name}
                          </Box>
                        );
                      })}
                    </Box>
                  </Paper>
                );
              })}
              {!categoryGroups.length && (
                <Alert severity="info" sx={{ gridColumn: "1 / -1" }}>등록된 프롬프트 카테고리가 없습니다.</Alert>
              )}
            </Box>
          </Paper>


        </Stack>
        )}

        <Stack spacing={0} sx={{ minWidth: 0, alignSelf: "start" }}>
          {creationMode === "auto" && autoStage !== "configure" ? (
            <Box sx={{ mb: 2.5 }}>
              <PromptAutoRecommendPanel
                stage={autoStage}
                files={autoFiles}
                pdfPasswords={pdfPasswords}
                loading={autoRecommendLoading}
                error={autoRecommendError}
                result={autoRecommendResult}
                promptOptions={promptOptions}
                disabled={working}
                onAddFiles={addAutoFiles}
                onRemoveFile={removeAutoFile}
                onAnalyze={runAutoRecommend}
                onSelectRecommendation={applyAutoRecommendation}
                onSwitchToManual={() => switchCreationMode("manual")}
                onQuickSelectPrompt={handleQuickSelectPrompt}
                onOpenPreview={openPromptPreview}
                filesDirty={autoFilesDirty}
                selectedCustomerId={customerId}
                onSelectCustomer={(id) => {
                  setCustomerId(id);
                  setCustomerTouched(true);
                  setCustomerAutoMatched(false);
                  submissionKey.current = null;
                }}
              />
            </Box>
          ) : (
            <>
              {creationMode === "auto" && autoStage === "configure" && (selectedAutoRecommendation || selectedPrompt) && (
                <Paper
                  variant="outlined"
                  sx={{
                    p: 1.75,
                    mb: 2,
                    borderRadius: "16px",
                    bgcolor: "#ECFDF5",
                    borderColor: "#86EFAC",
                  }}
                >
                  <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", sm: "center" }} gap={1.25}>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                      <Chip
                        icon={<AutoAwesomeRoundedIcon sx={{ fontSize: "14px !important", color: "#006E43 !important" }} />}
                        label={
                          selectedAutoRecommendation
                            ? `AI 추천 선택됨 · 일치도 ${selectedAutoRecommendation.match_percent}%`
                            : isPensionQuickFree
                              ? "1분 무료 퀵 진단 선택됨 · 0꼬막"
                              : "바로 만들기 선택됨"
                        }
                        size="small"
                        sx={{ bgcolor: "#FFFFFF", color: "#006E43", fontWeight: 900, border: "1px solid #6EE7B7" }}
                      />
                      <Typography variant="body2" fontWeight={850} sx={{ color: "#064E3B" }}>
                        {selectedAutoRecommendation ? selectedAutoRecommendation.title : selectedPrompt.title}
                      </Typography>
                      {(selectedAutoRecommendation?.missing_requirements || []).length > 0 && (
                        <Typography variant="caption" sx={{ color: "#92400E", fontWeight: 750 }}>
                          · 추가 입력 권장: {selectedAutoRecommendation.missing_requirements.join(", ")}
                        </Typography>
                      )}
                    </Stack>
                    <Stack direction="row" spacing={0.75} sx={{ flexShrink: 0 }}>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => setAutoStage(autoRecommendResult ? "results" : "upload")}
                        sx={{ bgcolor: "#FFFFFF", borderRadius: 2, fontWeight: 750 }}
                      >
                        {selectedAutoRecommendation ? "추천 목록 · 파일 변경" : "다른 보고서 선택"}
                      </Button>
                    </Stack>
                  </Stack>
                </Paper>
              )}
              {creationMode === "manual" && (
          <Paper
            data-report-help="favorites"
            variant="outlined"
            sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: "16px", maxHeight: { md: 600 }, boxSizing: "border-box", minHeight: 0, mb: 2, display: "flex", flexDirection: "column", overflow: "hidden", boxShadow: "0 1px 3px rgba(15, 23, 42, 0.05)" }}
          >
            <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", sm: "center" }} gap={1} sx={{ pb: 1.25, borderBottom: 1, borderColor: "divider", flexShrink: 0 }}>
              <Box sx={{ minWidth: 0 }}>
                <Stack direction="row" spacing={0.75} alignItems="center">
                  <Tabs value={promptTab} onChange={changePromptTab} aria-label="프롬프트 목록" variant="scrollable" scrollButtons={false} sx={{ minHeight: 36, maxWidth: "100%",
                    "& .MuiTabs-indicator": { display: "none" },
                    "& .MuiTabs-list": { gap: 0.75 },
                    "& .MuiTab-root": { minHeight: 34, px: 1.5, fontSize: 12, fontWeight: 850, borderRadius: 99, bgcolor: "background.default" },
                    "& .MuiTab-root.Mui-selected": { color: "#00452B", bgcolor: "#D1FAE5" },
                  }}>
                    <Tab value="favorites" label="즐겨찾기" icon={<StarRoundedIcon fontSize="small" sx={{ color: "#f59e0b" }} />} iconPosition="start" sx={{ minHeight: 36, px: 1 }} />
                    <Tab value="recommended" label="추천 프롬프트" sx={{ minHeight: 36, px: 1 }} />
                  </Tabs>
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  {selectedCategory
                    ? `'${selectedCategory.parentName} · ${selectedCategory.name}' 카테고리 프롬프트입니다.`
                    : promptTab === "favorites"
                      ? "내가 즐겨찾기한 프롬프트 목록입니다."
                      : "사용 가능한 프롬프트 전체 목록입니다."}
                </Typography>
              </Box>
              {promptQuery && <Chip label={`검색: ${promptQuery}`} size="small" onDelete={() => {
                const next = new URLSearchParams(searchParams);
                next.delete("promptQuery");
                setSearchParams(next);
              }} sx={{ maxWidth: "100%" }} />}
              <Chip label={`${displayedPromptOptions.length}개`} size="small" color="primary" variant="outlined" sx={{ alignSelf: { xs: "flex-start", sm: "center" } }} />
            </Stack>

            <Box sx={{ position: "relative", minWidth: 0, minHeight: { xs: "auto", md: 0 }, display: "flex", flexDirection: "column", flex: "0 1 auto" }}>
            <Box
              ref={promptScrollerRef}
              onScroll={updatePromptSlide}
              sx={{
                display: { xs: "flex", md: "grid" },
                gridTemplateColumns: { md: "repeat(2, minmax(0, 1fr))" },
                gap: { xs: 1, md: 1.75 },
                alignContent: "start",
                py: 1,
                px: { xs: "4%", md: 0 },
                pr: { md: 0.5 },
                minHeight: 0,
                flex: "0 1 auto",
                overflowX: { xs: "auto", md: "hidden" },
                overflowY: { xs: "hidden", md: "auto" },
                scrollSnapType: { xs: "x mandatory", md: "none" },
                scrollPaddingInline: { xs: "4%", md: 0 },
                overscrollBehaviorX: "contain",
                scrollbarWidth: "none",
                "&::-webkit-scrollbar": { display: "none" },
              }}
            >
              {displayedPromptOptions.map((option, index) => {
                const selected = promptId === option.id;
                return (
                  <Paper
                    key={option.id} data-guide-field="prompt" tabIndex={-1}
                    data-prompt-index={index}
                    variant="outlined"
                    onClick={() => {
                      if (promptId !== option.id || selectedReport) {
                        clearReportSelection();
                      }
                      setPromptId(option.id);
                      setRemodelingGuideArmed(/리모델링/.test(option.title || ""));
                      submissionKey.current = null;
                    }}
                    sx={{
                      p: { xs: 1.1, sm: 1.4 },
                      minWidth: { xs: "calc(100% - 16px)", md: 0 },
                      width: { xs: "calc(100% - 16px)", md: "auto" },
                      flex: { xs: "0 0 calc(100% - 16px)", md: "initial" },
                      boxSizing: "border-box",
                      scrollSnapAlign: { xs: "center", md: "none" },
                      borderRadius: "18px",
                      borderWidth: selected ? 2 : 1,
                      borderColor: selected ? "primary.main" : "divider",
                      bgcolor: selected ? "primary.light" : "background.paper",
                      cursor: "pointer",
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={0.75} flexWrap="nowrap">
                        <Stack direction="row" alignItems="flex-start" gap={0.75} sx={{ minWidth: 0, flex: 1 }}>
                          <Chip label={`${index + 1}순위`} size="small"
                            sx={{ ...(index < 3 && { bgcolor: "#F04452", color: "white" }), height: 22, fontSize: 10, fontWeight: 850, borderRadius: "5px", flexShrink: 0, mt: 0.1 }} />
                          <Tooltip title={option.is_default_favorite
                            ? option.is_favorite ? "기본 즐겨찾기에서 제외" : "기본 즐겨찾기에 다시 추가"
                            : option.is_favorite ? "즐겨찾기 해제" : "즐겨찾기 등록"}>
                            <span style={{ flexShrink: 0 }}><IconButton
                              size="small"
                              aria-label={`${option.title} ${option.is_favorite ? "즐겨찾기 해제" : "즐겨찾기 등록"}`}
                              aria-pressed={Boolean(option.is_favorite)}
                              data-disabled-reason={favoriteSavingId !== null ? '즐겨찾기를 저장 중입니다.' : '현재 목록에 없는 프롬프트는 즐겨찾기에 추가할 수 없습니다.'} disabled={favoriteSavingId !== null || !promptOptions.some((item) => item.id === option.id)}
                              onClick={(event) => { event.stopPropagation(); toggleFavorite(option); }}
                              sx={{ p: 0.25, color: option.is_favorite ? "#f59e0b" : "text.disabled" }}
                            >
                              {favoriteSavingId === option.id ? <CircularProgress size={18} /> : option.is_favorite ? <StarRoundedIcon fontSize="small" /> : <StarBorderRoundedIcon fontSize="small" />}
                            </IconButton></span>
                          </Tooltip>
                          <Typography variant="body2" fontWeight={800} sx={{ minWidth: 0, flex: 1, overflowWrap: "anywhere", pt: 0.15 }}>
                            {option.title} <Typography component="span" variant="caption" color="text.secondary">v{option.current_version_no}</Typography>
                          </Typography>
                        </Stack>
                        <Stack
                          direction="row"
                          spacing={0.5}
                          sx={{ flexShrink: 0, alignSelf: "flex-start" }}
                          onClick={(event) => event.stopPropagation()}
                        >
                          <PreviewIconButton
                            variant="detailed"
                            title={
                              option.simple_template_available
                                ? (option.preview_image_available ? "상세 버전 미리보기" : "상세 버전 미리보기 없음")
                                : (option.preview_image_available ? "결과 미리보기" : "결과 미리보기 없음")
                            }
                            ariaLabel={`${option.title} ${option.simple_template_available ? "상세 버전 " : ""}결과 미리보기`}
                            disabled={!option.preview_image_available}
                            onClick={(event) => { event.stopPropagation(); openPromptPreview(option, "detailed"); }}
                          />
                          {option.simple_template_available && (
                            <PreviewIconButton
                              variant="simple"
                              title={(option.simple_preview_image_available || option.simple_preview_html_available)
                                ? "간소화 버전 미리보기 (담보·보험료 요약)"
                                : "간소화 버전 미리보기 없음"}
                              ariaLabel={`${option.title} 간소화 버전 미리보기`}
                              disabled={!option.simple_preview_image_available && !option.simple_preview_html_available}
                              onClick={(event) => { event.stopPropagation(); openPromptPreview(option, "simple"); }}
                            />
                          )}
                        </Stack>
                      </Stack>
                      {option.description && (
                        <PromptCardDescription key={`${option.id}:${option.description}`} description={option.description} />
                      )}
                      <Stack direction="row" alignItems="center" gap={0.6} flexWrap="wrap" sx={{ mt: 0.75, overflowX: { xs: "auto", sm: "visible" }, scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" }, "& .MuiChip-root": { flexShrink: 0 } }}>
                          <Chip
                            icon={<KkomakIcon size={18} />}
                            label={isPensionBriefingPrompt(option) ? `퀵 무료 · 정밀 ${option.point_cost.toLocaleString()}꼬막` : `${option.point_cost.toLocaleString()}꼬막`}
                            size="small"
                            color={isPensionBriefingPrompt(option) ? "success" : "warning"}
                            variant="outlined"
                          />
                          {option.simple_template_available && (
                            <Chip label="간소화 BETA" size="small" color="success" variant="outlined" />
                          )}
                          <PromptCardCategories key={option.id} categories={option.categories} />
                      </Stack>
                    </Box>
                  </Paper>
                );
              })}
              {!displayedPromptOptions.length && <Alert severity="info">{promptTab === "favorites" && !tabPromptOptions.length ? "즐겨찾기한 프롬프트가 없습니다. 추천 프롬프트에서 별표를 눌러 등록해 주세요." : "조건에 맞는 프롬프트가 없습니다."}</Alert>}
            </Box>
            {displayedPromptOptions.length > 1 && (
              <>
                <IconButton
                  aria-label="이전 프롬프트"
                  data-disabled-reason="첫 번째 항목입니다."
                  disabled={promptSlide === 0}
                  onClick={() => movePromptSlide(promptSlide - 1)}
                  sx={{ display: { xs: "inline-flex", md: "none" }, position: "absolute", left: 0, top: "50%", transform: "translateY(-50%)", zIndex: 1, bgcolor: "rgba(255,255,255,.94)", boxShadow: 1, "&:hover": { bgcolor: "white" } }}
                >
                  <ChevronLeftRoundedIcon />
                </IconButton>
                <IconButton
                  aria-label="다음 프롬프트"
                  data-disabled-reason="마지막 항목입니다."
                  disabled={promptSlide >= displayedPromptOptions.length - 1}
                  onClick={() => movePromptSlide(promptSlide + 1)}
                  sx={{ display: { xs: "inline-flex", md: "none" }, position: "absolute", right: 0, top: "50%", transform: "translateY(-50%)", zIndex: 1, bgcolor: "rgba(255,255,255,.94)", boxShadow: 1, "&:hover": { bgcolor: "white" } }}
                >
                  <ChevronRightRoundedIcon />
                </IconButton>
              </>
            )}
            </Box>
            {displayedPromptOptions.length > 1 && (
              <Stack direction="row" justifyContent="center" spacing={0.65} sx={{ display: { xs: "flex", md: "none" }, pt: 0.5 }}>
                {displayedPromptOptions.map((option, index) => (
                  <Box
                    component="button"
                    type="button"
                    key={option.id}
                    aria-label={`${index + 1}번째 프롬프트로 이동`}
                    onClick={() => movePromptSlide(index)}
                    sx={{ width: promptSlide === index ? 18 : 7, height: 7, p: 0, border: 0, borderRadius: 99, bgcolor: promptSlide === index ? "primary.main" : "action.disabled", cursor: "pointer", transition: "width .2s ease" }}
                  />
                ))}
              </Stack>
            )}
          </Paper>
              )}
          <Paper data-report-help="inputs" variant="outlined" sx={{ p: { xs: 2, sm: 3 }, scrollMarginTop: { xs: 118, md: 80 }, boxShadow: "0 1px 3px rgba(15, 23, 42, 0.05)" }}>
            {selectedPrompt && <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 2, pb: 1.5, borderBottom: 1, borderColor: "divider" }}>
              <Chip label="선택된 프롬프트" size="small" sx={{ borderRadius: "8px", bgcolor: "#D1FAE5", color: "#00452B", fontWeight: 900 }} />
              <Typography variant="body2" fontWeight={900}>{selectedPrompt.title} v{selectedPrompt.current_version_no}</Typography>
              {user?.role === "ADMIN" && Boolean(activePromptVersions.length) && (
                <TextField select size="small" label="생성 버전" disabled={working} value={selectedPrompt.current_version_id}
                  onChange={(event) => {
                    setVersionChoice({ promptId, versionId: Number(event.target.value) });
                    setFiles([]);
                    clearReportSelection();
                  }}>
                  {activePromptVersions.map((version) => (
                    <MenuItem key={version.id} value={version.id}>
                      v{version.version_no} · {version.template_based ? "템플릿" : "HTML 전체"}
                      {version.simple_template_available ? " · 간소화" : ""}
                      {version.id === promptOption.published_version_id ? " · 제공 중" : ""}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            </Stack>}
            {selectedPrompt?.simple_template_available && (
              <Paper variant="outlined" sx={{ p: { xs: 1.25, sm: 1.5 }, mb: 2, borderRadius: "12px", bgcolor: "#F8FAFC", borderColor: "divider" }}>
                <FormControl component="fieldset" disabled={working} sx={{ width: "100%" }}>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ mb: 1 }}>
                    <Typography component="legend" variant="subtitle2" fontWeight={800}>
                      보고서 버전 선택
                    </Typography>
                    <PreviewIconButton
                      variant="simple"
                      title={(selectedPrompt.simple_preview_image_available || selectedPrompt.simple_preview_html_available)
                        ? "간소화 버전 미리보기 (담보·보험료 요약)"
                        : "간소화 버전 미리보기 없음"}
                      ariaLabel={`${selectedPrompt.title} 간소화 버전 미리보기`}
                      disabled={!selectedPrompt.simple_preview_image_available && !selectedPrompt.simple_preview_html_available}
                      onClick={() => openPromptPreview(selectedPrompt, "simple", selectedPrompt.current_version_id)}
                    />
                  </Stack>
                  <RadioGroup
                    value={reportVariant}
                    onChange={(event) => {
                      setReportVariant(event.target.value);
                      submissionKey.current = null;
                    }}
                    sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }, gap: 1 }}
                  >
                    <Paper
                      variant="outlined"
                      sx={{
                        px: 1.25,
                        py: 0.75,
                        borderRadius: "10px",
                        borderWidth: reportVariant === "detailed" ? 2 : 1,
                        borderColor: reportVariant === "detailed" ? "primary.main" : "divider",
                        bgcolor: reportVariant === "detailed" ? "#ECFDF5" : "background.paper",
                      }}
                    >
                      <FormControlLabel
                        value="detailed"
                        control={<Radio size="small" />}
                        sx={{ m: 0, width: "100%", alignItems: "flex-start" }}
                        label={(
                          <Box sx={{ py: 0.25 }}>
                            <Typography variant="body2" fontWeight={800}>상세 버전 (기본)</Typography>
                            <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.35 }}>
                              담보·보험료·부가서비스·설계사 의견까지 포함한 전체 리포트
                            </Typography>
                          </Box>
                        )}
                      />
                    </Paper>
                    <Paper
                      variant="outlined"
                      sx={{
                        px: 1.25,
                        py: 0.75,
                        borderRadius: "10px",
                        borderWidth: reportVariant === "simple" ? 2 : 1,
                        borderColor: reportVariant === "simple" ? "success.main" : "divider",
                        bgcolor: reportVariant === "simple" ? "#ECFDF5" : "background.paper",
                      }}
                    >
                      <FormControlLabel
                        value="simple"
                        control={<Radio size="small" color="success" />}
                        sx={{ m: 0, width: "100%", alignItems: "flex-start" }}
                        label={(
                          <Box sx={{ py: 0.25 }}>
                            <Stack direction="row" alignItems="center" spacing={0.75}>
                              <Typography variant="body2" fontWeight={800}>간소화 버전</Typography>
                              <Chip
                                label="BETA"
                                size="small"
                                sx={{
                                  height: 18,
                                  fontSize: "0.65rem",
                                  fontWeight: 900,
                                  bgcolor: "#FEF3C7",
                                  color: "#B45309",
                                  border: "1px solid #FDE68A",
                                  "& .MuiChip-label": { px: 0.75 },
                                }}
                              />
                            </Stack>
                            <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.35 }}>
                              {selectedPrompt?.simple_options_configurable
                                ? "핵심 담보·보험료 요약 + 아래에서 선택한 항목만 간결하게 구성"
                                : "대표 월 보험료 1줄 · 담보별 한도 · 종수술비 종별금액 · 통합보장 특성 요약 (1~2장)"}
                            </Typography>
                          </Box>
                        )}
                      />
                    </Paper>
                  </RadioGroup>
                  {reportVariant === "simple" && selectedPrompt?.simple_options_configurable && (
                    <Box
                      sx={{
                        mt: 1.25,
                        p: 1.25,
                        borderRadius: 1.5,
                        bgcolor: "#ffffff",
                        border: "1px dashed rgba(21,128,61,0.35)",
                      }}
                    >
                      <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} sx={{ mb: 0.5 }}>
                        <Typography variant="caption" fontWeight={800} sx={{ color: "#15803d" }}>
                          {activeSimpleOptionSpecs.some((item) => item.default === false)
                            ? "포함할 항목 선택 (기본 핵심 항목만 선택 · 체크 시 추가 포함)"
                            : "포함할 항목 선택 (기본 전체 선택 · 체크 해제 시 보고서에서 제외)"}
                        </Typography>
                        {activeSimpleOptionSpecs.some((item) => (simpleOptions[item.key] ?? (typeof item.default === "boolean" ? item.default : true)) === false) && (
                          <Button
                            size="small"
                            aria-busy={working} disabled={working}
                            onClick={() => {
                              setSimpleOptions(buildAllCheckedSimpleOptions(activeSimpleOptionSpecs));
                              submissionKey.current = null;
                            }}
                            sx={{ minWidth: "auto", px: 0.75, py: 0, fontSize: "0.72rem", fontWeight: 700 }}
                          >
                            전체 선택
                          </Button>
                        )}
                      </Stack>
                      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 0.25 }}>
                        {activeSimpleOptionSpecs.map((item) => (
                          <FormControlLabel
                            key={item.key}
                            sx={{ m: 0 }}
                            control={(
                              <Checkbox
                                size="small"
                                color="success"
                                disabled={working}
                                checked={simpleOptions[item.key] ?? (typeof item.default === "boolean" ? item.default : true)}
                                onChange={(event) => {
                                  const checked = event.target.checked;
                                  setSimpleOptions((current) => ({ ...current, [item.key]: checked }));
                                  submissionKey.current = null;
                                }}
                              />
                            )}
                            label={(
                              <Typography variant="caption" fontWeight={600} color="text.primary">
                                {item.label}
                              </Typography>
                            )}
                          />
                        ))}
                      </Box>
                    </Box>
                  )}
                </FormControl>
              </Paper>
            )}
            {customInputs && isPensionBriefingPrompt(selectedPrompt) && (
              <Box sx={{ mb: 1.5 }}>
                {pensionIntakeBanner && (
                  <Alert
                    severity="info"
                    onClose={() => setPensionIntakeBanner(null)}
                    sx={{ mb: 1.25, borderRadius: "12px" }}
                  >
                    <strong>{pensionIntakeBanner.customerName}</strong> 고객이 포털로 제출한 은퇴·연금 설문
                    {pensionIntakeBanner.fileCount > 0 ? ` 및 첨부파일 ${pensionIntakeBanner.fileCount}건` : ""}을 자동으로 불러왔어요.
                  </Alert>
                )}
                <PensionQuickHelper
                  mode={pensionMode}
                  onModeChange={(next) => {
                    setPensionMode(next);
                    setError("");
                    submissionKey.current = null;
                  }}
                  precisionPointCost={selectedPointCost}
                  values={inputValues}
                  disabled={working}
                  onPatchValues={(patch) => {
                    setInputValues((current) => ({ ...current, ...patch }));
                    clearReportSelection();
                    submissionKey.current = null;
                  }}
                />
              </Box>
            )}
            {!isPensionQuickFree && kbPolicy && (
              <ProposalKbDocsPicker
                policy={kbPolicy}
                kbData={kbRecentData}
                loading={kbRecentLoading}
                error={kbRecentError}
                selectedCustomerKey={selectedKbCustomerKey}
                attachedVaultDocs={attachedVaultDocs}
                disabled={working}
                onSelectCustomer={handleSelectKbCustomer}
                onClearCustomer={handleClearKbCustomer}
                onRemoveVaultDoc={handleRemoveVaultDoc}
                onReattachVaultDoc={handleReattachVaultDoc}
                onRefresh={() => refreshKbRecentCustomers()}
                onStartAutoCollect={handleStartKbAutoCollect}
                collectingState={kbCollecting}
                onOpenOtpDialog={(jobId) => requestOpenInsurerOtpDialog(jobId)}
                uploadFieldHidden={Boolean(
                  kbFieldOverridesState.hideLegacyDropzone
                  || (kbPolicy.targetFieldKey && kbFieldOverridesState.fieldOverrides[kbPolicy.targetFieldKey]?.hidden),
                )}
              />
            )}
            {!isPensionQuickFree && liveFilesEvaluation?.statusItems?.length > 0 && (
              <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
                {liveFilesEvaluation.statusItems.map((item) => (
                  <Chip
                    key={item.key}
                    size="small"
                    icon={item.present ? <CheckCircleRoundedIcon /> : <RadioButtonUncheckedRoundedIcon />}
                    label={`${item.label}${item.present ? "" : item.required ? " (필수)" : " (권장)"}`}
                    color={item.present ? "success" : item.required ? "error" : "default"}
                    variant={item.present ? "filled" : "outlined"}
                    sx={{ height: 24, fontSize: 11, fontWeight: 750 }}
                  />
                ))}
              </Stack>
            )}
            {isPensionQuickFree ? null : customInputs ? <PromptInputForm maxInputFiles={maxInputFiles} fields={visibleInputSchema} values={inputValues} uploads={fieldUploads} fieldOverrides={kbFieldOverridesState.fieldOverrides} pdfPasswords={pdfPasswords}
              documents={fieldDocuments} documentOptions={generatedDocumentOptions} documentOptionsLoading={generatedDocumentsLoading} disabled={working}
              onValue={(key, value) => {
                setInputValues((current) => ({ ...current, [key]: value }));
                clearReportSelection();
                submissionKey.current = null;
              }}
              onFiles={(key, selected) => {
                const field = inputSchema.find((item) => item.key === key);
                const documentCount = Object.values(fieldDocuments).reduce(
                  (sum, documents) => sum + documents.length,
                  0,
                );
                const vaultForKey = attachedVaultDocs.filter((doc) => doc.fieldKey === key).length;
                const total = Object.entries(fieldUploads).reduce(
                  (sum, [id, items]) => sum + (id === key ? 0 : items.length),
                  selected.length + documentCount + attachedVaultDocs.length,
                );
                if (selected.length + vaultForKey > field.max_files || total > maxInputFiles) {
                  setError(`항목별 첨부 개수와 전체 입력 자료 최대 ${maxInputFiles}개 제한을 확인해 주세요.`);
                  return;
                }
                if (selected.some((file) => !acceptsFile(field, file) || file.size > MAX_FILE_BYTES)) {
                  setError(`${fileTypeLabel(field)} 파일만 가능하며 파일당 크기는 100MB 이하여야 합니다.`);
                  return;
                }
                setError("");
                setFieldUploads((current) => ({ ...current, [key]: selected }));
                if (
                  isRemodelingPrompt
                  && !generatedDocumentsLoading
                  && generatedDocumentOptions.length === 0
                  && !remodelingNoProposalGuideDismissed
                  && selected.some((file) => /\.pdf$/i.test(file.name) || file.type === "application/pdf")
                ) {
                  setRemodelingNoProposalGuideOpen(true);
                }
                clearReportSelection();
                const firstFile = selected[0];
                if (firstFile && !titleTouched) {
                  setTitle(firstFile.name.replace(/\.[^.]+$/, ""));
                }
                submissionKey.current = null;
              }}
              onDocuments={(key, selected) => {
                const field = inputSchema.find((item) => item.key === key);
                const otherFileCount = Object.values(fieldUploads).reduce((sum, items) => sum + items.length, 0) + attachedVaultDocs.length;
                const otherDocumentCount = Object.entries(fieldDocuments).reduce(
                  (sum, [id, documents]) => sum + (id === key ? 0 : documents.length),
                  0,
                );
                if (selected.length > field.max_files
                  || otherFileCount + otherDocumentCount + selected.length > maxInputFiles) {
                  setError(`항목별 선택 개수와 전체 입력 자료 최대 ${maxInputFiles}개 제한을 확인해 주세요.`);
                  return;
                }
                setError("");
                setFieldDocuments((current) => ({ ...current, [key]: selected }));
                clearReportSelection();
                submissionKey.current = null;
              }} /> : kbFieldOverridesState.hideLegacyDropzone ? null : <>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
              <CloudUploadRoundedIcon color="primary" fontSize="small" />
              <Typography variant="subtitle2" fontWeight={800}>PDF·이미지·HTML·엑셀 첨부 및 자동 분석</Typography>
            </Stack>
            <Paper
              component="label"
              data-report-help="upload"
              variant="outlined"
              role="button"
              tabIndex={working ? -1 : 0}
              aria-label="PDF·이미지·HTML·엑셀 파일 선택 또는 드래그앤드롭"
              aria-disabled={working}
              onDragEnter={(event) => {
                event.preventDefault();
                if (!working) setFilesDragging(true);
              }}
              onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = working ? "none" : "copy";
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setFilesDragging(false);
              }}
              onDrop={(event) => {
                event.preventDefault();
                setFilesDragging(false);
                if (working) return;
                acceptFiles(Array.from(event.dataTransfer.files || []));
              }}
              onKeyDown={(event) => {
                if (!working && (event.key === "Enter" || event.key === " ")) {
                  event.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              sx={{
                p: { xs: 1, sm: 2 },
                borderRadius: "12px",
                borderStyle: "dashed",
                borderWidth: 2,
                borderColor: filesDragging ? "primary.main" : files.length ? "success.main" : "divider",
                bgcolor: filesDragging ? "primary.light" : files.length ? "rgba(22, 163, 74, 0.06)" : "background.default",
                cursor: working ? "not-allowed" : "pointer",
                opacity: working ? 0.6 : 1,
                textAlign: "center",
                display: "block",
                minHeight: { xs: 60, sm: 124 },
                "&:hover": { borderColor: "primary.main", bgcolor: "primary.light" },
                "&:focus-visible": { outline: "3px solid", outlineColor: "primary.light", outlineOffset: 2 },
              }}
            >
              <Stack direction="row" alignItems="center" justifyContent="center" spacing={1} sx={{ display: { xs: "flex", sm: "none" } }}>
                <CloudUploadRoundedIcon color="primary" sx={{ fontSize: 22 }} />
                <Box sx={{ textAlign: "left" }}>
                  <Typography variant="body2" fontWeight={750}>PDF·이미지·HTML·엑셀 선택</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.2 }}>최대 {maxInputFiles}개 · 파일당 100MB</Typography>
                </Box>
              </Stack>
              <Box sx={{ display: { xs: "none", sm: "block" } }}>
                <CloudUploadRoundedIcon color="primary" />
                <Typography variant="body2" fontWeight={750}>{filesDragging ? "여기에 파일을 놓으세요" : "PDF·이미지·HTML·엑셀 선택 또는 파일 드래그"}</Typography>
                <Typography variant="caption" color="text.secondary">최대 {maxInputFiles}개 · 파일당 100MB</Typography>
              </Box>
              <input ref={fileInputRef} hidden type="file" accept={fileAccept({})} multiple disabled={working} onChange={chooseFiles} />
            </Paper>
            <Stack spacing={0.75} sx={{ mt: 1.25 }}>
              {files.map((file, index) => (
                <Stack key={`${file.name}-${file.lastModified}-${index}`} spacing={1}>
                <Stack
                  key={`${file.name}-${file.lastModified}-${index}`}
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  sx={{ px: 1.25, py: 0.75, borderRadius: 1.5, bgcolor: "action.hover" }}
                >
                  <Typography variant="caption" noWrap sx={{ minWidth: 0, mr: 1, flex: 1 }}>
                    <b>{fileTypeLabel({ file_types: [/[.](jpe?g|png|webp)$/i.test(file.name) ? "image" : /[.]html?$/i.test(file.name) ? "html" : "pdf"] })}</b> {file.name} · {formatBytes(file.size)}
                  </Typography>
                  <Button size="small" color="error" aria-busy={working} disabled={working} onClick={() => { setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index)); submissionKey.current = null; }}>제거</Button>
                </Stack>
                <PdfPasswordInput file={file} state={pdfPasswords.stateFor(file)} onChange={pdfPasswords.setPassword} disabled={working} />
                </Stack>
              ))}
            </Stack>
            </>}
            <TextField
              fullWidth
              size="small"
              label="문서 제목"
              value={title}
              disabled={working}
              inputProps={{ maxLength: 300 }}
              onChange={(event) => {
                setTitle(event.target.value);
                setTitleTouched(true);
                submissionKey.current = null;
              }}
              sx={{ mt: 2 }}
            />
            <Box sx={{ mt: 2 }}>
              <ProposalCustomerField
                value={customerId}
                disabled={working}
                onCustomersLoaded={registerLoadedCustomers}
                recommendedMatches={customerMatchResult?.customer_matches || []}
                detectedCustomerNames={customerMatchResult?.detected_customer_names || []}
                matchLoading={customerMatchLoading}
                autoMatched={customerAutoMatched}
                onChange={(id) => {
                  setCustomerId(id);
                  setCustomerTouched(true);
                  setCustomerAutoMatched(false);
                  submissionKey.current = null;
                }}
              />
            </Box>
          </Paper>

          <Button
            data-report-help="generate"
            variant="contained"
            size="large"
            onClick={() => submit()}
            aria-busy={Boolean(working)} data-focus-field={!promptId ? "prompt" : undefined}
            data-disabled-reason={!pointBalanceLoaded ? "보유 꼬막을 확인하고 있습니다." : !filteredPromptOptions.length ? "선택 가능한 프롬프트가 없습니다." : !promptId ? "프롬프트를 선택해 주세요." : "보유 꼬막이 부족합니다."}
            disabled={working || (!isPensionQuickFree && !pointBalanceLoaded) || !promptId || !filteredPromptOptions.length || (!isPensionQuickFree && pointBalance.total_points < effectivePointCost)}
            sx={{ ...reportHero, flexShrink: 0, py: 1.5, fontSize: 16, fontWeight: 900, borderRadius: "16px", gap: 1 }}>
            <Box component="span" sx={reportHeroIcon}>
              {working ? <CircularProgress size={18} color="inherit" /> : <AutoAwesomeRoundedIcon sx={{ fontSize: 17 }} />}
            </Box>
            <Box component="span" sx={{ display: "grid", justifyItems: "start" }}>
              {working
                ? "생성 중..."
                : isPensionQuickFree
                  ? "⚡ 무료 퀵 진단 바로 만들기 · 0꼬막 (1초 완성)"
                  : !pointBalanceLoaded
                    ? "꼬막 잔액 확인 중..."
                    : pointBalance.total_points < effectivePointCost
                      ? `꼬막 부족 (${effectivePointCost.toLocaleString()}꼬막 필요)`
                      : `보고서 생성 · ${effectivePointCost.toLocaleString()}꼬막`}
              <Box component="span" aria-hidden="true" sx={reportHeroBadge}>CORE FEATURE</Box>
            </Box>
          </Button>
            </>
          )}

          <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, mt: 2.5, boxShadow: "0 1px 3px rgba(15, 23, 42, 0.05)" }}>
            <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", sm: "center" }} gap={1} sx={{ mb: { xs: 1, sm: 2 }, pb: 1.25, borderBottom: 1, borderColor: "divider" }}>
              <Box>
                <Stack direction="row" alignItems="center" spacing={1}>
                  <Typography variant="h6" sx={{ fontWeight: 800 }}>보고서 리스트</Typography>
                  <Button size="small" variant="outlined" startIcon={<AddRoundedIcon />} onClick={resetWorkspace}>
                    신규
                  </Button>
                </Stack>
                <Typography variant="caption" color="text.secondary">최근 생성한 맞춤 문서 보관함</Typography>
              </Box>
              <Stack direction="row" spacing={0.5} alignItems="center">
                <Button size="small" variant={includeFailed ? "contained" : "outlined"} onClick={toggleFailedItems}>
                  {includeFailed ? "실패 포함 중" : "실패 포함"}
                </Button>
                <IconButton aria-label="보고서 목록 새로고침" onClick={() => loadList(page)}><RefreshRoundedIcon /></IconButton>
              </Stack>
            </Stack>
            <Stack component="form" direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mb: 2 }} onSubmit={(event) => { event.preventDefault(); searchReports(draftListQuery); }}>
              <TextField size="small" fullWidth label="보고서 검색" placeholder="제목·부제목(고객명·보험사·보험료)·프롬프트 검색" value={draftListQuery} inputProps={{ maxLength: 100 }} onChange={(event) => setDraftListQuery(event.target.value)}
                sx={{ "& .MuiOutlinedInput-root .MuiOutlinedInput-notchedOutline": { border: "2px solid #03C75A" } }} />
              <Button type="submit" variant="outlined">검색</Button>
              {listQuery && <Button onClick={() => { setDraftListQuery(""); searchReports(""); }}>초기화</Button>}
            </Stack>
            {!items.length && <Typography color="text.secondary">{listLoading ? "보고서 목록을 불러오는 중..." : listQuery ? "검색 결과가 없습니다." : "생성한 보고서가 없습니다."}</Typography>}
            <Stack>
              {items.map((item, index) => (
                <Box
                  key={item.id}
                  sx={{
                    px: { xs: 0.5, sm: 1 },
                    py: { xs: 1, sm: 1.5 },
                    borderTop: "1px solid #f1f5f9",
                    borderRadius: "10px",
                    cursor: "default",
                    bgcolor: (selectedReport?.id ?? previewItem?.id) === item.id ? "primary.light" : "transparent",
                    outline: (selectedReport?.id ?? previewItem?.id) === item.id ? "2px solid var(--bojogae-accent-ink)" : "none",
                    outlineOffset: "-2px",
                    transition: "background-color 150ms ease, outline-color 150ms ease",
                    "&:hover": { bgcolor: "#f8fafc" },
                    "&:focus-visible": { outline: "2px solid var(--bojogae-accent-ink)", outlineOffset: "-2px" },
                  }}
                >
                  <Stack direction={{ xs: "column", md: "row" }} alignItems={{ xs: "stretch", md: "center" }} justifyContent="space-between" gap={{ xs: 1, md: 2 }}>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Stack direction="row" alignItems="center" gap={0.75} flexWrap="wrap">
                        <Typography
                          component="button"
                          type="button"
                          variant="subtitle2"
                          data-report-list-help={index === 0 ? "first-title" : undefined}
                          aria-expanded={selectedReport?.id === item.id}
                          onClick={() => toggleReportDetail(item)}
                          noWrap
                          sx={{
                            p: 0,
                            m: 0,
                            border: 0,
                            background: "none",
                            font: "inherit",
                            fontWeight: 800,
                            color: "text.primary",
                            cursor: "pointer",
                            textAlign: "left",
                            minWidth: 0,
                            flex: { xs: 1, sm: "initial" },
                            "&:hover": { color: "primary.dark", textDecoration: "underline" },
                            "&:focus-visible": { outline: "2px solid var(--bojogae-accent-ink)", borderRadius: "4px" },
                          }}
                        >
                          {item.title}
                        </Typography>
                        <Chip size="small" color={statusColor(item.status)} label={STATUS_LABELS[item.status] || item.status} />
                        {item.customer_id && (
                          <Tooltip title="클릭하면 이 고객의 제안서·보고서만 모아 볼 수 있어요" arrow>
                            <Chip
                              size="small"
                              component={Link}
                              to={`/crm/customers/${item.customer_id}?tab=files`}
                              clickable
                              icon={<PersonOutlineRoundedIcon sx={{ fontSize: "14px !important", color: "#006E43 !important" }} />}
                              label={customerNames[item.customer_id] || `고객 #${item.customer_id}`}
                              onClick={(event) => event.stopPropagation()}
                              sx={{
                                bgcolor: "#ECFDF5",
                                color: "#006E43",
                                border: "1px solid rgba(3, 199, 90, 0.32)",
                                fontWeight: 750,
                              }}
                            />
                          </Tooltip>
                        )}
                        {item.report_variant === "simple" && <Chip size="small" color="info" variant="outlined" label="간소화" />}
                        {item.point_status === "REFUNDED" && <Chip size="small" color="success" variant="outlined" label="꼬막 반환 완료" sx={{ display: { xs: "none", sm: "inline-flex" } }} />}
                        {(selectedReport?.id ?? previewItem?.id) === item.id && (
                          <Chip size="small" color="primary" variant="outlined" label="선택됨" sx={{ display: { xs: "none", sm: "inline-flex" }, fontWeight: 750 }} />
                        )}
                      </Stack>
                      {item.summary && (
                        <Typography
                          variant="body2"
                          sx={{
                            mt: 0.4,
                            fontWeight: 700,
                            color: "#1E293B",
                            fontSize: { xs: 12.5, sm: 13.5 },
                            lineHeight: 1.45,
                            wordBreak: "keep-all",
                          }}
                        >
                          {item.summary}
                        </Typography>
                      )}
                      <Typography variant="caption" color="text.secondary" noWrap sx={{ display: { xs: "none", sm: "block" }, mt: 0.45 }}>
                        {item.prompt_title} v{item.prompt_version_no} · 입력 자료 {item.input_file_count}개 ({formatBytes(item.total_input_bytes)}) · {formatDate(item.created_at)}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" noWrap sx={{ display: { xs: "block", sm: "none" }, mt: 0.25 }}>
                        {item.prompt_title} · {formatDate(item.created_at)}{item.point_status === "REFUNDED" ? " · 꼬막 반환" : ""}
                      </Typography>
                      {item.error_message && <Typography color="error" variant="caption" noWrap sx={{ display: "block" }}>{item.error_message}</Typography>}
                    </Box>
                    <Stack
                      direction="row"
                      alignItems="center"
                      justifyContent="flex-end"
                      gap={0.75}
                      flexWrap={{ xs: "wrap", lg: "nowrap" }}
                      sx={{
                        width: { xs: "100%", md: "auto" },
                        flexShrink: 0,
                        "& .MuiButton-root": {
                          flexShrink: 0,
                          minWidth: "auto",
                          whiteSpace: "nowrap",
                          px: { xs: 1, sm: 1.25 },
                        },
                      }}
                      onClick={(event) => event.stopPropagation()}
                      onKeyDown={(event) => event.stopPropagation()}
                    >
                      {isCompletedStatus(item.status) && (Boolean(item.contract_id) || Number(item.contract_count || 0) > 0) ? (
                        <Tooltip
                          title="청약(계약) 등록 완료 · 클릭하면 등록된 계약 상세로 이동합니다"
                          arrow
                        >
                          <span>
                            <Button
                              size="small"
                              component={item.contract_id ? Link : undefined}
                              to={item.contract_id ? `/crm/contracts/${item.contract_id}` : undefined}
                              data-disabled-reason="연결된 계약이 없습니다." disabled={!item.contract_id}
                              startIcon={<TaskAltRoundedIcon />}
                              sx={applicationCompletedButtonStyle}
                            >
                              청약 완료
                            </Button>
                          </span>
                        </Tooltip>
                      ) : isCompletedStatus(item.status) && Boolean(item.is_contract_application_enabled) && (
                        <Tooltip
                          title={
                            !item.customer_id
                              ? "먼저 [고객 연결]로 고객을 연결하면 청약 자동 입력을 사용할 수 있어요"
                              : "제안서 정보로 내 계약을 자동 입력합니다"
                          }
                          arrow
                        >
                          <span>
                            <Button
                              size="small"
                              startIcon={<AutoAwesomeRoundedIcon />}
                              sx={applicationButtonStyle}
                              data-disabled-reason={!item.customer_id ? '연결된 고객이 없습니다.' : '고객 정보를 불러오고 있습니다.'} disabled={!item.customer_id || !!application?.loading}
                              onClick={() => prepareApplication(item)}
                            >
                              청약
                            </Button>
                          </span>
                        </Tooltip>
                      )}
                      {!isCustomerLinkLocked(item) && (
                        <Tooltip
                          title={item.customer_id ? "연결된 고객을 변경하거나 해제합니다" : "기존 보고서에 고객을 연결합니다"}
                          arrow
                        >
                          <Button
                            size="small"
                            variant={item.customer_id ? "text" : "outlined"}
                            color={item.customer_id ? "inherit" : "primary"}
                            startIcon={<PersonAddAlt1RoundedIcon />}
                            onClick={() => setCustomerLinkTarget(item)}
                          >
                            {item.customer_id ? "고객 변경" : "고객 연결"}
                          </Button>
                        </Tooltip>
                      )}
                      {item.status === "FAILED" && item.response_available && (
                        <Button size="small" href={proposalRawResponseUrl(item.id, true, false)}>LLM 응답 다운로드</Button>
                      )}
                      {ACTIVE.has(item.status) && <Button size="small" color="warning" startIcon={<CancelOutlinedIcon />} onClick={() => runAction("cancel", item)}>취소</Button>}
                      {item.status === "FAILED" && item.retryable && <Button size="small" startIcon={<ReplayRoundedIcon />} onClick={() => runAction("retry", item)}>재시도</Button>}
                      <Button
                        size="small"
                        variant={isCompletedStatus(item.status) ? "contained" : "outlined"}
                        startIcon={<VisibilityOutlinedIcon />}
                        onClick={() => openPreview(item)}
                      >
                        열기
                      </Button>
                      {!ACTIVE.has(item.status) && (
                        <Tooltip title="삭제" arrow>
                          <IconButton
                            size="small"
                            aria-label="삭제"
                            color="error"
                            onClick={() => runAction("delete", item)}
                            sx={{ flexShrink: 0, width: 32, height: 32, borderRadius: 1.5, "&:hover": { bgcolor: "#FEF2F2" } }}
                          >
                            <DeleteOutlineRoundedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </Stack>
                  </Stack>
           {selectedReport?.id === item.id && (
            <Paper onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()} ref={statusPanelRef} variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, mt: 2, borderRadius: 3, scrollMarginTop: 80 }}>
              <Stack spacing={2}>
                <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={1}>
                  <Typography variant="h6" sx={{ fontWeight: 800 }}>{selectedReport.title}</Typography>
                  <IconButton aria-label="보고서 정보 닫기" onClick={() => {
                    setStatusItem(null);
                    setOpenedDocument(null);
                  }} size="small">
                    <CloseRoundedIcon />
                  </IconButton>
                </Stack>
                <Typography variant="body2">선택한 프롬프트: {selectedReport.prompt_title} v{selectedReport.prompt_version_no}{selectedReport.report_variant === "simple" ? " · 간소화 버전" : ""}</Typography>
                <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
                  <Typography variant="body2" color="text.secondary">연결 고객:</Typography>
                  {selectedReport.customer_id ? (
                    <Tooltip title="클릭하면 이 고객의 제안서·보고서만 모아 볼 수 있어요" arrow>
                      <Chip
                        size="small"
                        component={Link}
                        to={`/crm/customers/${selectedReport.customer_id}?tab=files`}
                        clickable
                        icon={<PersonOutlineRoundedIcon sx={{ fontSize: "14px !important", color: "#006E43 !important" }} />}
                        label={customerNames[selectedReport.customer_id] || `고객 #${selectedReport.customer_id}`}
                        sx={{
                          bgcolor: "#ECFDF5",
                          color: "#006E43",
                          border: "1px solid rgba(3, 199, 90, 0.32)",
                          fontWeight: 750,
                        }}
                      />
                    </Tooltip>
                  ) : (
                    <Typography variant="body2" color="text.secondary">미연결</Typography>
                  )}
                  {!isCustomerLinkLocked(selectedReport) && (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<PersonAddAlt1RoundedIcon />}
                      onClick={() => setCustomerLinkTarget(selectedReport)}
                    >
                      {selectedReport.customer_id ? "고객 변경" : "고객 연결"}
                    </Button>
                  )}
                </Stack>
                  <Stack spacing={1.25}>
                    <Typography variant="subtitle2" fontWeight={800}>첨부파일</Typography>
                    {!selectedReport.files ? (
                      <Typography variant="body2" color="text.secondary">첨부파일을 불러오고 있습니다.</Typography>
                    ) : selectedReport.files.length === 0 ? (
                      <Typography variant="body2" color="text.secondary">첨부파일이 없습니다.</Typography>
                    ) : selectedReport.files.map((file) => (
                      <Paper key={file.id} variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                        <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={1}>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{file.original_filename}</Typography>
                            <Typography variant="caption" color="text.secondary">{formatBytes(file.size_bytes)}</Typography>
                          </Box>
                          <Stack direction="row" sx={{ flexShrink: 0 }}>
                            <Button size="small" href={proposalFileUrl(selectedReport.id, "input", { fileId: file.id, download: true })}>다운로드</Button>
                          </Stack>
                        </Stack>
                      </Paper>
                    ))}
                  </Stack>
                <Stack direction="row" alignItems="center" spacing={1}>
                  {ACTIVE.has(selectedReport.status) && <CircularProgress size={20} />}
                  <Chip color={statusColor(selectedReport.status)} label={STATUS_LABELS[selectedReport.status] || selectedReport.status || "상태 확인 중"} />
                </Stack>
                {selectedReport.point_status === "REFUNDED" && <Alert severity="success">꼬막 반환 완료 · 이 문서 생성에 사용한 꼬막이 반환되었습니다.</Alert>}
                {["COMPLETED", "FAILED"].includes(selectedReport.status) && ["CONSUMED", "REVIEW_REQUIRED"].includes(selectedReport.point_status) && <Button variant="outlined" color="warning" sx={{ alignSelf: "flex-start" }} component={Link} to={`/proposals/${selectedReport.id}/refund`}>환불 요청</Button>}
                {statusItem && <Typography role="status" aria-live="polite" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                  {statusMessage || STATUS_LABELS[statusItem.status] || "진행 상태를 확인하고 있습니다."}
                </Typography>}
                {selectedReport.status === "FAILED" && selectedReport.response_available && (
                  <Button variant="outlined" sx={{ alignSelf: "flex-start" }} href={proposalRawResponseUrl(selectedReport.id, true, false)}>
                    LLM 응답 다운로드
                  </Button>
                )}
                {isCompletedStatus(selectedReport.status) && (
                  <Button
                    variant="contained"
                    size="small"
                    startIcon={<VisibilityOutlinedIcon />}
                    sx={{ alignSelf: "flex-start" }}
                    onClick={() => openPreview(selectedReport)}
                  >
                    캔버스에서 열기
                  </Button>
                )}
              </Stack>
            </Paper>
          )}
                </Box>
              ))}
              {!items.length && <Typography color="text.secondary">{listLoading ? "보고서 목록을 불러오는 중..." : "생성한 문서가 없습니다."}</Typography>}
            </Stack>
            {totalPages > 1 && <Pagination count={totalPages} page={page} onChange={(_, value) => loadList(value)} sx={{ mt: 3 }} />}
          </Paper>
        </Stack>

        {showInlineVideoColumn && (
          <Stack component="aside" spacing={2} data-proposals-right-rail data-report-help="guide-video" sx={{ minWidth: 0, alignSelf: "start" }}>
            <ProposalVideoGuideColumn onHide={hideVideoColumn} />
          </Stack>
        )}

      </Box>
      </>
      )}

      <ProposalLatestNewsWidget userId={user?.id} hidden={isMobileProposal || canvasOpen || helpStep !== null} />

      {!isMobileProposal && !canvasOpen && helpStep === null && (
        <Box
          sx={{
            position: "fixed",
            right: 0,
            top: "clamp(220px, 52%, calc(100dvh - 180px))",
            transform: "translateY(-50%)",
            zIndex: (theme) => theme.zIndex.drawer - 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            gap: 1,
          }}
        >
          <Button
            variant="contained"
            aria-label="문서 캔버스 열기"
            aria-expanded={canvasOpen}
            aria-controls="document-canvas-panel"
            onClick={() => setCanvasOpen(true)}
            sx={{ writingMode: "vertical-rl", minWidth: 40, px: 1, py: 2, borderRadius: "12px 0 0 12px", letterSpacing: 2, background: reportGradient,
              color: reportHero.color, boxShadow: reportHero.boxShadow }}
          >
            캔버스
          </Button>
          {!showInlineVideoColumn && (
            <Button
              variant="contained"
              aria-label="기능 설명 영상 다시 보기"
              onClick={showVideoColumn}
              sx={{
                writingMode: "vertical-rl",
                minWidth: 40,
                px: 1,
                py: 1.75,
                borderRadius: "12px 0 0 12px",
                letterSpacing: 2,
                background: "linear-gradient(180deg, #DC2626 0%, #B91C1C 100%)",
                color: "#FFFFFF",
                boxShadow: "0 8px 22px rgba(220, 38, 38, 0.28)",
                "&:hover": {
                  background: "linear-gradient(180deg, #B91C1C 0%, #991B1B 100%)",
                },
              }}
            >
              영상가이드
            </Button>
          )}
        </Box>
      )}
      <Drawer
        anchor="right"
        open={!isWideForVideoColumn && videoDrawerOpen && !canvasOpen && helpStep === null}
        onClose={() => setVideoDrawerOpen(false)}
        sx={{ zIndex: (theme) => theme.zIndex.drawer + 2 }}
        PaperProps={{
          sx: {
            width: { xs: "min(340px, 92vw)", sm: 360 },
            overflow: "hidden",
          },
        }}
      >
        <ProposalVideoGuideColumn inDrawer onHide={() => setVideoDrawerOpen(false)} />
      </Drawer>
      <Drawer
        anchor="right"
        open={canvasOpen && helpStep === null}
        onClose={() => setCanvasOpen(false)}
        sx={{ zIndex: (theme) => theme.zIndex.drawer + 2 }}
        PaperProps={{
          ref: canvasPanelRef,
          id: "document-canvas-panel", role: "dialog", "aria-modal": true,
          "aria-labelledby": "document-canvas-title",
          sx: {
            width: { xs: "100vw", sm: "min(960px, 94vw)", lg: "min(1040px, 86vw)", xl: "min(1100px, 74vw)" },
            height: "100dvh",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          },
        }}
      >
          <Stack
            direction={{ xs: "column", sm: "row" }}
            justifyContent="space-between"
            alignItems={{ xs: "stretch", sm: "center" }}
            gap={1}
            sx={{ px: { xs: 1.5, sm: 2 }, py: 1.25, borderBottom: 1, borderColor: "divider", minHeight: { xs: 90, sm: 58 }, flexShrink: 0 }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography id="document-canvas-title" variant="subtitle2" fontWeight={800}>문서 캔버스</Typography>
              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
                {previewItem?.title || "생성된 HTML 문서를 표시합니다"}
              </Typography>
            </Box>
            <Stack direction="row" alignItems="center" justifyContent="flex-end" flexWrap="wrap" spacing={0.25}>
              <Tooltip title="축소"><IconButton size="small" onClick={() => changeZoom(-0.1)}><ZoomOutRoundedIcon fontSize="small" /></IconButton></Tooltip>
              <Tooltip title="클릭하면 100% 기본 배율로 초기화">
                <Button
                  size="small"
                  onClick={() => setPreviewZoom(1)}
                  sx={{ minWidth: 48, px: 0.5, fontFamily: "monospace", fontWeight: 700, fontSize: 12, color: "text.secondary" }}
                >
                  {Math.round(effectiveCanvasScale * 100)}%
                </Button>
              </Tooltip>
              <Tooltip title="확대"><IconButton size="small" onClick={() => changeZoom(0.1)}><ZoomInRoundedIcon fontSize="small" /></IconButton></Tooltip>
              {previewItem && (
                <Tooltip title="캔버스 기능 가이드 다시 보기">
                  <IconButton size="small" aria-label="캔버스 기능 가이드 다시 보기" onClick={replayCanvasGuide}>
                    <HelpOutlineRoundedIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
              {previewItem && (
                <Button
                  size="small"
                  variant="outlined"
                  data-canvas-help="fullscreen"
                  startIcon={<OpenInNewRoundedIcon fontSize="small" />}
                  onClick={() => window.open(proposalFileUrl(previewItem.id, "output"), "_blank", "noopener,noreferrer")}
                  sx={{ minHeight: 36, ml: 0.5 }}
                >
                  전체보기
                </Button>
              )}
              {previewItem?.share_uuid && (
                <Tooltip title={previewItem.share_status === "READY" ? "카카오톡 등에 공유할 링크 복사" : "링크는 지금 복사 가능 - 공유 페이지 이미지는 준비되는 대로 채워집니다"}>
                  <span>
                    <Button
                      size="small"
                      variant="outlined"
                      data-canvas-help="share"
                      startIcon={copiedShareId === previewItem.id ? <CheckRoundedIcon fontSize="small" /> : <IosShareRoundedIcon fontSize="small" />}
                      onClick={() => openShareDialog(previewItem)}
                      aria-busy={Boolean(sharePreparing)} disabled={sharePreparing}
                      sx={{ minHeight: 36, ml: 0.5 }}
                    >
                      {sharePreparing ? "저장 중..." : copiedShareId === previewItem.id ? "복사됨" : "공유 링크"}
                    </Button>
                  </span>
                </Tooltip>
              )}
              <Tooltip title="캔버스 접기"><IconButton aria-label="캔버스 접기" onClick={() => setCanvasOpen(false)}><CloseRoundedIcon /></IconButton></Tooltip>
            </Stack>
          </Stack>
          <Box ref={canvasStageRef} sx={{ flex: 1, minHeight: 0, overflow: "auto", bgcolor: "#e8edf5", p: { xs: 1, sm: 2 } }}>
            {previewItem ? (
              <Box
                sx={{
                  width: `${Math.round(CANVAS_DOC_WIDTH * effectiveCanvasScale)}px`,
                  height: "100%",
                  minHeight: 420,
                  mx: "auto",
                  position: "relative",
                  overflow: "hidden",
                  borderRadius: 1,
                  bgcolor: "white",
                  boxShadow: "0 12px 30px rgba(15, 23, 42, 0.16)",
                }}
              >
                <Box
                  component="iframe"
                  ref={previewFrameRef}
                  key={previewItem.id}
                  title={`${previewItem.title} 미리보기`}
                  src={proposalFileUrl(previewItem.id, "output")}
                  referrerPolicy="no-referrer"
                  sx={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: `${CANVAS_DOC_WIDTH}px`,
                    height: `${100 / effectiveCanvasScale}%`,
                    border: 0,
                    bgcolor: "white",
                    transform: `scale(${effectiveCanvasScale})`,
                    transformOrigin: "top left",
                  }}
                />
                <Box
                  aria-hidden="true"
                  data-canvas-help="canvas-toolbar-band"
                  sx={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    height: `${Math.max(40, Math.round(58 * effectiveCanvasScale))}px`,
                    pointerEvents: "none",
                  }}
                />
              </Box>
            ) : (
              <Box sx={{ height: "100%", display: "grid", placeItems: "center" }}>
                <Stack alignItems="center" spacing={1.25} sx={{ color: "text.secondary", textAlign: "center" }}>
                  <Box sx={{ width: 64, height: 64, borderRadius: 2, bgcolor: "white", display: "grid", placeItems: "center", boxShadow: 1 }}>
                    <DescriptionRoundedIcon color="primary" />
                  </Box>
                  <Typography variant="subtitle2" fontWeight={750}>표시할 문서가 없습니다</Typography>
                  <Typography variant="caption">보고서 생성이 완료되면 이곳에서 HTML 결과를 확인할 수 있습니다.</Typography>
                </Stack>
              </Box>
            )}
          </Box>
      </Drawer>

      {helpStep !== null && (
        <ReportHelpTour
          step={helpStep}
          rootRef={helpRootRef}
          onNext={() => setHelpStep((current) => current + 1)}
          onClose={() => {
            setHelpStep(null);
            if (pendingAnnouncementAfterTour.current) {
              pendingAnnouncementAfterTour.current = false;
              setAnnouncementOpen(true);
            }
          }}
        />
      )}

      <CanvasHelpTour
        open={Boolean(canvasGuideReady && canvasOpen && helpStep === null && previewItem && !canvasGuideDismissed && canvasGuideSteps.length > 0)}
        step={Math.min(canvasGuideStep, Math.max(0, canvasGuideSteps.length - 1))}
        steps={canvasGuideSteps}
        panelRef={canvasPanelRef}
        iframeRef={previewFrameRef}
        onNext={() => setCanvasGuideStep((current) => current + 1)}
        onClose={dismissCanvasGuide}
      />

      <CanvasHelpTour
        open={Boolean(
          remodelingNoProposalGuideOpen
          && !loading
          && !error
          && helpStep === null
          && !canvasOpen
          && isRemodelingPrompt
          && !remodelingNoProposalGuideDismissed
        )}
        step={0}
        steps={remodelingNoProposalGuideSteps}
        panelRef={helpRootRef}
        guideLabel="리모델링 사전 안내"
        targetAttr="data-remodeling-help"
        scrollTarget
        onNext={dismissRemodelingNoProposalGuide}
        onClose={dismissRemodelingNoProposalGuide}
      />

      <CanvasHelpTour
        open={Boolean(
          remodelingGuideReady
          && !loading
          && !error
          && remodelingGuideArmed
          && isRemodelingPrompt
          && !remodelingGuideDismissed
          && helpStep === null
          && !announcementOpen
          && !popupNoticeOpen
          && !canvasOpen
          && !remodelingNoProposalGuideOpen
          && !shareDialogOpen
          && !application
          && !promptPreviewOption
          && !detail
          && !failureModal
        )}
        step={Math.min(remodelingGuideStep, remodelingGuideSteps.length - 1)}
        steps={remodelingGuideSteps}
        panelRef={helpRootRef}
        guideLabel="리모델링 리포트 가이드"
        targetAttr="data-remodeling-help"
        scrollTarget
        onNext={() => setRemodelingGuideStep((current) => current + 1)}
        onClose={dismissRemodelingGuide}
      />

      <CanvasHelpTour
        open={Boolean(
          reportListGuideReady
          && !loading
          && !error
          && items.length > 0
          && !reportListGuideDismissed
          && helpStep === null
          && !announcementOpen
          && !popupNoticeOpen
          && !canvasOpen
          && !remodelingNoProposalGuideOpen
          && !(remodelingGuideArmed && isRemodelingPrompt && !remodelingGuideDismissed)
          && !shareDialogOpen
          && !application
          && !promptPreviewOption
          && !detail
          && !failureModal
        )}
        step={0}
        steps={reportListGuideSteps}
        panelRef={helpRootRef}
        guideLabel="보고서 리스트 가이드"
        targetAttr="data-report-list-help"
        scrollTarget
        onNext={dismissReportListGuide}
        onClose={dismissReportListGuide}
      />

      <ProposalFeatureAnnouncementDialog
        open={announcementOpen}
        announcements={PROPOSAL_FEATURE_ANNOUNCEMENTS}
        unseenIds={unseenAnnouncementIds}
        onClose={closeAnnouncementDialog}
        onOpenTour={startHelp}
      />
      <ProposalPopupNoticeDialog
        open={popupNoticeOpen}
        notices={popupNotices}
        onClose={closePopupNoticeDialog}
        onHideToday={hidePopupNoticesToday}
      />

      <Dialog
        open={Boolean(promptPreviewOption)}
        onClose={closePromptPreview}
        fullWidth
        fullScreen={isMobileProposal}
        maxWidth={(() => {
          if (!promptPreviewOption) return "xl";
          const slideCount = promptPreviewVariant === "simple"
            ? (promptPreviewOption.simple_preview_image_available ? (promptPreviewOption.simple_preview_images || []).length : 0)
            : (promptPreviewOption.preview_image_available ? (promptPreviewOption.preview_images?.length || 1) : 0);
          if (slideCount === 1) return "md";
          if (slideCount === 2) return "lg";
          return "xl";
        })()}
        PaperProps={{ sx: isMobileProposal ? { overflow: "hidden" } : { height: "calc(100dvh - 48px)", maxHeight: "calc(100dvh - 48px)", m: 3, overflow: "hidden" } }}>
        <DialogTitle sx={{ flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
          <Box component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
            {promptPreviewOption?.title} · {promptPreviewVariant === "simple" ? "간소화 미리보기" : "상세 미리보기"}
          </Box>
          <IconButton aria-label="결과 미리보기 닫기" onClick={closePromptPreview} sx={{ flexShrink: 0 }}>
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>
        {promptPreviewOption?.simple_template_available && (
          <Tabs
            value={promptPreviewVariant}
            onChange={(_, value) => openPromptPreview(promptPreviewOption, value)}
            sx={{ px: 3, borderBottom: 1, borderColor: "divider", flexShrink: 0 }}
          >
            <Tab value="detailed" label="상세 버전" />
            <Tab
              value="simple"
              label={(
                <Stack direction="row" alignItems="center" spacing={0.75}>
                  <span>간소화 버전</span>
                  <Chip
                    label="BETA"
                    size="small"
                    sx={{
                      height: 18,
                      fontSize: "0.65rem",
                      fontWeight: 900,
                      bgcolor: "#FEF3C7",
                      color: "#B45309",
                      border: "1px solid #FDE68A",
                      "& .MuiChip-label": { px: 0.75 },
                    }}
                  />
                </Stack>
              )}
            />
          </Tabs>
        )}
        <DialogContent sx={{ display: "flex", minHeight: 0, overflow: "hidden", pb: 0 }}>
          {promptPreviewOption && promptPreviewVariant === "simple" ? (
            promptPreviewOption.simple_preview_image_available ? (
              <PreviewImageCarousel
                key={`${promptPreviewOption.id}-simple`}
                title={`${promptPreviewOption.title} (간소화)`}
                slides={(promptPreviewOption.simple_preview_images || []).map((image) => ({
                  ...image,
                  url: promptPreviewImageUrl(promptPreviewOption.id, promptPreviewOption.preview_image_revision, image.id, "simple"),
                }))}
              />
            ) : simplePreviewLoading ? (
              <Box sx={{ flex: 1, display: "grid", placeItems: "center", py: 6 }}>
                <CircularProgress />
              </Box>
            ) : simplePreviewError ? (
              <Box sx={{ flex: 1, p: 2 }}>
                <Alert severity="error">{simplePreviewError}</Alert>
              </Box>
            ) : simplePreviewHtml ? (
              <Box
                component="iframe"
                title={`${promptPreviewOption.title} 간소화 미리보기`}
                sandbox="allow-scripts"
                srcDoc={simplePreviewHtml}
                sx={{ width: "100%", height: "100%", border: 0, bgcolor: "#e2e8f0" }}
              />
            ) : (
              <Box sx={{ flex: 1, p: 2 }}>
                <Alert severity="info">간소화 버전 미리보기를 사용할 수 없습니다.</Alert>
              </Box>
            )
          ) : promptPreviewOption && (
            promptPreviewOption.preview_image_available ? (
              <PreviewImageCarousel key={promptPreviewOption.id} title={promptPreviewOption.title}
                slides={(promptPreviewOption.preview_images?.length ? promptPreviewOption.preview_images : [{ id: "legacy" }]).map((image) => ({
                  ...image, url: promptPreviewImageUrl(promptPreviewOption.id, promptPreviewOption.preview_image_revision, image.id),
                }))} />
            ) : (
              <Box sx={{ flex: 1, p: 2 }}>
                <Alert severity="info">상세 버전 미리보기 이미지가 아직 등록되지 않았습니다.</Alert>
              </Box>
            )
          )}
        </DialogContent>
        {promptPreviewDownloadError && (
          <Box sx={{ px: 3, pt: 1.25, flexShrink: 0 }}>
            <Alert severity="warning" onClose={() => setPromptPreviewDownloadError("")}>
              {promptPreviewDownloadError}
            </Alert>
          </Box>
        )}
        {(() => {
          const detailedSlides = getPromptPreviewSlides(promptPreviewOption, "detailed");
          const simpleSlides = promptPreviewOption?.simple_template_available
            ? getPromptPreviewSlides(promptPreviewOption, "simple")
            : [];
          const isDownloadingDetailed = promptPreviewDownload?.variant === "detailed";
          const isDownloadingSimple = promptPreviewDownload?.variant === "simple";
          return (
            <DialogActions
              sx={{
                flexShrink: 0,
                px: 3,
                py: 1.5,
                mt: 1,
                borderTop: 1,
                borderColor: "divider",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 1,
              }}
            >
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
                {detailedSlides.length > 0 && (
                  <Button
                    size="small"
                    variant={promptPreviewVariant === "detailed" ? "contained" : "outlined"}
                    data-disabled-reason="파일을 준비하고 있습니다. 완료 후 다시 시도해 주세요." disabled={Boolean(promptPreviewDownload)}
                    startIcon={isDownloadingDetailed ? <CircularProgress size={16} color="inherit" /> : <DownloadRoundedIcon />}
                    onClick={() => startPromptPreviewDownload("detailed")}
                  >
                    {isDownloadingDetailed
                      ? `상세 다운로드 중 (${promptPreviewDownload.current}/${promptPreviewDownload.total})`
                      : `상세 미리보기 한번에 다운 (${detailedSlides.length}장)`}
                  </Button>
                )}
                {simpleSlides.length > 0 && (
                  <Button
                    size="small"
                    variant={promptPreviewVariant === "simple" ? "contained" : "outlined"}
                    data-disabled-reason="파일을 준비하고 있습니다. 완료 후 다시 시도해 주세요." disabled={Boolean(promptPreviewDownload)}
                    startIcon={isDownloadingSimple ? <CircularProgress size={16} color="inherit" /> : <DownloadRoundedIcon />}
                    onClick={() => startPromptPreviewDownload("simple")}
                  >
                    {isDownloadingSimple
                      ? `간소화 다운로드 중 (${promptPreviewDownload.current}/${promptPreviewDownload.total})`
                      : `간소화 미리보기 한번에 다운 (${simpleSlides.length}장)`}
                  </Button>
                )}
              </Stack>
              <Button onClick={closePromptPreview}>닫기</Button>
            </DialogActions>
          );
        })()}
      </Dialog>

      <Dialog open={Boolean(detail)} onClose={() => setDetail(null)} fullWidth maxWidth="sm" fullScreen={isMobileProposal}>
        <DialogTitle>{detail?.title}</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            {detail?.files?.map((file) => (
              <Paper key={file.id} variant="outlined" sx={{ p: 1.5 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography noWrap>{file.original_filename}</Typography>
                    <Typography variant="caption" color="text.secondary">{formatBytes(file.size_bytes)}</Typography>
                  </Box>
                  <Stack direction="row">
                    <Button size="small" onClick={() => window.open(proposalFileUrl(detail.id, "input", { fileId: file.id }), "_blank", "noopener,noreferrer")}>열기</Button>
                    <Button size="small" href={proposalFileUrl(detail.id, "input", { fileId: file.id, download: true })}>다운로드</Button>
                  </Stack>
                </Stack>
              </Paper>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions><Button onClick={() => setDetail(null)}>닫기</Button></DialogActions>
      </Dialog>

      <Dialog open={shareDialogOpen} onClose={closeShareDialog} fullWidth maxWidth="sm" fullScreen={isMobileProposal}>
        <DialogTitle>공유 링크</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            {previewItem?.share_status === "FAILED" ? (
              <Alert severity="warning" variant="outlined">
                공유용 이미지 생성에 실패했어요. 링크는 그대로 복사할 수 있지만 미리보기 이미지는 표시되지 않을 수 있어요.
              </Alert>
            ) : previewItem?.share_status === "READY" ? (
              <Alert severity="success" variant="outlined">
                모바일 카드 덱 &amp; 공유용 이미지 준비가 완료됐어요. 카카오톡으로 링크를 보내면 고객이 스마트폰에서 카드처럼 넘겨보고 바로 상담을 요청할 수 있어요.
              </Alert>
            ) : (
              <Alert severity="info" variant="outlined" icon={<CircularProgress size={18} thickness={5} />}>
                공유용 이미지를 생성하고 있어요. 이미지가 생성되는 데 30초가량 걸릴 수 있습니다. 링크는 지금 복사해도 되고, 상대방이 열어보는 시점엔 이미지가 채워져 있을 가능성이 높아요.
              </Alert>
            )}
            <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2, bgcolor: "#f8fafc", borderColor: "#cbd5e1" }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap">
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="caption" fontWeight={800} color="primary.main" display="block">
                    모바일 스와이프 카드 덱 + 내 디지털 명함 자동 연결
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {shareAgentProfile?.slug && shareAgentProfile?.is_public !== false
                      ? `연결된 명함: /m/${shareAgentProfile.slug} (${shareAgentProfile.display_name || "담당 설계사"})`
                      : "CRM 포털에서 디지털 명함(/m/주소)을 설정하면 제안서와 자동 연결됩니다."}
                  </Typography>
                </Box>
                <Stack direction="row" spacing={0.5}>
                  {shareAgentProfile?.slug && shareAgentProfile?.is_public !== false ? (
                    <Button
                      size="small"
                      variant="text"
                      onClick={() => window.open(`${window.location.origin}/m/${shareAgentProfile.slug}`, "_blank", "noopener,noreferrer")}
                    >
                      내 명함 열기
                    </Button>
                  ) : (
                    <Button size="small" variant="text" component={Link} to="/crm/portal" onClick={closeShareDialog}>
                      명함 설정
                    </Button>
                  )}
                  {previewItem?.share_uuid && (
                    <Button
                      size="small"
                      variant="text"
                      color="inherit"
                      onClick={() => window.open(`${window.location.origin}/s/${previewItem.share_uuid}?view=a4`, "_blank", "noopener,noreferrer")}
                    >
                      원본 A4
                    </Button>
                  )}
                </Stack>
              </Stack>
            </Paper>
            <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2, bgcolor: "#f0f7ff", borderColor: "#bfdbfe" }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap">
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="caption" fontWeight={800} color="primary.main" display="block">
                    고객 전용 보험 지갑에 평생 보관 · 초대
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {previewItem?.customer_id
                      ? "카톡 만료 걱정 없이 이 제안서와 기존 보험 내역을 전용 지갑 링크로 함께 보내세요."
                      : "먼저 고객을 연결하면 이 제안서와 기존 보험이 담긴 전용 지갑 링크를 바로 보낼 수 있어요."}
                  </Typography>
                </Box>
                {previewItem?.customer_id ? (
                  <Button
                    size="small"
                    variant="contained"
                    onClick={() => {
                      const matched = customerNames?.[previewItem.customer_id];
                      const customerObj =
                        typeof matched === "object" && matched?.id
                          ? matched
                          : { id: previewItem.customer_id, name: typeof matched === "string" ? matched : "고객" };
                      setPortalInviteTarget({
                        customer: customerObj,
                        proposalTitle: previewItem.title || "",
                      });
                    }}
                    sx={{ fontWeight: 800, whiteSpace: "nowrap" }}
                  >
                    고객 보험 지갑 보내기
                  </Button>
                ) : (
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => setCustomerLinkTarget(previewItem)}
                    sx={{ fontWeight: 800, whiteSpace: "nowrap" }}
                  >
                    고객 연결하기
                  </Button>
                )}
              </Stack>
            </Paper>
            {portalInviteNotice && (
              <Alert severity="success" variant="outlined" onClose={() => setPortalInviteNotice("")}>
                {portalInviteNotice}
              </Alert>
            )}
            {shareSaveError && <Alert severity="warning" variant="outlined">{shareSaveError}</Alert>}
            {previewItem?.id && <PortalEngagementBanner generationId={previewItem.id} />}
            <TextField
              label="공유 요약 (100자 내외, 수정 가능)"
              value={shareDraft}
              onChange={(event) => setShareDraft(event.target.value.slice(0, 200))}
              multiline
              minRows={3}
              fullWidth
              helperText={`${shareDraft.length}/200자 - 카카오톡 등으로 링크와 함께 복사됩니다.`}
            />
            <TextField
              label="링크"
              value={previewItem?.share_uuid ? `${window.location.origin}/s/${previewItem.share_uuid}` : ""}
              fullWidth
              InputProps={{ readOnly: true }}
              size="small"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ flexWrap: "wrap", gap: 0.75 }}>
          <Button onClick={closeShareDialog}>닫기</Button>
          {previewItem?.share_uuid && (
            <Button
              variant="outlined"
              startIcon={<OpenInNewRoundedIcon fontSize="small" />}
              onClick={() => window.open(`${window.location.origin}/s/${previewItem.share_uuid}`, "_blank", "noopener,noreferrer")}
            >
              모바일 화면 미리보기
            </Button>
          )}
          <Button
            variant="contained"
            data-disabled-reason="저장 중입니다. 저장이 끝난 후 다시 시도해 주세요." disabled={shareSaving}
            startIcon={
              shareSaving
                ? <CircularProgress size={16} color="inherit" />
                : copiedShareId === previewItem?.id ? <CheckRoundedIcon fontSize="small" /> : <IosShareRoundedIcon fontSize="small" />
            }
            onClick={copyShareDraft}
          >
            {shareSaving ? "저장 중..." : copiedShareId === previewItem?.id ? "복사됨" : "요약+링크 복사"}
          </Button>
        </DialogActions>
      </Dialog>

      <ErrorNoticeDialog open={Boolean(error)} message={error} onClose={() => setError("")} />

      <Dialog open={Boolean(failureModal)} onClose={() => setFailureModal(null)} fullWidth maxWidth="sm" fullScreen={isMobileProposal}>
        <DialogTitle>보고서 생성 실패</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            <Typography sx={{ fontWeight: 700 }} noWrap>{failureModal?.title}</Typography>
            <Alert severity="error" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              {failureModal?.error_message || "보고서 생성 중 오류가 발생했습니다."}
            </Alert>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFailureModal(null)}>닫기</Button>
          {failureModal?.retryable && (
            <Button
              variant="contained"
              startIcon={<ReplayRoundedIcon />}
              onClick={async () => {
                const item = failureModal;
                setFailureModal(null);
                await runAction("retry", item);
              }}
            >
              재시도
            </Button>
          )}
        </DialogActions>
      </Dialog>
      <ProposalApplicationDialog
        open={!!application} {...application}
        onClose={() => setApplication(null)}
        onRetry={() => prepareApplication(application.item)}
        onSelect={draft => setApplication(current => ({ ...current, draft }))}
        onSave={async data => {
          const saved = await crmPost("/contracts", data);
          const targetId = application?.item?.id;
          if (targetId) {
            setItems((current) =>
              current.map((entry) =>
                entry.id === targetId
                  ? {
                      ...entry,
                      contract_id: saved?.id || entry.contract_id,
                      contract_count: Number(entry.contract_count || 0) + 1,
                      contracts: [
                        ...(entry.contracts || []),
                        ...(saved?.id
                          ? [{
                              id: saved.id,
                              insurer: saved.insurer || "",
                              product: saved.product || "",
                              progress: saved.progress,
                              maintenance: saved.maintenance,
                            }]
                          : []),
                      ],
                    }
                  : entry,
              ),
            );
          }
          loadList(page);
          setApplication(current => ({ ...current, draft: null, saved }));
        }}
      />
      <ProposalCustomerLinkDialog
        proposal={customerLinkTarget}
        onClose={() => setCustomerLinkTarget(null)}
        onSaved={handleProposalCustomerSaved}
        onCustomersLoaded={registerLoadedCustomers}
      />
      <PortalCustomerInviteDialog
        open={Boolean(portalInviteTarget)}
        customer={portalInviteTarget?.customer}
        agentName={shareAgentProfile?.display_name || ""}
        defaultPresetId="wallet_proposal"
        proposalTitle={portalInviteTarget?.proposalTitle || ""}
        onClose={() => setPortalInviteTarget(null)}
        onSent={(msg) => setPortalInviteNotice(msg)}
      />
      <MissingFilesWarningDialog
        open={missingFilesWarningOpen}
        evaluation={pendingMissingEvaluation}
        promptTitle={selectedPrompt?.title || ""}
        pointCost={effectivePointCost}
        attachedNames={[
          ...selectedUploads.map((f) => f.name),
          ...attachedVaultDocs.map((d) => d.original_filename || d.title),
        ]}
        canQuickCollectCoverage={Boolean(
          selectedKbCustomer
          && kbRecentData?.can_auto_collect
          && kbRecentData?.has_kb_account
          && !activeCoveragePollId
          && [
            ...(pendingMissingEvaluation?.missingRequired || []),
            ...(pendingMissingEvaluation?.wrongFileWarnings || []),
          ].some((item) => item.missingKbKind === "coverage"),
        )}
        canQuickCollectClaimHistory={Boolean(
          selectedKbCustomer
          && kbRecentData?.can_auto_collect
          && kbRecentData?.has_kb_account
          && !activeClaimPollId
          && (pendingMissingEvaluation?.missingRecommended || []).some((item) => item.missingKbKind === "claim_history"),
        )}
        onClose={() => {
          setMissingFilesWarningOpen(false);
          setPendingMissingEvaluation(null);
          requestAnimationFrame(() => {
            document.querySelector('[data-report-help="upload"]')?.scrollIntoView({ behavior: "smooth", block: "center" });
          });
        }}
        onQuickCollect={(kind) => {
          setMissingFilesWarningOpen(false);
          setPendingMissingEvaluation(null);
          handleStartKbAutoCollect(kind);
        }}
        onConfirmProceed={() => {
          setMissingFilesWarningOpen(false);
          setPendingMissingEvaluation(null);
          submit({ skipMissingFileCheck: true });
        }}
      />
      <Dialog open={Boolean(confirmDialog)} onClose={() => setConfirmDialog(null)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 800 }}>{confirmDialog?.title || "확인"}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mt: 0.5, lineHeight: 1.6 }}>
            {confirmDialog?.message || ""}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setConfirmDialog(null)}>닫기</Button>
          <Button
            variant="contained"
            color={confirmDialog?.confirmColor || "primary"}
            onClick={() => {
              const fn = confirmDialog?.onConfirm;
              setConfirmDialog(null);
              fn?.();
            }}
          >
            {confirmDialog?.confirmLabel || "확인"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default ProposalsPage;
